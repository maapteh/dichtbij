import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createAIProvider } from '../ai/index.js';
import { MockAIProvider } from '../ai/providers/mock.js';
import { loadConfig } from '../config.js';
import { DichtbijDatabase } from '../db/database.js';
import { seedDemoData } from '../db/seed.js';
import { renderEinkPng } from '../display/einkPng.js';
import { renderEinkSvg } from '../display/einkSvg.js';
import { buildDashboardViewModel } from '../display/viewModel.js';
import { createServerApp } from './app.js';
import { getForwardedProto } from './rateLimit.js';
import { ASR_ASSETS, ensureAsrAssetCached } from './routes/call.js';

test('Dashboard viewModel, e-ink SVG, and e-ink PNG render cleanly', () => {
  const config = loadConfig({
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Mama',
    TIMEZONE: 'Europe/Amsterdam',
  });
  const db = new DichtbijDatabase(':memory:');
  try {
    seedDemoData(db, { language: 'nl', timezone: config.timezone });
    const vm = buildDashboardViewModel(db, config);

    assert.equal(vm.recipientName, 'Mama');
    assert.ok(vm.featuredDinner !== null);
    assert.equal(vm.featuredDinner.mealType, 'dinner');
    assert.equal(vm.todayMeals.length, 1);
    assert.ok(vm.todayVisits.length >= 1);
    assert.ok(vm.messages.length >= 1);

    const svg = renderEinkSvg(vm, { width: 800, height: 480, theme: 'light' });
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes(vm.shortDate));
    assert.ok(!svg.includes(vm.greeting));
    assert.ok(svg.includes('fill="#FFFFFF"'));

    const darkSvg = renderEinkSvg(vm, { width: 800, height: 480, theme: 'dark' });
    assert.ok(darkSvg.includes('width="800" height="480" fill="#000000"'));
    // Dinner card stays dark in dark mode so it does not glare at night
    assert.ok(!darkSvg.includes('width="382" height="226" rx="14" fill="#FFFFFF"'));

    const png = renderEinkPng(vm, { width: 800, height: 480 });
    // PNG magic header bytes: 89 50 4E 47
    assert.equal(png[0], 0x89);
    assert.equal(png[1], 0x50);
    assert.equal(png[2], 0x4e);
    assert.equal(png[3], 0x47);
    assert.ok(png.length > 5000);
  } finally {
    db.close();
  }
});

test('Food section shows all scheduled meals chronologically and only rolls over when another meal exists on the same day', () => {
  const config = loadConfig({ DISPLAY_LANGUAGE: 'nl', RECIPIENT_NAME: 'Mama', TIMEZONE: 'UTC' });
  const db = new DichtbijDatabase(':memory:');
  try {
    db.saveMealsBatch([
      {
        date: '2026-12-23',
        mealType: 'lunch',
        time: '12:30',
        title: 'Tomatensoep met broodje',
      },
      {
        date: '2026-12-23',
        mealType: 'dinner',
        time: '17:30',
        title: 'Aardappelpuree met kip',
        description: 'Vanillevla als toetje',
      },
      {
        date: '2026-12-24',
        mealType: 'dinner',
        time: '17:30',
        title: 'Spinazie en gebakken vis',
        description: 'Yoghurt als toetje',
      },
    ]);

    // 10:00 -> shows today's lunch first
    const morning = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T10:00:00Z'),
    });
    assert.equal(morning.featuredDinner?.date, '2026-12-23');
    assert.equal(morning.featuredDinner?.mealType, 'lunch');
    assert.equal(morning.featuredDinner?.title, 'Tomatensoep met broodje');
    assert.equal(morning.featuredDinner?.badgeLabel, 'Lunch');

    // 12:45 (15 min after lunch start) -> still shows lunch as "Nu"
    const duringLunch = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T12:45:00Z'),
    });
    assert.equal(duringLunch.featuredDinner?.mealType, 'lunch');
    assert.equal(duringLunch.featuredDinner?.isNow, true);
    assert.equal(duringLunch.featuredDinner?.badgeLabel, 'Nu');

    // 12:50 (20 min after lunch start) -> rolls over to today's dinner (same day!)
    const afternoon = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T12:50:00Z'),
    });
    assert.equal(afternoon.featuredDinner?.date, '2026-12-23');
    assert.equal(afternoon.featuredDinner?.mealType, 'dinner');
    assert.equal(afternoon.featuredDinner?.title, 'Aardappelpuree met kip');
    assert.equal(afternoon.featuredDinner?.isToday, true);
    assert.equal(afternoon.featuredDinner?.badgeLabel, 'Vanavond');

    // 17:49 (19 minutes after 17:30) -> still shows today's dinner as "Nu"
    const duringDinner = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T17:49:00Z'),
    });
    assert.equal(duringDinner.featuredDinner?.date, '2026-12-23');
    assert.equal(duringDinner.featuredDinner?.isNow, true);
    assert.equal(duringDinner.featuredDinner?.badgeLabel, 'Nu');

    // 17:50 (20 minutes after 17:30) -> NO later meal today, so stays on today's dinner (does NOT jump to tomorrow)
    const afterDinner = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T17:50:00Z'),
    });
    assert.equal(afterDinner.featuredDinner?.date, '2026-12-23');
    assert.equal(afterDinner.featuredDinner?.title, 'Aardappelpuree met kip');
    assert.equal(afterDinner.featuredDinner?.isToday, true);
    assert.equal(afterDinner.featuredDinner?.isPast, true);
    assert.equal(afterDinner.featuredDinner?.badgeLabel, 'Vanavond');

    // When a day has no meals scheduled at all, show the next upcoming future meal
    const emptyDay = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-22T14:00:00Z'),
    });
    assert.equal(emptyDay.featuredDinner?.date, '2026-12-23');
    assert.equal(emptyDay.featuredDinner?.mealType, 'lunch');
    assert.equal(emptyDay.featuredDinner?.isTomorrow, true);
  } finally {
    db.close();
  }
});

