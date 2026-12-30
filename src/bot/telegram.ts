import { Bot, InlineKeyboard, InputFile, type Context } from 'grammy';
import type { BotCommand, PhotoSize } from 'grammy/types';
import { simplifyMessageResilient, type AIProvider, type ExtractedMeal } from '../ai/index.js';
import type { AppConfig, SupportedLanguage } from '../config.js';
import type { DichtbijDatabase } from '../db/database.js';
import { renderEinkPng } from '../display/einkPng.js';
import {
  buildDashboardViewModel,
  isWithinNightHours,
  resolveActiveLanguage,
  resolveDefaultDinnerTime,
  resolveRecipientName,
  resolveVideoCallSettings,
} from '../display/viewModel.js';
import {
  addDaysToIsoDate,
  formatHumanDate,
  formatShortDate,
  formatWeekday,
  getTelegramTranslations,
  getZonedDateParts,
} from '../i18n/index.js';
import {
  fetchAndCacheTelegramAvatar,
  fetchAndCacheTelegramAvatarByApi,
  resolveAvatarDir,
} from './avatars.js';
import { parseActivityCommandArgs, parseVisitCommandArgs } from './parsers.js';

interface PendingMessagePayload {
  senderName: string;
  senderAvatar?: string;
  rawText: string;
  simplifiedText: string;
}

interface PendingMenuPayload {
  meals: ExtractedMeal[];
  notes: string;
}

export function isAuthorizedTelegramContext(
  input: {
    userId?: number;
    chatId?: number;
    chatType?: string;
  },
  telegramConfig: AppConfig['telegram'],
): boolean {
  const { userId, chatId, chatType } = input;
  const { allowedUserIds, familyChatId } = telegramConfig;

  // Fail closed if neither allowlist nor family group is configured
  if (allowedUserIds.length === 0 && familyChatId === null) {
    return false;
  }

  // Private DMs require explicit user allowlist so setting only TELEGRAM_FAMILY_CHAT_ID
  // never opens private DMs to strangers.
  if (chatType === 'private') {
    return userId !== undefined && allowedUserIds.includes(userId);
  }

  // Group / supergroup chats:
  // If TELEGRAM_FAMILY_CHAT_ID is set, allow all members inside that private family group
  // and block every other group. Otherwise, fall back to TELEGRAM_ALLOWED_USER_IDS.
  if (familyChatId !== null) {
    return chatId === familyChatId;
  }

  return userId !== undefined && allowedUserIds.includes(userId);
}

export function shouldProcessMenuPhoto(input: {
  chatType?: string;
  caption?: string;
  botUsername?: string;
}): boolean {
  if (input.chatType === 'private') {
    return true;
  }

  const caption = input.caption?.trim() ?? '';
  if (!caption) {
    return false;
  }

  const match = caption.match(/(?:^|\s)\/menu(?:@([a-z0-9_]+))?(?=$|\s|[:.,!?])/i);
  if (!match) {
    return false;
  }

  const mentionedBot = match[1];
  if (mentionedBot && input.botUsername) {
    return mentionedBot.toLowerCase() === input.botUsername.toLowerCase();
  }

  return true;
}

export function getBotCommands(language: SupportedLanguage): BotCommand[] {
  return getTelegramTranslations(language).commands;
}

export async function syncTelegramBotCommands(
  bot: Bot,
  language: SupportedLanguage,
): Promise<void> {
  await bot.api.setMyCommands(getBotCommands(language));
}

/**
 * Discovers group administrators in the configured private family group on startup
 * so their usernames and profile photos are immediately available for avatar linking.
 */
