import type { AppConfig } from '../../../config.js';
import type { DashboardViewModel } from '../../../display/viewModel.js';
import type { AdminUiStrings } from '../../../i18n/index.js';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderAdminHeader(
  vm: DashboardViewModel,
  config: AppConfig,
  meta: { aiProvider: string; telegramEnabled: boolean },
  ui: AdminUiStrings,
): string {
  return `<header class="topbar">
    <div class="brand">
      <svg class="brand-logo" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dichtbij Care Dashboard Logo">
        <rect x="4" y="6" width="36" height="30" rx="7" fill="#FFFFFF" stroke="#001F2E" stroke-width="2.6" />
        <circle cx="15" cy="17" r="5" stroke="var(--brand-deep, #005B82)" stroke-width="2.2" />
        <path d="M15 14.5V17L16.8 18.2" stroke="var(--brand-deep, #005B82)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M29.5 14.2C28.4 13.1 26.6 13.1 25.5 14.2L25 14.7L24.5 14.2C23.4 13.1 21.6 13.1 20.5 14.2C19.4 15.3 19.4 17.1 20.5 18.2L25 22.6L29.5 18.2C30.6 17.1 30.6 15.3 29.5 14.2Z" fill="var(--brand, #00ADE6)" stroke="#001F2E" stroke-width="1.6" stroke-linejoin="round" />
        <line x1="11" y1="28" x2="25" y2="28" stroke="#001F2E" stroke-width="2.2" stroke-linecap="round" />
        <circle cx="37" cy="34" r="8" fill="#001F2E" stroke="#FFFFFF" stroke-width="2" />
        <line x1="33.5" y1="32" x2="40.5" y2="32" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" />
        <circle cx="38.5" cy="32" r="1.4" fill="var(--brand, #00ADE6)" />
        <line x1="33.5" y1="36" x2="40.5" y2="36" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" />
        <circle cx="35.5" cy="36" r="1.4" fill="var(--brand, #00ADE6)" />
      </svg>
      <div>
        <h1>${escapeHtml(ui.header.title)}</h1>
        <div class="topbar-sub">
          ${escapeHtml(ui.header.sub)} ·
          AI: <strong>${escapeHtml(meta.aiProvider)}</strong> ·
          Telegram: <strong>${meta.telegramEnabled ? escapeHtml(ui.header.connected) : escapeHtml(ui.header.notConfigured)}</strong> ·
          <strong>${escapeHtml(config.timezone)}</strong>
        </div>
      </div>
    </div>
    <nav class="topbar-links" aria-label="${escapeHtml(ui.header.quickActionsLabel)}">
      <div class="lang-switch" role="group" aria-label="${escapeHtml(ui.header.languageGroupLabel)}">
        <button type="button" class="lang-btn ${vm.language === 'nl' ? 'is-active' : ''}" lang="nl" aria-pressed="${vm.language === 'nl' ? 'true' : 'false'}"${vm.language === 'nl' ? ' aria-current="page"' : ''} onclick="switchLanguage('nl')"><span class="lang-flag" aria-hidden="true">🇳🇱</span> NL<span class="sr-only"> — Nederlands</span></button>
        <button type="button" class="lang-btn ${vm.language === 'en' ? 'is-active' : ''}" lang="en" aria-pressed="${vm.language === 'en' ? 'true' : 'false'}"${vm.language === 'en' ? ' aria-current="page"' : ''} onclick="switchLanguage('en')"><span class="lang-flag" aria-hidden="true">🇬🇧</span> EN<span class="sr-only"> — English</span></button>
      </div>
      <button type="button" id="night-toggle" class="pill pill-primary icon-btn" aria-pressed="false" onclick="toggleNightMode()"><svg id="night-toggle-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><span id="night-toggle-label">${escapeHtml(ui.header.nightMode)}</span></button>
    </nav>
  </header>`;
}

