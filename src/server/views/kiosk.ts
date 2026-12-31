import type { DashboardViewModel } from '../../display/viewModel.js';
import { escapeHtml } from './admin/sections.js';

export function renderKioskPage(
  initialData: DashboardViewModel,
  themeOverride: 'auto' | 'day' | 'night' | 'eink' | 'eink-dark' = 'auto',
  manifestHref = '/manifest.webmanifest?mode=kiosk',
): string {
  const initialJson = JSON.stringify(initialData).replaceAll('<', '\\u003c');
  let initialTheme = themeOverride;
  if (themeOverride === 'auto') {
    initialTheme = initialData.isNightMode ? 'night' : 'day';
  }

  return `<!DOCTYPE html>
<html lang="${escapeHtml(initialData.language)}" data-text-size="${escapeHtml(initialData.displayTextSize)}">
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
  <link rel="manifest" href="${escapeHtml(manifestHref)}" />
  <title>${escapeHtml(initialData.recipientName)} - Dashboard</title>
  <style>
    :root {
      --text-scale: 1;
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

    html[data-text-size="small"] {
      --text-scale: 0.88;
      font-size: 88%;
    }
    html[data-text-size="normal"] {
      --text-scale: 1;
      font-size: 100%;
    }
    html[data-text-size="large"] {
      --text-scale: 1.15;
      font-size: 115%;
    }
    html[data-text-size="xlarge"] {
      --text-scale: 1.3;
      font-size: 130%;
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
      font-size: clamp(2.2rem, calc(5vw * var(--text-scale, 1)), 4rem);
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.08;
    }

    .day-part {
      color: var(--accent);
    }

    .date-greeting {
      font-size: clamp(1.25rem, calc(2.3vw * var(--text-scale, 1)), 1.9rem);
      color: var(--text-muted);
      font-weight: 500;
    }

    .clock {
      font-size: clamp(3rem, calc(6.8vw * var(--text-scale, 1)), 5.4rem);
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
      font-size: clamp(1.1rem, calc(1.7vw * var(--text-scale, 1)), 1.4rem);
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
      align-items: baseline;
      gap: 14px;
    }

    .activity-body {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .activity-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
    }

    .activity-time {
      font-size: clamp(1.05rem, calc(1.7vw * var(--text-scale, 1)), 1.35rem);
      font-weight: 700;
      color: var(--accent);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .activity-badge {
      align-self: center;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: var(--accent);
      color: var(--accent-text);
      flex-shrink: 0;
    }

    .activity-title {
      font-size: clamp(1.25rem, calc(2.1vw * var(--text-scale, 1)), 1.65rem);
      font-weight: 800;
      line-height: 1.25;
    }

    .activity-location {
      font-size: clamp(1rem, calc(1.5vw * var(--text-scale, 1)), 1.2rem);
      color: var(--text-muted);
      font-weight: 500;
    }

    .reminder-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .reminder-heading {
      font-size: clamp(1rem, calc(1.55vw * var(--text-scale, 1)), 1.25rem);
      font-weight: 700;
      color: var(--text-muted);
      margin-bottom: 2px;
    }

    .reminder-item {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      padding: 4px 2px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--text);
      font: inherit;
      text-align: left;
    }

    button.reminder-item {
      cursor: pointer;
      min-height: 44px;
      padding: 6px 10px;
      margin: 0 -10px;
      width: calc(100% + 20px);
    }

    button.reminder-item:hover {
      background: var(--surface);
    }

    button.reminder-item:focus-visible {
      outline: 3px solid var(--accent);
      outline-offset: 2px;
    }

    .reminder-icon {
      flex-shrink: 0;
      color: var(--accent);
    }

    .reminder-body {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 10px;
      min-width: 0;
      line-height: 1.3;
    }

    .reminder-time {
      font-size: clamp(1.05rem, calc(1.65vw * var(--text-scale, 1)), 1.35rem);
      font-weight: 700;
      color: var(--accent);
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }

    .reminder-title {
      font-size: clamp(1.15rem, calc(1.85vw * var(--text-scale, 1)), 1.5rem);
      font-weight: 700;
    }

    .reminder-item.is-done .reminder-title,
    .reminder-item.is-done .reminder-time {
      text-decoration: line-through;
      text-decoration-thickness: 2.5px;
      color: var(--text-muted);
    }

    .reminder-item.is-done .reminder-icon {
      color: var(--text-muted);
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
      font-size: clamp(1.15rem, calc(1.9vw * var(--text-scale, 1)), 1.5rem);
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
      font-size: clamp(0.88rem, calc(1.3vw * var(--text-scale, 1)), 1.02rem);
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
      font-size: clamp(1.7rem, calc(3vw * var(--text-scale, 1)), 2.45rem);
      font-weight: 800;
      line-height: 1.26;
      letter-spacing: -0.01em;
    }

    .dinner-desc {
      margin-top: -8px;
      font-size: clamp(1.15rem, calc(1.8vw * var(--text-scale, 1)), 1.45rem);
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
      font-size: clamp(1.1rem, calc(1.7vw * var(--text-scale, 1)), 1.35rem);
      font-weight: 700;
      color: var(--accent);
      margin-bottom: 4px;
    }

    .visit-name {
      font-size: clamp(1.5rem, calc(2.5vw * var(--text-scale, 1)), 2.1rem);
      font-weight: 800;
      line-height: 1.2;
    }

    .visit-note {
      margin-top: 6px;
      font-size: clamp(1.1rem, calc(1.7vw * var(--text-scale, 1)), 1.35rem);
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
      font-size: clamp(1.35rem, calc(2.3vw * var(--text-scale, 1)), 1.9rem);
      font-weight: 600;
      line-height: 1.42;
    }

    .message-from {
      margin-top: 10px;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 10px;
      font-size: clamp(1.1rem, calc(1.8vw * var(--text-scale, 1)), 1.4rem);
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
      font-size: clamp(1.2rem, calc(1.9vw * var(--text-scale, 1)), 1.5rem);
      color: var(--text-muted);
      line-height: 1.45;
    }

    .has-divider {
      padding-bottom: clamp(20px, 2.4vw, 28px);
      margin-bottom: clamp(20px, 2.4vw, 28px);
      border-bottom: 1px solid var(--divider);
    }

    .activity-card.has-divider {
      padding-bottom: clamp(10px, 1.2vw, 14px);
      margin-bottom: clamp(10px, 1.2vw, 14px);
    }

    /* Full-screen incoming & active video call overlay (opt-in built-in WebRTC) */
    .call-overlay {
      position: fixed;
      inset: 0;
      z-index: 100;
      background: #0a141c;
      color: #ffffff;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 28px;
      text-align: center;
      touch-action: manipulation;
    }
    .call-overlay.visible {
      display: flex;
    }
    .call-ring-card {
      max-width: 560px;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }
    .call-avatar-wrap {
      position: relative;
      width: 148px;
      height: 148px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .call-avatar-wrap::before,
    .call-avatar-wrap::after {
      content: '';
      position: absolute;
      inset: 4px;
      border-radius: 50%;
      border: 3px solid rgba(56, 189, 248, 0.72);
      animation: callPulse 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      pointer-events: none;
    }
    .call-avatar-wrap::after {
      animation-delay: 1.2s;
    }
    @keyframes callPulse {
      0% {
        transform: scale(0.95);
        opacity: 0.85;
      }
      100% {
        transform: scale(1.65);
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .call-avatar-wrap::before,
      .call-avatar-wrap::after {
        animation: none;
        transform: scale(1.1);
        opacity: 0.45;
      }
    }
    .call-avatar {
      position: relative;
      z-index: 1;
      width: 132px;
      height: 132px;
      border-radius: 50%;
      object-fit: cover;
      border: 4px solid #38bdf8;
      background: #003b56;
      color: #ffffff;
      font-size: 3.4rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .call-title {
      font-size: clamp(1.9rem, 4vw, 2.8rem);
      font-weight: 800;
      line-height: 1.2;
    }
    .call-sub {
      font-size: clamp(1.1rem, 2vw, 1.4rem);
      color: #cbd5e1;
    }
    .call-actions {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      justify-content: center;
      margin-top: 12px;
      width: 100%;
    }
    .call-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      min-height: 76px;
      min-width: 210px;
      padding: 16px 32px;
      border: none;
      border-radius: 999px;
      font: inherit;
      font-size: 1.45rem;
      font-weight: 800;
      cursor: pointer;
    }
    .call-btn-accept {
      background: #15803d;
      color: #ffffff;
    }
    .call-btn-decline {
      background: #b91c1c;
      color: #ffffff;
    }
    .call-active-wrap {
      position: fixed;
      inset: 0;
      display: none;
      flex-direction: column;
      background: #000000;
    }
    .call-active-wrap.visible {
      display: flex;
    }
    .call-webrtc-stage {
      position: relative;
      flex: 1;
      width: 100%;
      background: #000000;
      overflow: hidden;
    }
    .call-remote-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      background: #000000;
    }
    .call-local-video {
      position: absolute;
      right: 18px;
      bottom: 18px;
      width: 140px;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: 12px;
      border: 2px solid rgba(255, 255, 255, 0.35);
      transform: scaleX(-1);
      background: #111827;
      display: none;
    }
    .call-local-video.visible {
      display: block;
    }
    .call-captions {
      position: absolute;
      left: 50%;
      bottom: 24px;
      transform: translateX(-50%);
      max-width: min(86%, 820px);
      padding: 14px 24px;
      border-radius: 16px;
      background: rgba(0, 0, 0, 0.88);
      border: 2px solid rgba(255, 255, 255, 0.24);
      color: #ffffff;
      font-size: clamp(1.35rem, calc(2.6vw * var(--text-scale, 1)), 2.2rem);
      font-weight: 800;
      line-height: 1.3;
      text-align: center;
      pointer-events: none;
      display: none;
    }
    .call-captions.visible {
      display: block;
    }
    .call-hangup-bar {
      padding: 14px 20px;
      background: #0f1419;
      display: flex;
      justify-content: center;
      gap: 18px;
      flex-wrap: wrap;
    }
    .call-hangup-bar .call-btn {
      min-height: 60px;
      font-size: 1.25rem;
      padding: 12px 32px;
    }
    .call-btn-cam {
      background: #1e293b;
      color: #ffffff;
      border: 2px solid #475569;
    }
    .call-btn-cam.is-on {
      background: #005b82;
      border-color: #38bdf8;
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
        <div class="reminder-list" id="reminder-list"></div>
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

  <div id="call-overlay" class="call-overlay" role="dialog" aria-modal="true" aria-labelledby="call-title">
    <div id="call-ring-card" class="call-ring-card">
      <div id="call-avatar-slot" class="call-avatar-wrap"></div>
      <div id="call-title" class="call-title"></div>
      <div id="call-sub" class="call-sub"></div>
      <div class="call-actions">
        <button type="button" id="call-decline-btn" class="call-btn call-btn-decline">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
          <span id="call-decline-label"></span>
        </button>
        <button type="button" id="call-accept-btn" class="call-btn call-btn-accept">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          <span id="call-accept-label"></span>
        </button>
      </div>
    </div>
    <div id="call-active-wrap" class="call-active-wrap">
      <div id="call-webrtc-stage" class="call-webrtc-stage">
        <video id="call-remote-video" class="call-remote-video" autoplay playsinline></video>
        <video id="call-local-video" class="call-local-video" autoplay playsinline muted></video>
        <div id="call-captions" class="call-captions" aria-live="polite" aria-atomic="true"></div>
      </div>
      <div class="call-hangup-bar">
        <button type="button" id="call-cam-btn" class="call-btn call-btn-cam" aria-pressed="false">
          <svg id="call-cam-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          <span id="call-cam-label"></span>
        </button>
        <button type="button" id="call-hangup-btn" class="call-btn call-btn-decline">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
          <span id="call-hangup-label"></span>
        </button>
      </div>
    </div>
  </div>

  <script>
    const INITIAL_DATA = ${initialJson};
    const APP_VERSION = INITIAL_DATA.appVersion || '';
    const THEME_OVERRIDE = ${JSON.stringify(themeOverride)};
    const STORAGE_KEY = 'dichtbij_dashboard_last_good_v1';
    const RELOAD_KEY = 'dichtbij_reload_version_v1';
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
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    const HAS_URL_THEME = PAGE_PARAMS.has('theme');
    let lastEtag = '';
    let refreshTimer = null;
    let liveSource = null;

    function applyTheme(vm) {
      const pref = HAS_URL_THEME ? THEME_OVERRIDE : (vm.displayTheme || THEME_OVERRIDE || 'auto');
      if (pref !== 'auto') {
        document.body.setAttribute('data-theme', pref);
      } else {
        document.body.setAttribute('data-theme', vm.isNightMode ? 'night' : 'day');
      }
      document.documentElement.setAttribute('data-text-size', vm.displayTextSize || 'normal');
    }

    function maybeReloadForAppUpdate(vm) {
      if (!APP_VERSION || !vm || !vm.appVersion || vm.appVersion === APP_VERSION) return false;
      if (currentCallId !== null) return false;
      try {
        const last = sessionStorage.getItem(RELOAD_KEY) || '';
        const [lastVer, lastTs] = last.split('|');
        if (lastVer === vm.appVersion && Date.now() - Number(lastTs || 0) < 30000) {
          return false;
        }
        sessionStorage.setItem(RELOAD_KEY, vm.appVersion + '|' + Date.now());
      } catch {}
      window.location.reload();
      return true;
    }

    function render(vm) {
      if (maybeReloadForAppUpdate(vm)) return;
      currentData = vm;
      applyTheme(vm);

      document.getElementById('weekday').textContent = vm.weekday;
      document.getElementById('part-of-day').textContent = vm.partOfDayLabel;
      document.getElementById('date-greeting').textContent = vm.shortDate;
      document.getElementById('clock').textContent = vm.timeString;
      document.getElementById('offline-banner').textContent = vm.labels.offlineBanner;
      syncCallOverlay(vm);

      document.getElementById('messages-title').textContent = vm.labels.messagesTitle;

      const hasActivities = Boolean(vm.todayActivities && vm.todayActivities.length > 0);
      const hasReminders = Boolean(
        vm.remindersMode &&
        vm.remindersMode !== 'off' &&
        vm.todayReminders &&
        vm.todayReminders.length > 0,
      );
      const hasMessages = Boolean(vm.messages && vm.messages.length > 0);

      const mealList = document.getElementById('meal-list');
      const showNightCard = Boolean(vm.isNightMode && vm.nightCard && vm.nightCard.enabled);
      const dinner = vm.featuredDinner || (vm.todayMeals && vm.todayMeals[0]) || null;
      const dinnerDivider = hasActivities || hasReminders ? ' has-divider' : '';
      if (showNightCard) {
        const moonIcon =
          '<svg class="dinner-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M23 15.5A9.5 9.5 0 1 1 12.5 5 7.5 7.5 0 0 0 23 15.5z" />' +
          '</svg>';
        const desc = vm.nightCard.description
          ? '<div class="dinner-desc">' + escapeText(vm.nightCard.description) + '</div>'
          : '';
        mealList.innerHTML =
          '<div class="dinner-card is-upcoming' + dinnerDivider + '">' +
            '<div class="dinner-header">' +
              '<div class="dinner-when">' + moonIcon + '<span>' + escapeText(vm.labels.nightCardBadge || vm.partOfDayLabel) + '</span></div>' +
            '</div>' +
            '<div class="dinner-title">' + escapeText(vm.nightCard.title) + '</div>' +
            desc +
          '</div>';
      } else if (!dinner) {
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
          const divider = idx < shownActs.length - 1 || hasReminders ? ' has-divider' : '';
          const badge = act.isNow
            ? '<span class="activity-badge">' + escapeText(vm.labels.nowBadge || 'Nu') + '</span>'
            : '';
          const loc = act.location
            ? '<div class="activity-location">' + escapeText(act.location) + '</div>'
            : '';
          return (
            '<div class="activity-card' + (act.isNow ? ' is-now' : '') + divider + '">' +
              '<span class="activity-time">' + escapeText(act.timeRange) + '</span>' +
              '<div class="activity-body">' +
                '<div class="activity-header">' +
                  '<span class="activity-title">' + escapeText(act.title) + '</span>' +
                  badge +
                '</div>' +
                loc +
              '</div>' +
            '</div>'
          );
        }).join('');
      }

      const remList = document.getElementById('reminder-list');
      if (!hasReminders) {
        remList.innerHTML = '';
      } else {
        const isCheckable = vm.remindersMode === 'checkable';
        const shownRems = vm.todayReminders.slice(0, 5);
        const headingHtml = '<div class="reminder-heading">' + escapeText(vm.labels.remindersTitle) + '</div>';
        const itemsHtml = shownRems.map((rem) => {
          const doneClass = rem.isCompleted ? ' is-done' : '';
          const iconSvg = isCheckable
            ? (rem.isCompleted
              ? '<svg class="reminder-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><polyline points="8 12.5 11 15.5 16.5 9"/></svg>'
              : '<svg class="reminder-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/></svg>')
            : '<svg class="reminder-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';
          const inner =
            iconSvg +
            '<span class="reminder-body">' +
              '<span class="reminder-time">' + escapeText(rem.time) + '</span>' +
              '<span class="reminder-title">' + escapeText(rem.title) + '</span>' +
            '</span>';
          if (isCheckable) {
            return (
              '<button type="button" class="reminder-item' + doneClass + '" aria-pressed="' + (rem.isCompleted ? 'true' : 'false') + '" onclick="toggleReminder(' + Number(rem.id) + ')">' +
                inner +
              '</button>'
            );
          }
          return '<div class="reminder-item' + doneClass + '">' + inner + '</div>';
        }).join('');
        remList.innerHTML = headingHtml + itemsHtml;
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

    let currentCallId = null;
    let ringAudioCtx = null;
    let ringInterval = null;
    let ringStopTimer = null;
    let callPc = null;
    let callStream = null;
    let callSignalEs = null;

    function unlockRingAudio() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!ringAudioCtx) ringAudioCtx = new AudioCtx();
        if (ringAudioCtx.state === 'suspended') ringAudioCtx.resume();
      } catch {}
    }

    document.addEventListener('pointerdown', unlockRingAudio, { passive: true });
    document.addEventListener('keydown', unlockRingAudio, { passive: true });

    function playGentleChime() {
      try {
        unlockRingAudio();
        if (!ringAudioCtx || ringAudioCtx.state !== 'running') return;
        const now = ringAudioCtx.currentTime;
        [523.25, 659.25].forEach((freq, idx) => {
          const osc = ringAudioCtx.createOscillator();
          const gain = ringAudioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.001, now + idx * 0.28);
          gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.28 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.28 + 0.55);
          osc.connect(gain);
          gain.connect(ringAudioCtx.destination);
          osc.start(now + idx * 0.28);
          osc.stop(now + idx * 0.28 + 0.6);
        });
      } catch {}
    }

    function stopRinging() {
      if (ringInterval) {
        clearInterval(ringInterval);
        ringInterval = null;
      }
      if (ringStopTimer) {
        clearTimeout(ringStopTimer);
        ringStopTimer = null;
      }
    }

    function teardownWebRtc() {
      if (callSignalEs) {
        callSignalEs.close();
        callSignalEs = null;
      }
      if (callPc) {
        callPc.close();
        callPc = null;
      }
      if (callStream) {
        callStream.getTracks().forEach((t) => t.stop());
        callStream = null;
      }
      if (callVideoTrack) {
        try { callVideoTrack.stop(); } catch {}
        callVideoTrack = null;
      }
      callVideoSender = null;
      const remoteEl = document.getElementById('call-remote-video');
      const localEl = document.getElementById('call-local-video');
      if (remoteEl) remoteEl.srcObject = null;
      if (localEl) {
        localEl.srcObject = null;
        localEl.classList.remove('visible');
      }
      updateCalleeCamUi(false);
      clearCallCaptions();
    }

    let callVideoTrack = null;
    let callVideoSender = null;

    function updateCalleeCamUi(isOn) {
      const btn = document.getElementById('call-cam-btn');
      const icon = document.getElementById('call-cam-icon');
      const label = document.getElementById('call-cam-label');
      const callLabels = currentData && currentData.labels && currentData.labels.call;
      if (btn) {
        btn.classList.toggle('is-on', Boolean(isOn));
        btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      }
      if (icon) {
        icon.innerHTML = isOn
          ? '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>'
          : '<path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/>';
      }
      if (label && callLabels) {
        label.textContent = isOn ? callLabels.camOff : callLabels.camOn;
      }
    }

    async function toggleCalleeCamera() {
      if (!callPc) return;
      const localEl = document.getElementById('call-local-video');
      if (callVideoTrack) {
        const prev = callVideoTrack;
        callVideoTrack = null;
        try {
          if (callVideoSender) await callVideoSender.replaceTrack(null);
        } catch {}
        try { prev.stop(); } catch {}
        if (localEl) {
          localEl.srcObject = null;
          localEl.classList.remove('visible');
        }
        updateCalleeCamUi(false);
        return;
      }

      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        const track = camStream.getVideoTracks()[0];
        if (!track || !callPc) {
          camStream.getTracks().forEach((t) => t.stop());
          return;
        }
        callVideoTrack = track;
        if (callVideoSender) {
          await callVideoSender.replaceTrack(track);
        } else {
          callVideoSender = callPc.addTrack(track, camStream);
        }
        if (localEl) {
          localEl.srcObject = new MediaStream([track]);
          localEl.classList.add('visible');
        }
        updateCalleeCamUi(true);
      } catch {
        updateCalleeCamUi(false);
      }
    }

    let captionClearTimer = null;

    function clearCallCaptions() {
      if (captionClearTimer) {
        clearTimeout(captionClearTimer);
        captionClearTimer = null;
      }
      const el = document.getElementById('call-captions');
      if (el) {
        el.textContent = '';
        el.classList.remove('visible');
      }
    }

    function showCallCaption(text) {
      const el = document.getElementById('call-captions');
      if (!el) return;
      const clean = String(text || '').trim();
      if (!clean) {
        clearCallCaptions();
        return;
      }
      el.textContent = clean;
      el.classList.add('visible');
      if (captionClearTimer) clearTimeout(captionClearTimer);
      captionClearTimer = setTimeout(clearCallCaptions, 7500);
    }

    async function sendCalleeSignal(callId, type, payload) {
      try {
        await fetch('/api/call/' + encodeURIComponent(callId) + '/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'callee', type, payload }),
        });
      } catch {}
    }

    async function startWebRtcCallee(call) {
      teardownWebRtc();

      // Privacy by default: only open microphone on Answer; camera stays physically OFF until tapped
      try {
        callStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch {}
      if (currentCallId !== call.id) {
        teardownWebRtc();
        return;
      }

      callPc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.cloudflare.com:3478' },
          { urls: 'stun:stun.l.google.com:19302' },
        ],
      });
      if (callStream) {
        callStream.getTracks().forEach((track) => callPc.addTrack(track, callStream));
      }
      callPc.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) {
          document.getElementById('call-remote-video').srcObject = ev.streams[0];
        }
      };
      callPc.ondatachannel = (ev) => {
        if (ev.channel && ev.channel.label === 'captions') {
          ev.channel.onmessage = (msgEv) => {
            try {
              const payload = JSON.parse(String(msgEv.data || '{}'));
              showCallCaption(payload.text || '');
            } catch {}
          };
          ev.channel.onclose = clearCallCaptions;
        }
      };
      callPc.onicecandidate = (ev) => {
        if (ev.candidate) sendCalleeSignal(call.id, 'ice', ev.candidate.toJSON());
      };

      const pendingIce = [];
      callSignalEs = new EventSource(
        '/api/call/' + encodeURIComponent(call.id) + '/stream?role=callee',
      );
      callSignalEs.addEventListener('signal', async (ev) => {
        if (!callPc) return;
        const msg = JSON.parse(ev.data);
        if (msg.type === 'offer' && msg.payload) {
          await callPc.setRemoteDescription(new RTCSessionDescription(msg.payload));
          const vt = callPc
            .getTransceivers()
            .find((t) => t.receiver && t.receiver.track && t.receiver.track.kind === 'video');
          if (vt) {
            vt.direction = 'sendrecv';
            callVideoSender = vt.sender;
          }
          const answer = await callPc.createAnswer();
          await callPc.setLocalDescription(answer);
          await sendCalleeSignal(call.id, 'answer', answer);
          while (pendingIce.length > 0) {
            await callPc.addIceCandidate(new RTCIceCandidate(pendingIce.shift())).catch(() => {});
          }
        } else if (msg.type === 'ice' && msg.payload) {
          if (callPc.remoteDescription) {
            await callPc.addIceCandidate(new RTCIceCandidate(msg.payload)).catch(() => {});
          } else {
            pendingIce.push(msg.payload);
          }
        } else if (msg.type === 'bye') {
          closeCallUi();
        }
      });

      await sendCalleeSignal(call.id, 'ready');
    }

    function openCallRoom(call) {
      stopRinging();
      document.getElementById('call-ring-card').style.display = 'none';
      document.getElementById('call-active-wrap').classList.add('visible');
      void startWebRtcCallee(call);
    }

    async function dismissActiveCall() {
      const idToBye = currentCallId;
      stopRinging();
      closeCallUi();
      if (idToBye) {
        await sendCalleeSignal(idToBye, 'bye');
      }
      try {
        await fetch(withDisplayKey('/api/call/dismiss'), { method: 'POST' });
      } catch {}
    }

    function closeCallUi() {
      stopRinging();
      teardownWebRtc();
      currentCallId = null;
      document.getElementById('call-overlay').classList.remove('visible');
      document.getElementById('call-active-wrap').classList.remove('visible');
      document.getElementById('call-ring-card').style.display = 'flex';
      if (currentData) maybeReloadForAppUpdate(currentData);
    }

    function syncCallOverlay(vm) {
      const call = vm.activeCall;
      if (!call) {
        if (currentCallId !== null) closeCallUi();
        return;
      }
      const callLabels = vm.labels.call;
      document.getElementById('call-accept-label').textContent = callLabels.answer;
      document.getElementById('call-decline-label').textContent = callLabels.decline;
      document.getElementById('call-hangup-label').textContent = callLabels.hangup;
      updateCalleeCamUi(Boolean(callVideoTrack));

      if (currentCallId === call.id) return;
      currentCallId = call.id;

      const avatarSlot = document.getElementById('call-avatar-slot');
      const initial = ((call.callerName || 'F').trim()[0] || 'F').toUpperCase();
      if (call.callerAvatar) {
        avatarSlot.innerHTML =
          '<img class="call-avatar" width="132" height="132" src="' +
          escapeText(withDisplayKey(call.callerAvatar)) +
          '" alt="' +
          escapeText(call.callerName) +
          '" />';
      } else {
        avatarSlot.innerHTML = '<div class="call-avatar">' + escapeText(initial) + '</div>';
      }

      document.getElementById('call-title').textContent = callLabels.calling;
      document.getElementById('call-sub').textContent = callLabels.tapToAnswerHint;

      document.getElementById('call-ring-card').style.display = 'flex';
      document.getElementById('call-active-wrap').classList.remove('visible');
      document.getElementById('call-overlay').classList.add('visible');
      stopRinging();
      playGentleChime();
      ringInterval = setInterval(playGentleChime, 3500);
      ringStopTimer = setTimeout(stopRinging, 60000);

      document.getElementById('call-accept-btn').onclick = () => openCallRoom(call);
      document.getElementById('call-decline-btn').onclick = dismissActiveCall;
      document.getElementById('call-hangup-btn').onclick = dismissActiveCall;
      document.getElementById('call-cam-btn').onclick = () => void toggleCalleeCamera();
    }

    async function toggleReminder(id) {
      try {
        const res = await fetch(withDisplayKey('/api/reminders/' + encodeURIComponent(String(id)) + '/toggle'), {
          method: 'POST',
        });
        if (res.ok) {
          lastEtag = '';
          void refreshDashboard();
        }
      } catch {}
    }

    let lastClockHour = null;
    let lastClockMinute = null;

    function updateLocalClock() {
      try {
        const now = new Date();
        const fmt = new Intl.DateTimeFormat('en-GB', {
          timeZone: currentData.timezone || undefined,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
        const formatted = fmt.format(now);
        document.getElementById('clock').textContent = formatted;
        const currentHour = Number(formatted.slice(0, 2));
        let shouldRefresh = false;
        if (lastClockHour !== null && currentHour !== lastClockHour) {
          const boundaryHours = [
            0,
            12,
            18,
            Number(currentData.nightStartHour),
            Number(currentData.nightEndHour),
          ];
          if (boundaryHours.includes(currentHour)) {
            shouldRefresh = true;
          }
        }
        if (
          !shouldRefresh &&
          lastClockMinute !== null &&
          formatted !== lastClockMinute &&
          Array.isArray(currentData.todayActivities) &&
          currentData.todayActivities.some((act) => act.endTime && formatted >= act.endTime)
        ) {
          shouldRefresh = true;
        }
        lastClockHour = currentHour;
        lastClockMinute = formatted;
        if (shouldRefresh) {
          void refreshDashboard();
        }
      } catch {
        // Keep server-rendered clock if timezone unsupported
      }
    }

    function isLivePushEnabled() {
      if (PAGE_PARAMS.has('refresh')) {
        return Number(PAGE_PARAMS.get('refresh')) === 0;
      }
      return Number(currentData.refreshIntervalSec) === 0;
    }

    function buildDashboardQuery() {
      const langParam = PAGE_PARAMS.get('lang');
      const qs = new URLSearchParams();
      if (langParam) qs.set('lang', langParam);
      if (DISPLAY_KEY) qs.set('k', DISPLAY_KEY);
      return qs.toString() ? '?' + qs.toString() : '';
    }

    function syncLiveStream() {
      const wantLive = isLivePushEnabled() && typeof EventSource !== 'undefined';
      if (!wantLive) {
        if (liveSource) {
          liveSource.close();
          liveSource = null;
        }
        return;
      }
      if (liveSource) return;
      try {
        const es = new EventSource('/api/dashboard/stream' + buildDashboardQuery());
        es.addEventListener('ready', () => {
          lastSuccessfulSync = Date.now();
          document.getElementById('offline-banner').classList.remove('visible');
        });
        es.addEventListener('update', (ev) => {
          try {
            const data = JSON.parse(ev.data);
            lastSuccessfulSync = Date.now();
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            } catch {}
            document.getElementById('offline-banner').classList.remove('visible');
            render(data);
            syncLiveStream();
            scheduleNextRefresh();
          } catch {}
        });
        liveSource = es;
      } catch {
        liveSource = null;
      }
    }

    function getRefreshIntervalMs() {
      if (isLivePushEnabled()) {
        // Gentle 15-min time-based safety refresh (meal rollover / night mode) while SSE handles instant updates
        return 15 * 60 * 1000;
      }
      const urlRefresh = Number(PAGE_PARAMS.get('refresh'));
      let sec =
        Number.isFinite(urlRefresh) && urlRefresh >= 15 && urlRefresh <= 3600
          ? urlRefresh
          : Number(currentData.refreshIntervalSec) || 60;
      // In Prepaid SIM / low-data mode (>= 5 min), slow down further during night hours
      if (currentData.isNightMode && sec >= 300 && sec < 900) {
        sec = 900;
      }
      return Math.round(sec) * 1000;
    }

    function scheduleNextRefresh() {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshDashboard, getRefreshIntervalMs());
    }

    async function refreshDashboard() {
      const query = buildDashboardQuery();
      const headers = {};
      if (lastEtag) headers['If-None-Match'] = lastEtag;
      try {
        const res = await fetch('/api/dashboard' + query, { cache: 'no-store', headers });
        if (res.status === 304) {
          lastSuccessfulSync = Date.now();
          document.getElementById('offline-banner').classList.remove('visible');
          syncLiveStream();
          scheduleNextRefresh();
          return;
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const etag = res.headers.get('etag');
        if (etag) lastEtag = etag;
        const data = await res.json();
        lastSuccessfulSync = Date.now();
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {}
        document.getElementById('offline-banner').classList.remove('visible');
        render(data);
        syncLiveStream();
      } catch {
        // Show calm offline notice only if unreachable for > 5 minutes
        const offlineThresholdMs = Math.max(5 * 60 * 1000, getRefreshIntervalMs() * 2);
        if (Date.now() - lastSuccessfulSync > offlineThresholdMs) {
          document.getElementById('offline-banner').classList.add('visible');
        }
      }
      scheduleNextRefresh();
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

    window.addEventListener('online', () => {
      refreshDashboard();
    });

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DATA));
    } catch {}
    render(INITIAL_DATA);
    requestWakeLock();
    setInterval(updateLocalClock, 5000);
    syncLiveStream();
    scheduleNextRefresh();
  </script>
</body>
</html>`;
}
