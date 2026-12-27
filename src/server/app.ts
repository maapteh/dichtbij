import express, { type Express } from 'express';
import type { AIProvider } from '../ai/index.js';
import type { AppConfig } from '../config.js';
import type { MamaDatabase } from '../db/database.js';
import {
  buildDashboardViewModel,
  resolveActiveLanguage,
  resolveRecipientName,
} from '../display/viewModel.js';
import { isDisplayRequestAuthorized, safeTokenEqual } from './auth.js';
import { createAuthRateLimiter } from './rateLimit.js';
import { createApiRouter } from './routes/api.js';
import { normalizeAdminSkin, renderAdminPage } from './views/admin.js';
import { FAVICON_SVG, getFaviconPng } from './views/brand.js';
import { renderCallPage } from './views/call.js';
import { renderKioskPage } from './views/kiosk.js';

export { isDisplayRequestAuthorized, safeTokenEqual } from './auth.js';

function redirectHttpToHttps(req: express.Request, res: express.Response): boolean {
  const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto !== 'http') return false;
  const host = req.header('host')?.trim() ?? '';
  if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) {
    res.status(400).send('Bad Request.');
    return true;
  }
  const rawPath = req.originalUrl || '/';
  const safePath = rawPath.startsWith('/') && !rawPath.startsWith('//') ? rawPath : '/';
  res.redirect(301, `https://${host}${safePath}`);
  return true;
}