export function renderPreviewColumn(ui: AdminUiStrings, displayToken = ''): string {
  const initialEinkSrc = displayToken
    ? `/api/display/eink.png?k=${encodeURIComponent(displayToken)}`
    : '/api/display/eink.png';
  return `<section class="card preview-sticky" aria-label="${escapeHtml(ui.preview.heading)}">
      <div class="preview-bar">
        <div class="tablist" role="tablist" aria-label="${escapeHtml(ui.preview.heading)}" onkeydown="handleTabKeydown(event)">
          <button type="button" role="tab" id="tab-eink" class="tab-btn" aria-selected="true" aria-controls="panel-eink" onclick="selectPreviewTab('eink')">${escapeHtml(ui.preview.tabEink)}</button>
          <button type="button" role="tab" id="tab-tablet" class="tab-btn" aria-selected="false" aria-controls="panel-tablet" onclick="selectPreviewTab('tablet')">${escapeHtml(ui.preview.tabTablet)}</button>
        </div>
        <button type="button" class="secondary refresh-btn" onclick="reloadPreviews()">
          <svg class="refresh-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          <span>${escapeHtml(ui.preview.refresh)}</span>
        </button>
      </div>

      <div id="panel-eink" role="tabpanel" aria-labelledby="tab-eink">
        <div class="eink-wood-frame">
          <div class="eink-matte">
            <img id="eink-preview" class="eink-frame" width="800" height="480" src="${escapeHtml(initialEinkSrc)}" fetchpriority="high" decoding="async" alt="${escapeHtml(ui.preview.tabEink)}" />
          </div>
        </div>
        <div class="preview-footer">
          <p class="muted eink-hint">${escapeHtml(ui.preview.einkHint)}</p>
          <a id="link-eink-png" class="pill" href="/api/display/eink.png?theme=light" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.header.einkPng)}<svg class="ext-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeHtml(ui.header.opensInNewWindow)}"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg></a>
        </div>
      </div>

      <div id="panel-tablet" role="tabpanel" aria-labelledby="tab-tablet" class="hidden">
        <iframe id="kiosk-preview" class="kiosk-frame" src="about:blank" loading="lazy" allow="camera; microphone; autoplay" title="${escapeHtml(ui.preview.tabTablet)}"></iframe>
        <div class="preview-footer preview-footer-end">
          <a id="link-kiosk" class="pill" href="/" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.header.openKiosk)}<svg class="ext-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeHtml(ui.header.opensInNewWindow)}"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg></a>
        </div>
      </div>
    </section>`;
}

export function renderOptionsRoot(ui: AdminUiStrings): string {
  return `<div id="view-options-root">
        <h2 class="section-head">${escapeHtml(ui.nav.optionsTitle)}</h2>
        <p class="muted">${escapeHtml(ui.nav.optionsSub)}</p>
        <div class="option-list">
          <button type="button" class="option-row" onclick="openOption('visits')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
                  <line x1="8" y1="2.5" x2="8" y2="6" />
                  <line x1="16" y1="2.5" x2="16" y2="6" />
                  <line x1="3" y1="9.5" x2="21" y2="9.5" />
                  <circle cx="12" cy="13.2" r="2" />
                  <path d="M8.5 18.5c.6-1.8 2-2.6 3.5-2.6s2.9.8 3.5 2.6" />
                </svg>
                <span id="badge-visits" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.nav.countPlanned)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.nav.visitTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.nav.visitDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('activities')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
                  <polyline points="21 3 21 8 16 8" />
                  <polyline points="12 7.5 12 12 15 14" />
                </svg>
                <span id="badge-activities" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.nav.countActive)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.nav.actTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.nav.actDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('reminders')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="3" />
                  <polyline points="8 12 11 15 16 9" />
                </svg>
                <span id="badge-reminders" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.nav.countActive)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span>${escapeHtml(ui.reminders.navTitle)}</span>
                  <span class="beta-badge">${escapeHtml(ui.settings.videoCallBetaBadge)}</span>
                </span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.reminders.navDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('menu')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="6" r="1.4" fill="currentColor" />
                  <path d="M4 17a8 8 0 0 1 16 0" />
                  <line x1="2.5" y1="18" x2="21.5" y2="18" />
                </svg>
                <span id="badge-meals" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.nav.countSaved)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.nav.menuTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.nav.menuDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('messages')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.4 0-2.7-.3-3.9-.9L3 21l1.4-5.1A8.5 8.5 0 1 1 21 12z" />
                  <line x1="8.5" y1="10.5" x2="15.5" y2="10.5" />
                  <line x1="8.5" y1="14" x2="13" y2="14" />
                </svg>
                <span id="badge-messages" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.nav.countActive)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.nav.msgTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.nav.msgDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('call')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="23 7 16 12 23 17 23 7" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
              </span>
              <span>
                <span class="option-title" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span>${escapeHtml(ui.settings.videoCallTitle)}</span>
                  <span class="beta-badge">${escapeHtml(ui.settings.videoCallBetaBadge)}</span>
                </span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.settings.videoCallSummary)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('nightcard')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              </span>
              <span>
                <span class="option-title" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span>${escapeHtml(ui.nightCard.navTitle)}</span>
                  <span class="beta-badge">${escapeHtml(ui.settings.videoCallBetaBadge)}</span>
                </span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.nightCard.navDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

          <button type="button" class="option-row" onclick="openOption('settings')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <circle cx="9" cy="7" r="2.2" fill="var(--icon-bg, #EBF9FF)" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <circle cx="15" cy="12" r="2.2" fill="var(--icon-bg, #EBF9FF)" />
                  <line x1="4" y1="17" x2="20" y2="17" />
                  <circle cx="10" cy="17" r="2.2" fill="var(--icon-bg, #EBF9FF)" />
                </svg>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.nav.settingsTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.nav.settingsDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>
        </div>
      </div>`;
}

