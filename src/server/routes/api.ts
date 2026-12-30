import { Router } from 'express';
import type { AIProvider } from '../../ai/index.js';
import { resolveAvatarDir } from '../../bot/avatars.js';
import type { AppConfig } from '../../config.js';
import type { DichtbijDatabase } from '../../db/database.js';
import { createRequireActiveCall, createRequireAdmin, createRequireDisplay } from '../auth.js';
import type { AuthRateLimiter } from '../rateLimit.js';
import { createActivitiesRouter } from './activities.js';
import { createCallRouter } from './call.js';
import { createSsePool, type ApiRouteContext } from './context.js';
import { createDisplayRouter } from './display.js';
import { createMealsRouter } from './meals.js';
import { createMessagesRouter } from './messages.js';
import { createRemindersRouter } from './reminders.js';
import { createSettingsRouter } from './settings.js';
import { createVisitsRouter } from './visits.js';

export function createApiRouter(deps: {
  db: DichtbijDatabase;
  config: AppConfig;
  ai: AIProvider;
  authRateLimiter: AuthRateLimiter;
}): Router {
  const { db, config, ai, authRateLimiter } = deps;
  const ctx: ApiRouteContext = {
    db,
    config,
    ai,
    avatarDir: resolveAvatarDir(config.databasePath),
    ssePool: createSsePool(12),
    requireAdmin: createRequireAdmin({ config, authRateLimiter, json: true }),
    requireDisplay: createRequireDisplay({ config, authRateLimiter, json: true }),
    requireActiveCall: createRequireActiveCall({ db, authRateLimiter, json: true }),
  };

  const router = Router();
  router.use(createDisplayRouter(ctx));
  router.use(createMealsRouter(ctx));
  router.use(createVisitsRouter(ctx));
  router.use(createActivitiesRouter(ctx));
  router.use(createMessagesRouter(ctx));
  router.use(createRemindersRouter(ctx));
  router.use(createCallRouter(ctx));
  router.use(createSettingsRouter(ctx));
  return router;
}