export async function syncTelegramFamilyUsers(
  bot: Bot,
  db: DichtbijDatabase,
  config: AppConfig,
): Promise<void> {
  const chatId = config.telegram.familyChatId;
  if (!chatId || !config.telegram.botToken) return;
  const avatarDir = resolveAvatarDir(config.databasePath);

  try {
    const admins = await bot.api.getChatAdministrators(chatId);
    const humanAdmins = admins
      .map((member) => member.user)
      .filter((user) => Boolean(user) && !user.is_bot);

    await Promise.all(
      humanAdmins.map(async (user) => {
        const avatarUrl = await fetchAndCacheTelegramAvatarByApi(
          bot.api,
          config.telegram.botToken,
          user.id,
          avatarDir,
        );
        db.upsertTelegramUser({
          userId: user.id,
          username: user.username ?? '',
          firstName: user.first_name ?? '',
          lastName: user.last_name ?? '',
          avatarUrl,
        });
      }),
    );
  } catch {
    // Non-fatal: regular members are still recorded automatically whenever they interact
  }
}

function isAuthorized(ctx: Context, config: AppConfig): boolean {
  return isAuthorizedTelegramContext(
    {
      userId: ctx.from?.id,
      chatId: ctx.chat?.id,
      chatType: ctx.chat?.type,
    },
    config.telegram,
  );
}

export interface TelegramUserIdentity {
  id?: number;
  username?: string;
  first_name?: string;
  last_name?: string;
}

