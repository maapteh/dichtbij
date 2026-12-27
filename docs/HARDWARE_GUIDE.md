# Hardware Guide — Tablet (Wi-Fi / 4G SIM) & E-Ink Displays

Dichtbij renders the same daily schedule in two formats so families can choose whatever hardware fits their loved one's room and budget:

1. **Tablet / Screen Kiosk** (`http://<your-server>:3000/`)
2. **E-Ink Monochrome PNG** (`http://<your-server>:3000/api/display/eink.png?width=800&height=480`)

---

## Option A: Tablet with Wi-Fi or 4G SIM (Easiest for Most Families)

A mid-size Android tablet (10"–11") or iPad in a simple wooden/acrylic tabletop stand is often the easiest, most reliable option — especially in care homes where Wi-Fi can have login portals.

### Why a 4G SIM tablet works well in care homes
- A budget **4G/LTE tablet** (e.g. Samsung Galaxy Tab A9 LTE or Lenovo Tab LTE) with a cheap IoT/data SIM (Dichtbij uses < 50 MB/month!) stays online without depending on hospital/care-home Wi-Fi.
- Even if cellular signal briefly drops, Dichtbij's kiosk page caches the day's schedule in `localStorage` and keeps updating the clock locally.

### Recommended tablet setup
- **Android**: Install **Fully Kiosk Browser** (or Chrome pinned to home screen), set the start URL to `https://your-dichtbij-server/`, enable *Keep Screen On* and *Auto-Reload on Network Reconnect*, and lock touch navigation so accidental taps cannot leave the dashboard.
- **iPad**: Open Safari → Share → *Add to Home Screen* → launch it → enable **Guided Access** (*Settings → Accessibility → Guided Access*) so they cannot accidentally exit the dashboard.
- **Mounting**: Keep the charging cable neatly routed behind a stand or frame so it looks like a warm bedside clock rather than a gadget.

### Beta Video Calling & Kiosk Ring Sound
Dichtbij includes an optional, off-by-default **Video Calling (Beta)** feature (`/admin → Settings → Video calling`) that runs 100% privately via built-in 1-to-1 WebRTC on your own server.

Because modern browsers block autoplay audio until a page has received a user gesture, configure kiosk sound once during tablet setup:

- **Android (Fully Kiosk Browser)**: Enable **Settings → Web Content Settings → Autoplay Audio** (and grant Camera + Microphone permissions). The ring chime will then play automatically forever, even after reboots.
- **Chromium / Linux Kiosk**: Launch with `--autoplay-policy=no-user-gesture-required`.
- **iPad (Safari / Home Screen PWA)**: Apple enforces autoplay blocking at the OS level. Tap the screen **once** right after opening the dashboard when placing the iPad in its stand — because Dichtbij updates via fetch/SSE without reloading, audio stays unlocked as long as the page remains open.
- **HTTPS required**: Browsers only allow camera & microphone access over `https://` (or `localhost` when testing locally).
- Even if audio is muted or blocked, the incoming call screen shows a full-screen pulsating ring around the caller's photo and a single large **Answer** button.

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
