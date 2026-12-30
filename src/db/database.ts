import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { addDaysToIsoDate, getZonedDateParts } from '../i18n/index.js';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealRecord {
  id: number;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  time: string; // HH:MM
  title: string;
  description: string;
  source: string;
  createdAt: string;
}

export interface VisitRecord {
  id: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  visitorName: string;
  visitorAvatar: string;
  relationship: string;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface ActivityRecord {
  id: number;
  title: string;
  date: string | null; // YYYY-MM-DD for one-off activities, null for recurring
  repeatDays: number[]; // 0 (Sun) .. 6 (Sat)
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location: string;
  createdBy: string;
  createdAt: string;
}

export interface ReminderRecord {
  id: number;
  title: string;
  date: string | null; // YYYY-MM-DD for one-off reminders, null for recurring
  repeatDays: number[]; // 0 (Sun) .. 6 (Sat)
  time: string; // HH:MM
  completedDate: string | null; // YYYY-MM-DD when checked off (auto-resets next day for repeats)
  createdAt: string;
}

export interface MessageRecord {
  id: number;
  senderName: string;
  senderAvatar: string;
  rawText: string;
  displayText: string;
  active: boolean;
  pinned: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface PendingApprovalRecord<T = unknown> {
  id: string;
  kind: 'message' | 'menu';
  payload: T;
  createdBy: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface TelegramAliasEntry {
  telegramUser: string;
  displayName: string;
  synonyms: string[];
  customAvatar?: string;
}

export interface ActiveCallRecord {
  id: string;
  roomUrl: string;
  callerName: string;
  callerAvatar: string;
  startedAt: string;
  expiresAtMs: number;
}

export interface CallSignalMessage {
  from: 'caller' | 'callee' | 'system';
  type: 'offer' | 'answer' | 'ice' | 'ready' | 'bye';
  payload?: unknown;
}

export interface TelegramUserRecord {
  userId: number;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string;
  updatedAt: string;
}

export interface UpsertTelegramUserInput {
  userId: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
}

export interface CreateMealInput {
  date: string;
  mealType: MealType;
  time: string;
  title: string;
  description?: string;
  source?: string;
}

export interface CreateVisitInput {
  date: string;
  time: string;
  visitorName: string;
  visitorAvatar?: string;
  relationship?: string;
  note?: string;
  createdBy?: string;
}

export interface CreateActivityInput {
  title: string;
  date?: string | null;
  repeatDays?: number[];
  startTime: string;
  endTime: string;
  location?: string;
  createdBy?: string;
}

export interface CreateReminderInput {
  title: string;
  date?: string | null;
  repeatDays?: number[];
  time: string;
}

export interface CreateMessageInput {
  senderName: string;
  senderAvatar?: string;
  rawText: string;
  displayText: string;
  pinned?: boolean;
  expiresAt?: string | null;
}

function requireRow<T>(row: T | null | undefined, label: string): T {
  if (!row) {
    throw new Error(`Expected ${label} row to exist after write.`);
  }
  return row;
}

const SAFE_CUSTOM_AVATAR_URL = /^\/api\/avatars\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;

function sanitizeCustomAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return SAFE_CUSTOM_AVATAR_URL.test(trimmed) ? trimmed : '';
}

function parseTelegramAliasItem(item: unknown): TelegramAliasEntry | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  const telegramUser =
    typeof rec.telegramUser === 'string' ? rec.telegramUser.trim().replace(/^@+/, '') : '';
  const displayName = typeof rec.displayName === 'string' ? rec.displayName.trim() : '';
  if (!displayName) return null;

  const rawSyns = Array.isArray(rec.synonyms) ? rec.synonyms : [];
  const synonyms = Array.from(
    new Map(
      rawSyns
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => [s.toLowerCase(), s]),
    ).values(),
  );
  const customAvatar = sanitizeCustomAvatarUrl(rec.customAvatar);
  return customAvatar
    ? { telegramUser, displayName, synonyms, customAvatar }
    : { telegramUser, displayName, synonyms };
}

