import type { AdminUiStrings } from '../../../i18n/index.js';

export function renderAdminClientScript(
  ui: AdminUiStrings,
  displayToken: string,
  defaultDinnerTime = '17:30',
): string {
  const serializedUi = JSON.stringify(ui).replaceAll('<', '\\u003c');
  const serializedDisplayKey = JSON.stringify(displayToken);
  const serializedDinnerTime = JSON.stringify(defaultDinnerTime);

  return `
    const UI = ${serializedUi};
    const tokenParam = new URLSearchParams(window.location.search).get('token') || '';
    const displayKey = ${serializedDisplayKey};
    const DEFAULT_DINNER_TIME = ${serializedDinnerTime};
    const NIGHT_KEY = 'dichtbij_admin_night_preview_v1';
    const TAB_KEY = 'dichtbij_admin_preview_tab_v1';
    const SENDER_KEY = 'dichtbij_admin_last_sender_v1';
    const OPTION_VIEWS = ['visits', 'activities', 'reminders', 'menu', 'messages', 'call', 'nightcard', 'settings'];

    let lastExtractedMeals = [];
    let cachedActivities = [];
    let editingActivityId = null;
    let cachedReminders = [];
    let editingReminderId = null;
    let todayIsoDate = '';
    let cachedAliases = [];
    let editingAliasIdx = null;
    let pendingAliasCustomAvatar = '';
    let isNightPreview = false;
    let activePreviewTab = 'eink';
    let activeOption = null;

    try {
      isNightPreview = localStorage.getItem(NIGHT_KEY) === '1';
      const savedTab = localStorage.getItem(TAB_KEY);
      if (savedTab === 'tablet' || savedTab === 'eink') {
        activePreviewTab = savedTab;
      }
    } catch {}

    function esc(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function setStatus(id, text, isError) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text || '';
      el.classList.toggle('is-error', Boolean(isError));
      el.setAttribute('role', isError ? 'alert' : 'status');
    }

    function clearFieldError(el) {
      if (!el || !el.classList) return;
      el.classList.remove('is-invalid');
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    }

    function validateRequiredFields(statusId, fields) {
      const missing = [];
      let firstEl = null;
      for (const item of fields) {
        const el = document.getElementById(item.id);
        const val = el ? String(el.value || '').trim() : '';
        const isEmpty = !val;
        if (el) {
          el.classList.toggle('is-invalid', isEmpty);
          if (isEmpty) {
            el.setAttribute('aria-invalid', 'true');
            el.setAttribute('aria-describedby', statusId);
            if (!firstEl) firstEl = el;
          } else {
            el.removeAttribute('aria-invalid');
            el.removeAttribute('aria-describedby');
          }
        }
        if (isEmpty) missing.push(item.label);
      }
      if (missing.length > 0) {
        setStatus(statusId, UI.status.missingFieldsPrefix + ' ' + missing.join(', '), true);
        if (firstEl) firstEl.focus();
        return false;
      }
      return true;
    }

    document.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t && t.classList && t.classList.contains('is-invalid') && String(t.value || '').trim()) {
        clearFieldError(t);
      }
    });
    document.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t && t.classList && t.classList.contains('is-invalid') && String(t.value || '').trim()) {
        clearFieldError(t);
      }
    });

    async function extractErrorText(res) {
      try {
        const data = await res.json();
        if (typeof data.error === 'string' && data.error) return data.error;
      } catch {}
      return UI.status.requestFailed;
    }

    function withDisplayKey(url) {
      if (!displayKey) return url;
      const sep = url.includes('?') ? '&' : '?';
      return url + sep + 'k=' + encodeURIComponent(displayKey);
    }

    function apiHeaders() {
      const h = { 'Content-Type': 'application/json' };
      if (tokenParam) h['x-admin-token'] = tokenParam;
      if (displayKey) h['x-display-token'] = displayKey;
      return h;
    }

    function selectPreviewTab(tab) {
      activePreviewTab = tab === 'tablet' ? 'tablet' : 'eink';
      try {
        localStorage.setItem(TAB_KEY, activePreviewTab);
      } catch {}

      const tabEink = document.getElementById('tab-eink');
      const tabTablet = document.getElementById('tab-tablet');
      const panelEink = document.getElementById('panel-eink');
      const panelTablet = document.getElementById('panel-tablet');

      const isEink = activePreviewTab === 'eink';
      tabEink.setAttribute('aria-selected', isEink ? 'true' : 'false');
      tabTablet.setAttribute('aria-selected', isEink ? 'false' : 'true');
      panelEink.classList.toggle('hidden', !isEink);
      panelTablet.classList.toggle('hidden', isEink);
      
      if (!isEink) {
        const frame = document.getElementById('kiosk-preview');
        if (frame && (frame.dataset.stale === '1' || !frame.dataset.loaded)) {
          const kioskTheme = isNightPreview ? 'night' : 'day';
          frame.src = withDisplayKey('/?theme=' + kioskTheme + '&t=' + Date.now());
          frame.dataset.loaded = '1';
          frame.dataset.stale = '0';
        }
      }
    }

    function handleTabKeydown(ev) {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        const next = activePreviewTab === 'eink' ? 'tablet' : 'eink';
        selectPreviewTab(next);
        document.getElementById(next === 'eink' ? 'tab-eink' : 'tab-tablet').focus();
      }
    }

    function focusFirstField(target) {
      const firstField = document.querySelector(
        '#view-' + target + ' input:not([type="hidden"]):not([disabled]), ' +
        '#view-' + target + ' textarea:not([disabled]), ' +
        '#view-' + target + ' select:not([disabled])',
      );
      if (firstField) {
        firstField.focus();
        return;
      }
      const backBtn = document.querySelector('#view-' + target + ' .back-btn');
      if (backBtn) backBtn.focus();
    }

    function focusFirstAction(ev) {
      if (ev) ev.preventDefault();
      if (activeOption) {
        focusFirstField(activeOption);
        return;
      }
      const firstOption = document.querySelector('#view-options-root .option-row');
      if (firstOption) {
        firstOption.focus();
        return;
      }
      const panel = document.getElementById('actions-panel');
      if (panel) panel.focus();
    }

    function readSectionFromUrl() {
      const qsSection = new URLSearchParams(window.location.search).get('section');
      if (qsSection && OPTION_VIEWS.includes(qsSection)) return qsSection;
      const hashSection = window.location.hash.replace(/^#/, '');
      return OPTION_VIEWS.includes(hashSection) ? hashSection : null;
    }

    function openOption(name, fromHistory) {
      const prevOption = activeOption;
      const target = OPTION_VIEWS.includes(name) ? name : null;
      activeOption = target;
      const rootEl = document.getElementById('view-options-root');
      if (rootEl) rootEl.classList.toggle('hidden', target !== null);
      for (const view of OPTION_VIEWS) {
        const el = document.getElementById('view-' + view);
        if (el) el.classList.toggle('hidden', view !== target);
      }
      if (!fromHistory) {
        const url = new URL(window.location.href);
        url.hash = '';
        if (target) {
          url.searchParams.set('section', target);
        } else {
          url.searchParams.delete('section');
        }
        const nextUrl = url.pathname + url.search;
        if (window.location.pathname + window.location.search + window.location.hash !== nextUrl) {
          history.pushState({ section: target }, '', nextUrl);
        }
      }
      if (target) {
        focusFirstField(target);
      } else if (prevOption) {
        const idx = OPTION_VIEWS.indexOf(prevOption);
        const rows = document.querySelectorAll('#view-options-root .option-row');
        if (idx >= 0 && rows[idx]) rows[idx].focus();
      }
    }

    window.addEventListener('popstate', () => {
      openOption(readSectionFromUrl(), true);
    });

    function applyPreviewTheme(reload) {
      document.body.classList.toggle('dark-mode', isNightPreview);
      const headerBg = getComputedStyle(document.body).getPropertyValue('--header-bg').trim();
      if (headerBg) {
        document.documentElement.style.background = headerBg;
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) themeMeta.setAttribute('content', headerBg);
      }
      const toggleBtn = document.getElementById('night-toggle');
      if (toggleBtn) {
        toggleBtn.classList.toggle('active', isNightPreview);
        toggleBtn.setAttribute('aria-pressed', isNightPreview ? 'true' : 'false');
        const labelEl = document.getElementById('night-toggle-label');
        if (labelEl) labelEl.textContent = isNightPreview ? UI.header.dayMode : UI.header.nightMode;
        const iconEl = document.getElementById('night-toggle-icon');
        if (iconEl) {
          iconEl.innerHTML = isNightPreview
            ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
            : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
        }
      }
      const linkKiosk = document.getElementById('link-kiosk');
      const linkEinkPng = document.getElementById('link-eink-png');
      if (linkKiosk) linkKiosk.href = withDisplayKey('/');
      if (linkEinkPng) linkEinkPng.href = withDisplayKey(isNightPreview ? '/api/display/eink.png?theme=dark' : '/api/display/eink.png?theme=light');
      if (reload) reloadPreviews();
    }

    async function switchLanguage(lang) {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({ language: lang }),
      });
      if (res.ok) {
        window.location.reload();
      }
    }

    function toggleNightMode() {
      isNightPreview = !isNightPreview;
      try {
        localStorage.setItem(NIGHT_KEY, isNightPreview ? '1' : '0');
      } catch {}
      applyPreviewTheme(true);
    }

    function reloadPreviews() {
      const ts = Date.now();
      const kioskTheme = isNightPreview ? 'night' : 'day';
      const einkTheme = isNightPreview ? 'dark' : 'light';
      const frame = document.getElementById('kiosk-preview');
      if (activePreviewTab === 'tablet' && frame) {
        frame.src = withDisplayKey('/?theme=' + kioskTheme + '&t=' + ts);
        frame.dataset.loaded = '1';
        frame.dataset.stale = '0';
      } else if (frame) {
        frame.dataset.stale = '1';
      }
      document.getElementById('eink-preview').src = withDisplayKey('/api/display/eink.png?theme=' + einkTheme + '&t=' + ts);
    }

    const TRASH_SVG =
      '<svg class="trash-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<g class="trash-lid">' +
          '<path d="M7.5 4.5V3.5C7.5 2.95 7.95 2.5 8.5 2.5H11.5C12.05 2.5 12.5 2.95 12.5 3.5V4.5" />' +
          '<line x1="3.5" y1="5" x2="16.5" y2="5" />' +
        '</g>' +
        '<path d="M5 5.5L5.8 15.8C5.9 16.8 6.7 17.5 7.7 17.5H12.3C13.3 17.5 14.1 16.8 14.2 15.8L15 5.5" />' +
        '<line x1="8.2" y1="8.5" x2="8.5" y2="14.2" />' +
        '<line x1="11.8" y1="8.5" x2="11.5" y2="14.2" />' +
      '</svg>';

    function renderDeleteBtn(handlerCall) {
      return '<button type="button" class="danger" onclick="' + handlerCall + '">' + TRASH_SVG + '<span>' + UI.common.remove + '</span></button>';
    }

    function runWithBinAnimation(btn, action) {
      if (btn) {
        btn.disabled = true;
        btn.classList.add('deleting');
        setTimeout(() => { void action(); }, 280);
      } else {
        void action();
      }
    }

    async function loadData() {
      const [dashRes, mealsRes, visitsRes, actRes, remRes, settingsRes] = await Promise.all([
        fetch(withDisplayKey('/api/dashboard')),
        fetch(withDisplayKey('/api/meals')),
        fetch(withDisplayKey('/api/visits')),
        fetch(withDisplayKey('/api/activities')),
        fetch(withDisplayKey('/api/reminders')),
        fetch('/api/settings', { headers: apiHeaders() }),
      ]);
      const dash = await dashRes.json();
      const meals = await mealsRes.json();
      const visits = await visitsRes.json();
      const acts = await actRes.json();
      const rems = remRes.ok ? await remRes.json() : { reminders: [] };
      const settings = settingsRes.ok ? await settingsRes.json() : {};
      todayIsoDate = dash.dateIso || '';

      const msgItems = dash.messages || [];
      const visitItems = visits.visits || [];
      const mealItems = meals.meals || [];
      cachedActivities = acts.activities || [];
      cachedReminders = rems.reminders || [];
      renderTelegramUsersDatalist(settings.telegramUsers || []);
      renderAliases(settings.telegramAliases || [], settings.aliasAvatars || {});

      const setBadge = (id, count, label) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = String(count);
        el.setAttribute('aria-label', count + ' ' + label);
        el.classList.toggle('is-zero', count <= 0);
      };

      setBadge('badge-messages', msgItems.length, UI.nav.countActive);
      setBadge('badge-visits', visitItems.length, UI.nav.countPlanned);
      setBadge('badge-activities', cachedActivities.length, UI.nav.countActive);
      setBadge('badge-meals', mealItems.length, UI.nav.countSaved);
      setBadge('badge-reminders', cachedReminders.length, UI.nav.countActive);

      document.getElementById('active-messages').innerHTML = msgItems.map((m) => (
        '<div class="item"><div><strong>' + esc(m.senderName) + '</strong>: ' + esc(m.displayText) + '</div>' +
        renderDeleteBtn('deleteMessage(' + Number(m.id) + ', this)') + '</div>'
      )).join('');

      document.getElementById('visit-items').innerHTML = visitItems.map((v) => (
        '<div class="item"><div><strong>' + esc(v.date) + ' ' + esc(v.time) + '</strong> — ' + esc(v.visitorName) +
        (v.relationship ? ' (' + esc(v.relationship) + ')' : '') +
        (v.note ? '<div class="muted">' + esc(v.note) + '</div>' : '') + '</div>' +
        renderDeleteBtn('deleteVisit(' + Number(v.id) + ', this)') + '</div>'
      )).join('');

      document.getElementById('meal-items').innerHTML = mealItems.slice(0, 8).map((m) => (
        '<div class="item"><div><strong>' + esc(m.date) + ' ' + esc(m.time) + '</strong> (' + esc(m.mealType) + ') — ' + esc(m.title) +
        (m.description ? '<div class="muted">' + esc(m.description) + '</div>' : '') + '</div>' +
        renderDeleteBtn('deleteMeal(' + Number(m.id) + ', this)') + '</div>'
      )).join('');

      const dayNames = UI.activities.dayNames;
      document.getElementById('activity-items').innerHTML = cachedActivities.map((a) => {
        const when = a.repeatDays && a.repeatDays.length > 0
          ? UI.activities.everyPrefix + ' ' + a.repeatDays.map((d) => dayNames[d]).join(', ')
          : (a.date || '');
        return (
          '<div class="item"><div><strong>' + esc(when) + ' · ' + esc(a.startTime) + '–' + esc(a.endTime) + '</strong> — ' + esc(a.title) +
          (a.location ? ' <span class="muted">(' + esc(a.location) + ')</span>' : '') + '</div>' +
          '<div class="item-actions">' +
            '<button type="button" class="secondary row-edit-btn" onclick="startEditActivity(' + Number(a.id) + ')">' + esc(UI.common.edit) + '</button>' +
            renderDeleteBtn('deleteActivity(' + Number(a.id) + ', this)') +
          '</div></div>'
        );
      }).join('');

      const remList = document.getElementById('reminder-items');
      if (remList) {
        if (cachedReminders.length === 0) {
          remList.innerHTML = '<p class="muted">' + esc(UI.reminders.empty) + '</p>';
        } else {
          remList.innerHTML = cachedReminders.map((r) => {
            const when = r.repeatDays && r.repeatDays.length > 0
              ? UI.activities.everyPrefix + ' ' + r.repeatDays.map((d) => dayNames[d]).join(', ')
              : (r.date || '');
            const doneBadge = r.completedDate && r.completedDate === todayIsoDate
              ? ' <span class="muted">(' + esc(UI.reminders.completedToday) + ')</span>'
              : '';
            return (
              '<div class="item"><div><strong>' + esc(when) + ' · ' + esc(r.time) + '</strong> — ' + esc(r.title) + doneBadge + '</div>' +
              '<div class="item-actions">' +
                '<button type="button" class="secondary row-edit-btn" onclick="startEditReminder(' + Number(r.id) + ')">' + esc(UI.common.edit) + '</button>' +
                renderDeleteBtn('deleteReminder(' + Number(r.id) + ', this)') +
              '</div></div>'
            );
          }).join('');
        }
      }
    }

    async function previewSimplify() {
      const senderName = document.getElementById('msg-sender').value.trim() || 'Family';
      const rawText = document.getElementById('msg-raw').value.trim();
      if (!validateRequiredFields('msg-status', [{ id: 'msg-raw', label: UI.nav.msgTitle }])) return;
      setStatus('msg-status', '', false);
      const box = document.getElementById('simplify-preview');
      box.classList.add('visible');
      box.innerHTML = UI.status.simplifying;
      const res = await fetch('/api/messages/simplify', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ senderName, rawText }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = typeof data.error === 'string' ? data.error : JSON.stringify(data.error || data);
        box.innerHTML = '<strong>⚠️ Error (' + Number(res.status) + '):</strong> ' + esc(errMsg);
        return;
      }
      box.innerHTML = '<strong>' + esc(UI.status.simplifiedPreview) + ' (' + esc(data.provider) + '):</strong><br/>' +
        '<div style="font-size:1.05rem; margin:6px 0;">' + esc(data.simplifiedText) + '</div>' +
        '<div class="muted">' + esc(data.changesSummary || '') + '</div>';
    }

    async function publishMessage(simplify) {
      const senderName = document.getElementById('msg-sender').value.trim() || 'Family';
      const rawText = document.getElementById('msg-raw').value.trim();
      if (!validateRequiredFields('msg-status', [{ id: 'msg-raw', label: UI.nav.msgTitle }])) return;
      setStatus('msg-status', '', false);
      try {
        localStorage.setItem(SENDER_KEY, senderName);
      } catch {}
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ senderName, rawText, simplify }),
      });
      if (!res.ok) {
        setStatus('msg-status', await extractErrorText(res), true);
        return;
      }
      document.getElementById('msg-raw').value = '';
      document.getElementById('simplify-preview').classList.remove('visible');
      await loadData();
      reloadPreviews();
    }

    function deleteMessage(id, btn) {
      runWithBinAnimation(btn, async () => {
        await fetch('/api/messages/' + id, { method: 'DELETE', headers: apiHeaders() });
        await loadData();
        reloadPreviews();
      });
    }

    async function addVisit() {
      const date = document.getElementById('visit-date').value;
      const time = document.getElementById('visit-time').value;
      const visitorName = document.getElementById('visit-name').value.trim();
      const relationship = document.getElementById('visit-rel').value.trim();
      const note = document.getElementById('visit-note').value.trim();
      if (
        !validateRequiredFields('visit-status', [
          { id: 'visit-date', label: UI.common.date },
          { id: 'visit-time', label: UI.common.time },
          { id: 'visit-name', label: UI.visits.visitorName },
        ])
      ) {
        return;
      }
      setStatus('visit-status', '', false);
      const res = await fetch('/api/visits', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ date, time, visitorName, relationship, note }),
      });
      if (!res.ok) {
        setStatus('visit-status', await extractErrorText(res), true);
        return;
      }
      document.getElementById('visit-name').value = '';
      document.getElementById('visit-note').value = '';
      await loadData();
      reloadPreviews();
    }

    function deleteVisit(id, btn) {
      runWithBinAnimation(btn, async () => {
        await fetch('/api/visits/' + id, { method: 'DELETE', headers: apiHeaders() });
        await loadData();
        reloadPreviews();
      });
    }

    function onMealTypeChange() {
      const typeEl = document.getElementById('meal-type');
      const timeEl = document.getElementById('meal-time');
      if (!typeEl || !timeEl) return;
      const defaults = { breakfast: '08:30', lunch: '12:30', dinner: DEFAULT_DINNER_TIME, snack: '15:00' };
      const nextTime = defaults[typeEl.value];
      if (nextTime && Object.values(defaults).includes(timeEl.value)) {
        timeEl.value = nextTime;
      }
    }

    async function addMeal() {
      const date = document.getElementById('meal-date').value;
      const mealType = document.getElementById('meal-type').value;
      const time = document.getElementById('meal-time').value;
      const title = document.getElementById('meal-title').value.trim();
      const description = document.getElementById('meal-desc').value.trim();
      if (
        !validateRequiredFields('meal-status', [
          { id: 'meal-date', label: UI.common.date },
          { id: 'meal-time', label: UI.common.time },
          { id: 'meal-title', label: UI.meals.dish },
        ])
      ) {
        return;
      }
      setStatus('meal-status', '', false);
      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ date, mealType, time, title, description }),
      });
      if (!res.ok) {
        setStatus('meal-status', await extractErrorText(res), true);
        return;
      }
      document.getElementById('meal-title').value = '';
      document.getElementById('meal-desc').value = '';
      await loadData();
      reloadPreviews();
    }

    function deleteMeal(id, btn) {
      runWithBinAnimation(btn, async () => {
        await fetch('/api/meals/' + id, { method: 'DELETE', headers: apiHeaders() });
        await loadData();
        reloadPreviews();
      });
    }

    function onMenuFileChange() {
      const fileInput = document.getElementById('menu-file');
      const btn = document.getElementById('menu-extract-btn');
      if (btn) btn.disabled = !(fileInput && fileInput.files && fileInput.files.length > 0);
    }

    async function scanMenuPhoto() {
      const fileInput = document.getElementById('menu-file');
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const box = document.getElementById('menu-ocr-result');
      box.classList.add('visible');
      box.innerHTML = UI.status.scanningMenu;

      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const str = String(reader.result || '');
          resolve(str.includes(',') ? str.split(',')[1] : str);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/meals/extract-menu', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type || 'image/jpeg', autoSave: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        box.innerHTML = '<strong>⚠️ Error:</strong> ' + esc(data.error || 'Menu scan failed');
        return;
      }
      lastExtractedMeals = data.meals || [];
      const list = lastExtractedMeals
        .map((m) => '<li><strong>' + esc(m.date) + ' ' + esc(m.time) + '</strong> — ' + esc(m.title) + '</li>')
        .join('');
      box.innerHTML =
        '<strong>' + lastExtractedMeals.length + ' ' + esc(UI.status.foundMeals) + ' (' + esc(data.provider) + '):</strong>' +
        '<ul style="margin:8px 0 10px 18px; padding:0;">' + list + '</ul>' +
        (data.notes ? '<div class="muted" style="margin-bottom:8px;">' + esc(data.notes) + '</div>' : '') +
        (lastExtractedMeals.length > 0 ? '<div class="actions"><button type="button" onclick="saveExtractedMeals()">' + esc(UI.status.saveExtracted) + '</button></div>' : '');
    }

    async function saveExtractedMeals() {
      if (!lastExtractedMeals.length) return;
      setStatus('meal-status', '', false);
      const res = await fetch('/api/meals/batch', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ meals: lastExtractedMeals }),
      });
      if (!res.ok) {
        setStatus('meal-status', await extractErrorText(res), true);
        return;
      }
      document.getElementById('menu-ocr-result').classList.remove('visible');
      document.getElementById('menu-file').value = '';
      onMenuFileChange();
      await loadData();
      reloadPreviews();
    }

    function renderTelegramUsersDatalist(users) {
      const list = document.getElementById('tg-users-datalist');
      if (!list) return;
      list.innerHTML = (users || []).map((u) => {
        const value = u.username || String(u.userId);
        const full = [u.firstName, u.lastName].filter(Boolean).join(' ');
        const label = u.username
          ? '@' + u.username + (full ? ' (' + full + ')' : '')
          : (full ? full + ' (' + u.userId + ')' : String(u.userId));
        return '<option value="' + esc(value) + '" label="' + esc(label) + '"></option>';
      }).join('');
    }

    function updateAliasPhotoPreview() {
      const img = document.getElementById('alias-photo-preview-img');
      const fallback = document.getElementById('alias-photo-preview-fallback');
      const clearBtn = document.getElementById('alias-photo-clear-btn');
      const nameVal = (document.getElementById('alias-display-name') && document.getElementById('alias-display-name').value.trim()) || '';
      if (fallback) fallback.textContent = (nameVal[0] || '?').toUpperCase();
      if (pendingAliasCustomAvatar) {
        if (img) {
          img.src = withDisplayKey(pendingAliasCustomAvatar);
          img.classList.remove('hidden');
        }
        if (fallback) fallback.classList.add('hidden');
        if (clearBtn) clearBtn.classList.remove('hidden');
      } else {
        if (img) {
          img.removeAttribute('src');
          img.classList.add('hidden');
        }
        if (fallback) fallback.classList.remove('hidden');
        if (clearBtn) clearBtn.classList.add('hidden');
      }
    }

    function clearAliasPhoto() {
      pendingAliasCustomAvatar = '';
      const fileInput = document.getElementById('alias-photo-file');
      if (fileInput) fileInput.value = '';
      updateAliasPhotoPreview();
    }

    async function resizeAvatarFileToDataUrl(file) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          const side = Math.min(img.width, img.height);
          const sx = Math.floor((img.width - side) / 2);
          const sy = Math.floor((img.height - side) / 2);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = reject;
        img.src = dataUrl;
      });
    }

    async function onAliasPhotoSelected(input) {
      const file = input && input.files && input.files[0];
      if (!file) return;
      setStatus('alias-status', UI.telegram.uploadingPhoto, false);
      try {
        const resizedDataUrl = await resizeAvatarFileToDataUrl(file);
        const res = await fetch('/api/avatars', {
          method: 'POST',
          headers: apiHeaders(),
          body: JSON.stringify({ imageBase64: resizedDataUrl }),
        });
        if (!res.ok) {
          setStatus('alias-status', await extractErrorText(res), true);
          return;
        }
        const data = await res.json();
        pendingAliasCustomAvatar = data.avatarUrl || '';
        updateAliasPhotoPreview();
        setStatus('alias-status', '', false);
      } catch {
        setStatus('alias-status', UI.status.requestFailed, true);
      } finally {
        input.value = '';
      }
    }

    function renderAliases(aliasesList, aliasAvatarsObj) {
      cachedAliases = Array.isArray(aliasesList) ? aliasesList : [];
      const avatars = aliasAvatarsObj || {};
      const container = document.getElementById('alias-items');
      if (!container) return;
      if (cachedAliases.length === 0) {
        container.innerHTML = '<p class="muted">' + esc(UI.telegram.aliasEmpty) + '</p>';
        return;
      }
      container.innerHTML = cachedAliases.map((entry, idx) => {
        const tgKey = entry.telegramUser || '';
        const displayName = entry.displayName;
        const synonyms = Array.isArray(entry.synonyms) ? entry.synonyms : [];
        const avatarPath = entry.customAvatar || avatars[tgKey || displayName] || '';
        const initial = (displayName.trim()[0] || tgKey.trim()[0] || 'F').toUpperCase();
        const avatarHtml = avatarPath
          ? '<img class="alias-avatar" src="' + esc(withDisplayKey(avatarPath)) + '" alt="" />'
          : '<span class="alias-avatar-fallback" aria-hidden="true">' + esc(initial) + '</span>';
        const tgHtml = tgKey
          ? '<div class="muted" style="font-size:0.8rem;">' + esc(UI.telegram.telegramPrefix) + ' @' + esc(tgKey) + '</div>'
          : '';
        const synHtml = synonyms.length > 0
          ? '<div class="muted" style="font-size:0.8rem;">' + esc(UI.telegram.synonymsPrefix) + ' ' + esc(synonyms.join(', ')) + '</div>'
          : '';
        const hintHtml = avatarPath
          ? ''
          : '<div class="muted" style="font-size:0.78rem;">' + esc(UI.telegram.aliasNoPhotoYet) + '</div>';
        return (
          '<div class="item"><div class="alias-row-main">' + avatarHtml +
          '<div><div><strong>' + esc(displayName) + '</strong></div>' + tgHtml + synHtml + hintHtml + '</div></div>' +
          '<div class="item-actions">' +
            '<button type="button" class="secondary row-edit-btn" onclick="startEditAlias(' + idx + ')">' + esc(UI.common.edit) + '</button>' +
            renderDeleteBtn('deleteTelegramAlias(' + idx + ', this)') +
          '</div></div>'
        );
      }).join('');
    }

    function startEditAlias(idx) {
      const entry = cachedAliases[idx];
      if (!entry) return;
      editingAliasIdx = idx;
      pendingAliasCustomAvatar = entry.customAvatar || '';
      document.getElementById('alias-tg-user').value = entry.telegramUser || '';
      document.getElementById('alias-display-name').value = entry.displayName;
      document.getElementById('alias-synonyms').value = (entry.synonyms || []).join(', ');
      document.getElementById('alias-submit-btn').textContent = UI.common.saveChanges;
      document.getElementById('alias-cancel-btn').style.display = 'inline-block';
      updateAliasPhotoPreview();
      setStatus('alias-status', '', false);
      document.getElementById('alias-display-name').focus();
    }

    function cancelEditAlias() {
      editingAliasIdx = null;
      pendingAliasCustomAvatar = '';
      document.getElementById('alias-tg-user').value = '';
      document.getElementById('alias-display-name').value = '';
      document.getElementById('alias-synonyms').value = '';
      const fileInput = document.getElementById('alias-photo-file');
      if (fileInput) fileInput.value = '';
      document.getElementById('alias-submit-btn').textContent = UI.telegram.saveAlias;
      document.getElementById('alias-cancel-btn').style.display = 'none';
      updateAliasPhotoPreview();
    }

    async function persistAliases(nextAliases) {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({ telegramAliases: nextAliases }),
      });
      if (!res.ok) {
        setStatus('alias-status', await extractErrorText(res), true);
        return null;
      }
      const data = await res.json();
      renderTelegramUsersDatalist(data.telegramUsers || []);
      renderAliases(data.telegramAliases || [], data.aliasAvatars || {});
      reloadPreviews();
      return data;
    }

    async function saveTelegramAlias() {
      const tgUser = document.getElementById('alias-tg-user').value.trim().replace(/^@+/, '');
      const displayName = document.getElementById('alias-display-name').value.trim();
      const rawSynonyms = document.getElementById('alias-synonyms').value || '';
      const synonyms = rawSynonyms
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!validateRequiredFields('alias-status', [{ id: 'alias-display-name', label: UI.telegram.displayLabel }])) {
        return;
      }
      const next = cachedAliases.filter((entry, idx) => {
        if (editingAliasIdx !== null && idx === editingAliasIdx) return false;
        if (tgUser && entry.telegramUser && entry.telegramUser.toLowerCase() === tgUser.toLowerCase()) return false;
        if (!tgUser && !entry.telegramUser && entry.displayName.toLowerCase() === displayName.toLowerCase()) return false;
        return true;
      });
      next.push({
        telegramUser: tgUser,
        displayName,
        synonyms,
        customAvatar: pendingAliasCustomAvatar || '',
      });
      const saved = await persistAliases(next);
      if (saved) {
        cancelEditAlias();
        setStatus('alias-status', UI.telegram.aliasSaved, false);
      }
    }

    function deleteTelegramAlias(idx, btn) {
      if (!cachedAliases[idx]) return;
      runWithBinAnimation(btn, async () => {
        if (editingAliasIdx === idx) {
          cancelEditAlias();
        }
        const next = cachedAliases.filter((_, i) => i !== idx);
        await persistAliases(next);
        setStatus('alias-status', '', false);
      });
    }

    function previewSkin(skin) {
      const normalized = skin === 'warm' || skin === 'calm' ? skin : 'default';
      document.body.dataset.skin = normalized;
      const headerBg = getComputedStyle(document.body).getPropertyValue('--header-bg').trim();
      if (headerBg) {
        document.documentElement.style.background = headerBg;
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) themeMeta.setAttribute('content', headerBg);
      }
    }

    function updateRefreshHint(val) {
      const el = document.getElementById('refresh-hint');
      if (!el || !UI.settings || !UI.settings.refreshHints) return;
      el.textContent = UI.settings.refreshHints[String(val)] || UI.settings.refreshHints['60'] || '';
    }

    async function saveVideoCallSetting(enabled) {
      const actions = document.getElementById('video-call-actions');
      const captionsWrap = document.getElementById('video-call-captions-wrap');
      const select = document.getElementById('setting-video-enabled');
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({ videoCallEnabled: enabled }),
      });
      if (!res.ok) {
        if (select) select.value = enabled ? 'false' : 'true';
        setStatus('video-call-status', await extractErrorText(res), true);
        return;
      }
      if (actions) actions.classList.toggle('hidden', !enabled);
      if (captionsWrap) captionsWrap.classList.toggle('hidden', !enabled);
      setStatus('video-call-status', '', false);
    }

    async function saveVideoCallCaptionLanguage(lang) {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({ callCaptionLanguage: lang }),
      });
      if (!res.ok) {
        setStatus('video-call-status', await extractErrorText(res), true);
        return;
      }
      setStatus('video-call-status', '', false);
    }

    async function saveRemindersMode(mode) {
      const editor = document.getElementById('reminders-editor');
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({ remindersMode: mode }),
      });
      if (!res.ok) {
        setStatus('reminder-status', await extractErrorText(res), true);
        return;
      }
      if (editor) editor.classList.toggle('hidden', mode === 'off');
      setStatus('reminder-status', '', false);
      reloadPreviews();
    }

    async function saveNightCardEnabled(enabled) {
      const editor = document.getElementById('night-card-editor');
      const select = document.getElementById('setting-night-card-enabled');
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({ nightCardEnabled: enabled }),
      });
      if (!res.ok) {
        if (select) select.value = enabled ? 'false' : 'true';
        setStatus('night-card-status', await extractErrorText(res), true);
        return;
      }
      if (editor) editor.classList.toggle('hidden', !enabled);
      setStatus('night-card-status', '', false);
      reloadPreviews();
    }

    async function saveNightCard() {
      const title = document.getElementById('night-card-title').value.trim();
      const description = document.getElementById('night-card-desc').value.trim();
      if (
        !validateRequiredFields('night-card-status', [
          { id: 'night-card-title', label: UI.nightCard.titleLabel },
        ])
      ) {
        return;
      }
      setStatus('night-card-status', '', false);
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({
          nightCardEnabled: true,
          nightCardTitle: title,
          nightCardDescription: description,
        }),
      });
      if (!res.ok) {
        setStatus('night-card-status', await extractErrorText(res), true);
        return;
      }
      setStatus('night-card-status', UI.nightCard.saved, false);
      reloadPreviews();
    }

    function deleteReminder(id, btn) {
      runWithBinAnimation(btn, async () => {
        if (editingReminderId === id) cancelEditReminder();
        await fetch('/api/reminders/' + id, { method: 'DELETE', headers: apiHeaders() });
        await loadData();
        reloadPreviews();
      });
    }

    function startEditReminder(id) {
      const rem = cachedReminders.find((r) => r.id === id);
      if (!rem) return;
      editingReminderId = id;
      document.getElementById('rem-title').value = rem.title || '';
      if (rem.date) document.getElementById('rem-date').value = rem.date;
      document.getElementById('rem-time').value = rem.time || '09:00';
      const days = new Set(rem.repeatDays || []);
      document.querySelectorAll('input[name="rem-day"]').forEach((el) => {
        el.checked = days.has(Number(el.value));
      });
      document.getElementById('rem-submit-btn').textContent = UI.common.saveChanges;
      document.getElementById('rem-cancel-btn').style.display = 'inline-block';
      document.getElementById('rem-title').focus();
    }

    function cancelEditReminder() {
      editingReminderId = null;
      document.getElementById('rem-title').value = '';
      document.querySelectorAll('input[name="rem-day"]').forEach((el) => { el.checked = false; });
      document.getElementById('rem-submit-btn').textContent = UI.reminders.addReminder;
      document.getElementById('rem-cancel-btn').style.display = 'none';
    }

    async function saveReminder() {
      const title = document.getElementById('rem-title').value.trim();
      const date = document.getElementById('rem-date').value;
      const time = document.getElementById('rem-time').value;
      const repeatDays = Array.from(document.querySelectorAll('input[name="rem-day"]:checked')).map((el) => Number(el.value));
      const reqFields = [
        { id: 'rem-title', label: UI.reminders.titleLabel },
        { id: 'rem-time', label: UI.reminders.timeLabel },
      ];
      if (repeatDays.length === 0) {
        reqFields.push({ id: 'rem-date', label: UI.common.date });
      }
      if (!validateRequiredFields('reminder-status', reqFields)) {
        return;
      }
      if (!date && repeatDays.length === 0) {
        setStatus('reminder-status', UI.reminders.validation, true);
        return;
      }
      setStatus('reminder-status', '', false);
      const isEditing = editingReminderId !== null;
      const url = isEditing ? '/api/reminders/' + editingReminderId : '/api/reminders';
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: apiHeaders(),
        body: JSON.stringify({
          title,
          date: repeatDays.length > 0 ? null : date,
          repeatDays,
          time,
        }),
      });
      if (!res.ok) {
        setStatus('reminder-status', await extractErrorText(res), true);
        return;
      }
      cancelEditReminder();
      await loadData();
      reloadPreviews();
    }

    let tabletQrLoaded = false;
    async function loadTabletQr() {
      if (tabletQrLoaded) return;
      const img = document.getElementById('tablet-qr-img');
      if (!img) return;
      try {
        const res = await fetch('/api/display/qr.svg', { headers: apiHeaders() });
        if (!res.ok) return;
        const blob = await res.blob();
        img.src = URL.createObjectURL(blob);
        tabletQrLoaded = true;
      } catch {}
    }

    async function copyTabletLink() {
      const url = new URL(withDisplayKey('/'), window.location.origin).toString();
      try {
        await navigator.clipboard.writeText(url);
        setStatus('tablet-qr-status', UI.settings.tabletQrCopied, false);
      } catch {
        setStatus('tablet-qr-status', url, false);
      }
    }

    async function startVideoCall() {
      const callerName =
        (document.getElementById('msg-sender') && document.getElementById('msg-sender').value.trim()) ||
        'Familie';
      const res = await fetch('/api/call/start', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ callerName }),
      });
      if (!res.ok) {
        setStatus('video-call-status', await extractErrorText(res), true);
        return;
      }
      const data = await res.json();
      if (data.call && data.call.roomUrl) {
        window.open(data.call.roomUrl, '_blank', 'noopener,noreferrer');
      }
      setStatus('video-call-status', data.call ? data.call.roomUrl : '', false);
    }

    async function endVideoCall() {
      await fetch('/api/call/end', { method: 'POST', headers: apiHeaders() });
      setStatus('video-call-status', UI.settings.endCallBtn, false);
    }

    async function saveSettings() {
      const recipientName = document.getElementById('setting-name').value.trim();
      if (
        !validateRequiredFields('settings-status', [
          { id: 'setting-name', label: UI.settings.recipientName },
        ])
      ) {
        return;
      }
      const language = document.getElementById('setting-lang').value;
      const rawSkin = document.getElementById('setting-skin').value;
      const adminSkin = rawSkin === 'warm' || rawSkin === 'calm' ? rawSkin : 'default';
      const displayTheme = document.getElementById('setting-display-theme').value;
      const displayTextSize = document.getElementById('setting-text-size').value;
      const rawRefresh = Number(document.getElementById('setting-refresh').value);
      const refreshIntervalSec = Number.isInteger(rawRefresh) ? rawRefresh : 60;
      const nightStartHour = Number(document.getElementById('setting-night-start').value);
      const nightEndHour = Number(document.getElementById('setting-night-end').value);
      const defaultDinnerTime = document.getElementById('setting-dinner-time').value || DEFAULT_DINNER_TIME;
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: apiHeaders(),
        body: JSON.stringify({
          recipientName,
          language,
          adminSkin,
          displayTheme,
          displayTextSize,
          refreshIntervalSec,
          nightStartHour,
          nightEndHour,
          defaultDinnerTime,
        }),
      });
      if (!res.ok) {
        setStatus('settings-status', await extractErrorText(res), true);
        return;
      }
      setStatus('settings-status', UI.status.savedRefreshing, false);
      window.location.reload();
    }

    function deleteActivity(id, btn) {
      runWithBinAnimation(btn, async () => {
        if (editingActivityId === id) cancelEditActivity();
        await fetch('/api/activities/' + id, { method: 'DELETE', headers: apiHeaders() });
        await loadData();
        reloadPreviews();
      });
    }

    function startEditActivity(id) {
      const act = cachedActivities.find((a) => a.id === id);
      if (!act) return;
      editingActivityId = id;
      document.getElementById('act-title').value = act.title || '';
      document.getElementById('act-location').value = act.location || '';
      if (act.date) document.getElementById('act-date').value = act.date;
      document.getElementById('act-start').value = act.startTime || '10:30';
      document.getElementById('act-end').value = act.endTime || '11:30';
      const days = new Set(act.repeatDays || []);
      document.querySelectorAll('input[name="act-day"]').forEach((el) => {
        el.checked = days.has(Number(el.value));
      });
      document.getElementById('act-submit-btn').textContent = UI.common.saveChanges;
      document.getElementById('act-cancel-btn').style.display = 'inline-block';
      document.getElementById('act-title').focus();
    }

    function cancelEditActivity() {
      editingActivityId = null;
      document.getElementById('act-title').value = '';
      document.getElementById('act-location').value = '';
      document.querySelectorAll('input[name="act-day"]').forEach((el) => { el.checked = false; });
      document.getElementById('act-submit-btn').textContent = UI.activities.addActivity;
      document.getElementById('act-cancel-btn').style.display = 'none';
    }

    async function saveActivity() {
      const title = document.getElementById('act-title').value.trim();
      const location = document.getElementById('act-location').value.trim();
      const date = document.getElementById('act-date').value;
      const startTime = document.getElementById('act-start').value;
      const endTime = document.getElementById('act-end').value;
      const repeatDays = Array.from(document.querySelectorAll('input[name="act-day"]:checked')).map((el) => Number(el.value));
      const actRequired = [
        { id: 'act-title', label: UI.activities.title },
        { id: 'act-start', label: UI.activities.startTime },
        { id: 'act-end', label: UI.activities.endTime },
      ];
      if (repeatDays.length === 0) {
        actRequired.push({ id: 'act-date', label: UI.activities.singleDate });
      }
      if (!validateRequiredFields('activity-status', actRequired)) return;
      setStatus('activity-status', '', false);
      const isEdit = editingActivityId !== null;
      const url = isEdit ? '/api/activities/' + editingActivityId : '/api/activities';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({
          title,
          location,
          date: repeatDays.length > 0 ? null : date,
          repeatDays,
          startTime,
          endTime,
          createdBy: 'admin',
        }),
      });
      if (!res.ok) {
        setStatus('activity-status', UI.status.activityValidation, true);
        return;
      }
      cancelEditActivity();
      await loadData();
      reloadPreviews();
    }

    try {
      const savedSender = localStorage.getItem(SENDER_KEY);
      const senderInput = document.getElementById('msg-sender');
      if (savedSender && senderInput && !senderInput.value) {
        senderInput.value = savedSender;
      }
    } catch {}

    const initialSection = readSectionFromUrl();
    if (initialSection) {
      openOption(initialSection, true);
    }
    selectPreviewTab(activePreviewTab);
    applyPreviewTheme(true);
    loadData();
`;
}
