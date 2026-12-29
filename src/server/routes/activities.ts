import { Router } from 'express';
import { z } from 'zod';
import type { ApiRouteContext } from './context.js';

const createActivitySchema = z
  .object({
    title: z.string().min(1).max(120),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    repeatDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    location: z.string().max(80).optional(),
    createdBy: z.string().max(80).optional(),
  })
  .refine((data) => Boolean(data.date) || (data.repeatDays && data.repeatDays.length > 0), {
    message: 'Provide either a date or at least one repeat day.',
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'endTime must be after startTime.',
  });

export function createActivitiesRouter(ctx: ApiRouteContext): Router {
  const { db, requireAdmin, requireDisplay } = ctx;
  const router = Router();

  router.get('/activities', requireDisplay, (_req, res) => {
    res.json({ activities: db.listActivities() });
  });

  router.post('/activities', requireAdmin, (req, res) => {
    const parsed = createActivitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const activity = db.addActivity(parsed.data);
    res.status(201).json({ activity });
  });

  router.put('/activities/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid activity id' });
      return;
    }
    const parsed = createActivitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const activity = db.updateActivity(id, parsed.data);
    if (!activity) {
      res.status(404).json({ error: 'Activity not found' });
      return;
    }
    res.json({ activity });
  });

  router.delete('/activities/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid activity id' });
      return;
    }
    res.json({ deleted: db.deleteActivity(id) });
  });

  return router;
}
