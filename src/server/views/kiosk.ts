import type { DashboardViewModel } from '../../display/viewModel.js';
import { escapeHtml } from './admin/sections.js';

export function renderKioskPage(
  initialData: DashboardViewModel,
  themeOverride: 'auto' | 'day' | 'night' | 'eink' | 'eink-dark' = 'auto',
): string {
  const initialJson = JSON.stringify(initialData).replaceAll('<', '\\u003c');
  let initialTheme = themeOverride;
  if (themeOverride === 'auto') {
    initialTheme = initialData.isNightMode ? 'night' : 'day';
  }

  return `<!DOCTYPE html>
<html lang="${escapeHtml(initialData.language)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="description" content="Dichtbij daily orientation dashboard for ${escapeHtml(initialData.recipientName)}" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="theme-color" content="${initialTheme === 'night' || initialTheme === 'eink-dark' ? '#000000' : '#F6F8FA'}" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <title>${escapeHtml(initialData.recipientName)} - Dashboard</title>
  <style>
    :root {
      --bg: #F6F8FA;
      --surface: #FFFFFF;
      --surface-highlight: #003B56;
      --surface-highlight-text: #FFFFFF;
      --text: #111827;
      --text-muted: #4B5563;
      --border: #D9DEE7;
      --divider: #E5E7EB;
      --accent: #005B82;
      --accent-text: #FFFFFF;
      --accent-soft: #EBF9FF;
      --visit-bg: #F0F9FF;
      --visit-border: #7DD3FC;
      --msg-bg: #F4F7FA;
      --msg-border: #CBD8E6;
      --shadow: 0 4px 18px rgba(0, 31, 46, 0.06);
    }

    body[data-theme="night"] {
      --bg: #12100E;
      --surface: #1D1A17;
      --surface-highlight: #3D2E1E;
      --surface-highlight-text: #FFF3DC;
      --text: #F2E8D8;
      --text-muted: #B8AA96;
      --border: #332D26;
      --divider: #352F28;
      --accent: #E0A96D;
      --accent-text: #000000;
      --accent-soft: #2A231B;
      --visit-bg: #231E18;
      --visit-border: #5C472E;
      --msg-bg: #1B1E22;
      --msg-border: #323A44;
      --shadow: none;
    }

    body[data-theme="eink"] {
      --bg: #FFFFFF;
      --surface: #FFFFFF;
      --surface-highlight: #000000;
      --surface-highlight-text: #FFFFFF;
      --text: #000000;
      --text-muted: #222222;
      --border: #000000;
      --divider: #B0B0B0;
      --accent: #000000;
      --accent-text: #FFFFFF;
      --accent-soft: #FFFFFF;
      --visit-bg: #FFFFFF;
      --visit-border: #000000;
      --msg-bg: #FFFFFF;
      --msg-border: #000000;
      --shadow: none;
    }

    body[data-theme="eink-dark"] {
      --bg: #000000;
      --surface: #000000;
      --surface-highlight: #000000;
      --surface-highlight-text: #FFFFFF;
      --text: #FFFFFF;
      --text-muted: #D8D8D8;
      --border: #FFFFFF;
      --divider: #555555;
      --accent: #FFFFFF;
      --accent-text: #000000;
      --accent-soft: #000000;
      --visit-bg: #000000;
      --visit-border: #FFFFFF;
      --msg-bg: #000000;
      --msg-border: #FFFFFF;
      --shadow: none;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html, body {
      width: 100%;
      height: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
      overscroll-behavior: none;
      touch-action: none;
      overflow: hidden;
    }

    .shell {
      min-height: 100vh;
      min-height: 100dvh;
      max-width: 1440px;
      margin: 0 auto;
      padding: clamp(18px, 3vw, 40px);
      display: flex;
      flex-direction: column;
      gap: clamp(18px, 2.4vw, 32px);
    }

    .offline-banner {
      display: none;
      padding: 12px 18px;
      border-radius: 14px;
      border: 2px solid var(--visit-border);
      background: var(--visit-bg);
      color: var(--text);
      font-size: 1.05rem;
      font-weight: 600;
    }
    .offline-banner.visible {
      display: block;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      padding-bottom: clamp(8px, 1.4vw, 16px);
      flex-wrap: wrap;
    }

    .day-block {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .day-line {
      font-size: clamp(2.2rem, 5vw, 4rem);
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.08;
    }

    .day-part {
      color: var(--accent);
    }

    .date-greeting {
      font-size: clamp(1.25rem, 2.3vw, 1.9rem);
      color: var(--text-muted);
      font-weight: 500;
    }

    .clock {
      font-size: clamp(3rem, 6.8vw, 5.4rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }

    .grid {
      flex: 1;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: clamp(22px, 3vw, 42px);
      align-items: start;
    }

    @media (max-width: 860px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }

    .column {
      display: flex;
      flex-direction: column;
      gap: 0;
    }

    .panel {
      background: transparent;
      border: none;
      border-radius: 0;
      padding: 0;
      box-shadow: none;
    }

    .panel-title {
      font-size: clamp(1.1rem, 1.7vw, 1.4rem);
      font-weight: 700;
      color: var(--text-muted);
      margin-bottom: 14px;
    }

    .meal-list {
      display: flex;
      flex-direction: column;
    }

    .activity-list {
      display: flex;
      flex-direction: column;
    }

    .activity-card {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .activity-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    .activity-time {
      font-size: clamp(1.05rem, 1.7vw, 1.35rem);
      font-weight: 700;
      color: var(--accent);
      font-variant-numeric: tabular-nums;
    }

    .activity-badge {
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: var(--accent);
      color: var(--accent-text);
    }

    .activity-title {
      font-size: clamp(1.3rem, 2.2vw, 1.75rem);
      font-weight: 800;
      line-height: 1.25;
    }

    .activity-location {
      font-size: clamp(1rem, 1.5vw, 1.2rem);
      color: var(--text-muted);
      font-weight: 500;
    }

    .dinner-card {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .dinner-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }

    .dinner-when {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: clamp(1.15rem, 1.9vw, 1.5rem);
      font-weight: 700;
      color: var(--accent);
      font-variant-numeric: tabular-nums;
    }

    .dinner-icon {
      width: 30px;
      height: 30px;
      flex-shrink: 0;
    }

    .badge {
      padding: 6px 15px;
      border-radius: 999px;
      font-size: clamp(0.88rem, 1.3vw, 1.02rem);
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      background: var(--accent);
      color: var(--accent-text);
    }

    .dinner-card.is-upcoming .badge {
      background: transparent;
      color: var(--accent);
      border: 2px solid var(--accent);
    }

    .dinner-title {
      font-size: clamp(1.7rem, 3vw, 2.45rem);
      font-weight: 800;
      line-height: 1.26;
      letter-spacing: -0.01em;
    }

    .dinner-desc {
      font-size: clamp(1.15rem, 1.8vw, 1.45rem);
      font-weight: 500;
      line-height: 1.35;
      color: var(--text-muted);
    }

    .visit-list {
      display: flex;
      flex-direction: column;
    }

    .visit-card {
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .visit-body {
      min-width: 0;
      flex: 1;
    }

    .visit-avatar {
      width: 58px;
      height: 58px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid var(--accent);
      flex-shrink: 0;
      background: var(--surface);
    }

    .visit-avatar-fallback {
      width: 54px;
      height: 54px;
      border-radius: 50%;
      border: 2px solid var(--border);
      background: var(--surface);
      color: var(--accent);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.35rem;
      font-weight: 800;
      flex-shrink: 0;
    }

    .visit-time {
      font-size: clamp(1.1rem, 1.7vw, 1.35rem);
      font-weight: 700;
      color: var(--accent);
      margin-bottom: 4px;
    }

    .visit-name {
      font-size: clamp(1.5rem, 2.5vw, 2.1rem);
      font-weight: 800;
      line-height: 1.2;
    }

    .visit-note {
      margin-top: 6px;
      font-size: clamp(1.1rem, 1.7vw, 1.35rem);
      color: var(--text-muted);
      line-height: 1.35;
    }

    .message-list {
      display: flex;
      flex-direction: column;
    }

    .message-card {
      padding: 0;
    }

    .message-text {
      font-size: clamp(1.35rem, 2.3vw, 1.9rem);
      font-weight: 600;
      line-height: 1.42;
    }

    .message-from {
      margin-top: 10px;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 10px;
      font-size: clamp(1.1rem, 1.8vw, 1.4rem);
      font-weight: 700;
      color: var(--accent);
    }

    .message-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      object-fit: cover;
      border: 1.5px solid var(--accent);
      flex-shrink: 0;
      background: var(--surface);
    }

    .empty-text {
      font-size: clamp(1.2rem, 1.9vw, 1.5rem);
      color: var(--text-muted);
      line-height: 1.45;
    }

    .has-divider {
      padding-bottom: clamp(20px, 2.4vw, 28px);
      margin-bottom: clamp(20px, 2.4vw, 28px);
      border-bottom: 1px solid var(--divider);
    }
  </style>
</head>
<body data-theme="${initialTheme}">
  <main class="shell">
    <div id="offline-banner" class="offline-banner"></div>

    <header class="header">
      <div class="day-block">
        <h1 class="day-line">
          <span id="weekday"></span> · <span id="part-of-day" class="day-part"></span>
        </h1>
        <div class="date-greeting" id="date-greeting"></div>
      </div>
      <div class="clock" id="clock"></div>
    </header>

    <section class="grid">
      <div class="column">
        <div class="meal-list" id="meal-list"></div>
        <div class="activity-list" id="activity-list"></div>
      </div>

      <div class="column">
        <div class="visit-list" id="visit-list"></div>

        <article class="panel">
          <h2 class="panel-title" id="messages-title"></h2>
          <div class="message-list" id="message-list"></div>
        </article>
      </div>
    </section>
  </main>

  <script>
    const INITIAL_DATA = ${initialJson};
    const THEME_OVERRIDE = ${JSON.stringify(themeOverride)};
    const STORAGE_KEY = 'dichtbij_dashboard_last_good_v1';
    const PAGE_PARAMS = new URLSearchParams(window.location.search);
    const DISPLAY_KEY = PAGE_PARAMS.get('k') || PAGE_PARAMS.get('key') || '';

    let currentData = INITIAL_DATA;
    let lastSuccessfulSync = Date.now();

    function withDisplayKey(url) {
      if (!DISPLAY_KEY || !url) return url;
      const sep = url.includes('?') ? '&' : '?';
      return url + sep + 'k=' + encodeURIComponent(DISPLAY_KEY);
    }

    function escapeText(str) {
      const div = document.createElement('div');
      div.textContent = str ?? '';
      return div.innerHTML;
    }

    function applyTheme(vm) {
      if (THEME_OVERRIDE !== 'auto') {
        document.body.setAttribute('data-theme', THEME_OVERRIDE);
      } else {
        document.body.setAttribute('data-theme', vm.isNightMode ? 'night' : 'day');
      }
    }

    function render(vm) {
      currentData = vm;
      applyTheme(vm);

      document.getElementById('weekday').textContent = vm.weekday;
      document.getElementById('part-of-day').textContent = vm.partOfDayLabel;
      document.getElementById('date-greeting').textContent = vm.shortDate;
      document.getElementById('clock').textContent = vm.timeString;
      document.getElementById('offline-banner').textContent = vm.labels.offlineBanner;

      document.getElementById('messages-title').textContent = vm.labels.messagesTitle;

      const hasActivities = Boolean(vm.todayActivities && vm.todayActivities.length > 0);
      const hasMessages = Boolean(vm.messages && vm.messages.length > 0);

      const mealList = document.getElementById('meal-list');
      const dinner = vm.featuredDinner || (vm.todayMeals && vm.todayMeals[0]) || null;
      const dinnerDivider = hasActivities ? ' has-divider' : '';
      if (!dinner) {
        mealList.innerHTML = '<div class="dinner-card' + dinnerDivider + '"><p class="empty-text">' + escapeText(vm.labels.mealsEmpty) + '</p></div>';
      } else {
        const cardClass = (dinner.isToday ? 'dinner-card is-today' : 'dinner-card is-upcoming') + dinnerDivider;
        const badgeText = dinner.badgeLabel || vm.labels.nextBadge;
        const whenText = dinner.dayLabel || (dinner.time + ' · ' + dinner.mealTypeLabel);
        const desc = dinner.description
          ? '<div class="dinner-desc">' + escapeText(dinner.description) + '</div>'
          : '';
        const clocheIcon =
          '<svg class="dinner-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="14" cy="6" r="1.8" fill="currentColor" />' +
            '<path d="M4 20a10 10 0 0 1 20 0" />' +
            '<line x1="2" y1="21" x2="26" y2="21" />' +
          '</svg>';
        mealList.innerHTML =
          '<div class="' + cardClass + '">' +
            '<div class="dinner-header">' +
              '<div class="dinner-when">' + clocheIcon + '<span>' + escapeText(whenText) + '</span></div>' +
              '<span class="badge">' + escapeText(badgeText) + '</span>' +
            '</div>' +
            '<div class="dinner-title">' + escapeText(dinner.title) + '</div>' +
            desc +
          '</div>';
      }

      const actList = document.getElementById('activity-list');
      if (!hasActivities) {
        actList.innerHTML = '';
      } else {
        const shownActs = vm.todayActivities.slice(0, 3);
        actList.innerHTML = shownActs.map((act, idx) => {
          const divider = idx < shownActs.length - 1 ? ' has-divider' : '';
          const badge = act.isNow
            ? '<span class="activity-badge">' + escapeText(vm.labels.nowBadge || 'Nu') + '</span>'
            : '';
          const loc = act.location
            ? '<div class="activity-location">' + escapeText(act.location) + '</div>'
            : '';
          return (
            '<div class="activity-card' + (act.isNow ? ' is-now' : '') + divider + '">' +
              '<div class="activity-top">' +
                '<div class="activity-time">' + escapeText(act.timeRange) + '</div>' +
                badge +
              '</div>' +
              '<div class="activity-title">' + escapeText(act.title) + '</div>' +
              loc +
            '</div>'
          );
        }).join('');
      }

      const visitList = document.getElementById('visit-list');
      const renderVisitAvatar = (v) => {
        const initial = ((v.visitorName || 'F').trim()[0] || 'F').toUpperCase();
        if (v.visitorAvatar) {
          return '<img class="visit-avatar" width="72" height="72" decoding="async" src="' + escapeText(withDisplayKey(v.visitorAvatar)) + '" alt="' + escapeText(v.visitorName) + '" onerror="this.remove()" />';
        }
        return '<span class="visit-avatar-fallback" aria-hidden="true">' + escapeText(initial) + '</span>';
      };

      const visitBlocks = [];
      if (vm.todayVisits && vm.todayVisits.length > 0) {
        for (const v of vm.todayVisits) {
          const who = v.relationship ? v.visitorName + ' (' + v.relationship + ')' : v.visitorName;
          const note = v.note ? '<div class="visit-note">' + escapeText(v.note) + '</div>' : '';
          visitBlocks.push({
            cls: 'visit-card',
            inner:
              '<div class="visit-body">' +
                '<div class="visit-time">' + escapeText(v.dayLabel) + '</div>' +
                '<div class="visit-name">' + escapeText(who) + '</div>' +
                note +
              '</div>' +
              renderVisitAvatar(v),
          });
        }
      } else {
        visitBlocks.push({
          cls: 'visit-card',
          inner: '<p class="empty-text">' + escapeText(vm.labels.visitsEmptyToday) + '</p>',
        });
      }

      if (vm.nextUpcomingVisit) {
        const v = vm.nextUpcomingVisit;
        const who = v.relationship ? v.visitorName + ' (' + v.relationship + ')' : v.visitorName;
        const note = v.note ? '<div class="visit-note">' + escapeText(v.note) + '</div>' : '';
        visitBlocks.push({
          cls: 'visit-card upcoming',
          inner:
            '<div class="visit-body">' +
              '<div class="visit-time">' + escapeText(v.dayLabel) + '</div>' +
              '<div class="visit-name">' + escapeText(who) + '</div>' +
              note +
            '</div>' +
            renderVisitAvatar(v),
        });
      }

      visitList.innerHTML = visitBlocks.map((b, idx) => {
        const hasMoreBelow = idx < visitBlocks.length - 1 || hasMessages;
        return '<div class="' + b.cls + (hasMoreBelow ? ' has-divider' : '') + '">' + b.inner + '</div>';
      }).join('');

      const msgTitle = document.getElementById('messages-title');
      const msgList = document.getElementById('message-list');
      if (!hasMessages) {
        msgTitle.style.display = 'none';
        msgList.innerHTML = '';
      } else {
        msgTitle.style.display = '';
        msgList.innerHTML = vm.messages.map((msg, idx) => {
          const divider = idx < vm.messages.length - 1 ? ' has-divider' : '';
          const avatarHtml = msg.senderAvatar
            ? '<img class="message-avatar" width="44" height="44" decoding="async" src="' + escapeText(withDisplayKey(msg.senderAvatar)) + '" alt="" />'
            : '';
          return (
            '<div class="message-card' + divider + '">' +
              '<div class="message-text">' + escapeText(msg.displayText) + '</div>' +
              '<div class="message-from"><span>' + escapeText(msg.senderName) + '</span>' + avatarHtml + '</div>' +
            '</div>'
          );
        }).join('');
      }
    }

    function updateLocalClock() {
      try {
        const now = new Date();
        const fmt = new Intl.DateTimeFormat('en-GB', {
          timeZone: currentData.timezone || undefined,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
        document.getElementById('clock').textContent = fmt.format(now);
      } catch {
        // Keep server-rendered clock if timezone unsupported
      }
    }

    async function refreshDashboard() {
      const langParam = PAGE_PARAMS.get('lang');
      const qs = new URLSearchParams();
      if (langParam) qs.set('lang', langParam);
      if (DISPLAY_KEY) qs.set('k', DISPLAY_KEY);
      const query = qs.toString() ? '?' + qs.toString() : '';
      try {
        const res = await fetch('/api/dashboard' + query, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        lastSuccessfulSync = Date.now();
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {}
        document.getElementById('offline-banner').classList.remove('visible');
        render(data);
      } catch {
        // Show calm offline notice only if unreachable for > 5 minutes
        if (Date.now() - lastSuccessfulSync > 5 * 60 * 1000) {
          document.getElementById('offline-banner').classList.add('visible');
        }
      }
    }

    // Request Screen Wake Lock on tablets so the display stays awake
    async function requestWakeLock() {
      if ('wakeLock' in navigator) {
        try {
          await navigator.wakeLock.request('screen');
        } catch {}
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
        refreshDashboard();
      }
    });

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DATA));
    } catch {}
    render(INITIAL_DATA);
    requestWakeLock();
    setInterval(updateLocalClock, 5000);
    setInterval(refreshDashboard, 60000);
  </script>
</body>
</html>`;
}