test('Activities support one-off dates, weekly repeats, isNow status, and auto-hide after endTime', () => {
  const config = loadConfig({ DISPLAY_LANGUAGE: 'nl', RECIPIENT_NAME: 'Mama', TIMEZONE: 'UTC' });
  const db = new DichtbijDatabase(':memory:');
  try {
    // 2026-12-23 is Wednesday (weekday 3)
    db.addActivity({
      title: 'Samen zingen',
      repeatDays: [1, 3, 5],
      startTime: '10:00',
      endTime: '11:00',
      location: 'Huiskamer',
    });
    db.addActivity({
      title: 'Fysiotherapie',
      date: '2026-12-23',
      startTime: '14:00',
      endTime: '14:45',
    });
    db.addActivity({
      title: 'Donderdag muziek',
      repeatDays: [4],
      startTime: '10:00',
      endTime: '11:00',
    });

    // 10:15 on Wednesday -> both Wed repeating (isNow!) and Wed one-off show; Thu repeating hidden
    const morning = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T10:15:00Z'),
    });
    assert.equal(morning.todayActivities.length, 2);
    assert.equal(morning.todayActivities[0].title, 'Samen zingen');
    assert.equal(morning.todayActivities[0].isNow, true);
    assert.equal(morning.todayActivities[1].title, 'Fysiotherapie');
    assert.equal(morning.todayActivities[1].isNow, false);

    // 11:00 on Wednesday -> 10:00-11:00 activity has ended and is automatically hidden
    const afterSinging = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-23T11:00:00Z'),
    });
    assert.equal(afterSinging.todayActivities.length, 1);
    assert.equal(afterSinging.todayActivities[0].title, 'Fysiotherapie');

    // 10:00 on Thursday -> only Thursday's repeating activity appears
    const thursday = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-24T09:30:00Z'),
    });
    assert.equal(thursday.todayActivities.length, 1);
    assert.equal(thursday.todayActivities[0].title, 'Donderdag muziek');

    // Updating a repeating activity updates its days, time, and title
    const updated = db.updateActivity(thursday.todayActivities[0].id, {
      title: 'Donderdag zang',
      repeatDays: [2, 4],
      startTime: '11:00',
      endTime: '12:00',
      location: 'Tuinkamer',
    });
    assert.equal(updated?.title, 'Donderdag zang');
    assert.deepEqual(updated?.repeatDays, [2, 4]);
    assert.equal(updated?.startTime, '11:00');
    assert.equal(updated?.location, 'Tuinkamer');
  } finally {
    db.close();
  }
});