export function renderMessagesView(ui: AdminUiStrings, aiEnabled = true): string {
  const actionsHtml = aiEnabled
    ? `<button type="button" class="secondary" onclick="previewSimplify()">${escapeHtml(ui.messages.previewAi)}</button>
          <button type="button" class="secondary" onclick="publishMessage(false)">${escapeHtml(ui.messages.showExact)}</button>
          <button type="button" onclick="publishMessage(true)">${escapeHtml(ui.messages.simplifyShow)}</button>`
    : `<button type="button" onclick="publishMessage(false)">${escapeHtml(ui.messages.showExact)}</button>`;
  return `<div id="view-messages" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.nav.msgTitle)}</h2>
        </div>
        <label for="msg-sender">${escapeHtml(ui.messages.yourName)}</label>
        <input id="msg-sender" placeholder="${escapeHtml(ui.messages.senderPlaceholder)}" />
        <label for="msg-raw">${escapeHtml(ui.messages.label)}</label>
        <textarea id="msg-raw" placeholder="${escapeHtml(ui.messages.placeholder)}"></textarea>
        <div id="msg-status" class="status-msg" role="status"></div>
        <div class="actions">
          ${actionsHtml}
        </div>
        <div id="simplify-preview" class="preview-box" aria-live="polite"></div>
        <div id="active-messages" class="item-list"></div>
      </div>`;
}

export function renderVisitsView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  return `<div id="view-visits" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.nav.visitTitle)}</h2>
        </div>
        <div class="row">
          <div>
            <label for="visit-date">${escapeHtml(ui.common.date)}</label>
            <input id="visit-date" type="date" value="${escapeHtml(vm.dateIso)}" />
          </div>
          <div>
            <label for="visit-time">${escapeHtml(ui.common.time)}</label>
            <input id="visit-time" type="time" value="14:30" />
          </div>
        </div>
        <div class="row">
          <div>
            <label for="visit-name">${escapeHtml(ui.visits.visitorName)}</label>
            <input id="visit-name" placeholder="${escapeHtml(ui.visits.visitorPlaceholder)}" />
          </div>
          <div>
            <label for="visit-rel">${escapeHtml(ui.visits.relationship)}</label>
            <input id="visit-rel" placeholder="${escapeHtml(ui.visits.relPlaceholder)}" />
          </div>
        </div>
        <label for="visit-note">${escapeHtml(ui.visits.calmNote)}</label>
        <input id="visit-note" placeholder="${escapeHtml(ui.visits.notePlaceholder)}" />
        <div id="visit-status" class="status-msg" role="status"></div>
        <div class="actions">
          <button type="button" onclick="addVisit()">${escapeHtml(ui.visits.addVisit)}</button>
        </div>
        <div id="visit-items" class="item-list"></div>
      </div>`;
}

