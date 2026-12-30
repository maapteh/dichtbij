# Hardware Guide — Tablet (Wi-Fi / 4G SIM) & E-Ink Displays

Dichtbij renders the same daily schedule in two formats so families can choose whatever hardware fits their loved one's room and budget:

1. [**Option A: Tablet / Screen Kiosk**](#option-a-tablet-with-wi-fi-or-4g-sim-easiest-for-most-families) (`http://<your-server>:3000/`)
2. [**Option B: E-Ink Monochrome PNG**](#option-b-e-ink-display-paper-like-zero-glare-zero-blue-light) (`http://<your-server>:3000/api/display/eink.png?width=800&height=480`)

---

## Option A: Tablet with Wi-Fi or 4G SIM (Easiest for Most Families)

A mid-size Android tablet (10"–11") or iPad in a simple wooden/acrylic tabletop stand is often the easiest, most reliable option — especially in care homes where Wi-Fi can have login portals.

### Why a 4G SIM tablet works well in care homes
- A budget **4G/LTE tablet** (e.g. Samsung Galaxy Tab A9 LTE or Lenovo Tab LTE) with a cheap prepaid/IoT data SIM stays online without depending on hospital or care-home Wi-Fi.
- Right inside `/admin → Settings`, you can pick the refresh mode that fits your SIM bundle — down to **~2–3 MB/month** in **Ultra-Low Data** (15 min) or **Live Push (SSE)** mode, or **~5–10 MB/month** in **Prepaid SIM** (5 min) mode (using 0-byte `304 Not Modified` caching and automatic overnight slowdown).
- Even if cellular signal briefly drops, Dichtbij's kiosk page caches the day's schedule in `localStorage` and keeps updating the clock locally.

### Recommended tablet setup
- **Android**: Install **Fully Kiosk Browser** (or Chrome pinned to home screen), set the start URL to `https://your-dichtbij-server/`, enable *Keep Screen On* and *Auto-Reload on Network Reconnect*, and lock touch navigation so accidental taps cannot leave the dashboard.
- **iPad**: Open Safari → Share → *Add to Home Screen* → launch it → enable **Guided Access** (*Settings → Accessibility → Guided Access*) so they cannot accidentally exit the dashboard.
- **Mounting**: Keep the charging cable neatly routed behind a stand or frame so it looks like a warm bedside clock rather than a gadget.

### Beta Video Calling & Kiosk Ring Sound
Dichtbij includes an optional, off-by-default **Video Calling (Beta)** feature (`/admin → Video calling`) that runs 100% privately via built-in 1-to-1 WebRTC on your own server — no third-party video servers, no accounts, and no login.

#### How a call works (Sender → Receiver)

<img src="dichtbij-call-beta.png" alt="Dichtbij Beta incoming video call screen on a tablet showing caller photo with pulsating ring, Decline button on the left, and Answer button on the right" width="680" />

1. **Family member (sender)**:
   - Enables Video Calling under `/admin → Video calling`, then sends `/call` in the private Telegram group or clicks **Start video call** in `/admin → Video calling`.
   - Opens the private `/call/<id>` link on their phone or laptop (shows their camera preview and *"Waiting for Mama to answer..."*, with simple **Mute**, **Camera**, optional **Captions**, and **Hang up** controls).
   - Their Telegram or custom **display name** (e.g. *Maarten (zoon)*) and cached profile photo are automatically sent to the tablet.
2. **Loved one on the tablet (receiver)**:
   - A full-screen incoming call screen appears with the caller's photo inside a gentle pulsating ring, a soft repeating chime, and two unmistakable buttons: **Decline** (red, left) and **Answer** (green, right).
   - **Privacy first**: Camera and microphone never turn on automatically — your loved one always chooses whether to tap **Answer** or **Decline**.
   - **Quiet night hours**: Starting new calls (via Telegram `/call` or `/admin`) is automatically blocked during configured night hours (`nightStartHour`–`nightEndHour` in Settings) so a ringing tablet never wakes or disorients your loved one.
   - Tapping **Answer** opens full-screen live video of the caller with audio on and the tablet's own camera **physically off by default** (so your loved one is never unexpectedly visible), plus two clear buttons: **My video on / off** and a large red **Hang up** button (and large, high-contrast live subtitles at the bottom when the caller turns on captions).
   - Tapping **Decline** or **Hang up** on either side ends the call immediately on both screens and returns the tablet to the daily dashboard.

#### Optional 100% On-Device Live Captions (TinyASR WebAssembly)
For loved ones who are hard of hearing, you can optionally enable **Live captions (100% on-device)** under `/admin → Video calling`:

- **Off by default**: When set to **Off**, the Captions button is hidden, the `/api/call/:id/asr/:file` endpoint returns `404`, and `/call/:id` keeps the strict default CSP.
- **Single-language allowlist**: Choose **Dutch** (~41 MB one-time download) or **English** (~36 MB one-time download). Only that single language pack is permitted on your server.
- **100% private — zero cloud speech API**: Speech recognition runs locally on the **caller's** device inside a sandboxed multi-threaded [TinyASR](https://github.com/dkaraush/tinyasr) WebAssembly worker (`COOP`/`COEP` is scoped strictly to `/call/:id`). Audio never leaves the caller's device; only plain text is sent over the encrypted WebRTC DataChannel to the tablet (0 MB model download on a Prepaid SIM tablet).
- **Supply-chain verified & auto-cached**: Every WASM binary and model file is commit-pinned, verified against exact byte size and SHA-256 before caching in `./data/asr/` (with `.sha256` sidecars) and in the caller's browser Cache API. Maintainers can check for or apply upstream updates with `npm run check:tinyasr` (or `npm run check:tinyasr -- --write`).

#### Kiosk ring-sound & browser setup
Because modern browsers block autoplay audio until a page has received a user gesture, configure kiosk sound once during tablet setup:

- **Android (Fully Kiosk Browser)**: Enable **Settings → Web Content Settings → Autoplay Audio** (and grant Camera + Microphone permissions). The ring chime will then play automatically forever, even after reboots.
- **Chromium / Linux Kiosk**: Launch with `--autoplay-policy=no-user-gesture-required`.
- **iPad (Safari / Home Screen PWA)**: Apple enforces autoplay blocking at the OS level. Tap the screen **once** right after opening the dashboard when placing the iPad in its stand — because Dichtbij updates via fetch/SSE without reloading, audio stays unlocked as long as the page remains open.
- **HTTPS required**: Browsers only allow camera & microphone access over `https://` (or `localhost` when testing locally).
- **Recommended refresh mode**: Set **Refresh mode** to **Live push (SSE)** in `/admin → Settings` so incoming calls ring the tablet instantly (~100 ms).
- **On 4G SIM (without Wi-Fi)**: While the daily dashboard itself uses only ~2–10 MB/month, a live video call uses roughly **~3–8 MB per minute**. Direct peer-to-peer WebRTC (STUN) works on most 4G networks, though some strict mobile carriers (symmetric NAT / CGNAT) may block direct P2P video without a TURN relay.
- Even if audio is muted or blocked, the incoming call screen shows the full-screen pulsating ring around the caller's photo.

---

## Option B: E-Ink Display (Paper-Like, Zero Glare, Zero Blue Light)

E-ink looks like printed paper on a nightstand or wall and emits no light at night.

### Supported endpoint
Fetch a crisp black-and-white PNG tailored to your panel's exact resolution:

```
GET /api/display/eink.png?width=800&height=480
```

Common resolutions:
- **Waveshare 7.5" / Inkplate 6 / TRMNL**: `width=800&height=480`
- **M5Paper (4.7" ESP32 E-Ink)**: `width=960&height=540`
- **Inkplate 10 (9.7")**: `width=1200&height=825`
- **Waveshare 10.3" / Boox**: `width=1404&height=1872`

### M5Paper Bedside E-Ink (`960×540` via `/api/display/eink.png?width=960&height=540`)
<img src="dichtbij-m5paper-frame.png" alt="Dichtbij on a compact 4.7-inch M5Paper bedside e-ink display" width="680" />

### Minimal Raspberry Pi + Waveshare 7.5" Python Refresh Loop

On a Raspberry Pi Zero 2 W (Wi-Fi or USB 4G LTE dongle) connected to a Waveshare 7.5" e-Paper HAT, run a simple cron job every 15 minutes:

```python
import io
import urllib.request
from PIL import Image
from waveshare_epd import epd7in5_V2

URL = "http://your-dichtbij-server:3000/api/display/eink.png?width=800&height=480"

with urllib.request.urlopen(URL, timeout=15) as resp:
    img = Image.open(io.BytesIO(resp.read())).convert("1")

epd = epd7in5_V2.EPD()
epd.init()
epd.display(epd.getbuffer(img))
epd.sleep()
```

### Boox / Android E-Ink Tablet
Open `http://your-dichtbij-server:3000/?theme=eink` in full-screen browser mode — it uses pure black-on-white contrast with zero animations or shadows so e-ink panels stay razor sharp without ghosting.