test('HTTP server serves kiosk HTML, admin panel, dashboard JSON, and e-ink PNG', async () => {
  const config = loadConfig({
    DISPLAY_LANGUAGE: 'en',
    RECIPIENT_NAME: 'Mom',
    TIMEZONE: 'Europe/Amsterdam',
  });
  const db = new DichtbijDatabase(':memory:');
  seedDemoData(db, { language: 'en', timezone: config.timezone });
  const ai = new MockAIProvider();
  const app = createServerApp({ db, config, ai, telegramEnabled: false });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(healthRes.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(
      (healthRes.headers.get('content-security-policy') ?? '').includes("default-src 'self'"),
    );
    assert.ok((healthRes.headers.get('permissions-policy') ?? '').includes('geolocation=()'));
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    const health = (await healthRes.json()) as Record<string, unknown>;
    assert.deepEqual(health, { ok: true });

    // Brand favicons, PWA icons, & web app manifests
    const svgIconRes = await fetch(`${base}/favicon.svg`);
    assert.equal(svgIconRes.status, 200);
    assert.ok((svgIconRes.headers.get('content-type') ?? '').includes('image/svg+xml'));
    assert.ok((await svgIconRes.text()).startsWith('<svg'));

    const icon192Res = await fetch(`${base}/icon-192.png`);
    assert.equal(icon192Res.status, 200);
    assert.equal(icon192Res.headers.get('content-type'), 'image/png');

    const icon512Res = await fetch(`${base}/icon-512.png`);
    assert.equal(icon512Res.status, 200);
    assert.equal(icon512Res.headers.get('content-type'), 'image/png');

    const kioskManifestRes = await fetch(`${base}/manifest.webmanifest?mode=kiosk`);
    assert.equal(kioskManifestRes.status, 200);
    const kioskManifest = (await kioskManifestRes.json()) as {
      display: string;
      start_url: string;
      icons: Array<{ sizes: string }>;
    };
    assert.equal(kioskManifest.display, 'fullscreen');
    assert.equal(kioskManifest.start_url, '/');
    assert.equal(kioskManifest.icons.length, 2);

    const adminManifestRes = await fetch(`${base}/manifest.webmanifest?mode=admin`);
    assert.equal(adminManifestRes.status, 200);
    const adminManifest = (await adminManifestRes.json()) as {
      display: string;
      start_url: string;
    };
    assert.equal(adminManifest.display, 'standalone');
    assert.equal(adminManifest.start_url, '/admin');

    const qrRes = await fetch(`${base}/api/display/qr.svg`);
    assert.equal(qrRes.status, 200);
    assert.ok((qrRes.headers.get('content-type') ?? '').includes('image/svg+xml'));
    assert.ok((await qrRes.text()).includes('<svg'));

    const pngIconRes = await fetch(`${base}/apple-touch-icon.png`);
    assert.equal(pngIconRes.status, 200);
    assert.equal(pngIconRes.headers.get('content-type'), 'image/png');
    const iconBuf = Buffer.from(await pngIconRes.arrayBuffer());
    assert.equal(iconBuf[0], 0x89);

    const kioskRes = await fetch(`${base}/`);
    assert.equal(kioskRes.status, 200);
    const kioskHtml = await kioskRes.text();
    assert.ok(kioskHtml.includes('Mom'));
    // Ensure inline kiosk <script> has valid JavaScript syntax
    const scriptMatch = kioskHtml.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch, 'Expected inline <script> in kiosk HTML');
    assert.doesNotThrow(() => new Function(scriptMatch[1]));

    const adminRes = await fetch(`${base}/admin`);
    assert.equal(adminRes.status, 200);
    const adminHtml = await adminRes.text();
    const adminScriptMatch = adminHtml.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(adminScriptMatch, 'Expected inline <script> in admin HTML');
    assert.doesNotThrow(() => new Function(adminScriptMatch[1]));
    // Ensure no blocking window.alert() or hardcoded personal values remain in /admin
    assert.ok(!/\balert\s*\(/.test(adminScriptMatch[1]), 'Unexpected alert() in /admin script');
    assert.ok(
      !adminHtml.includes('value="Maarten"'),
      'Unexpected hardcoded value="Maarten" in /admin',
    );
    // Ensure WCAG attributes on skip link, language switcher, and external header links
    assert.ok(
      adminHtml.includes('class="skip-link" href="#actions-panel"'),
      'Expected skip-to-actions link',
    );
    assert.ok(
      adminHtml.includes('aria-current="page"'),
      'Expected active language aria-current="page"',
    );
    assert.ok(
      adminHtml.includes('rel="noopener noreferrer"'),
      'Expected rel="noopener noreferrer" on external links',
    );
    // Ensure no duplicate element IDs exist in /admin HTML
    const ids = Array.from(adminHtml.matchAll(/\bid="([^"]+)"/g), (m) => m[1]);
    const uniqueIds = new Set(ids);
    assert.equal(
      ids.length,
      uniqueIds.size,
      `Duplicate IDs in /admin: ${ids.filter((id, i) => ids.indexOf(id) !== i).join(', ')}`,
    );

    // E-ink PNG endpoint renders and serves cached identical bytes on repeat request within same minute/version
    const fetchPng = async () => {
      const res = await fetch(`${base}/api/display/eink.png`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'image/png');
      const buf = Buffer.from(await res.arrayBuffer());
      assert.equal(buf[0], 0x89);
      return buf;
    };
    const pngBuf1 = await fetchPng();
    const pngBuf2 = await fetchPng();
    // If wall-clock minute ticked between request 1 and 2, a 3rd immediate fetch is guaranteed same minute
    const pngBuf3 = pngBuf1.equals(pngBuf2) ? pngBuf2 : await fetchPng();
    assert.equal(
      pngBuf2.equals(pngBuf3),
      true,
      'Expected identical cached PNG bytes within the same minute',
    );

    // Mutating DB bumps version and invalidates cached e-ink PNG
    const versionBefore = db.getVersion();
    db.setSetting('recipientName', 'Oma');
    assert.ok(db.getVersion() > versionBefore);

    // Test creating a simplified message via API
    const msgRes = await fetch(`${base}/api/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderName: 'Maarten',
        rawText: 'Hey mom! Bringing flowers tomorrow afternoon!',
        simplify: true,
      }),
    });
    assert.equal(msgRes.status, 201);
    const created = (await msgRes.json()) as { message: { displayText: string } };
    assert.ok(created.message.displayText.length > 5);

    // Test skin preview query param & persisted adminSkin setting
    const warmPreviewHtml = await (await fetch(`${base}/admin?skin=warm`)).text();
    assert.ok(warmPreviewHtml.includes('<body data-skin="warm">'));

    const putSkinRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminSkin: 'warm' }),
    });
    assert.equal(putSkinRes.status, 200);
    const putSkinBody = (await putSkinRes.json()) as { adminSkin: string };
    assert.equal(putSkinBody.adminSkin, 'warm');
    assert.ok((await (await fetch(`${base}/admin`)).text()).includes('<body data-skin="warm">'));

    // Test GET/PUT /api/settings with Telegram user aliases + synonyms
    const putAliasesRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        telegramAliases: [
          {
            telegramUser: '@maapteh',
            displayName: 'Maarten (zoon)',
            synonyms: ['Maarten', 'Pap'],
          },
        ],
      }),
    });
    assert.equal(putAliasesRes.status, 200);
    const putAliasesBody = (await putAliasesRes.json()) as {
      telegramAliases: Array<{ telegramUser: string; displayName: string; synonyms: string[] }>;
      telegramUserAliases: Record<string, string>;
    };
    assert.deepEqual(putAliasesBody.telegramUserAliases, { maapteh: 'Maarten (zoon)' });
    assert.deepEqual(putAliasesBody.telegramAliases, [
      { telegramUser: 'maapteh', displayName: 'Maarten (zoon)', synonyms: ['Maarten', 'Pap'] },
    ]);

    // Updating another setting preserves aliases & synonyms
    const putLangRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'nl' }),
    });
    assert.equal(putLangRes.status, 200);
    const getSettingsRes = await fetch(`${base}/api/settings`);
    assert.equal(getSettingsRes.status, 200);
    const settingsBody = (await getSettingsRes.json()) as {
      language: string;
      telegramAliases: Array<{ telegramUser: string; displayName: string; synonyms: string[] }>;
      telegramUserAliases: Record<string, string>;
      aliasAvatars: Record<string, string>;
      telegramUsers: Array<{ userId: number; username: string }>;
    };
    assert.equal(settingsBody.language, 'nl');
    assert.deepEqual(settingsBody.telegramUserAliases, { maapteh: 'Maarten (zoon)' });
    assert.deepEqual(settingsBody.telegramAliases[0]?.synonyms, ['Maarten', 'Pap']);
    assert.deepEqual(settingsBody.aliasAvatars, {});
    assert.deepEqual(settingsBody.telegramUsers, []);

    // Once a Telegram user is recorded with an avatar, admin messages & visits using a synonym
    // resolve to the display name and attach the local Telegram avatar automatically
    db.upsertTelegramUser({
      userId: 777,
      username: 'maapteh',
      firstName: 'Maarten',
      avatarUrl: '/api/avatars/tg-777.jpg',
    });

    const synMsgRes = await fetch(`${base}/api/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderName: 'Maarten',
        rawText: 'Tot morgen!',
        simplify: false,
      }),
    });
    assert.equal(synMsgRes.status, 201);
    const synMsgBody = (await synMsgRes.json()) as {
      message: { senderName: string; senderAvatar: string };
    };
    assert.equal(synMsgBody.message.senderName, 'Maarten (zoon)');
    assert.equal(synMsgBody.message.senderAvatar, '/api/avatars/tg-777.jpg');

    const todayIso = new Date().toISOString().slice(0, 10);
    const synVisitRes = await fetch(`${base}/api/visits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: todayIso,
        time: '15:00',
        visitorName: 'Pap',
      }),
    });
    assert.equal(synVisitRes.status, 201);
    const synVisitBody = (await synVisitRes.json()) as {
      visit: { visitorName: string; visitorAvatar: string };
    };
    assert.equal(synVisitBody.visit.visitorName, 'Maarten (zoon)');
    assert.equal(synVisitBody.visit.visitorAvatar, '/api/avatars/tg-777.jpg');

    const dashAfterAlias = buildDashboardViewModel(db, config, {
      now: new Date(`${todayIso}T10:00:00Z`),
    });
    const maartenVisit = dashAfterAlias.todayVisits.find((v) => v.visitorName === 'Maarten (zoon)');
    assert.equal(maartenVisit?.visitorAvatar, '/api/avatars/tg-777.jpg');
    const maartenMsg = dashAfterAlias.messages.find((m) => m.senderName === 'Maarten (zoon)');
    assert.equal(maartenMsg?.senderAvatar, '/api/avatars/tg-777.jpg');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('DISPLAY_TOKEN protects kiosk, dashboard, e-ink, and schedule endpoints while keeping /api/health open', async () => {
  const config = loadConfig({
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Mama',
    TIMEZONE: 'Europe/Amsterdam',
    DISPLAY_TOKEN: 'secret-screen-key',
    ADMIN_TOKEN: 'secret-admin-key',
  });
  const db = new DichtbijDatabase(':memory:');
  seedDemoData(db, { language: 'nl', timezone: config.timezone });
  const app = createServerApp({ db, config, ai: new MockAIProvider(), telegramEnabled: false });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Health endpoint stays open for hosting health checks
    assert.equal((await fetch(`${base}/api/health`)).status, 200);

    // Without token -> 401
    assert.equal((await fetch(`${base}/`)).status, 401);
    assert.equal((await fetch(`${base}/api/dashboard`)).status, 401);
    assert.equal((await fetch(`${base}/api/display/eink.png`)).status, 401);
    assert.equal((await fetch(`${base}/api/visits`)).status, 401);
    assert.equal((await fetch(`${base}/api/activities`)).status, 401);
    assert.equal((await fetch(`${base}/?k=wrong`)).status, 401);

    // With valid ?k=DISPLAY_TOKEN -> 200
    assert.equal((await fetch(`${base}/?k=secret-screen-key`)).status, 200);
    assert.equal((await fetch(`${base}/api/dashboard?k=secret-screen-key`)).status, 200);
    assert.equal((await fetch(`${base}/api/display/eink.png?k=secret-screen-key`)).status, 200);
    assert.equal((await fetch(`${base}/api/activities?k=secret-screen-key`)).status, 200);

    // With x-display-token header -> 200
    assert.equal(
      (
        await fetch(`${base}/api/dashboard`, {
          headers: { 'x-display-token': 'secret-screen-key' },
        })
      ).status,
      200,
    );

    // Settings endpoint requires ADMIN_TOKEN (display token alone is not enough)
    assert.equal(
      (await fetch(`${base}/api/settings`, { headers: { 'x-display-token': 'secret-screen-key' } }))
        .status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/api/settings`, { headers: { 'x-admin-token': 'secret-admin-key' } }))
        .status,
      200,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Auth rate limiter blocks an IP with 429 after 10 failed token attempts', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    AI_PROVIDER: 'mock',
    DISPLAY_LANGUAGE: 'nl',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
    DISPLAY_TOKEN: 'secret-screen-key',
    ADMIN_TOKEN: 'secret-admin-key',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const attackerHeaders = { 'fly-client-ip': '203.0.113.10' };
    const failedResponses = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        fetch(`${base}/admin?token=wrong-${i}`, { headers: attackerHeaders }),
      ),
    );
    for (const res of failedResponses) {
      assert.equal(res.status, 401);
    }

    // 11th attempt from same IP is blocked with 429 + Retry-After (up to 15 min = 900s)
    const blockedRes = await fetch(`${base}/admin?token=secret-admin-key`, {
      headers: attackerHeaders,
    });
    assert.equal(blockedRes.status, 429);
    const retryAfter = Number(blockedRes.headers.get('retry-after'));
    assert.ok(
      retryAfter > 0 && retryAfter <= 900,
      `Expected Retry-After in 1..900, got ${retryAfter}`,
    );

    // A different IP with the valid token is unaffected
    const okRes = await fetch(`${base}/admin?token=secret-admin-key`, {
      headers: { 'fly-client-ip': '203.0.113.20' },
    });
    assert.equal(okRes.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Message simplify & create APIs fall back to original text when AI provider throws', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    AI_PROVIDER: 'mock',
    DISPLAY_LANGUAGE: 'nl',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const failingAi = {
    name: 'gemini',
    async simplifyMessage() {
      throw new Error('Gemini 503 overloaded');
    },
    async extractWeeklyMenu() {
      throw new Error('Gemini 503 overloaded');
    },
  };
  const app = createServerApp({
    db,
    config,
    ai: failingAi,
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const simplifyRes = await fetch(`${base}/api/messages/simplify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderName: 'Maarten', rawText: 'Tot straks mama!' }),
    });
    assert.equal(simplifyRes.status, 200);
    const simplified = (await simplifyRes.json()) as { simplifiedText: string; fallback?: boolean };
    assert.equal(simplified.simplifiedText, 'Tot straks mama!');
    assert.equal(simplified.fallback, true);

    const createRes = await fetch(`${base}/api/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderName: 'Maarten', rawText: 'Tot straks mama!', simplify: true }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      message: { displayText: string };
      aiFallback?: boolean;
    };
    assert.equal(created.message.displayText, 'Tot straks mama!');
    assert.equal(created.aiFallback, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Display settings persist via /api/settings and /api/dashboard supports 304 Not Modified', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    AI_PROVIDER: 'mock',
    DISPLAY_LANGUAGE: 'nl',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const putRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayTheme: 'night',
        displayTextSize: 'xlarge',
        refreshIntervalSec: 300,
        nightStartHour: 20,
        nightEndHour: 8,
        defaultDinnerTime: '18:00',
      }),
    });
    assert.equal(putRes.status, 200);
    const settings = (await putRes.json()) as {
      displayTheme: string;
      displayTextSize: string;
      refreshIntervalSec: number;
      nightStartHour: number;
      nightEndHour: number;
      defaultDinnerTime: string;
    };
    assert.equal(settings.displayTheme, 'night');
    assert.equal(settings.displayTextSize, 'xlarge');
    assert.equal(settings.refreshIntervalSec, 300);
    assert.equal(settings.nightStartHour, 20);
    assert.equal(settings.nightEndHour, 8);
    assert.equal(settings.defaultDinnerTime, '18:00');

    // Tablet display receives data-text-size="xlarge" and E-Ink scales font sizes
    const kioskHtml = await (await fetch(`${base}/`)).text();
    assert.ok(kioskHtml.includes('data-text-size="xlarge"'));
    const einkSvg = await (await fetch(`${base}/api/display/eink.svg`)).text();
    assert.ok(einkSvg.includes('font-size="41"'));

    // Menu extraction uses configured defaultDinnerTime and defaults to dinner
    const extractRes = await fetch(`${base}/api/meals/extract-menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'aGVsbG8td29ybGQ=', mimeType: 'image/jpeg' }),
    });
    assert.equal(extractRes.status, 200);
    const extracted = (await extractRes.json()) as {
      meals: Array<{ mealType: string; time: string }>;
    };
    assert.ok(extracted.meals.length > 0);
    assert.equal(extracted.meals[0].mealType, 'dinner');
    assert.equal(extracted.meals[0].time, '18:00');

    // First /api/dashboard fetch returns 200 + ETag + saved display config
    const first = await fetch(`${base}/api/dashboard`);
    assert.equal(first.status, 200);
    const etag = first.headers.get('etag');
    assert.ok(etag, 'Expected ETag header on /api/dashboard');
    const vm = (await first.json()) as {
      displayTheme: string;
      refreshIntervalSec: number;
      nightStartHour: number;
      nightEndHour: number;
    };
    assert.equal(vm.displayTheme, 'night');
    assert.equal(vm.refreshIntervalSec, 300);
    assert.equal(vm.nightStartHour, 20);
    assert.equal(vm.nightEndHour, 8);

    // Repeat fetch with matching If-None-Match returns 0-byte 304 Not Modified
    const cached = await fetch(`${base}/api/dashboard`, {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(cached.status, 304);

    // Mutating settings invalidates the ETag and returns 200
    await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshIntervalSec: 900 }),
    });
    const updated = await fetch(`${base}/api/dashboard`, {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(updated.status, 200);
    assert.notEqual(updated.headers.get('etag'), etag);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('SSE /api/dashboard/stream pushes live updates immediately when DB changes', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    AI_PROVIDER: 'mock',
    DISPLAY_LANGUAGE: 'nl',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  const controller = new AbortController();

  try {
    // Persisting refreshIntervalSec: 0 (Live Push) works
    const putRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshIntervalSec: 0 }),
    });
    assert.equal(putRes.status, 200);
    const saved = (await putRes.json()) as { refreshIntervalSec: number };
    assert.equal(saved.refreshIntervalSec, 0);

    // Open SSE stream
    const streamRes = await fetch(`${base}/api/dashboard/stream`, { signal: controller.signal });
    assert.equal(streamRes.status, 200);
    assert.ok(streamRes.headers.get('content-type')?.includes('text/event-stream'));

    const reader = streamRes.body?.getReader();
    assert.ok(reader, 'Expected readable SSE stream body');
    const decoder = new TextDecoder();

    // First chunk is the initial `event: ready`
    const firstChunk = await reader.read();
    const readyText = decoder.decode(firstChunk.value);
    assert.ok(readyText.includes('event: ready'));

    // Trigger a DB change -> SSE stream pushes `event: update` immediately
    const updatePromise = reader.read();
    db.addMessage({
      senderName: 'Maarten',
      rawText: 'Hallo live!',
      displayText: 'Hallo live!',
      pinned: true,
    });
    const secondChunk = await updatePromise;
    const updateText = decoder.decode(secondChunk.value);
    assert.ok(updateText.includes('event: update'));
    assert.ok(updateText.includes('Hallo live!'));

    controller.abort();
    await reader.cancel().catch(() => {});
  } finally {
    controller.abort();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Opt-in private WebRTC video calling is disabled by default and works end-to-end when enabled', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    AI_PROVIDER: 'mock',
    DISPLAY_LANGUAGE: 'nl',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Off by default -> 403
    const disabledRes = await fetch(`${base}/api/call/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callerName: 'Maarten' }),
    });
    assert.equal(disabledRes.status, 403);

    // Enable built-in private WebRTC (and test night-hours quiet block deterministically 24/7)
    const nowHour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: config.timezone,
        hour: '2-digit',
        hourCycle: 'h23',
      }).format(new Date()),
    );
    const enableNightRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoCallEnabled: true,
        nightStartHour: nowHour,
        nightEndHour: (nowHour + 1) % 24,
      }),
    });
    assert.equal(enableNightRes.status, 200);

    // During configured night hours -> 409 Conflict
    const nightBlockedRes = await fetch(`${base}/api/call/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callerName: 'Maarten' }),
    });
    assert.equal(nightBlockedRes.status, 409);

    // Outside night hours -> starting a call succeeds
    const enableDayRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nightStartHour: 0,
        nightEndHour: 0,
      }),
    });
    assert.equal(enableDayRes.status, 200);

    // Start call -> returns private 128-bit /call/:id WebRTC URL & serves /call/:id page
    const startRes = await fetch(`${base}/api/call/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callerName: 'Maarten' }),
    });
    assert.equal(startRes.status, 201);
    const { call } = (await startRes.json()) as {
      call: { id: string; roomUrl: string; callerName: string };
    };
    assert.ok(call.roomUrl.endsWith(`/call/${call.id}`));

    // Caller page renders cleanly for active 128-bit call ID and 404s for wrong ID
    assert.equal((await fetch(`${base}/call/${call.id}`)).status, 200);
    assert.equal((await fetch(`${base}/call/invalid-id`)).status, 404);

    // Signaling relay works between caller & callee and `bye` ends the call
    const offerRes = await fetch(`${base}/api/call/${call.id}/signal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'caller', type: 'offer', payload: { sdp: 'v=0' } }),
    });
    assert.equal(offerRes.status, 200);

    const dash = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      activeCall: { id: string } | null;
    };
    assert.equal(dash.activeCall?.id, call.id);

    const byeRes = await fetch(`${base}/api/call/${call.id}/signal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'callee', type: 'bye' }),
    });
    assert.equal(byeRes.status, 200);
    const dashAfter = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      activeCall: unknown;
    };
    assert.equal(dashAfter.activeCall, null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Custom uploaded avatars work for non-Telegram family members and clean up on removal', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dichtbij-custom-avatar-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = new DichtbijDatabase(dbPath);
  const config = loadConfig({
    DATABASE_PATH: dbPath,
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Mama',
    TIMEZONE: 'Europe/Amsterdam',
  });
  const app = createServerApp({ db, ai: new MockAIProvider(), config, telegramEnabled: false });

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  // Valid minimal 1x1 PNG
  const tinyPngBase64 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=';

  try {
    // Rejects non-image payload
    const badRes = await fetch(`${base}/api/avatars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: Buffer.from('not-an-image-at-all-12345').toString('base64'),
      }),
    });
    assert.equal(badRes.status, 400);

    // Uploads valid PNG custom avatar
    const uploadRes = await fetch(`${base}/api/avatars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: tinyPngBase64 }),
    });
    assert.equal(uploadRes.status, 201);
    const { avatarUrl } = (await uploadRes.json()) as { avatarUrl: string };
    assert.match(avatarUrl, /^\/api\/avatars\/custom-[a-f0-9]+\.png$/);

    // Avatar is served via /api/avatars/:filename
    const imgRes = await fetch(`${base}${avatarUrl}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/png');

    // Save non-Telegram person with custom avatar & synonym
    const saveRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        telegramAliases: [
          {
            telegramUser: '',
            displayName: 'Oom Jan',
            synonyms: ['Jan'],
            customAvatar: avatarUrl,
          },
        ],
      }),
    });
    assert.equal(saveRes.status, 200);
    const saved = (await saveRes.json()) as {
      telegramAliases: Array<{
        telegramUser: string;
        displayName: string;
        synonyms: string[];
        customAvatar?: string;
      }>;
      aliasAvatars: Record<string, string>;
    };
    assert.equal(saved.telegramAliases.length, 1);
    assert.equal(saved.telegramAliases[0]?.telegramUser, '');
    assert.equal(saved.telegramAliases[0]?.customAvatar, avatarUrl);
    assert.equal(saved.aliasAvatars['Oom Jan'], avatarUrl);

    // Visit matching synonym resolves the custom avatar automatically on /api/dashboard
    const dashNow = (await (await fetch(`${base}/api/dashboard`)).json()) as { dateIso: string };
    const visitRes = await fetch(`${base}/api/visits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: dashNow.dateIso,
        time: '15:00',
        visitorName: 'Jan',
        note: 'Koffie drinken',
      }),
    });
    assert.equal(visitRes.status, 201);

    const dash = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      todayVisits: Array<{ visitorName: string; visitorAvatar: string }>;
    };
    assert.equal(dash.todayVisits[0]?.visitorAvatar, avatarUrl);

    // Removing the person cleans up the orphaned custom avatar file
    const clearRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telegramAliases: [] }),
    });
    assert.equal(clearRes.status, 200);
    assert.equal((await fetch(`${base}${avatarUrl}`)).status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Caller page uses on-device TinyASR WASM captions (no cloud SpeechRecognition) with scoped CSP and allowlisted ASR cache', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dichtbij-asr-test-'));
  const dbPath = path.join(tmpDir, 'dichtbij.db');
  const db = new DichtbijDatabase(dbPath);
  const config = loadConfig({
    DATABASE_PATH: dbPath,
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Moeder',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Enable video calling and start a call (disable night window so test is 24/7 deterministic)
    db.setSetting('videoCallEnabled', 'true');
    db.setSetting('nightStartHour', '0');
    db.setSetting('nightEndHour', '0');
    const startRes = await fetch(`${base}/api/call/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callerName: 'Maarten' }),
    });
    assert.equal(startRes.status, 201);
    const { call } = (await startRes.json()) as { call: { id: string } };

    // Kiosk / keeps strict CSP without wasm-unsafe-eval
    const kioskRes = await fetch(`${base}/`);
    assert.equal(kioskRes.status, 200);
    assert.ok(
      !(kioskRes.headers.get('content-security-policy') ?? '').includes('wasm-unsafe-eval'),
    );

    // With default callCaptionLanguage ('off'): /call/:id keeps strict CSP, hides captions button, and ASR route returns 404
    const callOffRes = await fetch(`${base}/call/${call.id}`);
    assert.equal(callOffRes.status, 200);
    assert.ok(
      !(callOffRes.headers.get('content-security-policy') ?? '').includes('wasm-unsafe-eval'),
    );
    const callOffHtml = await callOffRes.text();
    assert.ok(!callOffHtml.includes('id="btn-captions"'));
    assert.equal((await fetch(`${base}/api/call/${call.id}/asr/tinyasr.wasm`)).status, 404);

    // Enable Dutch-only on-device captions via /api/settings
    const setCapRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callCaptionLanguage: 'nl' }),
    });
    assert.equal(setCapRes.status, 200);
    assert.equal(
      ((await setCapRes.json()) as { callCaptionLanguage: string }).callCaptionLanguage,
      'nl',
    );

    // /call/:id uses TinyASR WASM (never browser cloud SpeechRecognition) and scopes wasm-unsafe-eval + blob worker
    const callRes = await fetch(`${base}/call/${call.id}`);
    assert.equal(callRes.status, 200);
    const callCsp = callRes.headers.get('content-security-policy') ?? '';
    assert.ok(callCsp.includes("'wasm-unsafe-eval'"));
    assert.ok(callCsp.includes("worker-src 'self' blob:"));
    assert.equal(callRes.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.equal(callRes.headers.get('cross-origin-embedder-policy'), 'require-corp');
    const html = await callRes.text();
    assert.ok(!html.includes('SpeechRecognition'));
    assert.ok(html.includes('id="btn-captions"'));
    assert.ok(html.includes('tinyasr_session_push'));
    assert.ok(html.includes('nl-sv-no-da-is-af.tzf.gz'));

    // Allowlist rejects unknown filenames, invalid call IDs, AND the other language's model
    assert.equal((await fetch(`${base}/api/call/${call.id}/asr/evil.wasm`)).status, 404);
    assert.equal((await fetch(`${base}/api/call/${call.id}/asr/en-ru-uk.tzf.gz`)).status, 404);
    assert.equal((await fetch(`${base}/api/call/invalid-call-id/asr/tinyasr.wasm`)).status, 404);

    // All allowlisted ASR assets are commit-pinned to a single origin (dkaraush/tinyasr) with SHA-256
    for (const [name, spec] of Object.entries(ASR_ASSETS)) {
      assert.match(spec.sha256, /^[a-f0-9]{64}$/, `${name} must have a 64-hex SHA-256`);
      assert.ok(spec.size > 0, `${name} must specify exact byte size`);
      assert.ok(
        spec.url.startsWith('https://raw.githubusercontent.com/dkaraush/tinyasr/'),
        `${name} must use commit-pinned dkaraush/tinyasr origin`,
      );
    }

    // Pre-cached ASR asset matching expected size + SHA-256 sidecar is served directly from <dataDir>/asr/
    const asrDir = path.join(tmpDir, 'asr');
    fs.mkdirSync(asrDir, { recursive: true });
    const fakeWasm = Buffer.alloc(ASR_ASSETS['tinyasr.wasm'].size);
    Buffer.from([0x00, 0x61, 0x73, 0x6d]).copy(fakeWasm, 0);
    fs.writeFileSync(path.join(asrDir, 'tinyasr.wasm'), fakeWasm);
    fs.writeFileSync(
      path.join(asrDir, 'tinyasr.wasm.sha256'),
      `${ASR_ASSETS['tinyasr.wasm'].sha256}\n`,
      'utf8',
    );

    const wasmRes = await fetch(`${base}/api/call/${call.id}/asr/tinyasr.wasm`);
    assert.equal(wasmRes.status, 200);
    assert.equal(wasmRes.headers.get('content-type'), 'application/wasm');
    assert.equal(wasmRes.headers.get('cache-control'), 'private, max-age=31536000, immutable');
    const body = Buffer.from(await wasmRes.arrayBuffer());
    assert.equal(body.length, fakeWasm.length);
    assert.deepEqual(body.subarray(0, 4), Buffer.from([0x00, 0x61, 0x73, 0x6d]));

    // Verify SHA-256 and exact-size enforcement on upstream downloads using a local mock server
    const goodPayload = Buffer.from('verified-tinyasr-bytes');
    const goodSha = crypto.createHash('sha256').update(goodPayload).digest('hex');
    const mockUpstream = http.createServer((req, res) => {
      if (req.url === '/good') {
        res.writeHead(200, { 'Content-Length': String(goodPayload.length) });
        res.end(goodPayload);
      } else if (req.url === '/tampered') {
        const bad = Buffer.from('tampered-tinyasr-bytes');
        res.writeHead(200, { 'Content-Length': String(bad.length) });
        res.end(bad);
      } else {
        res.writeHead(200);
        res.end(Buffer.alloc(goodPayload.length + 64, 0x41));
      }
    });
    await new Promise<void>((resolve) => mockUpstream.listen(0, resolve));
    const mockPort = (mockUpstream.address() as AddressInfo).port;
    const verifyDir = path.join(tmpDir, 'asr-verify');
    try {
      // Valid SHA-256 + exact size succeeds and writes atomically
      const okPath = await ensureAsrAssetCached(verifyDir, 'ok.bin', {
        url: `http://127.0.0.1:${mockPort}/good`,
        contentType: 'application/octet-stream',
        size: goodPayload.length,
        sha256: goodSha,
      });
      assert.deepEqual(fs.readFileSync(okPath), goodPayload);

      // Tampered content with same length is rejected and leaves no cached/tmp file
      await assert.rejects(
        () =>
          ensureAsrAssetCached(verifyDir, 'tampered.bin', {
            url: `http://127.0.0.1:${mockPort}/tampered`,
            contentType: 'application/octet-stream',
            size: goodPayload.length,
            sha256: goodSha,
          }),
        /SHA-256 mismatch/,
      );
      assert.equal(fs.existsSync(path.join(verifyDir, 'tampered.bin')), false);

      // Oversized payload is aborted while streaming and leaves no cached/tmp file
      await assert.rejects(
        () =>
          ensureAsrAssetCached(verifyDir, 'oversized.bin', {
            url: `http://127.0.0.1:${mockPort}/oversized`,
            contentType: 'application/octet-stream',
            size: goodPayload.length,
            sha256: goodSha,
          }),
        /exceeded expected size/,
      );
      assert.equal(fs.existsSync(path.join(verifyDir, 'oversized.bin')), false);
      assert.deepEqual(
        fs.readdirSync(verifyDir).filter((f) => f.endsWith('.tmp')),
        [],
      );
    } finally {
      await new Promise<void>((resolve) => mockUpstream.close(() => resolve()));
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function makeForwardedProtoReq(
  remoteAddress: string,
  forwardedProto?: string,
): Parameters<typeof getForwardedProto>[0] {
  return {
    socket: { remoteAddress },
    ip: remoteAddress,
    header: (name: string) =>
      name.toLowerCase() === 'x-forwarded-proto' ? forwardedProto : undefined,
  } as unknown as Parameters<typeof getForwardedProto>[0];
}

test('Client-side HTML escapers escape attribute quotes and getForwardedProto only trusts valid schemes from private proxies', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Moeder',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const [kioskHtml, adminHtml] = await Promise.all([
      fetch(`${base}/`).then((r) => r.text()),
      fetch(`${base}/admin`).then((r) => r.text()),
    ]);

    const kioskFnMatch = kioskHtml.match(/function escapeText\(str\)\s*\{[\s\S]*?\n\s*\}/);
    const adminFnMatch = adminHtml.match(/function esc\(str\)\s*\{[\s\S]*?\n\s*\}/);
    assert.ok(kioskFnMatch, 'Expected escapeText() in kiosk HTML');
    assert.ok(adminFnMatch, 'Expected esc() in admin HTML');

    const payload = `Maarten " onerror="alert(1)'<&>`;
    const expected = 'Maarten &quot; onerror=&quot;alert(1)&#39;&lt;&amp;&gt;';
    const runKioskEscape = new Function('str', `${kioskFnMatch[0]}; return escapeText(str);`);
    const runAdminEscape = new Function('str', `${adminFnMatch[0]}; return esc(str);`);
    assert.equal(runKioskEscape(payload), expected);
    assert.equal(runAdminEscape(payload), expected);

    // Trusted loopback/private proxies with valid http/https schemes
    assert.equal(getForwardedProto(makeForwardedProtoReq('127.0.0.1', 'https')), 'https');
    assert.equal(
      getForwardedProto(makeForwardedProtoReq('::ffff:127.0.0.1', 'http, https')),
      'http',
    );
    assert.equal(getForwardedProto(makeForwardedProtoReq('fdaa:0:1::1', 'https')), 'https');
    assert.equal(getForwardedProto(makeForwardedProtoReq('10.0.0.5', 'https')), 'https');

    // Public IPs must NOT be trusted for x-forwarded-proto
    assert.equal(getForwardedProto(makeForwardedProtoReq('203.0.113.42', 'http')), undefined);
    assert.equal(getForwardedProto(makeForwardedProtoReq('2001:db8::1', 'https')), undefined);

    // Non-http(s) schemes are rejected even from trusted proxies
    assert.equal(getForwardedProto(makeForwardedProtoReq('127.0.0.1', 'javascript')), undefined);
    assert.equal(getForwardedProto(makeForwardedProtoReq('127.0.0.1', 'data')), undefined);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Opt-in Beta Reminders support off/readonly/checkable modes, strikethrough toggle, weekly repeats, and auto-pruning past one-off items', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Moeder',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const dashInitial = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      dateIso: string;
      remindersMode: string;
      todayReminders: unknown[];
    };
    assert.equal(dashInitial.remindersMode, 'off');
    assert.equal(dashInitial.todayReminders.length, 0);

    // Add a one-off reminder for today, a repeating daily reminder, and a past one-off reminder
    const todayIso = dashInitial.dateIso;
    const pastReminder = db.addReminder({
      title: 'Gisteren gedaan',
      date: '2020-01-01',
      time: '08:00',
    });
    assert.ok(pastReminder.id > 0);

    const createTodayRes = await fetch(`${base}/api/reminders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Planten water geven',
        date: todayIso,
        time: '10:00',
      }),
    });
    assert.equal(createTodayRes.status, 201);
    const { reminder: todayRem } = (await createTodayRes.json()) as {
      reminder: { id: number; title: string };
    };

    const createRepeatRes = await fetch(`${base}/api/reminders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Medicijnen innemen',
        repeatDays: [0, 1, 2, 3, 4, 5, 6],
        time: '09:00',
      }),
    });
    assert.equal(createRepeatRes.status, 201);
    const { reminder: repeatRem } = (await createRepeatRes.json()) as {
      reminder: { id: number; title: string };
    };

    // Past one-off reminder was automatically pruned; only today + repeating remain
    const listAfter = (await (await fetch(`${base}/api/reminders`)).json()) as {
      reminders: Array<{ id: number; title: string }>;
    };
    assert.equal(listAfter.reminders.length, 2);
    assert.ok(!listAfter.reminders.some((r) => r.id === pastReminder.id));

    // While mode is 'off', toggling returns 403 and dashboard hides reminders
    assert.equal(
      (await fetch(`${base}/api/reminders/${todayRem.id}/toggle`, { method: 'POST' })).status,
      403,
    );

    // In 'readonly' mode, reminders appear on dashboard & e-ink, but toggling still returns 403
    await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remindersMode: 'readonly' }),
    });
    const dashReadonly = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      remindersMode: string;
      todayReminders: Array<{ id: number; title: string; isCompleted: boolean }>;
    };
    assert.equal(dashReadonly.remindersMode, 'readonly');
    assert.equal(dashReadonly.todayReminders.length, 2);
    assert.equal(dashReadonly.todayReminders[0]?.title, 'Medicijnen innemen');
    assert.equal(dashReadonly.todayReminders[1]?.title, 'Planten water geven');
    assert.equal(
      (await fetch(`${base}/api/reminders/${repeatRem.id}/toggle`, { method: 'POST' })).status,
      403,
    );

    // Switch to 'checkable' mode -> toggling marks completed today with strikethrough on e-ink
    await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remindersMode: 'checkable' }),
    });
    const toggleOnRes = await fetch(`${base}/api/reminders/${repeatRem.id}/toggle`, {
      method: 'POST',
    });
    assert.equal(toggleOnRes.status, 200);
    assert.equal(((await toggleOnRes.json()) as { isCompleted: boolean }).isCompleted, true);

    const dashChecked = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      todayReminders: Array<{ id: number; isCompleted: boolean }>;
    };
    assert.equal(dashChecked.todayReminders.find((r) => r.id === repeatRem.id)?.isCompleted, true);

    const einkSvg = await (await fetch(`${base}/api/display/eink.svg`)).text();
    assert.ok(einkSvg.includes('Medicijnen innemen'));
    assert.ok(einkSvg.includes('text-decoration="line-through"'));

    // Repeating reminder automatically appears unchecked on a future day
    const tomorrowVm = buildDashboardViewModel(db, config, {
      now: new Date(Date.now() + 2 * 86_400_000),
    });
    assert.equal(tomorrowVm.todayReminders.length, 1);
    assert.equal(tomorrowVm.todayReminders[0]?.id, repeatRem.id);
    assert.equal(tomorrowVm.todayReminders[0]?.isCompleted, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('Opt-in Beta Night Reassurance replaces meal slot on E-Ink & dashboard only during configured night hours', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Moeder',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  db.upsertMeal({
    date: '2026-12-30',
    mealType: 'dinner',
    time: '17:30',
    title: 'Stamppot boerenkool',
    description: 'Met rookworst',
  });
  const app = createServerApp({
    db,
    config,
    ai: new MockAIProvider(),
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Off by default
    const initialSettings = (await (await fetch(`${base}/api/settings`)).json()) as {
      nightCardEnabled: boolean;
      nightCardTitle: string;
    };
    assert.equal(initialSettings.nightCardEnabled, false);
    assert.equal(initialSettings.nightCardTitle, 'Je kunt nu lekker slapen');

    // Enable with custom calm message
    const putRes = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nightCardEnabled: true,
        nightCardTitle: 'Je kunt nu lekker slapen',
        nightCardDescription: 'Je bent veilig thuis.',
      }),
    });
    assert.equal(putRes.status, 200);

    // At 02:30 (night hours 21:00-07:00) -> E-Ink shows night reassurance instead of meal
    const nightVm = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-30T01:30:00Z'), // 02:30 CET
    });
    assert.equal(nightVm.isNightMode, true);
    assert.equal(nightVm.nightCard.enabled, true);
    const nightSvg = renderEinkSvg(nightVm);
    assert.ok(nightSvg.includes('Je kunt nu lekker slapen'));
    assert.ok(nightSvg.includes('Je bent veilig thuis.'));
    assert.ok(!nightSvg.includes('Stamppot boerenkool'));

    const kioskHtml = await (await fetch(`${base}/`)).text();
    assert.ok(kioskHtml.includes('maybeReloadForAppUpdate'));
    const dashJson = (await (await fetch(`${base}/api/dashboard`)).json()) as {
      appVersion: string;
    };
    assert.match(dashJson.appVersion, /^\d+\.\d+\.\d+/);

    // At 14:00 (daytime) -> E-Ink shows normal meal, NOT night reassurance
    const dayVm = buildDashboardViewModel(db, config, {
      now: new Date('2026-12-30T13:00:00Z'), // 14:00 CET
    });
    assert.equal(dayVm.isNightMode, false);
    const daySvg = renderEinkSvg(dayVm);
    assert.ok(daySvg.includes('Stamppot boerenkool'));
    assert.ok(!daySvg.includes('Je kunt nu lekker slapen'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});

test('AI_PROVIDER=none hides menu photo OCR and AI simplify buttons in /admin and blocks extract-menu API', async () => {
  const db = new DichtbijDatabase(':memory:');
  const config = loadConfig({
    AI_PROVIDER: 'none',
    DISPLAY_LANGUAGE: 'nl',
    RECIPIENT_NAME: 'Moeder',
    TIMEZONE: 'Europe/Amsterdam',
    SEED_DEMO_DATA: 'false',
  });
  const ai = createAIProvider(config);
  assert.equal(ai.name, 'none');

  const app = createServerApp({
    db,
    config,
    ai,
    telegramEnabled: false,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const adminHtml = await (await fetch(`${base}/admin`)).text();
    assert.ok(!adminHtml.includes('id="menu-file"'));
    assert.ok(!adminHtml.includes('onclick="previewSimplify()"'));
    assert.ok(!adminHtml.includes('onclick="publishMessage(true)"'));
    assert.ok(adminHtml.includes('onclick="publishMessage(false)"'));
    assert.ok(adminHtml.includes('id="meal-title"'));

    const ocrRes = await fetch(`${base}/api/meals/extract-menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'aGVsbG8td29ybGQ=' }),
    });
    assert.equal(ocrRes.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
});