export function renderActivitiesView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  return `<div id="view-activities" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.nav.actTitle)}</h2>
        </div>
        <p class="muted">${escapeHtml(ui.activities.description)}</p>
        <div class="row">
          <div>
            <label for="act-title">${escapeHtml(ui.activities.title)}</label>
            <input id="act-title" placeholder="${escapeHtml(ui.activities.placeholder)}" />
          </div>
          <div>
            <label for="act-location">${escapeHtml(ui.activities.location)}</label>
            <input id="act-location" placeholder="${escapeHtml(ui.activities.locPlaceholder)}" />
          </div>
        </div>
        <div class="row">
          <div>
            <label for="act-start">${escapeHtml(ui.activities.startTime)}</label>
            <input id="act-start" type="time" value="10:30" />
          </div>
          <div>
            <label for="act-end">${escapeHtml(ui.activities.endTime)}</label>
            <input id="act-end" type="time" value="11:30" />
          </div>
        </div>
        <div>
          <label for="act-date">${escapeHtml(ui.activities.singleDate)}</label>
          <input id="act-date" type="date" value="${escapeHtml(vm.dateIso)}" />
        </div>
        <div class="or-divider" role="separator"><span>${escapeHtml(ui.common.orDivider)}</span></div>
        <label style="margin-top:4px;">${escapeHtml(ui.activities.repeatWeekly)}</label>
        <div class="weekday-picker">
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="1" /> ${escapeHtml(ui.activities.dayNames[1])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="2" /> ${escapeHtml(ui.activities.dayNames[2])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="3" /> ${escapeHtml(ui.activities.dayNames[3])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="4" /> ${escapeHtml(ui.activities.dayNames[4])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="5" /> ${escapeHtml(ui.activities.dayNames[5])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="6" /> ${escapeHtml(ui.activities.dayNames[6])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="0" /> ${escapeHtml(ui.activities.dayNames[0])}</label>
        </div>
        <div id="activity-status" class="status-msg" role="status"></div>
        <div class="actions">
          <button type="button" id="act-cancel-btn" class="secondary" style="display:none;" onclick="cancelEditActivity()">${escapeHtml(ui.common.cancelEdit)}</button>
          <button type="button" id="act-submit-btn" onclick="saveActivity()">${escapeHtml(ui.activities.addActivity)}</button>
        </div>
        <div id="activity-items" class="item-list"></div>
      </div>`;
}

export function renderMenuView(
  vm: DashboardViewModel,
  ui: AdminUiStrings,
  aiEnabled = true,
): string {
  const ocrSection = aiEnabled
    ? `<h3 class="sub-heading">${escapeHtml(ui.meals.scanPhotoTitle)}</h3>
        <p class="muted">${escapeHtml(ui.meals.scanPhotoDesc)}</p>
        <label for="menu-file">${escapeHtml(ui.meals.menuPhotoLabel)}</label>
        <input id="menu-file" type="file" accept="image/*" onchange="onMenuFileChange()" />
        <div class="actions">
          <button type="button" id="menu-extract-btn" onclick="scanMenuPhoto()" disabled>${escapeHtml(ui.meals.extractBtn)}</button>
        </div>
        <div id="menu-ocr-result" class="preview-box" aria-live="polite"></div>

        <hr class="sub-divider" />`
    : '';
  return `<div id="view-menu" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.nav.menuTitle)}</h2>
        </div>

        ${ocrSection}

        <h3 class="sub-heading">${escapeHtml(ui.meals.manualMealTitle)}</h3>
        <div class="row">
          <div>
            <label for="meal-date">${escapeHtml(ui.common.date)}</label>
            <input id="meal-date" type="date" value="${escapeHtml(vm.dateIso)}" />
          </div>
          <div>
            <label for="meal-type">${escapeHtml(ui.meals.mealType)}</label>
            <select id="meal-type" onchange="onMealTypeChange()">
              <option value="dinner" selected>${escapeHtml(ui.meals.dinner)}</option>
              <option value="lunch">${escapeHtml(ui.meals.lunch)}</option>
              <option value="breakfast">${escapeHtml(ui.meals.breakfast)}</option>
              <option value="snack">${escapeHtml(ui.meals.snack)}</option>
            </select>
          </div>
          <div>
            <label for="meal-time">${escapeHtml(ui.common.time)}</label>
            <input id="meal-time" type="time" value="${escapeHtml(vm.defaultDinnerTime)}" />
          </div>
        </div>
        <label for="meal-title">${escapeHtml(ui.meals.dish)}</label>
        <input id="meal-title" placeholder="${escapeHtml(ui.meals.dishPlaceholder)}" />
        <label for="meal-desc">${escapeHtml(ui.meals.dessert)}</label>
        <input id="meal-desc" placeholder="${escapeHtml(ui.meals.dessertPlaceholder)}" />
        <div id="meal-status" class="status-msg" role="status"></div>
        <div class="actions">
          <button type="button" onclick="addMeal()">${escapeHtml(ui.meals.saveMeal)}</button>
        </div>
        <div id="meal-items" class="item-list"></div>
      </div>`;
}

