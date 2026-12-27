import { addDaysToIsoDate } from '../i18n/index.js';

const WEEKDAY_ALIASES: Record<string, number> = {
  // Sunday = 0 ... Saturday = 6
  zondag: 0,
  zo: 0,
  sunday: 0,
  sun: 0,
  maandag: 1,
  ma: 1,
  monday: 1,
  mon: 1,
  dinsdag: 2,
  di: 2,
  tuesday: 2,
  tue: 2,
  woensdag: 3,
  wo: 3,
  wednesday: 3,
  wed: 3,
  donderdag: 4,
  do: 4,
  thursday: 4,
  thu: 4,
  vrijdag: 5,
  vr: 5,
  friday: 5,
  fri: 5,
  zaterdag: 6,
  za: 6,
  saturday: 6,
  sat: 6,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseFriendlyDate(token: string, todayIso: string): string | null {
  const cleaned = token.trim().toLowerCase();

  if (cleaned === 'vandaag' || cleaned === 'today') {
    return todayIso;
  }
  if (cleaned === 'morgen' || cleaned === 'tomorrow') {
    return addDaysToIsoDate(todayIso, 1);
  }
  if (cleaned === 'overmorgen') {
    return addDaysToIsoDate(todayIso, 2);
  }

  // Exact YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }

  // DD-MM or DD/MM (uses current year, or next year if date already passed by > 7 days)
  const dmMatch = cleaned.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = Number(dmMatch[2]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const year = Number(todayIso.slice(0, 4));
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
    return null;
  }

  // Weekday names (NL + EN) -> next matching day (0..6 days ahead)
  if (cleaned in WEEKDAY_ALIASES) {
    const targetDay = WEEKDAY_ALIASES[cleaned];
    const [y, m, d] = todayIso.split('-').map(Number);
    const currentDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    let delta = (targetDay - currentDay + 7) % 7;
    if (delta === 0) delta = 0; // If today matches the named weekday, use today
    return addDaysToIsoDate(todayIso, delta);
  }

  return null;
}

export function parseFriendlyTime(token: string): string | null {
  const cleaned = token.trim().toLowerCase();

  // Matches 14:30, 9:00, 14.30, 14u30, 14u
  const match = cleaned.match(/^(\d{1,2})(?:[:.u](\d{2})|u)?$/);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export interface ParsedVisitCommand {
  date: string;
  time: string;
  visitorName: string;
  note: string;
}

/**
 * Parses `/visit <day> <time> [note...]` using the Telegram sender as the visitor.
 * Examples:
 *  - "morgen 14:30" -> visitor is Telegram user, no note
 *  - "morgen 14:30 Komt koffie drinken" -> visitor is Telegram user, note "Komt koffie drinken"
 *  - "thu 15u Bringing strawberries"
 *  - "2026-12-24 11:00"
 */
export function parseVisitCommandArgs(
  rawArgs: string,
  todayIso: string,
  defaultVisitorName = 'Familie',
): ParsedVisitCommand | null {
  const tokens = rawArgs.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return null;

  const date = parseFriendlyDate(tokens[0], todayIso);
  const time = parseFriendlyTime(tokens[1]);
  if (!date || !time) return null;

  const visitorName = defaultVisitorName.trim() || 'Familie';
  const note = tokens.slice(2).join(' ').trim();

  return { date, time, visitorName, note };
}

export interface ParsedActivityCommand {
  date: string | null;
  repeatDays: number[];
  startTime: string;
  endTime: string;
  title: string;
}

function parseTimeRange(
  tokens: string[],
  startIdx: number,
): { startTime: string; endTime: string; nextIdx: number } | null {
  const token = tokens[startIdx];
  if (!token) return null;

  // Format: "10:30-11:30" or "10u-11u" or "10:30–11:30"
  const rangeParts = token.split(/[-–]/);
  if (rangeParts.length === 2) {
    const startTime = parseFriendlyTime(rangeParts[0]);
    const endTime = parseFriendlyTime(rangeParts[1]);
    if (startTime && endTime && endTime > startTime) {
      return { startTime, endTime, nextIdx: startIdx + 1 };
    }
    return null;
  }

  // Format: "10:30" "11:30" (two separate tokens)
  if (tokens[startIdx + 1]) {
    const startTime = parseFriendlyTime(token);
    const endTime = parseFriendlyTime(tokens[startIdx + 1]);
    if (startTime && endTime && endTime > startTime) {
      return { startTime, endTime, nextIdx: startIdx + 2 };
    }
  }

  return null;
}

function parseWeekdayList(token: string): number[] | null {
  const cleaned = token.trim().toLowerCase();
  if (cleaned === 'dag' || cleaned === 'day' || cleaned === 'dagelijks' || cleaned === 'daily') {
    return [0, 1, 2, 3, 4, 5, 6];
  }

  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  const days: number[] = [];
  for (const part of parts) {
    if (!(part in WEEKDAY_ALIASES)) return null;
    days.push(WEEKDAY_ALIASES[part]);
  }
  return Array.from(new Set(days)).toSorted((a, b) => a - b);
}

/**
 * Parses `/activity <day|every days> <start>-<end> <title...>`
 * Examples:
 *  - "morgen 10:30-11:30 Fysiotherapie"
 *  - "elke wo 10:00-11:00 Samen zingen"
 *  - "elke ma,wo,vr 10:30-11:15 Bewegen"
 *  - "elke dag 10:00-10:30 Koffie samen"
 */
export function parseActivityCommandArgs(
  rawArgs: string,
  todayIso: string,
): ParsedActivityCommand | null {
  const tokens = rawArgs.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 3) return null;

  let idx = 0;
  let date: string | null = null;
  let repeatDays: number[] = [];

  const first = tokens[0].toLowerCase();
  if (first === 'elke' || first === 'every') {
    idx = 1;
    if (!tokens[idx]) return null;
    const parsedDays = parseWeekdayList(tokens[idx]);
    if (!parsedDays) return null;
    repeatDays = parsedDays;
    idx += 1;
  } else if (first === 'dagelijks' || first === 'daily') {
    repeatDays = [0, 1, 2, 3, 4, 5, 6];
    idx = 1;
  } else if (first.includes(',')) {
    const parsedDays = parseWeekdayList(first);
    if (!parsedDays) return null;
    repeatDays = parsedDays;
    idx = 1;
  } else {
    const parsedDate = parseFriendlyDate(tokens[0], todayIso);
    if (!parsedDate) return null;
    date = parsedDate;
    idx = 1;
  }

  const range = parseTimeRange(tokens, idx);
  if (!range) return null;

  const title = tokens.slice(range.nextIdx).join(' ').trim();
  if (!title) return null;

  return {
    date,
    repeatDays,
    startTime: range.startTime,
    endTime: range.endTime,
    title,
  };
}
