import express, { Router } from 'express';
import { z } from 'zod';
import {
  deleteCustomAvatarFile,
  extractAvatarFilename,
  MAX_CUSTOM_AVATAR_BYTES,
  resolveAvatarForEntry,
  saveCustomAvatar,
} from '../../bot/avatars.js';
import {
  CALL_CAPTION_LANGUAGES,
  DISPLAY_TEXT_SIZES,
  REMINDERS_MODES,
  resolveActiveLanguage,
  resolveDefaultDinnerTime,
  resolveDisplayTextSize,
  resolveDisplayTheme,
  resolveNightCardSettings,
  resolveNightHours,
  resolveRecipientName,
  resolveRefreshIntervalSec,
  resolveRemindersMode,
  resolveVideoCallSettings,
} from '../../display/viewModel.js';
import type { ApiRouteContext } from './context.js';

const telegramAliasEntrySchema = z.object({
  telegramUser: z.string().trim().max(80).optional().default(''),
  displayName: z.string().trim().min(1).max(80),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  customAvatar: z
    .string()
    .trim()
    .max(120)
    .refine((val) => val === '' || extractAvatarFilename(val) !== null, {
      message: 'Invalid avatar URL.',
    })
    .optional()
    .default(''),
});

const uploadAvatarSchema = z.object({
  imageBase64: z.string().min(16).max(2_000_000),
});

const settingsSchema = z.object({
  recipientName: z.string().min(1).max(60).optional(),
  language: z.enum(['nl', 'en']).optional(),
  adminSkin: z.enum(['default', 'warm', 'calm']).optional(),
  displayTheme: z.enum(['auto', 'day', 'night', 'eink', 'eink-dark']).optional(),
  displayTextSize: z.enum(DISPLAY_TEXT_SIZES).optional(),
  refreshIntervalSec: z
    .number()
    .int()
    .refine((v) => v === 0 || (v >= 15 && v <= 3600), {
      message: 'Refresh interval must be 0 (live push) or between 15 and 3600 seconds.',
    })
    .optional(),
  nightStartHour: z.number().int().min(0).max(23).optional(),
  nightEndHour: z.number().int().min(0).max(23).optional(),
  defaultDinnerTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  videoCallEnabled: z.boolean().optional(),
  callCaptionLanguage: z.enum(CALL_CAPTION_LANGUAGES).optional(),
  remindersMode: z.enum(REMINDERS_MODES).optional(),
  nightCardEnabled: z.boolean().optional(),
  nightCardTitle: z.string().trim().min(1).max(120).optional(),
  nightCardDescription: z.string().trim().max(200).optional(),
  telegramAliases: z.array(telegramAliasEntrySchema).max(100).optional(),
  telegramUserAliases: z
    .record(z.string().trim().min(1).max(80), z.string().trim().min(1).max(80))
    .refine((obj) => Object.keys(obj).length <= 100, {
      message: 'At most 100 Telegram user aliases are allowed.',
    })
    .optional(),
});

