import fs from 'node:fs';

/**
 * Lightweight, zero-dependency, linear-time CSS minifier for inlined styles.
 * Strips block comments and collapses whitespace outside quoted strings while
 * preserving spaces inside calc() expressions and data-URI url(...) values.
 */
export function minifyCss(css: string): string {
  let out = '';
  let i = 0;
  let quote: '"' | "'" | null = null;
  let lastChar = '';

  while (i < css.length) {
    const ch = css[i];

    // Inside a quoted string: copy verbatim (handling escaped quotes)
    if (quote) {
      out += ch;
      lastChar = ch;
      if (ch === '\\' && i + 1 < css.length) {
        out += css[i + 1];
        lastChar = css[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      i += 1;
      continue;
    }

    // Enter quoted string
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      lastChar = ch;
      i += 1;
      continue;
    }

    // Strip /* ... */ comments in linear time
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) break;
      i = end + 2;
      continue;
    }

    // Collapse runs of whitespace
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f') {
      while (
        i + 1 < css.length &&
        (css[i + 1] === ' ' ||
          css[i + 1] === '\t' ||
          css[i + 1] === '\n' ||
          css[i + 1] === '\r' ||
          css[i + 1] === '\f')
      ) {
        i += 1;
      }
      const next = css[i + 1] ?? '';
      const skipSpace =
        !lastChar ||
        lastChar === '{' ||
        lastChar === '}' ||
        lastChar === ';' ||
        lastChar === ':' ||
        lastChar === ',' ||
        next === '{' ||
        next === '}' ||
        next === ';' ||
        next === ',' ||
        next === '';
      if (!skipSpace) {
        out += ' ';
        lastChar = ' ';
      }
      i += 1;
      continue;
    }

    // Drop trailing semicolon right before '}'
    if (ch === ';' && css[i + 1] === '}') {
      i += 1;
      continue;
    }

    out += ch;
    lastChar = ch;
    i += 1;
  }

  return out.replaceAll(';}', '}').trim();
}

const ADMIN_CSS_URL = new URL('./admin.css', import.meta.url);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function loadMinifiedAdminStyles(): string {
  return minifyCss(fs.readFileSync(ADMIN_CSS_URL, 'utf8'));
}

export const ADMIN_STYLES = loadMinifiedAdminStyles();

export function getAdminStyles(): string {
  return IS_PRODUCTION ? ADMIN_STYLES : loadMinifiedAdminStyles();
}
