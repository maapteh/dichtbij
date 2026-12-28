# AGENTS.md — Dichtbij Guidelines

Engineering, design, and security principles for **Dichtbij** (open-source MIT daily orientation dashboard for loved ones).

---

## 1. Product & Dementia-Friendly Design

- **Calm, dignified, glanceable**: Design like a warm bedside clock or picture frame — never clinical or gadgety. Keep every screen as simple as possible.
- **No truncation ellipses (`…`) on display text**: Prefer clean multi-line wrapping and height-aware layout over cutting off words with `…`, which can confuse older readers.
- **Privacy & explicit consent**: Never add auto-answer or silent drop-in camera/microphone features. Any call feature must always require an explicit tap to answer (standard phone layout: Decline on the left, Answer on the right).
- **Opt-in Beta features**: Experimental features stay **off by default** and **collapsed** in `/admin → Settings`.
- **Natural demo/test data**: Use realistic everyday family names (e.g. `Maarten (zoon)`, `Irene (dochter)`, lowercase relationship labels). Never use real company or brand names in code, comments, or CSS.

---

## 2. Accessibility & UI

- **WCAG 2.2 AAA**: Maintain ≥ 7:1 contrast across Day, OLED Night, E-Ink, and all Admin skins. Always support keyboard navigation, focus rings, and `prefers-reduced-motion`.
- **Consistent icon style**: Use crisp line-art SVGs (`fill="none"`, `stroke="currentColor"`, round caps/joins) on all web UI controls (`/admin`, `/`, `/call/:id`). Keep raw emojis strictly to Telegram chat replies.
- **Mobile & Kiosk-first**: Design for locked tablets and phones (safe-area insets, dynamic viewport height, no rubber-band bounce, clean responsive stacking). Keep **Open Tablet** linking to `/` so the tablet follows its configured theme rather than forcing an override.

---

## 3. Architecture & Code Standards

- **Ultra-light runtime**: Target Node.js 26+ LTS with built-in `node:sqlite`, minimal runtime dependencies, and a shell-free `FROM scratch` distroless Docker image (supporting both `arm64` and `amd64`, with bundled fonts for E-Ink rendering).
- **No deprecated APIs**: Always use current, non-deprecated APIs across Node.js, TypeScript, and dependencies.
- **Centralized, type-safe i18n**: All NL/EN copy for the display, `/admin`, `/call/:id`, and Telegram bot lives in `src/i18n/locales/{nl,en}/` with shared interfaces in `src/i18n/types.ts`. Never add inline `lang === 'nl' ? ... : ...` UI strings outside `src/i18n/` (AI prompt language selection is the only exception).
- **Co-located tests**: Place tests next to source files (`src/**/*.test.ts`). Keep them typechecked by `tsconfig.json`, excluded from `dist/` (`tsconfig.build.json`), and excluded from Docker builds (`.dockerignore`).
- **AI & Offline resilience**: Every AI call must have a timeout and fall back gracefully to original text when the provider is down. Preserve Prepaid SIM / low-data features (`ETag` / `304`, local clock ticking, `localStorage` fallback, SSE Live Push, and overnight polling slowdown).

---

## 4. Security & Privacy

- **OWASP-safe auth**: Use constant-time token comparison (`crypto.timingSafeEqual`) and generic `401 Unauthorized.` responses without leaking token or parameter names.
- **Rate limiting**: Protect all token-gated routes and `/call/:id` endpoints with `authRateLimiter`. Only trust proxy IP headers (`fly-client-ip`, `x-forwarded-for`) from loopback or private proxy addresses.
- **Transport & headers**: Enforce HTTPS redirects behind proxies with strict `Host` and path validation. Preserve `CSP`, `HSTS`, `Permissions-Policy`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex, nofollow`.
- **Minimal unauthenticated surface**: Keep `/api/health` minimal (`{ ok: true }`) and the global JSON body limit tight (large uploads only after `requireAdmin`).
- **Safe parsing & storage**: Parameterized SQLite queries only, linear-time string parsing (no ReDoS), strict filename allowlists, clamped e-ink dimensions, and never commit `fly.toml` or `.env*` secrets.

---

## 5. Verification

Before finishing any code change, all checks must pass with **0 warnings and 0 errors**:

```bash
npm run format && npm run build && npm run check
```

Do **not** commit changes automatically unless explicitly requested.