export function renderSettingsView(
  vm: DashboardViewModel,
  ui: AdminUiStrings,
  adminSkin: 'default' | 'warm' | 'calm',
): string {
  return `<div id="view-settings" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.nav.settingsTitle)}</h2>
        </div>
        <div class="row">
          <div>
            <label for="setting-name">${escapeHtml(ui.settings.recipientName)}</label>
            <input id="setting-name" value="${escapeHtml(vm.recipientName)}" />
          </div>
          <div>
            <label for="setting-lang">${escapeHtml(ui.settings.displayLanguage)}</label>
            <select id="setting-lang">
              <option value="nl" ${vm.language === 'nl' ? 'selected' : ''}>Nederlands (nl)</option>
              <option value="en" ${vm.language === 'en' ? 'selected' : ''}>English (en)</option>
            </select>
          </div>
        </div>
        <div class="row row-wide">
          <div>
            <label for="setting-skin">${escapeHtml(ui.settings.skinLabel)}</label>
            <select id="setting-skin" onchange="previewSkin(this.value)">
              <option value="default" ${adminSkin === 'default' ? 'selected' : ''}>${escapeHtml(ui.settings.skinDefault)}</option>
              <option value="warm" ${adminSkin === 'warm' ? 'selected' : ''}>${escapeHtml(ui.settings.skinWarm)}</option>
              <option value="calm" ${adminSkin === 'calm' ? 'selected' : ''}>${escapeHtml(ui.settings.skinCalm)}</option>
            </select>
          </div>
          <div>
            <label for="setting-display-theme">${escapeHtml(ui.settings.displayThemeLabel)}</label>
            <select id="setting-display-theme">
              <option value="auto" ${vm.displayTheme === 'auto' ? 'selected' : ''}>${escapeHtml(ui.settings.displayThemeAuto)}</option>
              <option value="day" ${vm.displayTheme === 'day' ? 'selected' : ''}>${escapeHtml(ui.settings.displayThemeDay)}</option>
              <option value="night" ${vm.displayTheme === 'night' ? 'selected' : ''}>${escapeHtml(ui.settings.displayThemeNight)}</option>
            </select>
          </div>
        </div>
        <div>
          <label for="setting-text-size">${escapeHtml(ui.settings.displayTextSizeLabel)}</label>
          <select id="setting-text-size">
            <option value="small" ${vm.displayTextSize === 'small' ? 'selected' : ''}>${escapeHtml(ui.settings.displayTextSizeSmall)}</option>
            <option value="normal" ${vm.displayTextSize === 'normal' ? 'selected' : ''}>${escapeHtml(ui.settings.displayTextSizeNormal)}</option>
            <option value="large" ${vm.displayTextSize === 'large' ? 'selected' : ''}>${escapeHtml(ui.settings.displayTextSizeLarge)}</option>
            <option value="xlarge" ${vm.displayTextSize === 'xlarge' ? 'selected' : ''}>${escapeHtml(ui.settings.displayTextSizeXlarge)}</option>
          </select>
        </div>
        <div>
          <label for="setting-refresh">${escapeHtml(ui.settings.refreshIntervalLabel)}</label>
          <select id="setting-refresh" onchange="updateRefreshHint(this.value)">
            <option value="0" ${vm.refreshIntervalSec === 0 ? 'selected' : ''}>${escapeHtml(ui.settings.refreshLivePush)}</option>
            <option value="30" ${vm.refreshIntervalSec === 30 ? 'selected' : ''}>${escapeHtml(ui.settings.refreshWifiFast)}</option>
            <option value="60" ${vm.refreshIntervalSec === 60 ? 'selected' : ''}>${escapeHtml(ui.settings.refreshWifiStandard)}</option>
            <option value="300" ${vm.refreshIntervalSec === 300 ? 'selected' : ''}>${escapeHtml(ui.settings.refreshPrepaidSim)}</option>
            <option value="900" ${vm.refreshIntervalSec === 900 ? 'selected' : ''}>${escapeHtml(ui.settings.refreshUltraLow)}</option>
          </select>
          <p id="refresh-hint" class="muted" style="margin:6px 0 0;font-size:0.82rem;">${escapeHtml(ui.settings.refreshHints[String(vm.refreshIntervalSec)] ?? ui.settings.refreshHints['60'])}</p>
        </div>
        <div class="row">
          <div>
            <label for="setting-night-start">${escapeHtml(ui.settings.nightStartLabel)}</label>
            <select id="setting-night-start">
              ${Array.from({ length: 24 }, (_, h) => {
                const label = `${String(h).padStart(2, '0')}:00`;
                return `<option value="${h}" ${vm.nightStartHour === h ? 'selected' : ''}>${label}</option>`;
              }).join('')}
            </select>
          </div>
          <div>
            <label for="setting-night-end">${escapeHtml(ui.settings.nightEndLabel)}</label>
            <select id="setting-night-end">
              ${Array.from({ length: 24 }, (_, h) => {
                const label = `${String(h).padStart(2, '0')}:00`;
                return `<option value="${h}" ${vm.nightEndHour === h ? 'selected' : ''}>${label}</option>`;
              }).join('')}
            </select>
          </div>
          <div>
            <label for="setting-dinner-time">${escapeHtml(ui.settings.defaultDinnerTimeLabel)}</label>
            <input id="setting-dinner-time" type="time" value="${escapeHtml(vm.defaultDinnerTime)}" />
          </div>
        </div>

        <div id="settings-status" class="status-msg" role="status"></div>
        <div class="actions">
          <button type="button" onclick="saveSettings()">${escapeHtml(ui.settings.saveSettings)}</button>
        </div>

        <hr class="sub-divider" />

        <details class="beta-section" style="margin-top:12px;">
          <summary class="beta-summary">
            <svg class="beta-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span class="beta-summary-text">
              <span class="beta-summary-title">${escapeHtml(ui.telegram.aliasesTitle)}</span>
              <span class="beta-summary-sub">${escapeHtml(ui.telegram.aliasesSummary)}</span>
            </span>
            <svg class="beta-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </summary>
          <p class="muted" style="margin:10px 0 12px;">${escapeHtml(ui.telegram.aliasesDesc)}</p>
          <div class="row">
            <div>
              <label for="alias-display-name">${escapeHtml(ui.telegram.displayLabel)}</label>
              <input id="alias-display-name" placeholder="${escapeHtml(ui.telegram.displayPlaceholder)}" oninput="updateAliasPhotoPreview()" onkeydown="if(event.key==='Enter'){event.preventDefault();saveTelegramAlias();}" />
            </div>
            <div>
              <label for="alias-tg-user">${escapeHtml(ui.telegram.userLabel)}</label>
              <input id="alias-tg-user" list="tg-users-datalist" placeholder="${escapeHtml(ui.telegram.userPlaceholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveTelegramAlias();}" />
              <datalist id="tg-users-datalist"></datalist>
            </div>
          </div>
          <div>
            <label for="alias-synonyms">${escapeHtml(ui.telegram.synonymsLabel)}</label>
            <input id="alias-synonyms" placeholder="${escapeHtml(ui.telegram.synonymsPlaceholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveTelegramAlias();}" />
          </div>
          <div>
            <label for="alias-photo-file">${escapeHtml(ui.telegram.photoLabel)}</label>
            <div class="alias-photo-picker">
              <img id="alias-photo-preview-img" class="alias-avatar hidden" alt="" />
              <span id="alias-photo-preview-fallback" class="alias-avatar-fallback" aria-hidden="true">?</span>
              <input id="alias-photo-file" type="file" accept="image/*" class="sr-only" onchange="onAliasPhotoSelected(this)" />
              <button type="button" class="secondary icon-btn" onclick="document.getElementById('alias-photo-file').click()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                <span>${escapeHtml(ui.telegram.choosePhoto)}</span>
              </button>
              <button type="button" id="alias-photo-clear-btn" class="secondary hidden" onclick="clearAliasPhoto()">${escapeHtml(ui.telegram.removePhoto)}</button>
            </div>
          </div>
          <div id="alias-status" class="status-msg" role="status"></div>
          <div class="actions">
            <button type="button" id="alias-cancel-btn" class="secondary" style="display:none;" onclick="cancelEditAlias()">${escapeHtml(ui.common.cancelEdit)}</button>
            <button type="button" id="alias-submit-btn" onclick="saveTelegramAlias()">${escapeHtml(ui.telegram.saveAlias)}</button>
          </div>
          <div id="alias-items" class="item-list"></div>
        </details>

        <details class="beta-section" ontoggle="if(this.open) loadTabletQr()" style="margin-top:12px;">
          <summary class="beta-summary">
            <svg class="beta-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v3h-3"/><path d="M14 20h6"/></svg>
            <span class="beta-summary-text">
              <span class="beta-summary-title">${escapeHtml(ui.settings.tabletQrTitle)}</span>
              <span class="beta-summary-sub">${escapeHtml(ui.settings.tabletQrSummary)}</span>
            </span>
            <svg class="beta-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </summary>
          <p class="muted" style="margin:10px 0 14px;">${escapeHtml(ui.settings.tabletQrDesc)}</p>
          <div class="qr-wrap">
            <div class="qr-card">
              <img id="tablet-qr-img" class="qr-img" width="220" height="220" alt="${escapeHtml(ui.settings.tabletQrTitle)}" />
            </div>
            <button type="button" class="secondary icon-btn" onclick="copyTabletLink()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              <span>${escapeHtml(ui.settings.tabletQrCopyBtn)}</span>
            </button>
            <div id="tablet-qr-status" class="status-msg" role="status"></div>
          </div>
        </details>
      </div>`;
}