export function createServerApp(deps: {
  db: MamaDatabase;
  config: AppConfig;
  ai: AIProvider;
  telegramEnabled: boolean;
}): Express {
  const { db, config, ai, telegramEnabled } = deps;
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), payment=(), usb=(), camera=(self), microphone=(self)',
    );
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
    );

    const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();

    if (forwardedProto === 'https' || req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  const authRateLimiter = createAuthRateLimiter();
  const defaultJsonParser = express.json({ limit: '256kb' });

  // Keep global JSON limit tight (256 KB); 15 MB menu photo uploads are parsed only AFTER requireAdmin
  app.use((req, res, next) => {
    if (req.path === '/api/meals/extract-menu') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.use('/api', createApiRouter({ db, config, ai, authRateLimiter }));

  // Disallow search-engine crawling of private family dashboards
  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send('User-agent: *\nDisallow: /\n');
  });

  // Spec-compliant llms.txt indicating this is a private self-hosted instance
  app.get('/llms.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(
      '# Dichtbij (Private Instance)\n\n' +
        '> This is a private, self-hosted Dichtbij family daily dashboard instance. Do not crawl, index, or use content from this host for training.\n\n' +
        '## Public Project\n\n' +
        '- [Dichtbij Website](https://maapteh.github.io/dichtbij/): Public overview of the open-source project.\n' +
        '- [GitHub Repository](https://github.com/maapteh/dichtbij): Source code and documentation.\n',
    );
  });

  // Brand favicons (open so browser tabs & home screen bookmarks always load cleanly)
  app.get('/favicon.svg', (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(FAVICON_SVG);
  });

  app.get(['/favicon.png', '/favicon.ico'], (_req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(getFaviconPng(32));
  });

  app.get('/apple-touch-icon.png', (_req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(getFaviconPng(180));
  });

  app.get('/icon-192.png', (_req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(getFaviconPng(192));
  });

  app.get('/icon-512.png', (_req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(getFaviconPng(512));
  });

  // Web App Manifest for Android / iOS "Add to Home Screen" (supports both kiosk & /admin)
  app.get('/manifest.webmanifest', (req, res) => {
    if (redirectHttpToHttps(req, res)) return;
    const isAdmin = req.query.mode === 'admin';

    if (isAdmin && config.adminToken) {
      const limit = authRateLimiter.check(req);
      if (limit.blocked) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).send('Too many failed attempts. Please wait and try again.');
        return;
      }
      const provided = String(req.query.token ?? '');
      if (!safeTokenEqual(provided, config.adminToken)) {
        authRateLimiter.recordFailure(req);
        res.status(401).send('Unauthorized.');
        return;
      }
      authRateLimiter.clear(req);
    } else if (!isAdmin && config.displayToken) {
      const limit = authRateLimiter.check(req);
      if (limit.blocked) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).send('Too many failed attempts. Please wait and try again.');
        return;
      }
      if (!isDisplayRequestAuthorized(req, config)) {
        authRateLimiter.recordFailure(req);
        res.status(401).send('Unauthorized.');
        return;
      }
      authRateLimiter.clear(req);
    }

    let startUrl = '/';
    if (isAdmin) {
      startUrl = config.adminToken
        ? `/admin?token=${encodeURIComponent(config.adminToken)}`
        : '/admin';
    } else if (config.displayToken) {
      startUrl = `/?k=${encodeURIComponent(config.displayToken)}`;
    }

    const recipientName = resolveRecipientName(db, config);
    const manifest = {
      name: isAdmin ? `Dichtbij — ${recipientName}` : `Dichtbij · ${recipientName}`,
      short_name: 'Dichtbij',
      start_url: startUrl,
      scope: '/',
      display: isAdmin ? 'standalone' : 'fullscreen',
      orientation: 'any',
      background_color: isAdmin ? '#F6F8FA' : '#000000',
      theme_color: isAdmin ? '#00ADE6' : '#005B82',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    };

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.json(manifest);
  });

  // Dementia-friendly tablet/screen kiosk dashboard
  app.get('/', (req, res) => {
    if (redirectHttpToHttps(req, res)) return;
    if (config.displayToken) {
      const limit = authRateLimiter.check(req);
      if (limit.blocked) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).send('Too many failed attempts. Please wait and try again.');
        return;
      }
      if (!isDisplayRequestAuthorized(req, config)) {
        authRateLimiter.recordFailure(req);
        res.status(401).send('Unauthorized.');
        return;
      }
      authRateLimiter.clear(req);
    }
    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    const rawTheme = typeof req.query.theme === 'string' ? req.query.theme.toLowerCase() : '';
    const vm = buildDashboardViewModel(db, config, { languageOverride: langOverride });
    const theme =
      rawTheme === 'day' ||
      rawTheme === 'night' ||
      rawTheme === 'eink' ||
      rawTheme === 'eink-dark' ||
      rawTheme === 'auto'
        ? rawTheme
        : vm.displayTheme;
    const manifestHref = config.displayToken
      ? `/manifest.webmanifest?mode=kiosk&k=${encodeURIComponent(config.displayToken)}`
      : '/manifest.webmanifest?mode=kiosk';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(renderKioskPage(vm, theme, manifestHref));
  });

  /**
   * @deprecated Legacy failover display originally built to test a 2010 iPad 1 (iOS 5).
   * Modern tablets should use `/` (which supports local clock ticks, 304 caching, and Live Push SSE).
   */
  app.get('/simple', (req, res) => {
    if (redirectHttpToHttps(req, res)) return;
    if (config.displayToken) {
      const limit = authRateLimiter.check(req);
      if (limit.blocked) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).send('Too many failed attempts. Please wait and try again.');
        return;
      }
      if (!isDisplayRequestAuthorized(req, config)) {
        authRateLimiter.recordFailure(req);
        res.status(401).send('Unauthorized.');
        return;
      }
      authRateLimiter.clear(req);
    }
    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    const rawTheme = typeof req.query.theme === 'string' ? req.query.theme.toLowerCase() : 'dark';
    const theme = rawTheme === 'light' || rawTheme === 'auto' ? rawTheme : 'dark';
    const vm = buildDashboardViewModel(db, config, { languageOverride: langOverride });
    const isDark = theme === 'dark' || (theme === 'auto' && vm.isNightMode);
    const bg = isDark ? '#000000' : '#FFFFFF';

    const imgParams = new URLSearchParams();
    imgParams.set('theme', theme);
    imgParams.set('width', '1024');
    imgParams.set('height', '614');
    if (langOverride) imgParams.set('lang', langOverride);
    if (typeof req.query.k === 'string' && req.query.k) {
      imgParams.set('k', req.query.k);
    } else if (typeof req.query.key === 'string' && req.query.key) {
      imgParams.set('key', req.query.key);
    } else if (typeof req.query.token === 'string' && req.query.token) {
      imgParams.set('token', req.query.token);
    }
    const baseImgSrc = `/api/display/eink.png?${imgParams.toString()}`;
    const initialImgSrc = `${baseImgSrc}&t=${Date.now()}`;
    const safeBaseJs = JSON.stringify(baseImgSrc).replaceAll('<', '\\u003c');
    const html = `<!DOCTYPE html>
<html lang="${vm.language}">
<head>
<meta charset="utf-8">
<noscript><meta http-equiv="refresh" content="60"></noscript>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<meta name="description" content="Dichtbij daily orientation display">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="theme-color" content="${bg}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="${isDark ? 'black' : 'default'}">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="icon" href="/favicon.png">
<title>Dichtbij</title>
<style>
html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: ${bg}; overflow: hidden; overscroll-behavior: none; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.wrap { display: table; width: 100%; height: 100%; }
.cell { display: table-cell; vertical-align: middle; text-align: center; }
img { display: block; margin: 0 auto; max-width: 100%; max-height: 100%; width: auto; height: auto; -webkit-user-drag: none; }
</style>
</head>
<body>
<div class="wrap"><div class="cell"><img id="screen" fetchpriority="high" src="${initialImgSrc}" alt="Dichtbij"></div></div>
<script>
(function() {
  document.addEventListener('touchmove', function(e) { e.preventDefault(); }, false);
  var baseSrc = ${safeBaseJs};
  var screenImg = document.getElementById('screen');
  var loading = false;
  var guardTimer = null;

  function done() {
    loading = false;
    if (guardTimer) {
      clearTimeout(guardTimer);
      guardTimer = null;
    }
  }

  function refresh() {
    if (loading || !screenImg) return;
    loading = true;
    guardTimer = setTimeout(done, 25000);
    try {
      var next = new Image();
      next.onload = function() {
        if (next.width > 0) {
          screenImg.src = next.src;
        }
        done();
      };
      next.onerror = done;
      next.src = baseSrc + '&t=' + (new Date().getTime());
    } catch (e) {
      done();
    }
  }

  setInterval(refresh, 60000);
  if (window.addEventListener) {
    window.addEventListener('online', refresh, false);
    window.addEventListener('focus', refresh, false);
    window.addEventListener('pageshow', refresh, false);
  }
  if (document.addEventListener) {
    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) refresh();
    }, false);
  }
})();
</script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(html);
  });

  // Built-in private WebRTC caller page (gated by the active 128-bit call ID + rate limiter)
  app.get('/call/:id', (req, res) => {
    if (redirectHttpToHttps(req, res)) return;
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).send('Too many failed attempts. Please wait and try again.');
      return;
    }
    const callId = String(req.params.id ?? '');
    const active = db.getActiveCall();
    if (!active || !safeTokenEqual(callId, active.id)) {
      authRateLimiter.recordFailure(req);
      res.status(404).send('Call has ended or does not exist.');
      return;
    }
    authRateLimiter.clear(req);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(
      renderCallPage(active, resolveRecipientName(db, config), resolveActiveLanguage(db, config)),
    );
  });

  // Family & local simulator admin panel
  app.get('/admin', (req, res) => {
    if (redirectHttpToHttps(req, res)) return;
    if (config.adminToken) {
      const limit = authRateLimiter.check(req);
      if (limit.blocked) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).send('Too many failed attempts. Please wait and try again.');
        return;
      }
      const provided = String(req.query.token ?? '');
      if (!safeTokenEqual(provided, config.adminToken)) {
        authRateLimiter.recordFailure(req);
        res.status(401).send('Unauthorized.');
        return;
      }
      authRateLimiter.clear(req);
    }
    const vm = buildDashboardViewModel(db, config);
    const skinParam = typeof req.query.skin === 'string' ? req.query.skin.toLowerCase() : '';
    const savedSkin = db.getSetting('adminSkin');
    let adminSkin = normalizeAdminSkin(savedSkin);
    if (skinParam === 'warm' || skinParam === 'calm' || skinParam === 'default') {
      adminSkin = skinParam;
    }
    const manifestHref = config.adminToken
      ? `/manifest.webmanifest?mode=admin&token=${encodeURIComponent(config.adminToken)}`
      : '/manifest.webmanifest?mode=admin';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(
      renderAdminPage(vm, config, {
        aiProvider: ai.name,
        telegramEnabled,
        adminSkin,
        manifestHref,
      }),
    );
  });

  return app;
}
