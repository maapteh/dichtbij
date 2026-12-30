import assert from 'node:assert/strict';
import test from 'node:test';
import { DichtbijDatabase } from './database.js';
import { seedDemoData } from './seed.js';

test('DichtbijDatabase CRUD for meals, visits, messages, and settings', () => {
  const db = new DichtbijDatabase(':memory:');
  try {
    assert.equal(db.isEmpty(), true);

    // Upsert meal replaces same date + mealType cleanly
    const m1 = db.upsertMeal({
      date: '2026-12-22',
      mealType: 'dinner',
      time: '17:30',
      title: 'Stamppot',
    });
    const m2 = db.upsertMeal({
      date: '2026-12-22',
      mealType: 'dinner',
      time: '18:00',
      title: 'Aardappelpuree met kip',
    });
    assert.equal(m1.id, m2.id);
    assert.equal(db.listMealsByDate('2026-12-22').length, 1);
    assert.equal(db.listMealsByDate('2026-12-22')[0].title, 'Aardappelpuree met kip');

    // Visits
    const v = db.addVisit({
      date: '2026-12-22',
      time: '15:00',
      visitorName: 'Maarten',
      relationship: 'Zoon',
      note: 'Aardbeien meenemen',
    });
    assert.equal(db.listVisitsByDate('2026-12-22').length, 1);
    assert.equal(db.deleteVisit(v.id), true);
    assert.equal(db.listVisitsByDate('2026-12-22').length, 0);

    // Messages
    const msg = db.addMessage({
      senderName: 'Irene',
      rawText: 'Hey mom see u soon!',
      displayText: 'Ik kom je vandaag opzoeken.',
    });
    assert.equal(db.listActiveMessages().length, 1);
    assert.equal(db.deactivateMessage(msg.id), true);
    assert.equal(db.listActiveMessages().length, 0);

    // Settings
    db.setSetting('language', 'en');
    assert.equal(db.getSetting('language'), 'en');

    // Telegram user display name aliases
    assert.deepEqual(db.getTelegramUserAliases(), {});
    const savedAliases = db.setTelegramUserAliases({
      '@maapteh': 'Maarten (zoon)',
      MAAPTEH: 'Maarten (zoon)',
      '  irene_nl ': 'Irene (dochter)',
      '': 'ignored',
      emptyval: '   ',
    });
    assert.deepEqual(savedAliases, {
      MAAPTEH: 'Maarten (zoon)',
      irene_nl: 'Irene (dochter)',
    });
    assert.deepEqual(db.getTelegramUserAliases(), savedAliases);

    // Known Telegram users cache
    const tgUser = db.upsertTelegramUser({
      userId: 5878838136,
      username: '@maapteh',
      firstName: 'Maarten',
      avatarUrl: '/api/avatars/tg-5878838136.jpg',
    });
    assert.equal(tgUser.username, 'maapteh');
    assert.equal(tgUser.avatarUrl, '/api/avatars/tg-5878838136.jpg');
    // Updating without avatarUrl preserves the cached avatarUrl
    const tgUpdated = db.upsertTelegramUser({
      userId: 5878838136,
      username: 'maapteh',
      firstName: 'Maarten',
      lastName: 'P',
    });
    assert.equal(tgUpdated.lastName, 'P');
    assert.equal(tgUpdated.avatarUrl, '/api/avatars/tg-5878838136.jpg');
    assert.equal(db.listTelegramUsers().length, 1);

    // Structured aliases with synonyms
    const structured = db.setTelegramAliases([
      {
        telegramUser: '@maapteh',
        displayName: 'Maarten (zoon)',
        synonyms: ['Maarten', 'maarten', ' Pap '],
      },
    ]);
    assert.deepEqual(structured, [
      {
        telegramUser: 'maapteh',
        displayName: 'Maarten (zoon)',
        synonyms: ['maarten', 'Pap'],
      },
    ]);
    assert.deepEqual(db.getTelegramAliases(), structured);
    assert.deepEqual(db.getTelegramUserAliases(), { maapteh: 'Maarten (zoon)' });
  } finally {
    db.close();
  }
});

test('seedDemoData populates empty DB once', () => {
  const db = new DichtbijDatabase(':memory:');
  try {
    const first = seedDemoData(db, { language: 'nl', timezone: 'Europe/Amsterdam' });
    const second = seedDemoData(db, { language: 'nl', timezone: 'Europe/Amsterdam' });
    assert.equal(first, true);
    assert.equal(second, false);
    assert.ok(db.countMeals() >= 3);
    assert.ok(db.countVisits() >= 2);
    assert.ok(db.countMessages() >= 1);
  } finally {
    db.close();
  }
});

test('pruneOldMeals removes meals older than cutoff date and keeps recent/future meals', () => {
  const db = new DichtbijDatabase(':memory:');
  try {
    db.saveMealsBatch([
      { date: '2026-12-10', mealType: 'dinner', time: '17:30', title: 'Old meal' },
      { date: '2026-12-15', mealType: 'dinner', time: '17:30', title: 'Also older than 7 days' },
      { date: '2026-12-16', mealType: 'dinner', time: '17:30', title: 'Boundary kept' },
      { date: '2026-12-24', mealType: 'dinner', time: '17:30', title: 'Future dinner' },
    ]);

    const removed = db.pruneOldMeals('2026-12-16');
    assert.equal(removed, 2);
    assert.equal(db.countMeals(), 2);
    assert.equal(db.listMealsByDate('2026-12-10').length, 0);
    assert.equal(db.listMealsByDate('2026-12-24').length, 1);
  } finally {
    db.close();
  }
});

test('Unanswered call auto-ends with no_answer after ring timeout, while answering cancels the timeout', async () => {
  const db = new DichtbijDatabase(':memory:');
  try {
    const reasons: unknown[] = [];
    const unsub = db.onCallSignal((msg) => {
      if (msg.type === 'bye') reasons.push(msg.payload);
    });

    // 1. Unanswered call times out automatically and broadcasts { reason: 'no_answer' }
    db.startActiveCall({ callerName: 'Maarten', ringTimeoutMs: 40 });
    assert.ok(db.getActiveCall() !== null);
    await new Promise((resolve) => setTimeout(resolve, 90));
    assert.equal(db.getActiveCall(), null);
    assert.deepEqual(reasons, [{ reason: 'no_answer' }]);

    // 2. Answering (callee ready signal) cancels the ring timeout so the call stays active
    const call2 = db.startActiveCall({ callerName: 'Maarten', ringTimeoutMs: 40 });
    db.pushCallSignal(call2.id, { from: 'callee', type: 'ready' });
    await new Promise((resolve) => setTimeout(resolve, 90));
    assert.equal(db.getActiveCall()?.id, call2.id);

    unsub();
  } finally {
    db.close();
  }
});