export function renderCallView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  return `<div id="view-call" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span>${escapeHtml(ui.settings.videoCallTitle)}</span>
            <span class="beta-badge">${escapeHtml(ui.settings.videoCallBetaBadge)}</span>
          </h2>
        </div>
        <p class="muted" style="margin:0 0 12px;">${escapeHtml(ui.settings.videoCallDesc)}</p>
        <div>
          <label for="setting-video-enabled">${escapeHtml(ui.settings.videoCallEnabledLabel)}</label>
          <select id="setting-video-enabled" onchange="saveVideoCallSetting(this.value === 'true')">
            <option value="false" ${!vm.videoCall.enabled ? 'selected' : ''}>${escapeHtml(ui.settings.videoCallOff)}</option>
            <option value="true" ${vm.videoCall.enabled ? 'selected' : ''}>${escapeHtml(ui.settings.videoCallOn)}</option>
          </select>
        </div>
        <div id="video-call-captions-wrap" class="${vm.videoCall.enabled ? '' : 'hidden'}" style="margin-top:12px;">
          <label for="setting-video-captions">${escapeHtml(ui.settings.videoCallCaptionsLabel)}</label>
          <select id="setting-video-captions" onchange="saveVideoCallCaptionLanguage(this.value)">
            <option value="off" ${vm.videoCall.captionLanguage === 'off' ? 'selected' : ''}>${escapeHtml(ui.settings.videoCallCaptionsOff)}</option>
            <option value="nl" ${vm.videoCall.captionLanguage === 'nl' ? 'selected' : ''}>${escapeHtml(ui.settings.videoCallCaptionsNl)}</option>
            <option value="en" ${vm.videoCall.captionLanguage === 'en' ? 'selected' : ''}>${escapeHtml(ui.settings.videoCallCaptionsEn)}</option>
          </select>
        </div>
        <div id="video-call-status" class="status-msg" role="status"></div>
        ${
          vm.isNightMode
            ? `<p class="muted" style="margin:10px 0 0;">${escapeHtml(ui.settings.videoCallNightBlocked)} (${String(vm.nightStartHour).padStart(2, '0')}:00–${String(vm.nightEndHour).padStart(2, '0')}:00)</p>`
            : ''
        }
        <div id="video-call-actions" class="actions ${vm.videoCall.enabled ? '' : 'hidden'}">
          <button type="button" class="secondary icon-btn" onclick="endVideoCall()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
            <span>${escapeHtml(ui.settings.endCallBtn)}</span>
          </button>
          <button type="button" class="icon-btn" onclick="startVideoCall()" ${vm.isNightMode ? 'disabled' : ''}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
            <span>${escapeHtml(ui.settings.startCallBtn)}</span>
          </button>
        </div>
      </div>`;
}

