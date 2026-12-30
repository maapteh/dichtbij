import { Router } from 'express';
import { z } from 'zod';
import { resolveRemindersMode } from '../../display/viewModel.js';
import { getZonedDateParts } from '../../i18n/index.js';
import type { ApiRouteContext } from './context.js';

const createReminderSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    repeatDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  })
  .refine((data) => Boolean(data.date) || (data.repeatDays && data.repeatDays.length > 0), {
    message: 'Provide either a date or at least one repeat day.',
  });

/**
 * Opt-in Beta daily reminders (off by default — configured in /admin → Reminders).
 * One-off reminders automatically prune once their date is in the past.
 */
export function createRemindersRouter(ctx: ApiRouteContext): Router {
  const { db, config, requireAdmin, requireDisplay } = ctx;
  const router = Router();

  router.get('/reminders', requireDisplay, (_req, res) => {
    const todayIso = getZonedDateParts(new Date(), config.timezone).isoDate;
    const reminders = db
      .listReminders()
      .filter((rem) => rem.repeatDays.length > 0 || !rem.date || rem.date >= todayIso);
    res.json({
      reminders,
      mode: resolveRemindersMode(db),
    });
  });

  router.post('/reminders', requireAdmin, (req, res) => {
    const parsed = createReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    db.prunePastReminders();
    const reminder = db.addReminder(parsed.data);
    res.status(201).json({ reminder });
  });

  router.put('/reminders/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid reminder id' });
      return;
    }
    const parsed = createReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const reminder = db.updateReminder(id, parsed.data);
    if (!reminder) {
      res.status(404).json({ error: 'Reminder not found' });
      return;
    }
    res.json({ reminder });
  });

  // Allows the tablet display (when remindersMode === 'checkable') to toggle today's strikethrough state
  router.post('/reminders/:id/toggle', requireDisplay, (req, res) => {
    if (resolveRemindersMode(db) !== 'checkable') {
      res.status(403).json({ error: 'Checking off reminders is disabled.' });
      return;
    }
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid reminder id' });
      return;
    }
    const todayIso = getZonedDateParts(new Date(), config.timezone).isoDate;
    const reminder = db.toggleReminderCompleted(id, todayIso);
    if (!reminder) {
      res.status(404).json({ error: 'Reminder not found' });
      return;
    }
    res.json({ reminder, isCompleted: reminder.completedDate === todayIso });
  });

  router.delete('/reminders/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid reminder id' });
      return;
    }
    res.json({ deleted: db.deleteReminder(id) });
  });

  return router;
}
