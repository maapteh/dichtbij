import { Bot, InlineKeyboard, InputFile, type Context } from 'grammy';
import type { BotCommand, PhotoSize } from 'grammy/types';
import { simplifyMessageResilient, type AIProvider, type ExtractedMeal } from '../ai/index.js';
import type { AppConfig, SupportedLanguage } from '../config.js';
import type { MamaDatabase } from '../db/database.js';
import { renderEinkPng } from '../display/einkPng.js';
import {
  buildDashboardViewModel,
  resolveActiveLanguage,
  resolveRecipientName,
} from '../display/viewModel.js';
import {
  addDaysToIsoDate,
  formatHumanDate,
  formatShortDate,
  formatWeekday,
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
  if (language === 'nl') {
    return [
      { command: 'note', description: 'Schrijf een rustig bericht voor het scherm' },
      { command: 'visit', description: 'Plan je bezoek (bijv. morgen 15:00 Koffie)' },
      { command: 'visits', description: 'Bekijk het 7-dagen bezoekoverzicht' },
      {
        command: 'activity',
        description: 'Plan een activiteit (bijv. elke wo 10:00-11:00 Zingen)',
      },
      { command: 'activities', description: 'Bekijk en beheer geplande activiteiten' },
      { command: 'menu', description: 'Bekijk weekmenu (of scan foto met /menu)' },
      { command: 'screen', description: 'Bekijk wat er nu op het scherm staat' },
      { command: 'clear', description: 'Verwijder actieve berichten van het scherm' },
      { command: 'whoami', description: 'Toon gebruikers- en groeps-ID voor installatie' },
      { command: 'help', description: 'Uitleg en overzicht van commando’s' },
    ];
  }

  return [
    { command: 'note', description: 'Write a calm note for the screen' },
    { command: 'visit', description: 'Schedule your visit (e.g. tomorrow 15:00 Coffee)' },
    { command: 'visits', description: 'View the 7-day visit schedule' },
    { command: 'activity', description: 'Add an activity (e.g. every wed 10:00-11:00 Singing)' },
    { command: 'activities', description: 'View and remove scheduled activities' },
    { command: 'menu', description: 'View weekly menu (or scan a photo with /menu)' },
    { command: 'screen', description: 'Preview what is currently on the screen' },
    { command: 'clear', description: 'Remove active notes from the screen' },
    { command: 'whoami', description: 'Show your User ID and Group Chat ID' },
    { command: 'help', description: 'Show help and available commands' },
  ];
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
  db: MamaDatabase,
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
  const shortDays =
    lang === 'nl'
      ? ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  if (activity.repeatDays.length === 7) {
    return lang === 'nl' ? 'Elke dag' : 'Every day';
  }
  if (activity.repeatDays.length > 0) {
    const prefix = lang === 'nl' ? 'Elke' : 'Every';
    return `${prefix} ${activity.repeatDays.map((d) => shortDays[d]).join(', ')}`;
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
  db: MamaDatabase;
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
    const lang = resolveActiveLanguage(db, config);
    const name = resolveRecipientName(db, config);
    if (lang === 'nl') {
      await ctx.reply(
        [
          `💛 Welkom bij het familie-dashboard voor ${name}!`,
          '',
          'Wat je hier kunt doen:',
          '• /note <bericht> — Schrijf een bericht (AI maakt het rustig en eenvoudig voor het scherm)',
          '• Stuur een foto met bijschrift /menu (of reageer met /menu op een foto) — AI leest het weekmenu uit',
          '• /visit <dag> <tijd> [notitie] — Plan je bezoek (bijv. /visit morgen 15:00 Koffie drinken)',
          '• /visits — Bekijk het bezoekoverzicht voor de komende 7 dagen (en zie welke dagen nog leeg zijn)',
          '• /activity <dag|elke dagen> <start>-<eind> <titel> — Voeg activiteit toe (bijv. /activity elke wo 10:00-11:00 Zingen)',
          '• /activities — Bekijk of verwijder activiteiten',
          '• /menu — Bekijk de opgeslagen maaltijden',
          '• /screen — Bekijk een live afbeelding van wat er nu op het scherm staat',
          '• /clear — Verwijder actieve berichten van het scherm',
        ].join('\n'),
      );
    } else {
      await ctx.reply(
        [
          `💛 Welcome to the family dashboard for ${name}!`,
          '',
          'What you can do here:',
          '• /note <message> — Write a note (AI simplifies it calmly for the display)',
          '• Send a photo with caption /menu (or reply /menu to a photo) — AI extracts each day’s meals for approval',
          '• /visit <day> <time> [note] — Schedule your visit (e.g. /visit tomorrow 15:00 Bringing strawberries)',
          '• /visits — See the 7-day visit overview (including days without a visitor yet)',
          '• /activity <day|every days> <start>-<end> <title> — Add an activity (e.g. /activity every wed 10:00-11:00 Singing)',
          '• /activities — View or remove activities',
          '• /menu — View saved upcoming meals',
          '• /screen — See a live snapshot of what is currently on the screen',
          '• /clear — Remove active notes from the screen',
        ].join('\n'),
      );
    }
  });

  // Live screen preview right inside Telegram
  bot.command('screen', async (ctx) => {
    const vm = buildDashboardViewModel(db, config);
    const png = renderEinkPng(vm, { width: 800, height: 480, avatarDir });
    const caption =
      vm.language === 'nl'
        ? `📺 Huidig scherm van ${vm.recipientName} (${vm.humanDate}, ${vm.timeString})`
        : `📺 Current screen for ${vm.recipientName} (${vm.humanDate}, ${vm.timeString})`;
    await ctx.replyWithPhoto(new InputFile(png, 'dichtbij-screen.png'), { caption });
  });

  // Schedule a visit (automatically uses the Telegram sender's name & profile avatar)
  bot.command('visit', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const rawArgs = ctx.match?.trim() ?? '';
    const senderName = getSenderName(ctx);
    const parsed = parseVisitCommandArgs(rawArgs, today, senderName);

    if (!parsed) {
      const usage =
        lang === 'nl'
          ? 'Gebruik: /visit <dag> <tijd> [notitie]\nVoorbeeld: /visit morgen 15:00 Koffie drinken'
          : 'Usage: /visit <day> <time> [note]\nExample: /visit tomorrow 15:00 Coffee together';
      await ctx.reply(usage);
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
    const reply =
      lang === 'nl'
        ? `✅ Bezoek gepland!\n📅 ${dateLabel} om ${visit.time}\n👤 ${visit.visitorName}${visit.note ? `\n📝 ${visit.note}` : ''}`
        : `✅ Visit scheduled!\n📅 ${dateLabel} at ${visit.time}\n👤 ${visit.visitorName}${visit.note ? `\n📝 ${visit.note}` : ''}`;
    await ctx.reply(reply);
  });

  // 7-day visit calendar so family can make sure they have company
  bot.command('visits', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const endDate = addDaysToIsoDate(today, 6);
    const visits = db.listUpcomingVisits(today, endDate);

    const lines: string[] = [
      lang === 'nl' ? '📅 Bezoek komende 7 dagen:' : '📅 Visits for the next 7 days:',
      '',
    ];

    for (let i = 0; i < 7; i++) {
      const iso = addDaysToIsoDate(today, i);
      const dayVisits = visits.filter((v) => v.date === iso);
      const dayTitle = `${formatWeekday(iso, lang)} ${formatShortDate(iso, lang)}`;
      if (dayVisits.length === 0) {
        const emptyLabel = lang === 'nl' ? 'nog geen bezoek' : 'no visitor planned yet';
        lines.push(`⬜ ${dayTitle} — ${emptyLabel}`);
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
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const rawArgs = ctx.match?.trim() ?? '';
    const parsed = parseActivityCommandArgs(rawArgs, today);

    if (!parsed) {
      const usage =
        lang === 'nl'
          ? [
              'Gebruik: /activity <dag of elke dag(en)> <start>-<eind> <titel>',
              'Voorbeelden:',
              '• /activity morgen 10:30-11:30 Fysiotherapie',
              '• /activity elke wo 10:00-11:00 Samen zingen',
              '• /activity elke ma,wo,vr 10:30-11:15 Bewegen',
            ].join('\n')
          : [
              'Usage: /activity <day or every day(s)> <start>-<end> <title>',
              'Examples:',
              '• /activity tomorrow 10:30-11:30 Physio',
              '• /activity every wed 10:00-11:00 Singing together',
              '• /activity every mon,wed,fri 10:30-11:15 Gentle exercise',
            ].join('\n');
      await ctx.reply(usage);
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

    const reply =
      lang === 'nl'
        ? `✅ Activiteit opgeslagen!\n🗓 ${whenLabel} · ${activity.startTime}–${activity.endTime}\n🎯 ${activity.title}`
        : `✅ Activity saved!\n🗓 ${whenLabel} · ${activity.startTime}–${activity.endTime}\n🎯 ${activity.title}`;
    await ctx.reply(reply);
  });

  // View & remove scheduled activities
  bot.command('activities', async (ctx) => {
    const lang = resolveActiveLanguage(db, config);
    const items = db.listActivities();
    if (items.length === 0) {
      await ctx.reply(
        lang === 'nl'
          ? 'Er zijn nog geen activiteiten gepland. Gebruik /activity elke wo 10:00-11:00 Samen zingen'
          : 'No activities planned yet. Use /activity every wed 10:00-11:00 Singing together',
      );
      return;
    }

    const lines: string[] = [
      lang === 'nl' ? '🎯 Geplande activiteiten:' : '🎯 Scheduled activities:',
      '',
    ];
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
    const largest = photos[photos.length - 1];
    if (!largest) return;

    await ctx.reply(
      lang === 'nl'
        ? '📸 Foto ontvangen! Ik lees het weekmenu uit...'
        : '📸 Photo received! Reading the weekly menu...',
    );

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
      });

      if (extracted.meals.length === 0) {
        await ctx.reply(
          lang === 'nl'
            ? 'Ik kon helaas geen maaltijden uit deze foto lezen. Probeer een scherpere foto met goed licht.'
            : 'I could not read any meals from this photo. Try a clearer photo with good lighting.',
        );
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
        .text(lang === 'nl' ? '✅ Menu opslaan' : '✅ Save weekly menu', `menu:ok:${pending.id}`)
        .text(lang === 'nl' ? '❌ Annuleren' : '❌ Cancel', `menu:no:${pending.id}`);

      const header =
        lang === 'nl'
          ? `🍽 ${extracted.meals.length} maaltijden gevonden:`
          : `🍽 Found ${extracted.meals.length} meals:`;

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
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const meals = db.listMealsRange(today, addDaysToIsoDate(today, 6));

    if (meals.length === 0) {
      await ctx.reply(
        lang === 'nl'
          ? 'Er zijn nog geen maaltijden opgeslagen voor deze week. Stuur een foto van het weekmenu met bijschrift /menu (of reageer met /menu op een foto)!'
          : 'No meals saved for this week yet. Send a photo of the weekly menu with caption /menu (or reply /menu to a photo)!',
      );
      return;
    }

    const grouped = new Map<string, typeof meals>();
    for (const m of meals) {
      const arr = grouped.get(m.date) ?? [];
      arr.push(m);
      grouped.set(m.date, arr);
    }

    const lines: string[] = [lang === 'nl' ? '🍽 Opgeslagen menu:' : '🍽 Saved menu:', ''];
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
    const lang = resolveActiveLanguage(db, config);
    const active = db.listActiveMessages(5);
    if (active.length === 0) {
      await ctx.reply(
        lang === 'nl'
          ? 'Er staan momenteel geen actieve berichten op het scherm.'
          : 'There are no active messages on screen.',
      );
      return;
    }

    const keyboard = new InlineKeyboard();
    for (const msg of active) {
      const snippet = msg.displayText.slice(0, 32) + (msg.displayText.length > 32 ? '…' : '');
      keyboard.text(`🗑 ${msg.senderName}: ${snippet}`, `delmsg:${msg.id}`).row();
    }
    keyboard.text(lang === 'nl' ? '🗑 Alles wissen' : '🗑 Clear all', 'delmsg:all');

    await ctx.reply(
      lang === 'nl'
        ? 'Welk bericht wil je van het scherm halen?'
        : 'Which message would you like to remove from the screen?',
      { reply_markup: keyboard },
    );
  });

  // Helper to process an incoming family note through AI simplification + approval preview
  async function handleNoteDraft(ctx: Context, rawText: string) {
    const lang = resolveActiveLanguage(db, config);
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

      const keyboard = new InlineKeyboard().text(
        lang === 'nl' ? '✅ Zet op scherm' : '✅ Show on screen',
        `msg:ok:${pending.id}`,
      );
      if (!simplified.fallback) {
        keyboard.text(
          lang === 'nl' ? '📝 Originele tekst' : '📝 Use original',
          `msg:raw:${pending.id}`,
        );
      }
      keyboard.row().text(lang === 'nl' ? '❌ Annuleren' : '❌ Cancel', `msg:no:${pending.id}`);

      let previewLines: string[];
      if (simplified.fallback) {
        const notice =
          lang === 'nl'
            ? `ℹ️ AI is even niet bereikbaar. Wil je je originele bericht op het scherm van ${recipientName} zetten?`
            : `ℹ️ AI is temporarily unavailable. Would you like to show your original message on ${recipientName}'s screen?`;
        previewLines = [notice, '', `“${simplified.simplifiedText}”`, `${senderName}`];
      } else if (lang === 'nl') {
        previewLines = [
          `✨ Voorstel voor het scherm van ${recipientName}:`,
          '',
          `“${simplified.simplifiedText}”`,
          `${senderName}`,
          '',
          `Origineel: ${rawText}`,
        ];
      } else {
        previewLines = [
          `✨ Preview for ${recipientName}'s screen:`,
          '',
          `“${simplified.simplifiedText}”`,
          `${senderName}`,
          '',
          `Original: ${rawText}`,
        ];
      }

      await ctx.reply(previewLines.join('\n'), { reply_markup: keyboard });
    } catch (err) {
      await ctx.reply(
        `⚠️ Could not prepare message: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
    }
  }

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
    const lang = resolveActiveLanguage(db, config);

    if (data.startsWith('delact:')) {
      const id = Number(data.slice('delact:'.length));
      if (Number.isInteger(id)) {
        db.deleteActivity(id);
      }
      await ctx.answerCallbackQuery({ text: lang === 'nl' ? 'Verwijderd!' : 'Removed!' });
      await ctx.editMessageText(
        lang === 'nl' ? '✅ Activiteit verwijderd.' : '✅ Activity removed.',
      );
      return;
    }

    if (data.startsWith('delmsg:')) {
      const target = data.slice('delmsg:'.length);
      if (target === 'all') {
        db.deactivateAllMessages();
      } else {
        db.deactivateMessage(Number(target));
      }
      await ctx.answerCallbackQuery({ text: lang === 'nl' ? 'Verwijderd!' : 'Removed!' });
      await ctx.editMessageText(
        lang === 'nl' ? '✅ Bericht verwijderd van het scherm.' : '✅ Message removed from screen.',
      );
      return;
    }

    if (data.startsWith('msg:')) {
      const [, action, id] = data.split(':');
      const pending = db.getPendingApproval<PendingMessagePayload>(id);
      if (!pending || pending.status !== 'pending') {
        await ctx.answerCallbackQuery({ text: 'Already handled.' });
        return;
      }

      if (action === 'no') {
        db.updatePendingApprovalStatus(id, 'rejected');
        await ctx.answerCallbackQuery({ text: 'Cancelled' });
        await ctx.editMessageText(
          lang === 'nl' ? '❌ Bericht geannuleerd.' : '❌ Message cancelled.',
        );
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
      await ctx.answerCallbackQuery({
        text: lang === 'nl' ? 'Staat op het scherm!' : 'Now on screen!',
      });
      await ctx.editMessageText(
        lang === 'nl'
          ? `✅ Staat nu op het scherm:\n\n“${displayText}”\n${pending.payload.senderName}`
          : `✅ Now showing on screen:\n\n“${displayText}”\n${pending.payload.senderName}`,
      );
      return;
    }

    if (data.startsWith('menu:')) {
      const [, action, id] = data.split(':');
      const pending = db.getPendingApproval<PendingMenuPayload>(id);
      if (!pending || pending.status !== 'pending') {
        await ctx.answerCallbackQuery({ text: 'Already handled.' });
        return;
      }

      if (action === 'no') {
        db.updatePendingApprovalStatus(id, 'rejected');
        await ctx.answerCallbackQuery({ text: 'Cancelled' });
        await ctx.editMessageText(
          lang === 'nl' ? '❌ Menu niet opgeslagen.' : '❌ Menu cancelled.',
        );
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
      await ctx.answerCallbackQuery({ text: lang === 'nl' ? 'Menu opgeslagen!' : 'Menu saved!' });
      await ctx.editMessageText(
        lang === 'nl'
          ? `✅ ${pending.payload.meals.length} maaltijden opgeslagen! Vandaag wordt automatisch op het scherm getoond.`
          : `✅ Saved ${pending.payload.meals.length} meals! Today's meals now appear automatically on screen.`,
      );
    }
  });

  bot.catch((err) => {
    console.error('[Telegram] Bot error:', err.error);
  });

  return bot;
}
