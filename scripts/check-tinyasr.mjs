#!/usr/bin/env node
/**
 * Checks whether dkaraush/tinyasr has a newer commit than TINYASR_COMMIT in src/server/routes/call.ts.
 *
 * Usage:
 *   npm run check:tinyasr                # read-only check (prints hashes if a newer commit exists)
 *   npm run check:tinyasr -- --write     # updates TINYASR_COMMIT & ASR_ASSETS in src/server/routes/call.ts
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const CALL_ROUTE_PATH = path.resolve('src/server/routes/call.ts');
const FILES = [
  { name: 'tinyasr.wasm', repoPath: 'web/tinyasr.wasm', contentType: 'application/wasm' },
  {
    name: 'tinyasr-relaxed.wasm',
    repoPath: 'web/tinyasr-relaxed.wasm',
    contentType: 'application/wasm',
  },
  { name: 'tinyasr-mt.wasm', repoPath: 'web/tinyasr-mt.wasm', contentType: 'application/wasm' },
  {
    name: 'tinyasr-mt-relaxed.wasm',
    repoPath: 'web/tinyasr-mt-relaxed.wasm',
    contentType: 'application/wasm',
  },
  {
    name: 'silero_vad.onnx.gz',
    repoPath: 'models/silero_vad.onnx.gz',
    contentType: 'application/gzip',
  },
  {
    name: 'nl-sv-no-da-is-af.tzf.gz',
    repoPath: 'models/nl-sv-no-da-is-af.tzf.gz',
    contentType: 'application/gzip',
  },
  {
    name: 'en-ru-uk.tzf.gz',
    repoPath: 'models/en-ru-uk.tzf.gz',
    contentType: 'application/gzip',
  },
];

function formatNumber(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '_');
}

const source = fs.readFileSync(CALL_ROUTE_PATH, 'utf8');
const match = source.match(/export const TINYASR_COMMIT = '([a-f0-9]{40})';/);
if (!match) {
  console.error('Could not find TINYASR_COMMIT in src/server/routes/call.ts');
  process.exit(1);
}
const currentSha = match[1];

const commitsRes = await fetch('https://api.github.com/repos/dkaraush/tinyasr/commits?per_page=1', {
  headers: { 'User-Agent': 'Dichtbij-TinyASR-Check/1.0' },
  signal: AbortSignal.timeout(15_000),
});
if (!commitsRes.ok) {
  console.error(`GitHub API returned HTTP ${commitsRes.status}`);
  process.exit(1);
}
const commits = await commitsRes.json();
const latest = commits[0];
const latestSha = latest?.sha;
const latestDate = latest?.commit?.committer?.date ?? '';
const latestMsg = String(latest?.commit?.message ?? '').split('\n')[0];

console.log(`Pinned commit: ${currentSha}`);
console.log(`Latest commit: ${latestSha} (${latestDate}) — ${latestMsg}`);

const shouldWrite = process.argv.includes('--write');
const forceHashes = process.argv.includes('--print-hashes');
if (latestSha === currentSha && !forceHashes && !shouldWrite) {
  console.log('TinyASR is up to date.');
  process.exit(0);
}
if (latestSha === currentSha && shouldWrite && !forceHashes) {
  console.log('TinyASR is already up to date; nothing to write.');
  process.exit(0);
}

console.log('\nFetching files at latest commit to compute exact sizes & SHA-256 hashes...\n');
const entries = [];
for (const file of FILES) {
  const url = `https://raw.githubusercontent.com/dkaraush/tinyasr/${latestSha}/${file.repoPath}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) {
    console.error(`Failed to fetch ${file.name}: HTTP ${res.status}`);
    process.exit(1);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  entries.push(
    [
      `  '${file.name}': {`,
      `    url: \`\${TINYASR_BASE_URL}/${file.repoPath}\`,`,
      `    contentType: '${file.contentType}',`,
      `    size: ${formatNumber(buf.length)},`,
      `    sha256: '${sha256}',`,
      '  },',
    ].join('\n'),
  );
}

const newAssetsBlock = `export const ASR_ASSETS: Record<string, AsrAssetSpec> = {\n${entries.join('\n')}\n};`;

if (!shouldWrite) {
  console.log(`export const TINYASR_COMMIT = '${latestSha}';\n`);
  console.log(newAssetsBlock);
  console.log('\nRun `npm run check:tinyasr -- --write` to update src/server/routes/call.ts.');
  process.exit(0);
}

const updated = source
  .replace(
    /export const TINYASR_COMMIT = '[a-f0-9]{40}';/,
    `export const TINYASR_COMMIT = '${latestSha}';`,
  )
  .replace(
    /export const ASR_ASSETS: Record<string, AsrAssetSpec> = \{[\s\S]*?\n\};/,
    newAssetsBlock,
  );

if (updated === source) {
  console.error('Failed to update src/server/routes/call.ts (pattern did not match).');
  process.exit(1);
}

fs.writeFileSync(CALL_ROUTE_PATH, updated, 'utf8');
console.log(`Updated src/server/routes/call.ts to commit ${latestSha}.`);
console.log('Next: review `git diff src/server/routes/call.ts` and run `npm run format && npm run build && npm run check`.');
