import type { AppConfig } from '../../../config.js';
import type { DashboardViewModel } from '../../../display/viewModel.js';
import type { AdminUiStrings } from './strings.js';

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
        <h1>${escapeHtml(ui.headerTitle)}</h1>
        <div class="topbar-sub">
          ${escapeHtml(ui.headerSub)} ·
          AI: <strong>${escapeHtml(meta.aiProvider)}</strong> ·
          Telegram: <strong>${meta.telegramEnabled ? escapeHtml(ui.connected) : escapeHtml(ui.notConfigured)}</strong> ·
          <strong>${escapeHtml(config.timezone)}</strong>
        </div>
      </div>
    </div>
    <nav class="topbar-links" aria-label="${escapeHtml(ui.quickActionsLabel)}">
      <div class="lang-switch" role="group" aria-label="${escapeHtml(ui.languageGroupLabel)}">
        <button type="button" class="lang-btn ${vm.language === 'nl' ? 'is-active' : ''}" lang="nl" aria-pressed="${vm.language === 'nl' ? 'true' : 'false'}"${vm.language === 'nl' ? ' aria-current="page"' : ''} onclick="switchLanguage('nl')"><span aria-hidden="true">🇳🇱</span> NL<span class="sr-only"> — Nederlands</span></button>
        <button type="button" class="lang-btn ${vm.language === 'en' ? 'is-active' : ''}" lang="en" aria-pressed="${vm.language === 'en' ? 'true' : 'false'}"${vm.language === 'en' ? ' aria-current="page"' : ''} onclick="switchLanguage('en')"><span aria-hidden="true">🇬🇧</span> EN<span class="sr-only"> — English</span></button>
      </div>
      <button type="button" id="night-toggle" class="pill pill-primary" aria-pressed="false" onclick="toggleNightMode()">${escapeHtml(ui.nightMode)}</button>
      <a id="link-kiosk" class="pill" href="/?theme=day" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.openKiosk)}<svg class="ext-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeHtml(ui.opensInNewWindow)}"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg></a>
      <a id="link-eink-png" class="pill" href="/api/display/eink.png?theme=light" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.einkPng)}<svg class="ext-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeHtml(ui.opensInNewWindow)}"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg></a>
    </nav>
  </header>`;
}

export function renderPreviewColumn(ui: AdminUiStrings, displayToken = ''): string {
  const initialEinkSrc = displayToken
    ? `/api/display/eink.png?k=${encodeURIComponent(displayToken)}`
    : '/api/display/eink.png';
  return `<section class="card preview-sticky" aria-label="${escapeHtml(ui.previewHeading)}">
      <div class="preview-bar">
        <div class="tablist" role="tablist" aria-label="${escapeHtml(ui.previewHeading)}" onkeydown="handleTabKeydown(event)">
          <button type="button" role="tab" id="tab-eink" class="tab-btn" aria-selected="true" aria-controls="panel-eink" onclick="selectPreviewTab('eink')">${escapeHtml(ui.tabEink)}</button>
          <button type="button" role="tab" id="tab-tablet" class="tab-btn" aria-selected="false" aria-controls="panel-tablet" onclick="selectPreviewTab('tablet')">${escapeHtml(ui.tabTablet)}</button>
        </div>
        <button type="button" class="secondary refresh-btn" onclick="reloadPreviews()">
          <svg class="refresh-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          <span>${escapeHtml(ui.refresh)}</span>
        </button>
      </div>

      <div id="panel-eink" role="tabpanel" aria-labelledby="tab-eink">
        <div class="eink-wood-frame">
          <div class="eink-matte">
            <img id="eink-preview" class="eink-frame" width="800" height="480" src="${escapeHtml(initialEinkSrc)}" fetchpriority="high" decoding="async" alt="${escapeHtml(ui.tabEink)}" />
          </div>
        </div>
        <p class="muted eink-hint">${escapeHtml(ui.einkHint)}</p>
      </div>

      <div id="panel-tablet" role="tabpanel" aria-labelledby="tab-tablet" class="hidden">
        <iframe id="kiosk-preview" class="kiosk-frame" src="about:blank" loading="lazy" title="${escapeHtml(ui.tabTablet)}"></iframe>
      </div>
    </section>`;
}

export function renderOptionsRoot(ui: AdminUiStrings): string {
  return `<div id="view-options-root">
        <h2 class="section-head">${escapeHtml(ui.optionsTitle)}</h2>
        <p class="muted">${escapeHtml(ui.optionsSub)}</p>
        <div class="option-list">
          <button type="button" class="option-row" onclick="openOption('messages')">
            <span class="option-left">
              <span class="option-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.4 0-2.7-.3-3.9-.9L3 21l1.4-5.1A8.5 8.5 0 1 1 21 12z" />
                  <line x1="8.5" y1="10.5" x2="15.5" y2="10.5" />
                  <line x1="8.5" y1="14" x2="13" y2="14" />
                </svg>
                <span id="badge-messages" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.countActive)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.optMsgTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.optMsgDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>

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
                <span id="badge-visits" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.countPlanned)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.optVisitTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.optVisitDesc)}</span>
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
                <span id="badge-activities" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.countActive)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.optActTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.optActDesc)}</span>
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
                <span id="badge-meals" class="icon-badge is-zero" aria-label="0 ${escapeHtml(ui.countSaved)}">0</span>
              </span>
              <span>
                <span class="option-title" style="display:block;">${escapeHtml(ui.optMenuTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.optMenuDesc)}</span>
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
                <span class="option-title" style="display:block;">${escapeHtml(ui.optSettingsTitle)}</span>
                <span class="option-desc" style="display:block;">${escapeHtml(ui.optSettingsDesc)}</span>
              </span>
            </span>
            <span class="option-right"><span class="chevron" aria-hidden="true">›</span></span>
          </button>
        </div>
      </div>`;
}

export function renderMessagesView(ui: AdminUiStrings): string {
  return `<div id="view-messages" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.optMsgTitle)}</h2>
        </div>
        <label for="msg-sender">${escapeHtml(ui.yourName)}</label>
        <input id="msg-sender" placeholder="${escapeHtml(ui.senderPlaceholder)}" />
        <label for="msg-raw">${escapeHtml(ui.msgLabel)}</label>
        <textarea id="msg-raw" placeholder="${escapeHtml(ui.msgPlaceholder)}"></textarea>
        <div class="actions">
          <button type="button" class="secondary" onclick="previewSimplify()">${escapeHtml(ui.previewAi)}</button>
          <button type="button" class="secondary" onclick="publishMessage(false)">${escapeHtml(ui.showExact)}</button>
          <button type="button" onclick="publishMessage(true)">${escapeHtml(ui.simplifyShow)}</button>
        </div>
        <div id="msg-status" class="status-msg" role="status"></div>
        <div id="simplify-preview" class="preview-box" aria-live="polite"></div>
        <div id="active-messages" class="item-list"></div>
      </div>`;
}

export function renderVisitsView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  return `<div id="view-visits" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.optVisitTitle)}</h2>
        </div>
        <div class="row">
          <div>
            <label for="visit-date">${escapeHtml(ui.date)}</label>
            <input id="visit-date" type="date" value="${escapeHtml(vm.dateIso)}" />
          </div>
          <div>
            <label for="visit-time">${escapeHtml(ui.time)}</label>
            <input id="visit-time" type="time" value="14:30" />
          </div>
        </div>
        <div class="row">
          <div>
            <label for="visit-name">${escapeHtml(ui.visitorName)}</label>
            <input id="visit-name" placeholder="${escapeHtml(ui.visitorPlaceholder)}" />
          </div>
          <div>
            <label for="visit-rel">${escapeHtml(ui.relationship)}</label>
            <input id="visit-rel" placeholder="${escapeHtml(ui.relPlaceholder)}" />
          </div>
        </div>
        <label for="visit-note">${escapeHtml(ui.calmNote)}</label>
        <input id="visit-note" placeholder="${escapeHtml(ui.notePlaceholder)}" />
        <div class="actions">
          <button type="button" onclick="addVisit()">${escapeHtml(ui.addVisit)}</button>
        </div>
        <div id="visit-status" class="status-msg" role="status"></div>
        <div id="visit-items" class="item-list"></div>
      </div>`;
}

export function renderActivitiesView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  return `<div id="view-activities" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.optActTitle)}</h2>
        </div>
        <p class="muted">${escapeHtml(ui.s5Desc)}</p>
        <div class="row">
          <div>
            <label for="act-title">${escapeHtml(ui.activity)}</label>
            <input id="act-title" placeholder="${escapeHtml(ui.actPlaceholder)}" />
          </div>
          <div>
            <label for="act-location">${escapeHtml(ui.location)}</label>
            <input id="act-location" placeholder="${escapeHtml(ui.locPlaceholder)}" />
          </div>
        </div>
        <div class="row">
          <div>
            <label for="act-start">${escapeHtml(ui.startTime)}</label>
            <input id="act-start" type="time" value="10:30" />
          </div>
          <div>
            <label for="act-end">${escapeHtml(ui.endTime)}</label>
            <input id="act-end" type="time" value="11:30" />
          </div>
        </div>
        <div>
          <label for="act-date">${escapeHtml(ui.singleDate)}</label>
          <input id="act-date" type="date" value="${escapeHtml(vm.dateIso)}" />
        </div>
        <div class="or-divider" role="separator"><span>${escapeHtml(ui.orDivider)}</span></div>
        <label style="margin-top:4px;">${escapeHtml(ui.repeatWeekly)}</label>
        <div class="weekday-picker">
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="1" /> ${escapeHtml(ui.dayNames[1])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="2" /> ${escapeHtml(ui.dayNames[2])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="3" /> ${escapeHtml(ui.dayNames[3])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="4" /> ${escapeHtml(ui.dayNames[4])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="5" /> ${escapeHtml(ui.dayNames[5])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="6" /> ${escapeHtml(ui.dayNames[6])}</label>
          <label class="weekday-chip"><input type="checkbox" name="act-day" value="0" /> ${escapeHtml(ui.dayNames[0])}</label>
        </div>
        <div class="actions">
          <button type="button" id="act-cancel-btn" class="secondary" style="display:none;" onclick="cancelEditActivity()">${escapeHtml(ui.cancelEdit)}</button>
          <button type="button" id="act-submit-btn" onclick="saveActivity()">${escapeHtml(ui.addActivity)}</button>
        </div>
        <div id="activity-status" class="status-msg" role="status"></div>
        <div id="activity-items" class="item-list"></div>
      </div>`;
}

export function renderMenuView(vm: DashboardViewModel, ui: AdminUiStrings): string {
  return `<div id="view-menu" class="hidden">
        <div class="detail-bar">
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.optMenuTitle)}</h2>
        </div>

        <h3 class="sub-heading">${escapeHtml(ui.scanPhotoTitle)}</h3>
        <p class="muted">${escapeHtml(ui.s2Desc)}</p>
        <label for="menu-file">${escapeHtml(ui.menuPhotoLabel)}</label>
        <input id="menu-file" type="file" accept="image/*" onchange="onMenuFileChange()" />
        <div class="actions">
          <button type="button" id="menu-extract-btn" onclick="scanMenuPhoto()" disabled>${escapeHtml(ui.extractBtn)}</button>
        </div>
        <div id="menu-ocr-result" class="preview-box" aria-live="polite"></div>

        <hr class="sub-divider" />

        <h3 class="sub-heading">${escapeHtml(ui.manualMealTitle)}</h3>
        <div class="row">
          <div>
            <label for="meal-date">${escapeHtml(ui.date)}</label>
            <input id="meal-date" type="date" value="${escapeHtml(vm.dateIso)}" />
          </div>
          <div>
            <label for="meal-type">${escapeHtml(ui.mealType)}</label>
            <select id="meal-type" onchange="onMealTypeChange()">
              <option value="dinner" selected>${escapeHtml(ui.dinner)}</option>
              <option value="lunch">${escapeHtml(ui.lunch)}</option>
              <option value="breakfast">${escapeHtml(ui.breakfast)}</option>
              <option value="snack">${escapeHtml(ui.snack)}</option>
            </select>
          </div>
          <div>
            <label for="meal-time">${escapeHtml(ui.time)}</label>
            <input id="meal-time" type="time" value="17:30" />
          </div>
        </div>
        <label for="meal-title">${escapeHtml(ui.dish)}</label>
        <input id="meal-title" placeholder="${escapeHtml(ui.dishPlaceholder)}" />
        <label for="meal-desc">${escapeHtml(ui.dessert)}</label>
        <input id="meal-desc" placeholder="${escapeHtml(ui.dessertPlaceholder)}" />
        <div class="actions">
          <button type="button" onclick="addMeal()">${escapeHtml(ui.saveMeal)}</button>
        </div>
        <div id="meal-status" class="status-msg" role="status"></div>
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
          <button type="button" class="secondary back-btn" onclick="openOption(null)">← ${escapeHtml(ui.backToAll)}</button>
          <h2 class="detail-title">${escapeHtml(ui.optSettingsTitle)}</h2>
        </div>
        <div class="row">
          <div>
            <label for="setting-name">${escapeHtml(ui.recipientName)}</label>
            <input id="setting-name" value="${escapeHtml(vm.recipientName)}" />
          </div>
          <div>
            <label for="setting-lang">${escapeHtml(ui.displayLanguage)}</label>
            <select id="setting-lang">
              <option value="nl" ${vm.language === 'nl' ? 'selected' : ''}>Nederlands (nl)</option>
              <option value="en" ${vm.language === 'en' ? 'selected' : ''}>English (en)</option>
            </select>
          </div>
        </div>
        <div>
          <label for="setting-skin">${escapeHtml(ui.skinLabel)}</label>
          <select id="setting-skin" onchange="previewSkin(this.value)">
            <option value="default" ${adminSkin === 'default' ? 'selected' : ''}>${escapeHtml(ui.skinDefault)}</option>
            <option value="warm" ${adminSkin === 'warm' ? 'selected' : ''}>${escapeHtml(ui.skinWarm)}</option>
            <option value="calm" ${adminSkin === 'calm' ? 'selected' : ''}>${escapeHtml(ui.skinCalm)}</option>
          </select>
        </div>
        <div class="actions">
          <button type="button" onclick="saveSettings()">${escapeHtml(ui.saveSettings)}</button>
        </div>
        <div id="settings-status" class="status-msg" role="status"></div>

        <hr class="sub-divider" />

        <h3 class="sub-heading">${escapeHtml(ui.tgAliasesTitle)}</h3>
        <p class="muted">${escapeHtml(ui.tgAliasesDesc)}</p>
        <div class="row">
          <div>
            <label for="alias-tg-user">${escapeHtml(ui.tgUserLabel)}</label>
            <input id="alias-tg-user" list="tg-users-datalist" placeholder="${escapeHtml(ui.tgUserPlaceholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveTelegramAlias();}" />
            <datalist id="tg-users-datalist"></datalist>
          </div>
          <div>
            <label for="alias-display-name">${escapeHtml(ui.tgDisplayLabel)}</label>
            <input id="alias-display-name" placeholder="${escapeHtml(ui.tgDisplayPlaceholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveTelegramAlias();}" />
          </div>
        </div>
        <div>
          <label for="alias-synonyms">${escapeHtml(ui.tgSynonymsLabel)}</label>
          <input id="alias-synonyms" placeholder="${escapeHtml(ui.tgSynonymsPlaceholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveTelegramAlias();}" />
        </div>
        <div class="actions">
          <button type="button" id="alias-cancel-btn" class="secondary" style="display:none;" onclick="cancelEditAlias()">${escapeHtml(ui.cancelEdit)}</button>
          <button type="button" id="alias-submit-btn" onclick="saveTelegramAlias()">${escapeHtml(ui.saveAlias)}</button>
        </div>
        <div id="alias-status" class="status-msg" role="status"></div>
        <div id="alias-items" class="item-list"></div>
      </div>`;
}