export function renderRemindersView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  const isEnabled = vm.remindersMode !== 'off';
  return `<div id="view-reminders" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span>${escapeHtml(ui.reminders.navTitle)}</span>
            <span class="beta-badge">${escapeHtml(ui.settings.videoCallBetaBadge)}</span>
          </h2>
        </div>
        <p class="muted" style="margin:0 0 12px;">${escapeHtml(ui.reminders.description)}</p>
        <div>
          <label for="setting-reminders-mode">${escapeHtml(ui.reminders.modeLabel)}</label>
          <select id="setting-reminders-mode" onchange="saveRemindersMode(this.value)">
            <option value="off" ${vm.remindersMode === 'off' ? 'selected' : ''}>${escapeHtml(ui.reminders.modeOff)}</option>
            <option value="readonly" ${vm.remindersMode === 'readonly' ? 'selected' : ''}>${escapeHtml(ui.reminders.modeReadonly)}</option>
            <option value="checkable" ${vm.remindersMode === 'checkable' ? 'selected' : ''}>${escapeHtml(ui.reminders.modeCheckable)}</option>
          </select>
        </div>
        <div id="reminders-editor" class="${isEnabled ? '' : 'hidden'}" style="margin-top:14px;">
          <label for="rem-title">${escapeHtml(ui.reminders.titleLabel)}</label>
          <input id="rem-title" placeholder="${escapeHtml(ui.reminders.titlePlaceholder)}" />
          <div class="row">
            <div>
              <label for="rem-date">${escapeHtml(ui.reminders.singleDate)}</label>
              <input id="rem-date" type="date" value="${escapeHtml(vm.dateIso)}" />
            </div>
            <div>
              <label for="rem-time">${escapeHtml(ui.reminders.timeLabel)}</label>
              <input id="rem-time" type="time" value="09:00" />
            </div>
          </div>
          <div class="or-divider" role="separator"><span>${escapeHtml(ui.common.orDivider)}</span></div>
          <label style="margin-top:4px;">${escapeHtml(ui.reminders.repeatWeekly)}</label>
          <div class="weekday-picker">
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="1" /> ${escapeHtml(ui.activities.dayNames[1])}</label>
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="2" /> ${escapeHtml(ui.activities.dayNames[2])}</label>
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="3" /> ${escapeHtml(ui.activities.dayNames[3])}</label>
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="4" /> ${escapeHtml(ui.activities.dayNames[4])}</label>
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="5" /> ${escapeHtml(ui.activities.dayNames[5])}</label>
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="6" /> ${escapeHtml(ui.activities.dayNames[6])}</label>
            <label class="weekday-chip"><input type="checkbox" name="rem-day" value="0" /> ${escapeHtml(ui.activities.dayNames[0])}</label>
          </div>
          <div id="reminder-status" class="status-msg" role="status"></div>
          <div class="actions">
            <button type="button" id="rem-cancel-btn" class="secondary" style="display:none;" onclick="cancelEditReminder()">${escapeHtml(ui.common.cancelEdit)}</button>
            <button type="button" id="rem-submit-btn" onclick="saveReminder()">${escapeHtml(ui.reminders.addReminder)}</button>
          </div>
          <div id="reminder-items" class="item-list"></div>
        </div>
      </div>`;
}