export function createSettingsRouter(ctx: ApiRouteContext): Router {
  const { db, config, avatarDir, requireAdmin } = ctx;
  const router = Router();

  const buildSettingsPayload = () => {
    const telegramAliases = db.getTelegramAliases();
    const telegramUserAliases = db.getTelegramUserAliases();
    const telegramUsers = db.listTelegramUsers();
    const aliasAvatars: Record<string, string> = {};
    for (const entry of telegramAliases) {
      const avatar = resolveAvatarForEntry(entry, telegramUsers, avatarDir);
      if (avatar) {
        const key = entry.telegramUser || entry.displayName;
        aliasAvatars[key] = avatar;
      }
    }
    const { nightStartHour, nightEndHour } = resolveNightHours(db, config);
    const activeLang = resolveActiveLanguage(db, config);
    const videoCall = resolveVideoCallSettings(db);
    const nightCard = resolveNightCardSettings(db, activeLang);
    return {
      recipientName: resolveRecipientName(db, config),
      language: activeLang,
      adminSkin: (() => {
        const s = db.getSetting('adminSkin');
        return s === 'warm' || s === 'calm' ? s : 'default';
      })(),
      displayTheme: resolveDisplayTheme(db),
      displayTextSize: resolveDisplayTextSize(db),
      refreshIntervalSec: resolveRefreshIntervalSec(db),
      nightStartHour,
      nightEndHour,
      defaultDinnerTime: resolveDefaultDinnerTime(db),
      videoCallEnabled: videoCall.enabled,
      callCaptionLanguage: videoCall.captionLanguage,
      remindersMode: resolveRemindersMode(db),
      nightCardEnabled: nightCard.enabled,
      nightCardTitle: nightCard.title,
      nightCardDescription: nightCard.description,
      telegramAliases,
      telegramUserAliases,
      aliasAvatars,
      telegramUsers,
    };
  };

  router.get('/settings', requireAdmin, (_req, res) => {
    res.json(buildSettingsPayload());
  });

  router.put('/settings', requireAdmin, (req, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    if (parsed.data.recipientName) {
      db.setSetting('recipientName', parsed.data.recipientName);
    }
    if (parsed.data.language) {
      db.setSetting('language', parsed.data.language);
    }
    if (parsed.data.adminSkin) {
      db.setSetting('adminSkin', parsed.data.adminSkin);
    }
    if (parsed.data.displayTheme) {
      db.setSetting('displayTheme', parsed.data.displayTheme);
    }
    if (parsed.data.displayTextSize) {
      db.setSetting('displayTextSize', parsed.data.displayTextSize);
    }
    if (parsed.data.refreshIntervalSec !== undefined) {
      db.setSetting('refreshIntervalSec', String(parsed.data.refreshIntervalSec));
    }
    if (parsed.data.nightStartHour !== undefined) {
      db.setSetting('nightStartHour', String(parsed.data.nightStartHour));
    }
    if (parsed.data.nightEndHour !== undefined) {
      db.setSetting('nightEndHour', String(parsed.data.nightEndHour));
    }
    if (parsed.data.defaultDinnerTime !== undefined) {
      db.setSetting('defaultDinnerTime', parsed.data.defaultDinnerTime);
    }
    if (parsed.data.videoCallEnabled !== undefined) {
      db.setSetting('videoCallEnabled', parsed.data.videoCallEnabled ? 'true' : 'false');
      if (!parsed.data.videoCallEnabled) {
        db.endActiveCall();
      }
    }
    if (parsed.data.callCaptionLanguage !== undefined) {
      db.setSetting('callCaptionLanguage', parsed.data.callCaptionLanguage);
    }
    if (parsed.data.remindersMode !== undefined) {
      db.setSetting('remindersMode', parsed.data.remindersMode);
    }
    if (parsed.data.nightCardEnabled !== undefined) {
      db.setSetting('nightCardEnabled', parsed.data.nightCardEnabled ? 'true' : 'false');
    }
    if (parsed.data.nightCardTitle !== undefined) {
      db.setSetting('nightCardTitle', parsed.data.nightCardTitle);
    }
    if (parsed.data.nightCardDescription !== undefined) {
      db.setSetting('nightCardDescription', parsed.data.nightCardDescription);
    }
    if (parsed.data.telegramAliases !== undefined) {
      const previous = db.getTelegramAliases();
      const saved = db.setTelegramAliases(parsed.data.telegramAliases);
      const activeCustom = new Set(saved.map((e) => e.customAvatar).filter(Boolean));
      for (const old of previous) {
        if (old.customAvatar && !activeCustom.has(old.customAvatar)) {
          deleteCustomAvatarFile(avatarDir, old.customAvatar);
        }
      }
    } else if (parsed.data.telegramUserAliases !== undefined) {
      db.setTelegramUserAliases(parsed.data.telegramUserAliases);
    }
    res.json(buildSettingsPayload());
  });

  // Upload a custom local avatar photo (admin-only, validated magic bytes, <= 1 MB decoded)
  router.post('/avatars', requireAdmin, express.json({ limit: '2mb' }), (req, res) => {
    const parsed = uploadAvatarSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const cleanBase64 = parsed.data.imageBase64.replace(/^data:image\/[a-z+.-]+;base64,/i, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_CUSTOM_AVATAR_BYTES) {
      res.status(400).json({ error: 'Avatar image must be between 1 byte and 1 MB.' });
      return;
    }
    const avatarUrl = saveCustomAvatar(avatarDir, buffer);
    if (!avatarUrl) {
      res.status(400).json({ error: 'Unsupported image format. Please use JPG, PNG, or WebP.' });
      return;
    }
    res.status(201).json({ avatarUrl });
  });

  return router;
}
