import { Router } from 'express';
import { z } from 'zod';
import { resolveAvatarForTelegramKey } from '../../bot/avatars.js';
import {
  resolveActiveLanguage,
  resolveDefaultDinnerTime,
  resolveDisplayTheme,
  resolveNightHours,
  resolveRecipientName,
  resolveRefreshIntervalSec,
  resolveVideoCallSettings,
} from '../../display/viewModel.js';
import type { ApiRouteContext } from './context.js';

const telegramAliasEntrySchema = z.object({
  telegramUser: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(80),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
});

const settingsSchema = z.object({
  recipientName: z.string().min(1).max(60).optional(),
  language: z.enum(['nl', 'en']).optional(),
  adminSkin: z.enum(['default', 'warm', 'calm']).optional(),
  displayTheme: z.enum(['auto', 'day', 'night', 'eink', 'eink-dark']).optional(),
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
      const avatar = resolveAvatarForTelegramKey(entry.telegramUser, telegramUsers, avatarDir);
      if (avatar) {
        aliasAvatars[entry.telegramUser] = avatar;
      }
    }
    const { nightStartHour, nightEndHour } = resolveNightHours(db, config);
    const videoCall = resolveVideoCallSettings(db);
    return {
      recipientName: resolveRecipientName(db, config),
      language: resolveActiveLanguage(db, config),
      adminSkin: (() => {
        const s = db.getSetting('adminSkin');
        return s === 'warm' || s === 'calm' ? s : 'default';
      })(),
      displayTheme: resolveDisplayTheme(db),
      refreshIntervalSec: resolveRefreshIntervalSec(db),
      nightStartHour,
      nightEndHour,
      defaultDinnerTime: resolveDefaultDinnerTime(db),
      videoCallEnabled: videoCall.enabled,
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
    if (parsed.data.telegramAliases !== undefined) {
      db.setTelegramAliases(parsed.data.telegramAliases);
    } else if (parsed.data.telegramUserAliases !== undefined) {
      db.setTelegramUserAliases(parsed.data.telegramUserAliases);
    }
    res.json(buildSettingsPayload());
  });

  return router;
}
