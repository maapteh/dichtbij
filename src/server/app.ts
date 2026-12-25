import express, { type Express } from 'express';
import type { AIProvider } from '../ai/index.js';
import type { AppConfig } from '../config.js';
import type { MamaDatabase } from '../db/database.js';
import { buildDashboardViewModel } from '../display/viewModel.js';
import { isDisplayRequestAuthorized, safeTokenEqual } from './auth.js';
import { createAuthRateLimiter } from './rateLimit.js';
import { createApiRouter } from './routes/api.js';
import { normalizeAdminSkin, renderAdminPage } from './views/admin.js';
import { FAVICON_SVG, getFaviconPng } from './views/brand.js';
import { renderKioskPage } from './views/kiosk.js';

export { isDisplayRequestAuthorized, safeTokenEqual } from './auth.js';

export function createServerApp(deps: {
  db: MamaDatabase;
  config: AppConfig;
  ai: AIProvider;
  telegramEnabled: boolean;
}): Express {
  const { db, config, ai, telegramEnabled } = deps;
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'no-referrer');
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

  // Dementia-friendly tablet/screen kiosk dashboard
  app.get('/', (req, res) => {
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
    const rawTheme = typeof req.query.theme === 'string' ? req.query.theme.toLowerCase() : 'auto';
    const theme =
      rawTheme === 'day' || rawTheme === 'night' || rawTheme === 'eink' || rawTheme === 'eink-dark'
        ? rawTheme
        : 'auto';
    const vm = buildDashboardViewModel(db, config, { languageOverride: langOverride });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(renderKioskPage(vm, theme));
  });

  // Ultra-compatible legacy display (very old iPads :))
  // Uses pure HTML + meta refresh wrapping the server-rendered PNG (no modern JS/CSS required).
  app.get('/simple', (req, res) => {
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

  // Family & local simulator admin panel
  app.get('/admin', (req, res) => {
    const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const host = req.header('host');
    if (forwardedProto === 'http' && host) {
      res.redirect(301, `https://${host}${req.originalUrl}`);
      return;
    }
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
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(renderAdminPage(vm, config, { aiProvider: ai.name, telegramEnabled, adminSkin }));
  });

  return app;
}
