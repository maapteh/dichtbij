import type { SupportedLanguage } from '../config.js';
import { en } from './en.js';
import { nl, type Translations } from './nl.js';

export type { Translations } from './nl.js';
export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

const DICTIONARIES: Record<SupportedLanguage, Translations> = {
  nl,
  en,
};

export function getTranslations(lang: SupportedLanguage): Translations {
  return DICTIONARIES[lang] ?? nl;
}

export interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  weekdayIndex: number; // 0 = Sunday ... 6 = Saturday
  isoDate: string; // YYYY-MM-DD
  timeString: string; // HH:MM
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getZonedDateParts(date: Date, timezone: string): ZonedDateParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  const year = Number(lookup('year'));
  const month = Number(lookup('month'));
  const day = Number(lookup('day'));
  let hour = Number(lookup('hour'));
  if (hour === 24) hour = 0;
  const minute = Number(lookup('minute'));

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekdayIndex = weekdayMap[lookup('weekday')] ?? date.getDay();

  const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
  const timeString = `${pad2(hour)}:${pad2(minute)}`;

  return { year, month, day, hour, minute, weekdayIndex, isoDate, timeString };
}

export function getPartOfDay(hour: number, nightStart = 21, nightEnd = 7): PartOfDay {
  const isNight =
    nightStart > nightEnd
      ? hour >= nightStart || hour < nightEnd
      : hour >= nightStart && hour < nightEnd;

  if (isNight) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function formatHumanDate(isoDate: string, lang: SupportedLanguage): string {
  const t = getTranslations(lang);
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = t.weekdays[dt.getUTCDay()];
  const month = t.months[m - 1];
  return `${weekday} ${d} ${month}`;
}

export function formatShortDate(isoDate: string, lang: SupportedLanguage): string {
  const t = getTranslations(lang);
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${t.months[m - 1]}`;
}

export function formatWeekday(isoDate: string, lang: SupportedLanguage): string {
  const t = getTranslations(lang);
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return t.weekdays[dt.getUTCDay()];
}
