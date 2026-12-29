import { Router } from 'express';
import { z } from 'zod';
import { simplifyMessageResilient } from '../../ai/index.js';
import { resolvePersonByName } from '../../bot/avatars.js';
import { resolveActiveLanguage, resolveRecipientName } from '../../display/viewModel.js';
import { getZonedDateParts } from '../../i18n/index.js';
import type { ApiRouteContext } from './context.js';

const simplifySchema = z.object({
  senderName: z.string().min(1).max(80),
  rawText: z.string().min(1).max(1000),
});

const createMessageSchema = z.object({
  senderName: z.string().min(1).max(80),
  rawText: z.string().min(1).max(1000),
  displayText: z.string().min(1).max(400).optional(),
  simplify: z.boolean().optional().default(true),
  pinned: z.boolean().optional().default(false),
});

export function createMessagesRouter(ctx: ApiRouteContext): Router {
  const { db, config, ai, avatarDir, requireAdmin } = ctx;
  const router = Router();

  router.post('/messages/simplify', requireAdmin, async (req, res) => {
    const parsed = simplifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }

    try {
      const today = getZonedDateParts(new Date(), config.timezone).isoDate;
      const resolvedSender = resolvePersonByName(
        { name: parsed.data.senderName },
        db.getTelegramAliases(),
        db.listTelegramUsers(),
        avatarDir,
      );
      const result = await simplifyMessageResilient(ai, {
        rawText: parsed.data.rawText,
        senderName: resolvedSender.displayName,
        recipientName: resolveRecipientName(db, config),
        language: resolveActiveLanguage(db, config),
        todayIsoDate: today,
      });
      res.json(result);
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Simplification failed.' });
    }
  });

  router.post('/messages', requireAdmin, async (req, res) => {
    const parsed = createMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }

    try {
      const resolvedSender = resolvePersonByName(
        { name: parsed.data.senderName },
        db.getTelegramAliases(),
        db.listTelegramUsers(),
        avatarDir,
      );
      let displayText = parsed.data.displayText ?? parsed.data.rawText;
      let aiFallback = false;
      if (!parsed.data.displayText && parsed.data.simplify) {
        const today = getZonedDateParts(new Date(), config.timezone).isoDate;
        const simplified = await simplifyMessageResilient(ai, {
          rawText: parsed.data.rawText,
          senderName: resolvedSender.displayName,
          recipientName: resolveRecipientName(db, config),
          language: resolveActiveLanguage(db, config),
          todayIsoDate: today,
        });
        displayText = simplified.simplifiedText;
        aiFallback = Boolean(simplified.fallback);
      }

      const message = db.addMessage({
        senderName: resolvedSender.displayName,
        senderAvatar: resolvedSender.avatarUrl,
        rawText: parsed.data.rawText,
        displayText,
        pinned: parsed.data.pinned,
      });
      res.status(201).json({ message, ...(aiFallback ? { aiFallback: true } : {}) });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Failed to save message.' });
    }
  });

  router.delete('/messages/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid message id' });
      return;
    }
    res.json({ deleted: db.deactivateMessage(id) });
  });

  return router;
}