export function renderNightCardView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  const nightRange = `${String(vm.nightStartHour).padStart(2, '0')}:00–${String(vm.nightEndHour).padStart(2, '0')}:00`;
  return `<div id="view-nightcard" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.nav.backToAll)}</button>
          <h2 class="detail-title" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span>${escapeHtml(ui.nightCard.navTitle)}</span>
            <span class="beta-badge">${escapeHtml(ui.settings.videoCallBetaBadge)}</span>
          </h2>
        </div>
        <p class="muted" style="margin:0 0 12px;">${escapeHtml(ui.nightCard.description)}</p>
        <div>
          <label for="setting-night-card-enabled">${escapeHtml(ui.nightCard.enabledLabel)}</label>
          <select id="setting-night-card-enabled" onchange="saveNightCardEnabled(this.value === 'true')">
            <option value="false" ${!vm.nightCard.enabled ? 'selected' : ''}>${escapeHtml(ui.nightCard.off)}</option>
            <option value="true" ${vm.nightCard.enabled ? 'selected' : ''}>${escapeHtml(ui.nightCard.on)} (${escapeHtml(nightRange)})</option>
          </select>
        </div>
        <div id="night-card-editor" class="${vm.nightCard.enabled ? '' : 'hidden'}" style="margin-top:14px;">
          <label for="night-card-title">${escapeHtml(ui.nightCard.titleLabel)}</label>
          <input id="night-card-title" maxlength="120" value="${escapeHtml(vm.nightCard.title)}" placeholder="${escapeHtml(ui.nightCard.titlePlaceholder)}" />
          <label for="night-card-desc">${escapeHtml(ui.nightCard.descLabel)}</label>
          <input id="night-card-desc" maxlength="200" value="${escapeHtml(vm.nightCard.description)}" placeholder="${escapeHtml(ui.nightCard.descPlaceholder)}" />
          <div id="night-card-status" class="status-msg" role="status"></div>
          <div class="actions">
            <button type="button" onclick="saveNightCard()">${escapeHtml(ui.nightCard.saveBtn)}</button>
          </div>
        </div>
      </div>`;
}
