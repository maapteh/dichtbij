import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { renderEinkSvg, type EinkRenderOptions } from './einkSvg.js';
import type { DashboardViewModel } from './viewModel.js';

function resolveBundledFontFiles(): string[] {
  const fontDir = process.env.EINK_FONT_DIR?.trim();
  if (!fontDir) return [];
  try {
    return fs
      .readdirSync(fontDir)
      .filter((name) => /\.(ttf|otf)$/i.test(name))
      .toSorted()
      .map((name) => path.join(fontDir, name));
  } catch {
    return [];
  }
}

const BUNDLED_FONT_FILES = resolveBundledFontFiles();

export function renderEinkPng(vm: DashboardViewModel, options: EinkRenderOptions = {}): Buffer {
  const svg = renderEinkSvg(vm, options);
  const resvg = new Resvg(svg, {
    background:
      options.theme === 'dark' || (options.theme !== 'light' && vm.isNightMode)
        ? '#000000'
        : '#FFFFFF',
    font:
      BUNDLED_FONT_FILES.length > 0
        ? {
            fontFiles: BUNDLED_FONT_FILES,
            loadSystemFonts: false,
            defaultFontFamily: 'Liberation Sans',
          }
        : {
            loadSystemFonts: true,
            defaultFontFamily: 'DejaVu Sans',
          },
  });
  const rendered = resvg.render();
  return Buffer.from(rendered.asPng());
}
