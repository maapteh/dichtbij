import { createAIProvider } from './ai/index.js';
import {
  createTelegramBot,
  syncTelegramBotCommands,
  syncTelegramFamilyUsers,
} from './bot/telegram.js';
import { loadConfig } from './config.js';
import { DichtbijDatabase } from './db/database.js';
import { seedDemoData } from './db/seed.js';
import { resolveActiveLanguage } from './display/viewModel.js';
import { createServerApp } from './server/app.js';

async function main() {
  const config = loadConfig();
  const db = new DichtbijDatabase(config.databasePath, config.timezone);

  if (config.seedDemoData && db.isEmpty()) {
    seedDemoData(db, {
      language: config.displayLanguage,
      timezone: config.timezone,
    });
    console.log('[Dichtbij] Seeded initial demo schedule (disable with SEED_DEMO_DATA=false).');
  }

  // Prune stale meals (> 7 days) and past one-off reminders on startup + hourly
  const runScheduledCleanup = () => {
    try {
      const prunedMeals = db.pruneOldMeals();
      if (prunedMeals > 0) {
        console.log(`[Dichtbij] Pruned ${prunedMeals} stale meal(s) older than 7 days.`);
      }
      const prunedReminders = db.prunePastReminders();
      if (prunedReminders > 0) {
        console.log(`[Dichtbij] Pruned ${prunedReminders} past one-off reminder(s).`);
      }
    } catch (err) {
      console.warn(
        '[Dichtbij] Scheduled cleanup failed:',
        err instanceof Error ? err.message : err,
      );
    }
  };
  runScheduledCleanup();
  const cleanupTimer = setInterval(runScheduledCleanup, 60 * 60 * 1000);
  cleanupTimer.unref();

  const ai = createAIProvider(config);
  const bot = createTelegramBot({ db, config, ai });
  const app = createServerApp({
    db,
    config,
    ai,
    telegramEnabled: Boolean(bot),
  });

  const server = app.listen(config.port, config.host, () => {
    console.log(`[Dichtbij] Dashboard running at http://localhost:${config.port}`);
    console.log(`[Dichtbij] Family / Test Panel:  http://localhost:${config.port}/admin`);
    console.log(
      `[Dichtbij] E-Ink PNG endpoint:   http://localhost:${config.port}/api/display/eink.png`,
    );
    console.log(`[Dichtbij] AI provider:          ${ai.name}`);
  });

  let stopping = false;

  if (bot) {
    const startBot = async (attempt = 1): Promise<void> => {
      if (stopping) return;
      try {
        await bot.start({
          onStart: async (botInfo) => {
            console.log(`[Telegram] Connected as @${botInfo.username}`);
            const { familyChatId, allowedUserIds } = config.telegram;
            if (familyChatId === null && allowedUserIds.length === 0) {
              console.log(
                '[Telegram] Access is currently locked. Send /whoami to your bot (or in your family group) to get IDs for .env.',
              );
            } else {
              console.log(
                `[Telegram] Access: familyChatId=${familyChatId ?? 'none'}, allowedUserIds=${allowedUserIds.length > 0 ? allowedUserIds.join(',') : 'none'}`,
              );
            }
            try {
              await syncTelegramBotCommands(bot, resolveActiveLanguage(db, config));
            } catch (err) {
              console.warn(
                '[Telegram] Could not register command menu:',
                err instanceof Error ? err.message : err,
              );
            }
            void syncTelegramFamilyUsers(bot, db, config);
          },
        });
      } catch (err) {
        if (stopping) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('409') && attempt <= 5) {
          console.warn(
            `[Telegram] Polling conflict on restart (attempt ${attempt}/5), retrying in 2s...`,
          );
          setTimeout(() => {
            void startBot(attempt + 1);
          }, 2000);
          return;
        }
        console.error('[Telegram] Bot polling stopped with error:', msg);
      }
    };

    void startBot();
  } else {
    console.log('[Telegram] Not configured (set TELEGRAM_BOT_TOKEN in .env to enable).');
  }

  const shutdown = async () => {
    stopping = true;
    clearInterval(cleanupTimer);
    console.log('\n[Dichtbij] Shutting down...');
    if (bot) {
      await bot.stop();
    }
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[Dichtbij] Fatal startup error:', err);
  process.exit(1);
});
