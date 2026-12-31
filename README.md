# Dichtbij - Calm Daily Dashboard to Stay Close to Loved Ones

**Dichtbij** *(Dutch for "close by")* is a free, open-source (MIT), self-hostable daily dashboard designed to bring calm, orientation, and warmth to a loved one living away from family.

🌐 **Project Website**: [maapteh.github.io/dichtbij](https://maapteh.github.io/dichtbij/) *(bilingual NL / EN overview + [1-minute demo video](https://maapteh.github.io/dichtbij/#demo))*

![Dichtbij — Calm daily dashboard for loved ones with Telegram bot, weekly menu OCR, activities, and private video calling](docs/dichtbij-intro.png)

Control everything from **both** your **private family Telegram group** and/or the **built-in Family Admin web app** (`/admin`) - use Telegram on the go, `/admin` from any browser, or both together in real time.

### Day Mode (Family Admin + Live E-Ink Preview)
![Dichtbij Day Mode - Family Admin and Live 800x480 E-Ink Preview](docs/dichtbij-preview-day.jpg)

### Night Mode (OLED Dark Admin + Dark E-Ink Preview)
![Dichtbij Night Mode - OLED Dark Admin and Dark E-Ink Preview](docs/dichtbij-preview-night.jpg)

### 7.5" Matte E-Ink Display (`800×480` via `/api/display/eink.png`)
<img src="docs/dichtbij-eink-frame.png" alt="Dichtbij on a 7.5-inch matte e-ink frame showing day, time, meals, activities, visit, and family note" width="760" />

### Private Family Telegram Bot
<img src="docs/dichtbij-telegram.jpg" alt="Dichtbij Private Family Telegram Bot" width="380" />

## What It Does

- **Controlled from both Telegram *and* the Family Admin Web App (`/admin`)**:
  - **Private Family Telegram Bot**: Family members coordinate straight from their private group chat (`/note`, `/visit`, `/visits`, `/activity`, `/activities`, `/menu` photo OCR, `/screen`, `/clear`) - locked down to your private group ID.
  - **Family Admin Web App (`/admin`)**: Accessible (WCAG 2.2 AA/AAA) visual control panel with live tabbed **E-Ink & Tablet** previews, in-place **Day / OLED Night Mode** toggle, **NL / EN** language switcher, activity editing, weekly menu photo upload, and **Telegram Display Names & Synonyms** - works 100% even without Telegram.
- **Calm, glanceable daily screen** (works on **tablets** *and* **e-ink displays**):
  - Huge, unmistakable **day of the week, part of day** (*Morning / Afternoon / Evening / Night*), date, and clock.
  - **Upcoming meals** - shows any scheduled meal (breakfast, lunch, dinner, or snack) in chronological order, rolling over 20 minutes after start time only when another meal follows on the same day (staying calmly on today's last meal until midnight, and auto-pruning stale meals older than 7 days).
  - **Today's activities** - one-off or weekly repeating activities with start & end times (e.g. singing every Wednesday 10:00–11:00), automatically hidden once finished.
  - **Who is visiting today** (with their **Telegram profile photo** automatically shown, plus the next upcoming visitor so they always know someone is coming).
  - **1–2 gentle family notes**, written in short, reassuring sentences with optional sender avatars.
  - **Telegram Display Names & Synonyms** - map Telegram handles/IDs to familiar display names (e.g. `@maapteh` → `Maarten (zoon)`) and optional synonyms (e.g. `Maarten`, `Pap`) so posts and visits from both Telegram and `/admin` share the same friendly name and locally cached Telegram profile photo.
  - **Prepaid SIM & Low-Data Ready (No Wi-Fi Needed)** - configurable right inside `/admin → Settings`: choose **Live Push (SSE)** for instant updates (~2–3 MB/mo, ideal when plugged in), or **Prepaid SIM** (5 min, ~5–10 MB/mo) / **Ultra-Low Data** (15 min, ~2–3 MB/mo) with 0-byte `304 Not Modified` caching, overnight slowdown, and a locally ticking clock.
  - Automatic **warm night mode** (configurable hours in Settings), **WCAG AAA** text contrast, and **offline caching** if Wi-Fi or 4G briefly drops.
- **Dementia-Friendly AI (Provider-Agnostic)**:
  - **AI Message Simplifier**: Family writes normally → AI gently rewrites into 1–2 short, calm sentences (resolving relative dates like *"tomorrow"* into actual weekdays, removing stressful filler or memory-testing questions) with one-tap approval.
  - **Weekly Menu Photo OCR**: Snap a photo of a weekly menu → Vision AI extracts each day's evening dinner + dessert → confirm once → the screen updates automatically every evening.
  - **Privacy-first AI choice**: Recommended with **local Ollama** (`AI_PROVIDER=ollama`) so family notes and menu photos never leave your home network — or use **`AI_PROVIDER=none`** (100% manual, hides menu photo OCR and AI simplify), **Google Gemini** (`gemini-3.5-flash-lite`), **OpenAI**, or **mock mode** for local testing.
- **Optional Beta Features** (all off by default — opt in under `/admin`):
  - **Private 1-to-1 Video Calling (Beta)** (`/admin → Video calling`): Built-in WebRTC on your own server (no third-party video servers, no accounts, no login).
    - **Sender (family)**: Enable under `/admin → Video calling`, then send `/call` in Telegram or click **Start video call** in `/admin` and open the private `/call/<id>` link on your phone/laptop. Automatically blocked during configured night hours, with a 60-second unanswered ring timeout.
    - **Receiver (tablet)**: Sees the caller's photo & display name with a pulsating ring and gentle chime, with **Decline** (left) and **Answer** (right) — never auto-answered, and the tablet's own camera starts **physically off by default** (**My video on / off** + **Hang up**).
    - **100% On-Device Live Captions (optional, off by default)**: Pick a single caption language (`nl` or `en`) under `/admin → Video calling` to run [TinyASR](https://github.com/dkaraush/tinyasr) multi-threaded WebAssembly directly in the caller's browser. Zero audio ever leaves the caller's device — only plain caption text travels over the encrypted WebRTC DataChannel to high-contrast WCAG AAA subtitles on the tablet. All WASM/model files are commit-pinned, exact-size & SHA-256 verified, and lazily cached in `./data/asr/` (update check: `npm run check:tinyasr`).
    - See the dedicated [**Video Calling & On-Device Captions guide**](https://maapteh.github.io/dichtbij/video-calling.html) and [docs/HARDWARE_GUIDE.md](docs/HARDWARE_GUIDE.md#beta-video-calling--kiosk-ring-sound) for the full walkthrough and kiosk ring-sound configuration.
  - **Daily Reminders (Beta)** (`/admin → Reminders`): Gentle one-off or weekly repeating reminders shown in the left column on both Tablet and E-Ink. Choose **Read-only** or **Checkable on tablet** (tapping crosses the item out with a strikethrough for the rest of the day; repeating items automatically reset each morning, and past one-off items are automatically removed).
  - **Night Reassurance (Beta)** (`/admin → Night reassurance`): During configured night hours (`nightStartHour`–`nightEndHour`), replaces the top-left meal slot on both Tablet and E-Ink with a calm crescent moon and a custom reassuring message (e.g. *"You can sleep peacefully now — It is nighttime. You are safe at home."*), switching back to meals automatically in the morning.

---

## Quick Start (Local Testing in 2 Minutes)

Requires **Node.js 26 LTS+** (uses built-in SQLite — no external database needed).

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Copy environment config - works out-of-the-box even without .env!
cp .env.example .env

# 3. Start in development mode
npm run dev

# Optional: lint, typecheck, and run tests
npm run lint && npm run typecheck && npm test
```

Open:
- **Tablet Kiosk Display**: http://localhost:3000
- **Family & Test Panel**: http://localhost:3000/admin
- **E-Ink Monochrome PNG (800×480)**: http://localhost:3000/api/display/eink.png *(add `?theme=dark` or `?theme=light`; defaults to automatic day/night)*
- **Theme previews**: `/?theme=day`, `/?theme=night`, `/?theme=eink`, `/?theme=eink-dark`, `/?lang=nl`, `/?lang=en`

---

## Connecting Telegram & AI

### 1. Create & Lock Down Your Private Family Telegram Bot

1. **Create the bot with `@BotFather`**:
   - Message `@BotFather` on Telegram, run `/newbot`, and copy the HTTP API token into `TELEGRAM_BOT_TOKEN` in `.env`.
   - Leave `@BotFather`'s default **Group Privacy = Enabled** - with `/note`, `/visit`, and `/menu` captions/replies, the bot never receives your family's casual messages or personal photos.
2. **Start Dichtbij and open the bot once**:
   - Run `npm run dev` (you should see `[Telegram] Connected as @<your_bot>`).
   - Open your new bot directly via the `t.me/<your_bot>` link from `@BotFather` and tap **Start** (brand-new bots don't appear in Telegram search/contacts until opened once).
3. **Add the bot to your private family group**:
   - Open your existing family group (or tap **New Group** to create a private one) and add `@<your_bot>` as a member.
   - *(Tip: from the bot's profile header, you can also tap **Add to Group or Channel**.)*
4. **Lock down who can join the group & use the bot**:
   - In your group's **Manage Group / Edit** settings:
     - Keep **Group Type → Private** (never searchable).
     - Turn **Permissions → Add Users / Add Members OFF** so only you (the owner) can invite family members (keep **Send Messages ON** so the bot can reply).
     - Add family directly via **Add Members** rather than sharing an invite link (if you ever create a new link under **Invite Links → Create a New Link**, enable **Request Admin Approval**).
   - **After** adding the bot to your family group, optionally message `@BotFather` → `/mybots` → select your bot → **Bot Settings → Allow Groups? → Turn off**. The bot stays in your existing family group, and nobody else can add it to another group.
5. **Save the Chat ID in `.env` and restart**:
   - Send `/whoami` inside your family group to get its negative **Chat ID** (e.g. `-1001234567890`).
   - Add `TELEGRAM_FAMILY_CHAT_ID=<group_chat_id>` to `.env` - everyone in that private family group can now use the bot, while all other groups and private DMs from strangers are blocked.
   - *(Optional)* Add your numeric User ID(s) to `TELEGRAM_ALLOWED_USER_IDS` if you also want to DM the bot privately.
   - Restart `npm run dev`.
   - **Supergroup note**: Changing group permissions can upgrade a basic group to a Telegram Supergroup, changing its Chat ID to a `-100...` number. If the bot stops replying after changing permissions, run `/whoami` again (or check the server log), update `TELEGRAM_FAMILY_CHAT_ID` in `.env`, and restart.

### 2. Choose an AI Provider (in `.env`)

- `AI_PROVIDER=ollama` + local `gemma3:4b` or `llama3.2` / `llama3.2-vision` (**recommended for full privacy**: 100% local, zero family notes or menu photos ever leave your home network)
- `AI_PROVIDER=none` (**100% manual / zero AI**: hides Menu Photo OCR and AI Simplify in `/admin` and Telegram — zero API keys, zero model footprint)
- `AI_PROVIDER=gemini` + `GEMINI_API_KEY=...` (easy cloud option: strong vision OCR + generous free tier)
- `AI_PROVIDER=openai` + `OPENAI_API_KEY=...` (cloud option)
- `AI_PROVIDER=mock` (local demo/test mode with sample OCR meals)

### Telegram Commands

| Action / Command | What it does |
| --- | --- |
| `/note <message>` *(or plain DM)* | Simplifies a message with AI and shows an Approve / Original / Cancel preview |
| Send a **photo** with caption `/menu` *(or reply `/menu` to a photo, or send any photo in DM)* | Extracts each day's evening dinner with Vision AI and asks to confirm saving the week (casual family photos in a group are ignored) |
| `/visit <day> <time> [note]` | Schedules your visit automatically using your Telegram name & avatar (supports `today`/`vandaag`, `tomorrow`/`morgen`, weekday names, or `YYYY-MM-DD`) |
| `/visits` | Shows a 7-day family visit overview (flagging days without visitors) |
| `/activity <day\|every days> <start>-<end> <title>` | Adds a one-off or weekly repeating activity (e.g. `/activity elke ma,wo,vr 10:30-11:30 Koffie & muziek`) |
| `/activities` | Lists scheduled activities with one-tap remove buttons |
| `/menu` | Lists upcoming saved meals |
| `/screen` | Sends a live PNG image of what is currently on the display |
| `/clear` | Lets you remove active messages from the screen |

---

## Accessibility & Custom Skinning

Both the **daily display** and the **Family Admin web app (`/admin`)** are built for **WCAG 2.2 AA/AAA** accessibility across keyboard, screen-reader, voice-control, and low-vision users:

- **High-contrast palettes**: WCAG AAA contrast (≥ 7:1) across Day, Night, E-Ink, and OLED Dark modes.
- **Full keyboard navigation**: First-`Tab` **Skip to actions** link, arrow-key preview tabs (`role="tablist"`), automatic focus on the first form field when opening any action, and focus restoration when returning to the menu.
- **Screen-reader & voice-control support**: Localized landmark/group labels (`Taal` / `Language`), `aria-current="page"` and `aria-pressed` states on toggles and language buttons, `lang` attributes on language choices, `aria-hidden` decorative flags, labeled external-link icons (`Opens in new window` / `Opent in nieuw venster`), and inline `role="status"` / `role="alert"` feedback (no blocking browser `alert()` dialogs).
- **Motion & touch comfort**: Respects `@media (prefers-reduced-motion: reduce)` and uses generous touch target sizes (44px inputs, ≥ 36px action buttons).
- **Easy re-skinning**: All colors in `/admin` (`src/server/views/admin/styles.ts`) and the tablet display (`src/server/views/kiosk.ts`) are tokenized via CSS custom properties (`:root` and `body.dark-mode`).

---

## Self-Hosting with Docker (Raspberry Pi or Small Server)

```bash
cp .env.example .env
# Edit .env with your Telegram & AI settings
npm run docker:up       # or: docker compose up -d --build
```

Available npm shortcuts: `npm run docker:build`, `npm run docker:up` (background), `npm run docker:start` (foreground), `npm run docker:logs`, `npm run docker:down`, and `npm run docker:preview` (isolated demo container on port `3001` with mock AI).

The container uses a multi-stage **distroless (`FROM scratch`)** runtime image containing only Node 26, its 3 musl/C++ runtime libraries, CA certificates, two Liberation Sans `.ttf` files, and production `node_modules` — no shell, no `apk`/`npm`/`yarn`/`corepack`, and no `fontconfig`/`freetype` libraries — running as non-root UID `1000` with `read_only: true`, `cap_drop: [ALL]`, and `no-new-privileges`.

All data is stored locally inside `./data/` (SQLite database at `./data/dichtbij.db` plus cached Telegram avatars in `./data/avatars/`).

> **Hosting publicly on the internet?** Set both `ADMIN_TOKEN` (protects `/admin` and write APIs) and `DISPLAY_TOKEN` (protects `/`, `/api/dashboard`, `/api/display/eink.png`, and `/api/avatars/*` - open the screen with `https://your-domain/?k=YOUR_DISPLAY_TOKEN` or `/api/display/eink.png?k=YOUR_DISPLAY_TOKEN`).

---

## Hardware Guides (Tablet + SIM/Wi-Fi or E-Ink Frame)

See [docs/HARDWARE_GUIDE.md](docs/HARDWARE_GUIDE.md) for:
- Setting up a [**dedicated Android/iPad tablet**](docs/HARDWARE_GUIDE.md#option-a-tablet-with-wi-fi-or-4g-sim-easiest-for-most-families) with a low-cost **4G SIM card** or Wi-Fi in locked kiosk mode.
- Enabling **ring sound / autoplay audio** in kiosk mode and optional **on-device live captions** if you opt in to [**Video Calling (Beta)**](docs/HARDWARE_GUIDE.md#beta-video-calling--kiosk-ring-sound) (`/admin → Video calling`).
- Connecting an [**e-ink display**](docs/HARDWARE_GUIDE.md#option-b-e-ink-display-paper-like-zero-glare-zero-blue-light) (Raspberry Pi + Waveshare 7.5"/10.3", M5Paper, Inkplate, TRMNL, or Kindle) to `/api/display/eink.png`.

---

## License

MIT - free to use, modify, and share with any family who needs it.
