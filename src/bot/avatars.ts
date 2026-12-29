import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Api, Context } from 'grammy';
import type { TelegramAliasEntry, TelegramUserRecord } from '../db/database.js';

const SAFE_AVATAR_FILENAME = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;
const CUSTOM_AVATAR_PREFIX = 'custom-';
export const MAX_CUSTOM_AVATAR_BYTES = 1_048_576; // 1 MB

function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/**
 * Validates image magic bytes and saves a custom uploaded avatar into `avatarDir`.
 * Returns the local `/api/avatars/custom-...` URL, or null if invalid/too large.
 */
export function saveCustomAvatar(avatarDir: string, buffer: Buffer): string | null {
  if (buffer.length === 0 || buffer.length > MAX_CUSTOM_AVATAR_BYTES) return null;
  const ext = detectImageExtension(buffer);
  if (!ext) return null;

  const filename = `${CUSTOM_AVATAR_PREFIX}${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.mkdirSync(avatarDir, { recursive: true });
  fs.writeFileSync(path.join(avatarDir, filename), buffer);
  return `/api/avatars/${filename}`;
}

/**
 * Safely deletes a previously uploaded custom avatar file (`custom-*`) from `avatarDir`.
 */
export function deleteCustomAvatarFile(avatarDir: string, avatarUrl: string): void {
  const filename = extractAvatarFilename(avatarUrl);
  if (!filename || !filename.startsWith(CUSTOM_AVATAR_PREFIX)) return;
  try {
    fs.unlinkSync(path.join(avatarDir, filename));
  } catch {
    // Ignore missing file errors
  }
}

export function resolveAvatarDir(databasePath: string): string {
  if (databasePath === ':memory:') {
    return path.resolve('./data/avatars');
  }
  return path.join(path.dirname(databasePath), 'avatars');
}

export function extractAvatarFilename(avatarUrl: string): string | null {
  const prefix = '/api/avatars/';
  if (!avatarUrl.startsWith(prefix)) return null;
  const filename = avatarUrl.slice(prefix.length);
  return SAFE_AVATAR_FILENAME.test(filename) ? filename : null;
}

export function isValidAvatarFilename(filename: string): boolean {
  return SAFE_AVATAR_FILENAME.test(filename);
}

export function getAvatarMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

export function findCachedTelegramAvatar(userId: number | undefined, avatarDir?: string): string {
  if (!userId || !avatarDir) return '';
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const filename = `tg-${userId}.${ext}`;
    try {
      if (fs.existsSync(path.join(avatarDir, filename))) {
        return `/api/avatars/${filename}`;
      }
    } catch {
      // Ignore filesystem lookup errors
    }
  }
  return '';
}

export function resolveAvatarForTelegramKey(
  key: string,
  telegramUsers: TelegramUserRecord[],
  avatarDir?: string,
): string {
  const norm = key.trim().replace(/^@+/, '').toLowerCase();
  if (!norm) return '';

  for (const user of telegramUsers) {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').toLowerCase();
    if (
      String(user.userId) === norm ||
      (user.username && user.username.toLowerCase() === norm) ||
      (fullName && fullName === norm) ||
      (user.firstName && user.firstName.toLowerCase() === norm)
    ) {
      if (user.avatarUrl) return user.avatarUrl;
      const diskFallback = findCachedTelegramAvatar(user.userId, avatarDir);
      if (diskFallback) return diskFallback;
    }
  }

  if (/^\d+$/.test(norm)) {
    const diskFallback = findCachedTelegramAvatar(Number(norm), avatarDir);
    if (diskFallback) return diskFallback;
  }

  return '';
}

function stripParenthetical(name: string): string {
  let out = '';
  let i = 0;
  while (i < name.length) {
    const open = name.indexOf('(', i);
    if (open === -1) {
      out += name.slice(i);
      break;
    }
    const close = name.indexOf(')', open + 1);
    if (close === -1) {
      out += name.slice(i);
      break;
    }
    out += `${name.slice(i, open)} `;
    i = close + 1;
  }
  return out.replaceAll(/\s+/g, ' ').trim();
}

export interface ResolvedPerson {
  displayName: string;
  avatarUrl: string;
  matchedAlias: TelegramAliasEntry | null;
}

function normalizeAliasesInput(
  aliases: TelegramAliasEntry[] | Record<string, string>,
): TelegramAliasEntry[] {
  if (Array.isArray(aliases)) return aliases;
  return Object.entries(aliases).map(([telegramUser, displayName]) => ({
    telegramUser,
    displayName,
    synonyms: [],
  }));
}

export function resolveAvatarForEntry(
  entry: TelegramAliasEntry,
  telegramUsers: TelegramUserRecord[],
  avatarDir?: string,
): string {
  if (entry.customAvatar) {
    const filename = extractAvatarFilename(entry.customAvatar);
    if (filename && (!avatarDir || fs.existsSync(path.join(avatarDir, filename)))) {
      return entry.customAvatar;
    }
  }
  if (entry.telegramUser) {
    return resolveAvatarForTelegramKey(entry.telegramUser, telegramUsers, avatarDir);
  }
  return '';
}

/**
 * Resolves a person's canonical display name and local cached avatar by matching:
 * 1. Exact match against any configured entry's telegramUser, displayName, or synonyms,
 * 2. Unambiguous base-name match against entry displayNames (e.g. "Irene" -> "Irene (dochter)"),
 * 3. Direct match against known Telegram users or a numeric Telegram User ID.
 */
export function resolvePersonByName(
  input: { name: string; relationship?: string },
  aliasesInput: TelegramAliasEntry[] | Record<string, string>,
  telegramUsers: TelegramUserRecord[],
  avatarDir?: string,
): ResolvedPerson {
  const rawName = input.name.trim();
  if (!rawName) {
    return { displayName: '', avatarUrl: '', matchedAlias: null };
  }
  const aliases = normalizeAliasesInput(aliasesInput);
  const rel = (input.relationship ?? '').trim();
  const fullLabel = rel ? `${rawName} (${rel})` : rawName;
  const baseName = stripParenthetical(rawName);
  const rawNoAt = rawName.replace(/^@+/, '');

  const exactTargets = Array.from(
    new Set(
      [fullLabel.toLowerCase(), rawName.toLowerCase(), rawNoAt.toLowerCase()].filter(Boolean),
    ),
  );

  // 1. Exact match against telegramUser, displayName, or explicit synonyms
  for (const target of exactTargets) {
    for (const entry of aliases) {
      const tgKey = entry.telegramUser.trim().replace(/^@+/, '').toLowerCase();
      const disp = entry.displayName.trim().toLowerCase();
      const synMatch = entry.synonyms.some((s) => s.trim().toLowerCase() === target);
      if ((tgKey !== '' && tgKey === target) || disp === target || synMatch) {
        const avatarUrl = resolveAvatarForEntry(entry, telegramUsers, avatarDir);
        return {
          displayName: entry.displayName,
          avatarUrl,
          matchedAlias: entry,
        };
      }
    }
  }

  // 2. Unambiguous base-name match (e.g. "Irene" -> alias "Irene (dochter)")
  if (baseName) {
    const baseLower = baseName.toLowerCase();
    const baseMatches = aliases.filter((entry) => {
      const stripped = stripParenthetical(entry.displayName).toLowerCase();
      return stripped === baseLower;
    });
    if (baseMatches.length === 1) {
      const entry = baseMatches[0];
      const avatarUrl = resolveAvatarForEntry(entry, telegramUsers, avatarDir);
      return {
        displayName: entry.displayName,
        avatarUrl,
        matchedAlias: entry,
      };
    }
  }

  // 3. Direct match against known Telegram users or numeric ID on disk
  for (const candidate of [rawName, baseName]) {
    const avatarUrl = resolveAvatarForTelegramKey(candidate, telegramUsers, avatarDir);
    if (avatarUrl) {
      return {
        displayName: rawName,
        avatarUrl,
        matchedAlias: null,
      };
    }
  }

  return { displayName: rawName, avatarUrl: '', matchedAlias: null };
}

/**
 * Resolves a cached Telegram avatar for a display name / visitor name.
 */
export function resolveAvatarForPerson(
  input: { name: string; relationship?: string },
  aliases: TelegramAliasEntry[] | Record<string, string>,
  telegramUsers: TelegramUserRecord[],
  avatarDir?: string,
): string {
  return resolvePersonByName(input, aliases, telegramUsers, avatarDir).avatarUrl;
}

/**
 * Downloads and caches a Telegram user's current profile photo into `avatarDir`
 * so the dashboard can render it locally without exposing the bot token.
 * Fails gracefully (returns "") if the user has no visible profile photo.
 */
export async function fetchAndCacheTelegramAvatarByApi(
  api: Pick<Api, 'getUserProfilePhotos' | 'getFile'>,
  botToken: string,
  userId: number | undefined,
  avatarDir: string,
): Promise<string> {
  if (!userId || !botToken) return '';

  try {
    const photos = await api.getUserProfilePhotos(userId, { limit: 1 });
    const sizes = photos.photos?.[0];
    if (!sizes || sizes.length === 0) {
      return '';
    }

    // Pick a crisp medium size (~320px) so it looks great on tablets & e-ink without being huge
    const preferred =
      sizes.find((s) => s.width >= 160 && s.width <= 360) ?? sizes[sizes.length - 1];
    if (!preferred) return '';

    const file = await api.getFile(preferred.file_id);
    if (!file.file_path) return '';

    const fileUrl = `https://api.telegram.org/file/bot${botToken}/${file.file_path}`;
    const response = await fetch(fileUrl);
    if (!response.ok) return '';

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0) return '';

    const extMatch = file.file_path.match(/\.(jpg|jpeg|png|webp)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const filename = `tg-${userId}.${ext}`;

    fs.mkdirSync(avatarDir, { recursive: true });
    fs.writeFileSync(path.join(avatarDir, filename), buffer);

    return `/api/avatars/${filename}`;
  } catch {
    return '';
  }
}

export async function fetchAndCacheTelegramAvatar(
  ctx: Context,
  botToken: string,
  userId: number | undefined,
  avatarDir: string,
): Promise<string> {
  return fetchAndCacheTelegramAvatarByApi(ctx.api, botToken, userId, avatarDir);
}

/**
 * Reads a locally cached avatar file as a data URI for inline SVG / e-ink PNG rendering.
 */
export function loadAvatarDataUri(avatarUrl: string, avatarDir?: string): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('data:image/')) return avatarUrl;
  if (!avatarDir) return null;

  const filename = extractAvatarFilename(avatarUrl);
  if (!filename) return null;

  const fullPath = path.join(avatarDir, filename);
  try {
    const buffer = fs.readFileSync(fullPath);
    if (buffer.length === 0) return null;
    const mime = getAvatarMimeType(filename);
    return `data:${mime};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}