function normalizeAliasKey(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

function formatActivityScheduleLabel(
  activity: { repeatDays: number[]; date: string | null },
  lang: SupportedLanguage,
  dateFormat: 'human' | 'short',
): string {
  const tg = getTelegramTranslations(lang);
  if (activity.repeatDays.length === 7) {
    return tg.everyDay;
  }
  if (activity.repeatDays.length > 0) {
    return `${tg.everyPrefix} ${activity.repeatDays.map((d) => tg.shortDays[d]).join(', ')}`;
  }
  if (!activity.date) return '';
  return dateFormat === 'human'
    ? formatHumanDate(activity.date, lang)
    : formatShortDate(activity.date, lang);
}

export function resolveTelegramSenderName(
  from: TelegramUserIdentity | undefined,
  aliases: Record<string, string>,
): string {
  if (!from) return 'Familie';

  const lookup = new Map<string, string>();
  for (const [key, value] of Object.entries(aliases)) {
    const normKey = normalizeAliasKey(key);
    const cleanVal = value.trim();
    if (normKey && cleanVal) {
      lookup.set(normKey, cleanVal);
    }
  }

  const fullName = [from.first_name?.trim(), from.last_name?.trim()].filter(Boolean).join(' ');
  const candidates = [
    from.id !== undefined ? String(from.id) : '',
    from.username?.trim() ?? '',
    fullName,
    from.first_name?.trim() ?? '',
  ];

  for (const candidate of candidates) {
    const norm = normalizeAliasKey(candidate);
    const match = norm ? lookup.get(norm) : undefined;
    if (match !== undefined) {
      return match;
    }
  }

  return from.first_name?.trim() || from.username?.trim() || 'Familie';
}

export function createTelegramBot(deps: {
  db: DichtbijDatabase;
  config: AppConfig;
  ai: AIProvider;
}): Bot | null {
  const { db, config, ai } = deps;
  if (!config.telegram.botToken) {
    return null;
  }

  const bot = new Bot(config.telegram.botToken);
  const avatarDir = resolveAvatarDir(config.databasePath);
  const getSenderName = (ctx: Context): string =>
    resolveTelegramSenderName(ctx.from, db.getTelegramUserAliases());

  const recordTelegramUser = (ctx: Context, avatarUrl?: string) => {
    const from = ctx.from;
    if (!from || from.is_bot) return;
    const saved = db.upsertTelegramUser({
      userId: from.id,
      username: from.username ?? '',
      firstName: from.first_name ?? '',
      lastName: from.last_name ?? '',
      avatarUrl,
    });
    if (!saved.avatarUrl && avatarUrl === undefined) {
      void (async () => {
        const fetched = await fetchAndCacheTelegramAvatar(
          ctx,
          config.telegram.botToken,
          from.id,
          avatarDir,
        );
        if (fetched) {
          db.upsertTelegramUser({ userId: from.id, avatarUrl: fetched });
        }
      })();
    }
  };

  // Notice when Telegram upgrades a regular group to a supergroup (which changes its Chat ID)
  bot.on('message:migrate_to_chat_id', (ctx) => {
    const oldId = ctx.chat.id;
    const newId = ctx.message.migrate_to_chat_id;
    console.warn(
      `[Telegram] Group ${oldId} migrated to supergroup ${newId}. Update TELEGRAM_FAMILY_CHAT_ID=${newId} in .env if needed.`,
    );
  });

  // /whoami is always available so families can easily discover their numeric IDs during setup
  bot.command('whoami', async (ctx) => {
    if (isAuthorized(ctx, config)) {
      recordTelegramUser(ctx);
    }
    const uid = ctx.from?.id ?? 'unknown';
    const username = ctx.from?.username?.trim();
    const displayName = getSenderName(ctx);
    const cid = ctx.chat?.id ?? 'unknown';
    const chatType = ctx.chat?.type ?? 'unknown';
    const chatTitle =
      ctx.chat && 'title' in ctx.chat && ctx.chat.title ? `\nGroup Name: ${ctx.chat.title}` : '';
    const isGroup = chatType === 'group' || chatType === 'supergroup';

    const lines = [
      `Your Telegram User ID: ${uid}`,
      ...(username ? [`Your Telegram Username: @${username}`] : []),
      `Screen Display Name: ${displayName}`,
      `This Chat ID: ${cid} (${chatType})${chatTitle}`,
      '',
      isGroup
        ? `👉 Put ${cid} into TELEGRAM_FAMILY_CHAT_ID in your .env file to allow everyone in this private family group.`
        : `👉 Put ${uid} into TELEGRAM_ALLOWED_USER_IDS in your .env file to allow private DMs with this bot.`,
      isGroup
        ? `💡 Optional: also put ${uid} into TELEGRAM_ALLOWED_USER_IDS if you want to DM the bot privately too.`
        : '💡 To wire up a family group, add this bot to your private group and send /whoami there.',
    ];

    await ctx.reply(lines.join('\n'));
  });

  // Allowlist middleware for every other command & message
  bot.use(async (ctx, next) => {
    if (!isAuthorized(ctx, config)) {
      const unconfigured =
        config.telegram.allowedUserIds.length === 0 && config.telegram.familyChatId === null;
      const isDirectOrCommand =
        ctx.chat?.type === 'private' ||
        Boolean(ctx.message?.text?.trim().startsWith('/')) ||
        Boolean(ctx.message?.caption?.trim().startsWith('/'));

      if (unconfigured && isDirectOrCommand) {
        await ctx.reply(
          '🔒 Access is locked until TELEGRAM_FAMILY_CHAT_ID or TELEGRAM_ALLOWED_USER_IDS is set in .env. Send /whoami to see your IDs.',
        );
      } else if (isDirectOrCommand) {
        console.warn(
          `[Telegram] Ignored command from chatId=${ctx.chat?.id} (${ctx.chat?.type}), userId=${ctx.from?.id}. Configured familyChatId=${config.telegram.familyChatId ?? 'none'}, allowedUserIds=${config.telegram.allowedUserIds.join(',') || 'none'}.`,
        );
      }
      return;
    }
    recordTelegramUser(ctx);
    await next();
  });

  bot.command(['start', 'help'], async (ctx) => {
    const tg = getTelegramTranslations(resolveActiveLanguage(db, config));
    const name = resolveRecipientName(db, config);
    await ctx.reply(tg.help(name));
  });

  // Live screen preview right inside Telegram
  bot.command('screen', async (ctx) => {
    const vm = buildDashboardViewModel(db, config);
    const tg = getTelegramTranslations(vm.language);
    const png = renderEinkPng(vm, { width: 800, height: 480, avatarDir });
    const caption = tg.screenCaption(vm.recipientName, vm.humanDate, vm.timeString);
    await ctx.replyWithPhoto(new InputFile(png, 'dichtbij-screen.png'), { caption });
  });

  // Schedule a visit (automatically uses the Telegram sender's name & profile avatar)
  bot.command('visit', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const rawArgs = ctx.match?.trim() ?? '';
    const senderName = getSenderName(ctx);
    const parsed = parseVisitCommandArgs(rawArgs, today, senderName);

    if (!parsed) {
      await ctx.reply(tg.visitUsage);
      return;
    }

    const visitorAvatar = await fetchAndCacheTelegramAvatar(
      ctx,
      config.telegram.botToken,
      ctx.from?.id,
      avatarDir,
    );
    if (visitorAvatar) {
      recordTelegramUser(ctx, visitorAvatar);
    }

    const visit = db.addVisit({
      date: parsed.date,
      time: parsed.time,
      visitorName: parsed.visitorName,
      visitorAvatar,
      note: parsed.note,
      createdBy: senderName,
    });

    const dateLabel = formatHumanDate(visit.date, lang);
    await ctx.reply(tg.visitScheduled(dateLabel, visit.time, visit.visitorName, visit.note));
  });

  // 7-day visit calendar so family can make sure they have company
  bot.command('visits', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const endDate = addDaysToIsoDate(today, 6);
    const visits = db.listUpcomingVisits(today, endDate);

    const lines: string[] = [tg.visitsHeader, ''];

    for (let i = 0; i < 7; i++) {
      const iso = addDaysToIsoDate(today, i);
      const dayVisits = visits.filter((v) => v.date === iso);
      const dayTitle = `${formatWeekday(iso, lang)} ${formatShortDate(iso, lang)}`;
      if (dayVisits.length === 0) {
        lines.push(`⬜ ${dayTitle} — ${tg.visitsEmptyDay}`);
      } else {
        const list = dayVisits
          .map((v) => `${v.time} ${v.visitorName}${v.note ? ` (${v.note})` : ''}`)
          .join(', ');
        lines.push(`✅ ${dayTitle} — ${list}`);
      }
    }

    await ctx.reply(lines.join('\n'));
  });

  // Schedule a one-off or weekly repeating activity
  bot.command('activity', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const rawArgs = ctx.match?.trim() ?? '';
    const parsed = parseActivityCommandArgs(rawArgs, today);

    if (!parsed) {
      await ctx.reply(tg.activityUsage);
      return;
    }

    const activity = db.addActivity({
      title: parsed.title,
      date: parsed.date,
      repeatDays: parsed.repeatDays,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      createdBy: getSenderName(ctx),
    });

    const whenLabel = formatActivityScheduleLabel(activity, lang, 'human');
    await ctx.reply(
      tg.activitySaved(whenLabel, activity.startTime, activity.endTime, activity.title),
    );
  });

  // View & remove scheduled activities
  bot.command('activities', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const items = db.listActivities();
    if (items.length === 0) {
      await ctx.reply(tg.activitiesEmpty);
      return;
    }

    const lines: string[] = [tg.activitiesHeader, ''];
    const keyboard = new InlineKeyboard();

    for (const act of items.slice(0, 12)) {
      const when = formatActivityScheduleLabel(act, lang, 'short');
      lines.push(`• ${when} · ${act.startTime}–${act.endTime} — ${act.title}`);
      const label = `🗑 ${act.title.slice(0, 26)}${act.title.length > 26 ? '…' : ''}`;
      keyboard.text(label, `delact:${act.id}`).row();
    }

    await ctx.reply(lines.join('\n'), { reply_markup: keyboard });
  });

  // Shared menu photo OCR workflow (used for captioned photos, DMs, and /menu replies to photos)
  async function handleMenuPhoto(ctx: Context, photos: PhotoSize[]) {
    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const largest = photos[photos.length - 1];
    if (!largest) return;

    await ctx.reply(tg.menuPhotoReceived);

    try {
      const file = await ctx.api.getFile(largest.file_id);
      if (!file.file_path) {
        throw new Error('Could not resolve Telegram file path.');
      }

      const fileUrl = `https://api.telegram.org/file/bot${config.telegram.botToken}/${file.file_path}`;
      const response = await fetch(fileUrl);
      if (!response.ok) {
        throw new Error(`Failed to download Telegram photo (${response.status}).`);
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      const today = getZonedDateParts(new Date(), config.timezone).isoDate;
      const extracted = await ai.extractWeeklyMenu({
        imageBase64: buffer.toString('base64'),
        mimeType: 'image/jpeg',
        language: lang,
        referenceDate: today,
        defaultDinnerTime: resolveDefaultDinnerTime(db),
      });

      if (extracted.meals.length === 0) {
        await ctx.reply(tg.menuNoMealsFound);
        return;
      }

      const pending = db.createPendingApproval<PendingMenuPayload>(
        'menu',
        { meals: extracted.meals, notes: extracted.notes },
        getSenderName(ctx),
      );

      const summaryLines = extracted.meals
        .slice(0, 20)
        .map((m) => `• ${formatShortDate(m.date, lang)} ${m.time} — ${m.title}`);

      const keyboard = new InlineKeyboard()
        .text(tg.menuSaveBtn, `menu:ok:${pending.id}`)
        .text(tg.cancelBtn, `menu:no:${pending.id}`);

      const header = tg.menuFoundHeader(extracted.meals.length);

      await ctx.reply(
        [header, '', ...summaryLines, extracted.notes ? `\nℹ️ ${extracted.notes}` : ''].join('\n'),
        { reply_markup: keyboard },
      );
    } catch (err) {
      await ctx.reply(
        `⚠️ Menu scan failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
    }
  }

  // View saved meals — or scan a photo when replying `/menu` to a photo in the group
  bot.command('menu', async (ctx) => {
    const repliedPhotos = ctx.message?.reply_to_message?.photo;
    if (repliedPhotos && repliedPhotos.length > 0) {
      await handleMenuPhoto(ctx, repliedPhotos);
      return;
    }

    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const meals = db.listMealsRange(today, addDaysToIsoDate(today, 6));

    if (meals.length === 0) {
      await ctx.reply(tg.menuEmpty);
      return;
    }

    const grouped = new Map<string, typeof meals>();
    for (const m of meals) {
      const arr = grouped.get(m.date) ?? [];
      arr.push(m);
      grouped.set(m.date, arr);
    }

    const lines: string[] = [tg.menuSavedHeader, ''];
    for (const [date, items] of grouped) {
      lines.push(`📅 ${formatHumanDate(date, lang)}`);
      for (const item of items) {
        lines.push(`  • ${item.time} — ${item.title}`);
      }
    }
    await ctx.reply(lines.join('\n'));
  });

  // Clear active screen messages
  bot.command('clear', async (ctx) => {
    const tg = getTelegramTranslations(resolveActiveLanguage(db, config));
    const active = db.listActiveMessages(5);
    if (active.length === 0) {
      await ctx.reply(tg.clearEmpty);
      return;
    }

    const keyboard = new InlineKeyboard();
    for (const msg of active) {
      const snippet = msg.displayText.slice(0, 32) + (msg.displayText.length > 32 ? '…' : '');
      keyboard.text(`🗑 ${msg.senderName}: ${snippet}`, `delmsg:${msg.id}`).row();
    }
    keyboard.text(tg.clearAllBtn, 'delmsg:all');

    await ctx.reply(tg.clearPrompt, { reply_markup: keyboard });
  });

  // Helper to process an incoming family note through AI simplification + approval preview
  async function handleNoteDraft(ctx: Context, rawText: string) {
    const lang = resolveActiveLanguage(db, config);
    const tg = getTelegramTranslations(lang);
    const senderName = getSenderName(ctx);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;

    try {
      const recipientName = resolveRecipientName(db, config);
      const [simplified, senderAvatar] = await Promise.all([
        simplifyMessageResilient(ai, {
          rawText,
          senderName,
          recipientName,
          language: lang,
          todayIsoDate: today,
        }),
        fetchAndCacheTelegramAvatar(ctx, config.telegram.botToken, ctx.from?.id, avatarDir),
      ]);
      if (senderAvatar) {
        recordTelegramUser(ctx, senderAvatar);
      }

      const pending = db.createPendingApproval<PendingMessagePayload>(
        'message',
        {
          senderName,
          senderAvatar,
          rawText,
          simplifiedText: simplified.simplifiedText,
        },
        senderName,
      );

      const keyboard = new InlineKeyboard().text(tg.noteShowBtn, `msg:ok:${pending.id}`);
      if (!simplified.fallback) {
        keyboard.text(tg.noteOriginalBtn, `msg:raw:${pending.id}`);
      }
      keyboard.row().text(tg.cancelBtn, `msg:no:${pending.id}`);

      const previewLines = simplified.fallback
        ? [
            tg.noteFallbackNotice(recipientName),
            '',
            `“${simplified.simplifiedText}”`,
            `${senderName}`,
          ]
        : [
            tg.notePreviewHeader(recipientName),
            '',
            `“${simplified.simplifiedText}”`,
            `${senderName}`,
            '',
            `${tg.noteOriginalLabel} ${rawText}`,
          ];

      await ctx.reply(previewLines.join('\n'), { reply_markup: keyboard });
    } catch (err) {
      await ctx.reply(
        `⚠️ Could not prepare message: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
    }
  }

  bot.command('call', async (ctx) => {
    const tg = getTelegramTranslations(resolveActiveLanguage(db, config));
    const videoCall = resolveVideoCallSettings(db);
    const recipientName = resolveRecipientName(db, config);

    if (!videoCall.enabled) {
      await ctx.reply(tg.callDisabled);
      return;
    }

    const { isNight, nightRange } = isWithinNightHours(db, config);
    if (isNight) {
      await ctx.reply(tg.callNightBlocked(recipientName, nightRange));
      return;
    }

    const callerName = getSenderName(ctx);
    const callerAvatar = await fetchAndCacheTelegramAvatar(
      ctx,
      config.telegram.botToken,
      ctx.from?.id,
      avatarDir,
    );
    if (callerAvatar) {
      recordTelegramUser(ctx, callerAvatar);
    }

    const call = db.startActiveCall({
      publicBaseUrl: config.publicUrl,
      callerName,
      callerAvatar,
    });

    const hasFullUrl = call.roomUrl.startsWith('https://') || call.roomUrl.startsWith('http://');
    const keyboard = new InlineKeyboard();
    if (hasFullUrl) {
      keyboard.url(tg.callOpenBtn, call.roomUrl).row();
    }
    keyboard.text(tg.callEndBtn, 'call:end');

    const linkNote = hasFullUrl ? tg.callLinkNote : tg.callServerNote(call.roomUrl);

    await ctx.reply(tg.callRinging(recipientName, callerName, linkNote), {
      reply_markup: keyboard,
    });
  });

  bot.command('endcall', async (ctx) => {
    const tg = getTelegramTranslations(resolveActiveLanguage(db, config));
    const ended = db.endActiveCall();
    await ctx.reply(ended ? tg.callEnded : tg.callNoneActive);
  });

  bot.command('note', async (ctx) => {
    const rawText = ctx.match?.trim() ?? '';
    if (!rawText) {
      await ctx.reply('Usage: /note <your message for the screen>');
      return;
    }
    await handleNoteDraft(ctx, rawText);
  });

  // Menu photo OCR workflow:
  // - In private DMs: every photo is scanned as a menu.
  // - In a regular family group: only photos captioned with /menu are scanned (casual family photos are ignored).
  bot.on('message:photo', async (ctx) => {
    if (
      !shouldProcessMenuPhoto({
        chatType: ctx.chat.type,
        caption: ctx.message.caption,
        botUsername: ctx.me?.username,
      })
    ) {
      return;
    }

    await handleMenuPhoto(ctx, ctx.message.photo);
  });

  // In private DMs, plain text messages are automatically treated as note drafts
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();
    if (!text || text.startsWith('/')) return;
    if (ctx.chat.type === 'private') {
      await handleNoteDraft(ctx, text);
    }
  });

  // Inline button callback handler
  bot.on('callback_query:data', async (ctx) => {
    const data = ctx.callbackQuery.data;
    const tg = getTelegramTranslations(resolveActiveLanguage(db, config));
    const cb = tg.callbacks;

    if (data.startsWith('delact:')) {
      const id = Number(data.slice('delact:'.length));
      if (Number.isInteger(id)) {
        db.deleteActivity(id);
      }
      await ctx.answerCallbackQuery({ text: cb.removedToast });
      await ctx.editMessageText(cb.activityRemoved);
      return;
    }

    if (data.startsWith('delmsg:')) {
      const target = data.slice('delmsg:'.length);
      if (target === 'all') {
        db.deactivateAllMessages();
      } else {
        db.deactivateMessage(Number(target));
      }
      await ctx.answerCallbackQuery({ text: cb.removedToast });
      await ctx.editMessageText(cb.messageRemoved);
      return;
    }

    if (data.startsWith('msg:')) {
      const [, action, id] = data.split(':');
      const pending = db.getPendingApproval<PendingMessagePayload>(id);
      if (!pending || pending.status !== 'pending') {
        await ctx.answerCallbackQuery({ text: cb.alreadyHandledToast });
        return;
      }

      if (action === 'no') {
        db.updatePendingApprovalStatus(id, 'rejected');
        await ctx.answerCallbackQuery({ text: cb.cancelledToast });
        await ctx.editMessageText(cb.messageCancelled);
        return;
      }

      const displayText =
        action === 'raw' ? pending.payload.rawText : pending.payload.simplifiedText;
      db.addMessage({
        senderName: pending.payload.senderName,
        senderAvatar: pending.payload.senderAvatar ?? '',
        rawText: pending.payload.rawText,
        displayText,
      });
      db.updatePendingApprovalStatus(id, 'approved');
      await ctx.answerCallbackQuery({ text: cb.messageShownToast });
      await ctx.editMessageText(cb.messageShown(displayText, pending.payload.senderName));
      return;
    }

    if (data === 'call:end') {
      db.endActiveCall();
      await ctx.answerCallbackQuery({ text: cb.callEndedToast });
      await ctx.editMessageText(tg.callEnded);
      return;
    }

    if (data.startsWith('menu:')) {
      const [, action, id] = data.split(':');
      const pending = db.getPendingApproval<PendingMenuPayload>(id);
      if (!pending || pending.status !== 'pending') {
        await ctx.answerCallbackQuery({ text: cb.alreadyHandledToast });
        return;
      }

      if (action === 'no') {
        db.updatePendingApprovalStatus(id, 'rejected');
        await ctx.answerCallbackQuery({ text: cb.cancelledToast });
        await ctx.editMessageText(cb.menuCancelled);
        return;
      }

      const todayIso = getZonedDateParts(new Date(), config.timezone).isoDate;
      db.pruneOldMeals(addDaysToIsoDate(todayIso, -7));
      db.saveMealsBatch(
        pending.payload.meals.map((m) => ({
          date: m.date,
          mealType: m.mealType,
          time: m.time,
          title: m.title,
          description: m.description ?? '',
          source: 'menu_photo',
        })),
      );
      db.updatePendingApprovalStatus(id, 'approved');
      await ctx.answerCallbackQuery({ text: cb.menuSavedToast });
      await ctx.editMessageText(cb.menuSaved(pending.payload.meals.length));
    }
  });

  bot.catch((err) => {
    console.error('[Telegram] Bot error:', err.error);
  });

  return bot;
}