export class DichtbijDatabase {
  private readonly db: DatabaseSync;
  private readonly timezone: string;
  private version = 1;
  private readonly changeListeners = new Set<() => void>();
  private activeCall: ActiveCallRecord | null = null;
  private callRingTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly callSignalListeners = new Set<(msg: CallSignalMessage) => void>();
  private callSignalBuffer: CallSignalMessage[] = [];

  constructor(databasePath: string, timezone = 'Europe/Amsterdam') {
    this.timezone = timezone;
    if (databasePath !== ':memory:') {
      fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    }
    this.db = new DatabaseSync(databasePath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        meal_type TEXT NOT NULL,
        time TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'manual',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_meals_date ON meals(date, time);

      CREATE TABLE IF NOT EXISTS visits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        visitor_name TEXT NOT NULL,
        visitor_avatar TEXT NOT NULL DEFAULT '',
        relationship TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_by TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_visits_date ON visits(date, time);

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_name TEXT NOT NULL,
        sender_avatar TEXT NOT NULL DEFAULT '',
        raw_text TEXT NOT NULL,
        display_text TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        pinned INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_messages_active ON messages(active, pinned, created_at);

      CREATE TABLE IF NOT EXISTS pending_approvals (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        date TEXT,
        repeat_days TEXT NOT NULL DEFAULT '',
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        location TEXT NOT NULL DEFAULT '',
        created_by TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date, start_time);

      CREATE TABLE IF NOT EXISTS reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        date TEXT,
        repeat_days TEXT NOT NULL DEFAULT '',
        time TEXT NOT NULL,
        completed_date TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_reminders_date ON reminders(date, time);

      CREATE TABLE IF NOT EXISTS telegram_users (
        user_id INTEGER PRIMARY KEY,
        username TEXT NOT NULL DEFAULT '',
        first_name TEXT NOT NULL DEFAULT '',
        last_name TEXT NOT NULL DEFAULT '',
        avatar_url TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );
    `);

    // Backwards-compatible migrations for existing databases
    const msgCols = this.db.prepare('PRAGMA table_info(messages)').all() as Array<{ name: string }>;
    if (!msgCols.some((c) => c.name === 'sender_avatar')) {
      this.db.exec(`ALTER TABLE messages ADD COLUMN sender_avatar TEXT NOT NULL DEFAULT '';`);
    }
    const visitCols = this.db.prepare('PRAGMA table_info(visits)').all() as Array<{ name: string }>;
    if (!visitCols.some((c) => c.name === 'visitor_avatar')) {
      this.db.exec(`ALTER TABLE visits ADD COLUMN visitor_avatar TEXT NOT NULL DEFAULT '';`);
    }
  }

  close(): void {
    this.clearCallRingTimer();
    this.db.close();
  }

  getVersion(): number {
    return this.version;
  }

  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  private bumpVersion(): void {
    this.version += 1;
    for (const listener of this.changeListeners) {
      try {
        listener();
      } catch {
        // Isolate subscriber errors so DB writes never fail
      }
    }
  }

  getActiveCall(nowMs = Date.now()): ActiveCallRecord | null {
    if (!this.activeCall) return null;
    if (this.activeCall.expiresAtMs <= nowMs) {
      this.activeCall = null;
      return null;
    }
    return this.activeCall;
  }

  startActiveCall(input: {
    publicBaseUrl?: string;
    callerName: string;
    callerAvatar?: string;
    ttlMs?: number;
    ringTimeoutMs?: number;
  }): ActiveCallRecord {
    this.clearCallRingTimer();
    const cleanPublic = input.publicBaseUrl?.trim().replace(/\/+$/, '') || '';
    const id = crypto.randomBytes(16).toString('hex');
    const ttlMs = input.ttlMs ?? 60 * 60 * 1000;
    const ringTimeoutMs = input.ringTimeoutMs ?? 60_000;
    const roomUrl = cleanPublic ? `${cleanPublic}/call/${id}` : `/call/${id}`;
    this.callSignalBuffer = [];
    this.activeCall = {
      id,
      roomUrl,
      callerName: input.callerName.trim() || 'Familie',
      callerAvatar: input.callerAvatar ?? '',
      startedAt: new Date().toISOString(),
      expiresAtMs: Date.now() + ttlMs,
    };
    if (ringTimeoutMs > 0) {
      this.callRingTimer = setTimeout(() => {
        if (this.activeCall?.id === id) {
          this.endActiveCall('no_answer');
        }
      }, ringTimeoutMs);
      this.callRingTimer.unref();
    }
    this.bumpVersion();
    return this.activeCall;
  }

  private clearCallRingTimer(): void {
    if (this.callRingTimer) {
      clearTimeout(this.callRingTimer);
      this.callRingTimer = null;
    }
  }

  pushCallSignal(callId: string, msg: CallSignalMessage): boolean {
    const current = this.getActiveCall();
    if (!current || current.id !== callId) return false;
    if (msg.from === 'callee' && (msg.type === 'ready' || msg.type === 'answer')) {
      this.clearCallRingTimer();
    }
    if (this.callSignalBuffer.length >= 200) {
      this.callSignalBuffer.shift();
    }
    this.callSignalBuffer.push(msg);
    for (const listener of this.callSignalListeners) {
      try {
        listener(msg);
      } catch {
        // Isolate subscriber errors
      }
    }
    return true;
  }

  getCallSignalBuffer(callId: string): CallSignalMessage[] {
    const current = this.getActiveCall();
    if (!current || current.id !== callId) return [];
    return [...this.callSignalBuffer];
  }

  onCallSignal(listener: (msg: CallSignalMessage) => void): () => void {
    this.callSignalListeners.add(listener);
    return () => {
      this.callSignalListeners.delete(listener);
    };
  }

  endActiveCall(reason?: string): boolean {
    this.clearCallRingTimer();
    if (!this.activeCall) return false;
    const byeMsg: CallSignalMessage = reason
      ? { from: 'system', type: 'bye', payload: { reason } }
      : { from: 'system', type: 'bye' };
    for (const listener of this.callSignalListeners) {
      try {
        listener(byeMsg);
      } catch {
        // Isolate subscriber errors
      }
    }
    this.activeCall = null;
    this.callSignalBuffer = [];
    this.bumpVersion();
    return true;
  }

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------

  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row?.value ?? null;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(key, value);
    this.bumpVersion();
  }

  getAllSettings(): Record<string, string> {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const result: Record<string, string> = {};
    for (const row of rows) {
      result[row.key] = row.value;
    }
    return result;
  }

  getTelegramAliases(): TelegramAliasEntry[] {
    const rawStructured = this.getSetting('telegramAliases');
    if (rawStructured) {
      try {
        const parsed = JSON.parse(rawStructured) as unknown;
        if (Array.isArray(parsed)) {
          return parsed
            .map(parseTelegramAliasItem)
            .filter((entry): entry is TelegramAliasEntry => entry !== null);
        }
      } catch {
        // Fall through to legacy map format
      }
    }

    const legacy = this.getTelegramUserAliases();
    return Object.entries(legacy).map(([telegramUser, displayName]) => ({
      telegramUser,
      displayName,
      synonyms: [],
    }));
  }

  setTelegramAliases(entries: TelegramAliasEntry[]): TelegramAliasEntry[] {
    const dedup = new Map<string, TelegramAliasEntry>();
    for (const entry of entries) {
      const telegramUser = entry.telegramUser.trim().replace(/^@+/, '');
      const displayName = entry.displayName.trim();
      if (!displayName) continue;
      const synMap = new Map<string, string>();
      for (const rawSyn of entry.synonyms ?? []) {
        const clean = rawSyn.trim();
        if (!clean) continue;
        synMap.set(clean.toLowerCase(), clean);
      }
      const customAvatar = sanitizeCustomAvatarUrl(entry.customAvatar);
      const key = telegramUser
        ? `tg:${telegramUser.toLowerCase()}`
        : `name:${displayName.toLowerCase()}`;
      const record: TelegramAliasEntry = {
        telegramUser,
        displayName,
        synonyms: Array.from(synMap.values()),
        ...(customAvatar ? { customAvatar } : {}),
      };
      dedup.set(key, record);
    }
    const cleanList = Array.from(dedup.values());
    const legacyRecord: Record<string, string> = {};
    for (const item of cleanList) {
      if (item.telegramUser) {
        legacyRecord[item.telegramUser] = item.displayName;
      }
    }
    this.setSetting('telegramAliases', JSON.stringify(cleanList));
    this.setSetting('telegramUserAliases', JSON.stringify(legacyRecord));
    return cleanList;
  }

  getTelegramUserAliases(): Record<string, string> {
    const raw = this.getSetting('telegramUserAliases');
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      const result: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        const cleanKey = k.trim().replace(/^@+/, '');
        const cleanVal = typeof v === 'string' ? v.trim() : '';
        if (cleanKey && cleanVal) {
          result[cleanKey] = cleanVal;
        }
      }
      return result;
    } catch {
      return {};
    }
  }

  setTelegramUserAliases(aliases: Record<string, string>): Record<string, string> {
    const existingByLower = new Map<string, TelegramAliasEntry>();
    for (const item of this.getTelegramAliases()) {
      existingByLower.set(item.telegramUser.toLowerCase(), item);
    }
    const entries: TelegramAliasEntry[] = [];
    for (const [rawKey, rawVal] of Object.entries(aliases)) {
      const cleanKey = rawKey.trim().replace(/^@+/, '');
      const cleanVal = rawVal.trim();
      if (!cleanKey || !cleanVal) continue;
      const prev = existingByLower.get(cleanKey.toLowerCase());
      entries.push({
        telegramUser: cleanKey,
        displayName: cleanVal,
        synonyms: prev?.synonyms ?? [],
        ...(prev?.customAvatar ? { customAvatar: prev.customAvatar } : {}),
      });
    }
    const saved = this.setTelegramAliases(entries);
    const cleanRecord: Record<string, string> = {};
    for (const item of saved) {
      cleanRecord[item.telegramUser] = item.displayName;
    }
    return cleanRecord;
  }

  // ---------------------------------------------------------------------------
  // Known Telegram Users (username / name <-> user_id & cached avatar)
  // ---------------------------------------------------------------------------

  upsertTelegramUser(input: UpsertTelegramUserInput): TelegramUserRecord {
    const now = new Date().toISOString();
    const existing = this.getTelegramUserById(input.userId);
    const username = (input.username ?? existing?.username ?? '').trim().replace(/^@+/, '');
    const firstName = (input.firstName ?? existing?.firstName ?? '').trim();
    const lastName = (input.lastName ?? existing?.lastName ?? '').trim();
    const avatarUrl =
      input.avatarUrl !== undefined && input.avatarUrl.trim() !== ''
        ? input.avatarUrl.trim()
        : (existing?.avatarUrl ?? '');

    this.db
      .prepare(
        `INSERT INTO telegram_users (user_id, username, first_name, last_name, avatar_url, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           username = excluded.username,
           first_name = excluded.first_name,
           last_name = excluded.last_name,
           avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE telegram_users.avatar_url END,
           updated_at = excluded.updated_at`,
      )
      .run(input.userId, username, firstName, lastName, avatarUrl, now);

    this.bumpVersion();
    return requireRow(this.getTelegramUserById(input.userId), 'telegram_user');
  }

  getTelegramUserById(userId: number): TelegramUserRecord | null {
    const row = this.db
      .prepare(
        `SELECT user_id, username, first_name, last_name, avatar_url, updated_at
         FROM telegram_users WHERE user_id = ?`,
      )
      .get(userId) as Record<string, unknown> | undefined;
    return row ? this.mapTelegramUser(row) : null;
  }

  listTelegramUsers(): TelegramUserRecord[] {
    const rows = this.db
      .prepare(
        `SELECT user_id, username, first_name, last_name, avatar_url, updated_at
         FROM telegram_users
         ORDER BY updated_at DESC, user_id ASC`,
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map(this.mapTelegramUser);
  }

  private mapTelegramUser(row: Record<string, unknown>): TelegramUserRecord {
    return {
      userId: Number(row.user_id),
      username: String(row.username ?? ''),
      firstName: String(row.first_name ?? ''),
      lastName: String(row.last_name ?? ''),
      avatarUrl: String(row.avatar_url ?? ''),
      updatedAt: String(row.updated_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Meals
  // ---------------------------------------------------------------------------

  listMealsByDate(date: string): MealRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, date, meal_type, time, title, description, source, created_at
         FROM meals
         WHERE date = ?
         ORDER BY time ASC, id ASC`,
      )
      .all(date) as Array<Record<string, unknown>>;

    return rows.map(this.mapMeal);
  }

  listMealsRange(fromDate: string, toDate: string): MealRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, date, meal_type, time, title, description, source, created_at
         FROM meals
         WHERE date >= ? AND date <= ?
         ORDER BY date ASC, time ASC, id ASC`,
      )
      .all(fromDate, toDate) as Array<Record<string, unknown>>;

    return rows.map(this.mapMeal);
  }

  upsertMeal(input: CreateMealInput): MealRecord {
    const now = new Date().toISOString();
    const existing = this.db
      .prepare('SELECT id FROM meals WHERE date = ? AND meal_type = ?')
      .get(input.date, input.mealType) as { id: number } | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE meals
           SET time = ?, title = ?, description = ?, source = ?
           WHERE id = ?`,
        )
        .run(
          input.time,
          input.title.trim(),
          (input.description ?? '').trim(),
          input.source ?? 'manual',
          existing.id,
        );
      this.bumpVersion();
      return requireRow(this.getMealById(existing.id), 'meal');
    }

    const res = this.db
      .prepare(
        `INSERT INTO meals (date, meal_type, time, title, description, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.date,
        input.mealType,
        input.time,
        input.title.trim(),
        (input.description ?? '').trim(),
        input.source ?? 'manual',
        now,
      );

    this.bumpVersion();
    return requireRow(this.getMealById(Number(res.lastInsertRowid)), 'meal');
  }

  saveMealsBatch(meals: CreateMealInput[]): MealRecord[] {
    const saved: MealRecord[] = [];
    this.db.exec('BEGIN');
    try {
      for (const meal of meals) {
        saved.push(this.upsertMeal(meal));
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return saved;
  }

  getMealById(id: number): MealRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, date, meal_type, time, title, description, source, created_at
         FROM meals WHERE id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapMeal(row) : null;
  }

  deleteMeal(id: number): boolean {
    const res = this.db.prepare('DELETE FROM meals WHERE id = ?').run(id);
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes) > 0;
  }

  pruneOldMeals(cutoffIsoDate?: string): number {
    const cutoff =
      cutoffIsoDate ?? addDaysToIsoDate(getZonedDateParts(new Date(), this.timezone).isoDate, -7);
    const res = this.db.prepare('DELETE FROM meals WHERE date < ?').run(cutoff);
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes);
  }

  countMeals(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM meals').get() as { count: number };
    return Number(row.count);
  }

  private mapMeal(row: Record<string, unknown>): MealRecord {
    return {
      id: Number(row.id),
      date: String(row.date),
      mealType: String(row.meal_type) as MealType,
      time: String(row.time),
      title: String(row.title),
      description: String(row.description ?? ''),
      source: String(row.source ?? 'manual'),
      createdAt: String(row.created_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Visits
  // ---------------------------------------------------------------------------

  listVisitsByDate(date: string): VisitRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, date, time, visitor_name, visitor_avatar, relationship, note, created_by, created_at
         FROM visits
         WHERE date = ?
         ORDER BY time ASC, id ASC`,
      )
      .all(date) as Array<Record<string, unknown>>;

    return rows.map(this.mapVisit);
  }

  listUpcomingVisits(fromDate: string, toDate: string): VisitRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, date, time, visitor_name, visitor_avatar, relationship, note, created_by, created_at
         FROM visits
         WHERE date >= ? AND date <= ?
         ORDER BY date ASC, time ASC, id ASC`,
      )
      .all(fromDate, toDate) as Array<Record<string, unknown>>;

    return rows.map(this.mapVisit);
  }

  addVisit(input: CreateVisitInput): VisitRecord {
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO visits (date, time, visitor_name, visitor_avatar, relationship, note, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.date,
        input.time,
        input.visitorName.trim(),
        (input.visitorAvatar ?? '').trim(),
        (input.relationship ?? '').trim(),
        (input.note ?? '').trim(),
        (input.createdBy ?? '').trim(),
        now,
      );

    this.bumpVersion();
    return requireRow(this.getVisitById(Number(res.lastInsertRowid)), 'visit');
  }

  getVisitById(id: number): VisitRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, date, time, visitor_name, visitor_avatar, relationship, note, created_by, created_at
         FROM visits WHERE id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapVisit(row) : null;
  }

  deleteVisit(id: number): boolean {
    const res = this.db.prepare('DELETE FROM visits WHERE id = ?').run(id);
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes) > 0;
  }

  countVisits(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM visits').get() as { count: number };
    return Number(row.count);
  }

  private mapVisit(row: Record<string, unknown>): VisitRecord {
    return {
      id: Number(row.id),
      date: String(row.date),
      time: String(row.time),
      visitorName: String(row.visitor_name),
      visitorAvatar: String(row.visitor_avatar ?? ''),
      relationship: String(row.relationship ?? ''),
      note: String(row.note ?? ''),
      createdBy: String(row.created_by ?? ''),
      createdAt: String(row.created_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Activities (one-off or weekly repeating)
  // ---------------------------------------------------------------------------

  listActivities(): ActivityRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, title, date, repeat_days, start_time, end_time, location, created_by, created_at
         FROM activities
         ORDER BY CASE WHEN repeat_days != '' THEN 0 ELSE 1 END, date ASC, start_time ASC, id ASC`,
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map(this.mapActivity);
  }

  listActivitiesForDate(isoDate: string): ActivityRecord[] {
    const [y, m, d] = isoDate.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    return this.listActivities()
      .filter((act) => act.date === isoDate || act.repeatDays.includes(weekday))
      .toSorted(
        (a, b) =>
          a.startTime.localeCompare(b.startTime) ||
          a.endTime.localeCompare(b.endTime) ||
          a.id - b.id,
      );
  }

  addActivity(input: CreateActivityInput): ActivityRecord {
    const now = new Date().toISOString();
    const repeatDays = Array.from(
      new Set((input.repeatDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
    ).toSorted((a, b) => a - b);
    const dateValue = repeatDays.length > 0 ? null : input.date?.trim() || null;

    const res = this.db
      .prepare(
        `INSERT INTO activities (title, date, repeat_days, start_time, end_time, location, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.title.trim(),
        dateValue,
        repeatDays.join(','),
        input.startTime.trim(),
        input.endTime.trim(),
        (input.location ?? '').trim(),
        (input.createdBy ?? '').trim(),
        now,
      );

    this.bumpVersion();
    return requireRow(this.getActivityById(Number(res.lastInsertRowid)), 'activity');
  }

  getActivityById(id: number): ActivityRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, title, date, repeat_days, start_time, end_time, location, created_by, created_at
         FROM activities WHERE id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapActivity(row) : null;
  }

  updateActivity(id: number, input: CreateActivityInput): ActivityRecord | null {
    const existing = this.getActivityById(id);
    if (!existing) return null;

    const repeatDays = Array.from(
      new Set((input.repeatDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
    ).toSorted((a, b) => a - b);
    const dateValue = repeatDays.length > 0 ? null : input.date?.trim() || null;

    this.db
      .prepare(
        `UPDATE activities
         SET title = ?, date = ?, repeat_days = ?, start_time = ?, end_time = ?, location = ?
         WHERE id = ?`,
      )
      .run(
        input.title.trim(),
        dateValue,
        repeatDays.join(','),
        input.startTime.trim(),
        input.endTime.trim(),
        (input.location ?? '').trim(),
        id,
      );

    this.bumpVersion();
    return this.getActivityById(id);
  }

  deleteActivity(id: number): boolean {
    const res = this.db.prepare('DELETE FROM activities WHERE id = ?').run(id);
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes) > 0;
  }

  private mapActivity(row: Record<string, unknown>): ActivityRecord {
    const rawRepeat = String(row.repeat_days ?? '').trim();
    const repeatDays = rawRepeat
      ? rawRepeat
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
      : [];

    return {
      id: Number(row.id),
      title: String(row.title),
      date: row.date ? String(row.date) : null,
      repeatDays,
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      location: String(row.location ?? ''),
      createdBy: String(row.created_by ?? ''),
      createdAt: String(row.created_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Reminders (Opt-in Beta)
  // ---------------------------------------------------------------------------

  prunePastReminders(todayIso?: string): number {
    const cutoff = todayIso ?? getZonedDateParts(new Date(), this.timezone).isoDate;
    const res = this.db
      .prepare(
        `DELETE FROM reminders
         WHERE repeat_days = '' AND date IS NOT NULL AND date < ?`,
      )
      .run(cutoff);
    const changes = Number(res.changes);
    if (changes > 0) this.bumpVersion();
    return changes;
  }

  listReminders(): ReminderRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, title, date, repeat_days, time, completed_date, created_at
         FROM reminders
         ORDER BY CASE WHEN repeat_days != '' THEN 0 ELSE 1 END, date ASC, time ASC, id ASC`,
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map(this.mapReminder);
  }

  listRemindersForDate(isoDate: string): ReminderRecord[] {
    const [y, m, d] = isoDate.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    return this.listReminders()
      .filter((rem) => rem.date === isoDate || rem.repeatDays.includes(weekday))
      .toSorted((a, b) => a.time.localeCompare(b.time) || a.id - b.id);
  }

  addReminder(input: CreateReminderInput): ReminderRecord {
    const now = new Date().toISOString();
    const repeatDays = Array.from(
      new Set((input.repeatDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
    ).toSorted((a, b) => a - b);
    const dateValue = repeatDays.length > 0 ? null : input.date?.trim() || null;

    const res = this.db
      .prepare(
        `INSERT INTO reminders (title, date, repeat_days, time, completed_date, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`,
      )
      .run(input.title.trim(), dateValue, repeatDays.join(','), input.time.trim(), now);

    this.bumpVersion();
    return requireRow(this.getReminderById(Number(res.lastInsertRowid)), 'reminder');
  }

  getReminderById(id: number): ReminderRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, title, date, repeat_days, time, completed_date, created_at
         FROM reminders WHERE id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapReminder(row) : null;
  }

  updateReminder(id: number, input: CreateReminderInput): ReminderRecord | null {
    const existing = this.getReminderById(id);
    if (!existing) return null;

    const repeatDays = Array.from(
      new Set((input.repeatDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
    ).toSorted((a, b) => a - b);
    const dateValue = repeatDays.length > 0 ? null : input.date?.trim() || null;

    this.db
      .prepare(
        `UPDATE reminders
         SET title = ?, date = ?, repeat_days = ?, time = ?
         WHERE id = ?`,
      )
      .run(input.title.trim(), dateValue, repeatDays.join(','), input.time.trim(), id);

    this.bumpVersion();
    return this.getReminderById(id);
  }

  toggleReminderCompleted(id: number, todayIso: string): ReminderRecord | null {
    const existing = this.getReminderById(id);
    if (!existing) return null;

    const nextDate = existing.completedDate === todayIso ? null : todayIso;
    this.db.prepare('UPDATE reminders SET completed_date = ? WHERE id = ?').run(nextDate, id);
    this.bumpVersion();
    return this.getReminderById(id);
  }

  deleteReminder(id: number): boolean {
    const res = this.db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes) > 0;
  }

  private mapReminder(row: Record<string, unknown>): ReminderRecord {
    const rawRepeat = String(row.repeat_days ?? '').trim();
    const repeatDays = rawRepeat
      ? rawRepeat
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
      : [];

    return {
      id: Number(row.id),
      title: String(row.title),
      date: row.date ? String(row.date) : null,
      repeatDays,
      time: String(row.time),
      completedDate: row.completed_date ? String(row.completed_date) : null,
      createdAt: String(row.created_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Family Messages
  // ---------------------------------------------------------------------------

  listActiveMessages(limit = 5, nowIso = new Date().toISOString()): MessageRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, sender_name, sender_avatar, raw_text, display_text, active, pinned, expires_at, created_at
         FROM messages
         WHERE active = 1 AND (expires_at IS NULL OR expires_at > ?)
         ORDER BY pinned DESC, created_at DESC, id DESC
         LIMIT ?`,
      )
      .all(nowIso, limit) as Array<Record<string, unknown>>;

    return rows.map(this.mapMessage);
  }

  addMessage(input: CreateMessageInput): MessageRecord {
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO messages (sender_name, sender_avatar, raw_text, display_text, active, pinned, expires_at, created_at)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
      )
      .run(
        input.senderName.trim(),
        (input.senderAvatar ?? '').trim(),
        input.rawText.trim(),
        input.displayText.trim(),
        input.pinned ? 1 : 0,
        input.expiresAt ?? null,
        now,
      );

    this.bumpVersion();
    return requireRow(this.getMessageById(Number(res.lastInsertRowid)), 'message');
  }

  getMessageById(id: number): MessageRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, sender_name, sender_avatar, raw_text, display_text, active, pinned, expires_at, created_at
         FROM messages WHERE id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapMessage(row) : null;
  }

  deactivateMessage(id: number): boolean {
    const res = this.db.prepare('UPDATE messages SET active = 0 WHERE id = ?').run(id);
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes) > 0;
  }

  deactivateAllMessages(): number {
    const res = this.db.prepare('UPDATE messages SET active = 0 WHERE active = 1').run();
    if (Number(res.changes) > 0) this.bumpVersion();
    return Number(res.changes);
  }

  countMessages(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM messages').get() as {
      count: number;
    };
    return Number(row.count);
  }

  private mapMessage(row: Record<string, unknown>): MessageRecord {
    return {
      id: Number(row.id),
      senderName: String(row.sender_name),
      senderAvatar: String(row.sender_avatar ?? ''),
      rawText: String(row.raw_text),
      displayText: String(row.display_text),
      active: Number(row.active) === 1,
      pinned: Number(row.pinned) === 1,
      expiresAt: row.expires_at ? String(row.expires_at) : null,
      createdAt: String(row.created_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Pending Telegram Approvals
  // ---------------------------------------------------------------------------

  createPendingApproval<T>(
    kind: 'message' | 'menu',
    payload: T,
    createdBy: string,
  ): PendingApprovalRecord<T> {
    const id = crypto.randomBytes(6).toString('hex');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO pending_approvals (id, kind, payload_json, created_by, created_at, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`,
      )
      .run(id, kind, JSON.stringify(payload), createdBy, now);

    return {
      id,
      kind,
      payload,
      createdBy,
      createdAt: now,
      status: 'pending',
    };
  }

  getPendingApproval<T = unknown>(id: string): PendingApprovalRecord<T> | null {
    const row = this.db
      .prepare(
        `SELECT id, kind, payload_json, created_by, created_at, status
         FROM pending_approvals WHERE id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!row) return null;
    return {
      id: String(row.id),
      kind: String(row.kind) as 'message' | 'menu',
      payload: JSON.parse(String(row.payload_json)) as T,
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
      status: String(row.status) as 'pending' | 'approved' | 'rejected',
    };
  }

  updatePendingApprovalStatus(id: string, status: 'approved' | 'rejected'): void {
    this.db.prepare('UPDATE pending_approvals SET status = ? WHERE id = ?').run(status, id);
  }

  isEmpty(): boolean {
    return this.countMeals() === 0 && this.countVisits() === 0 && this.countMessages() === 0;
  }
}
