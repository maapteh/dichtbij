import type { AppConfig } from '../../config.js';
import type { DashboardViewModel } from '../../display/viewModel.js';
import { getAdminTranslations } from '../../i18n/index.js';
import { renderAdminClientScript } from './admin/client.js';
import {
  escapeHtml,
  renderActivitiesView,
  renderAdminHeader,
  renderCallView,
  renderMenuView,
  renderMessagesView,
  renderNightCardView,
  renderOptionsRoot,
  renderPreviewColumn,
  renderRemindersView,
  renderSettingsView,
  renderVisitsView,
} from './admin/sections.js';
import { getAdminStyles } from './admin/styles.js';

export type AdminSkin = 'default' | 'warm' | 'calm';

export function normalizeAdminSkin(value: string | null | undefined): AdminSkin {
  if (value === 'warm' || value === 'calm') return value;
  return 'default';
}

export function renderAdminPage(
  vm: DashboardViewModel,
  config: AppConfig,
  meta: {
    aiProvider: string;
    telegramEnabled: boolean;
    adminSkin?: AdminSkin;
    manifestHref?: string;
  },
): string {
  const ui = getAdminTranslations(vm.language, vm.recipientName);
  const adminSkin: AdminSkin = normalizeAdminSkin(meta.adminSkin);
  const manifestHref = meta.manifestHref ?? '/manifest.webmanifest?mode=admin';
  let themeColor = '#00ADE6';
  if (adminSkin === 'warm') themeColor = '#FF6E14';
  else if (adminSkin === 'calm') themeColor = '#1B4D3E';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(vm.language)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="description" content="${escapeHtml(ui.meta.description)}" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="theme-color" content="${themeColor}" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <link rel="manifest" href="${escapeHtml(manifestHref)}" />
  <title>${escapeHtml(ui.meta.pageTitle)}</title>
  <style>${getAdminStyles()}</style>
</head>
<body data-skin="${adminSkin}">
  <a class="skip-link" href="#actions-panel" onclick="focusFirstAction(event)">${escapeHtml(ui.meta.skipToActions)}</a>
  ${renderAdminHeader(vm, config, meta, ui)}

  <main class="workspace">
    ${renderPreviewColumn(ui, config.displayToken)}

    <section id="actions-panel" class="card" tabindex="-1">
      ${renderOptionsRoot(ui)}
      ${renderMessagesView(ui, meta.aiProvider !== 'none')}
      ${renderVisitsView(vm, ui)}
      ${renderActivitiesView(vm, ui)}
      ${renderMenuView(vm, ui, meta.aiProvider !== 'none')}
      ${renderSettingsView(vm, ui, adminSkin)}
      ${renderCallView(vm, ui)}
      ${renderRemindersView(vm, ui)}
      ${renderNightCardView(vm, ui)}
    </section>
  </main>

  <script>${renderAdminClientScript(ui, config.displayToken, vm.defaultDinnerTime)}</script>
</body>
</html>`;
}
