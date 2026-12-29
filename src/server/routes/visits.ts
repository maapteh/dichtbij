import { Router } from 'express';
import { z } from 'zod';
import { resolvePersonByName } from '../../bot/avatars.js';
import { addDaysToIsoDate, getZonedDateParts } from '../../i18n/index.js';
import type { ApiRouteContext } from './context.js';

const createVisitSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  visitorName: z.string().min(1).max(100),
  relationship: z.string().max(80).optional(),
  note: z.string().max(200).optional(),
  createdBy: z.string().max(80).optional(),
});

export function createVisitsRouter(ctx: ApiRouteContext): Router {
  const { db, config, avatarDir, requireAdmin, requireDisplay } = ctx;
  const router = Router();

  router.get('/visits', requireDisplay, (req, res) => {
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const from = typeof req.query.from === 'string' ? req.query.from : today;
    const to = typeof req.query.to === 'string' ? req.query.to : addDaysToIsoDate(today, 14);
    res.json({ visits: db.listUpcomingVisits(from, to) });
  });

  router.post('/visits', requireAdmin, (req, res) => {
    const parsed = createVisitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const resolved = resolvePersonByName(
      { name: parsed.data.visitorName, relationship: parsed.data.relationship },
      db.getTelegramAliases(),
      db.listTelegramUsers(),
      avatarDir,
    );
    const hasExplicitRel = Boolean(parsed.data.relationship?.trim());
    const visitorName =
      !hasExplicitRel && resolved.matchedAlias ? resolved.displayName : parsed.data.visitorName;
    const visit = db.addVisit({
      ...parsed.data,
      visitorName,
      visitorAvatar: resolved.avatarUrl,
    });
    res.status(201).json({ visit });
  });

  router.delete('/visits/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid visit id' });
      return;
    }
    res.json({ deleted: db.deleteVisit(id) });
  });

  return router;
}
