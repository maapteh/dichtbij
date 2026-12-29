import express, { Router } from 'express';
import { z } from 'zod';
import {
  DINNER_HIDE_AFTER_MINUTES,
  resolveActiveLanguage,
  resolveDefaultDinnerTime,
} from '../../display/viewModel.js';
import { addDaysToIsoDate, getZonedDateParts } from '../../i18n/index.js';
import type { ApiRouteContext } from './context.js';

const createMealSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional().default('dinner'),
  time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(200).optional(),
  source: z.string().max(40).optional(),
});

const batchMealsSchema = z.object({
  meals: z.array(createMealSchema).min(1).max(60),
});

const extractMenuSchema = z.object({
  imageBase64: z.string().min(10),
  mimeType: z
    .enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'])
    .default('image/jpeg'),
  referenceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  autoSave: z.boolean().optional().default(false),
});

export function createMealsRouter(ctx: ApiRouteContext): Router {
  const { db, config, ai, requireAdmin, requireDisplay } = ctx;
  const router = Router();

  // Meals (defaults to upcoming / future meals only — excludes already-eaten meals)
  router.get('/meals', requireDisplay, (req, res) => {
    const zoned = getZonedDateParts(new Date(), config.timezone);
    const today = zoned.isoDate;
    const nowMinutes = zoned.hour * 60 + zoned.minute;
    const hasCustomRange = typeof req.query.from === 'string' || typeof req.query.to === 'string';
    const from = typeof req.query.from === 'string' ? req.query.from : today;
    const to = typeof req.query.to === 'string' ? req.query.to : addDaysToIsoDate(today, 14);
    let meals = db.listMealsRange(from, to);

    if (!hasCustomRange) {
      const lastTodayMeal = meals.findLast((m) => m.date === today);
      meals = meals.filter((m) => {
        if (m.date > today) return true;
        if (m.date < today) return false;
        if (lastTodayMeal && m.id === lastTodayMeal.id) return true;
        const [h, min] = m.time.split(':').map(Number);
        const mealMinutes = (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(min) ? min : 0);
        return nowMinutes < mealMinutes + DINNER_HIDE_AFTER_MINUTES;
      });
    }

    res.json({ meals });
  });

  router.post('/meals', requireAdmin, (req, res) => {
    const parsed = createMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const defaultDinnerTime = resolveDefaultDinnerTime(db);
    db.pruneOldMeals(addDaysToIsoDate(today, -7));
    const meal = db.upsertMeal({
      ...parsed.data,
      time: parsed.data.time ?? defaultDinnerTime,
    });
    res.status(201).json({ meal });
  });

  router.post('/meals/batch', requireAdmin, (req, res) => {
    const parsed = batchMealsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const defaultDinnerTime = resolveDefaultDinnerTime(db);
    db.pruneOldMeals(addDaysToIsoDate(today, -7));
    const meals = db.saveMealsBatch(
      parsed.data.meals.map((m) => ({
        ...m,
        time: m.time ?? defaultDinnerTime,
        source: m.source ?? 'menu_photo',
      })),
    );
    res.status(201).json({ meals });
  });

  router.post(
    '/meals/extract-menu',
    requireAdmin,
    express.json({ limit: '15mb' }),
    async (req, res) => {
      const parsed = extractMenuSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: z.flattenError(parsed.error) });
        return;
      }

      try {
        const today = getZonedDateParts(new Date(), config.timezone).isoDate;
        const language = resolveActiveLanguage(db, config);
        const defaultDinnerTime = resolveDefaultDinnerTime(db);
        const result = await ai.extractWeeklyMenu({
          imageBase64: parsed.data.imageBase64,
          mimeType: parsed.data.mimeType,
          language,
          referenceDate: parsed.data.referenceDate ?? today,
          defaultDinnerTime,
        });

        if (parsed.data.autoSave && result.meals.length > 0) {
          db.saveMealsBatch(result.meals.map((m) => ({ ...m, source: 'menu_photo' })));
        }

        res.json(result);
      } catch (err) {
        res
          .status(500)
          .json({ error: err instanceof Error ? err.message : 'Menu extraction failed.' });
      }
    },
  );

  router.delete('/meals/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid meal id' });
      return;
    }
    res.json({ deleted: db.deleteMeal(id) });
  });

  return router;
}
