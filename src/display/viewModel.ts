import fs from 'node:fs';
import { resolveAvatarDir, resolvePersonByName } from '../bot/avatars.js';
import type { AppConfig, SupportedLanguage } from '../config.js';
import type {
  ActiveCallRecord,
  ActivityRecord,
  DichtbijDatabase,
  MealRecord,
  MessageRecord,
  ReminderRecord,
  VisitRecord,
} from '../db/database.js';
import {
  addDaysToIsoDate,
  formatHumanDate,
  formatShortDate,
  formatWeekday,
  getCallTranslations,
  getPartOfDay,
  getTranslations,
  getZonedDateParts,
  type PartOfDay,
} from '../i18n/index.js';

export const DINNER_HIDE_AFTER_MINUTES = 20;

export const APP_VERSION: string = (() => {
  try {
    const raw = fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
    const parsed = JSON.parse(raw) as { version?: unknown };
    return typeof parsed.version === 'string' && parsed.version.trim()
      ? parsed.version.trim()
      : '0';
  } catch {
    return '0';
  }
})();

export interface DashboardMeal extends MealRecord {
  mealTypeLabel: string;
  dayLabel: string;
  badgeLabel: string;
  isToday: boolean;
  isTomorrow: boolean;
  isNow: boolean;
  isNext: boolean;
  isPast: boolean;
}

export interface DashboardVisit extends VisitRecord {
  dayLabel: string;
  isToday: boolean;
}

export interface DashboardActivity extends ActivityRecord {
  timeRange: string;
  isNow: boolean;
  isRepeating: boolean;
}

export interface DashboardReminder extends ReminderRecord {
  isCompleted: boolean;
  isRepeating: boolean;
}

export const REMINDERS_MODES = ['off', 'readonly', 'checkable'] as const;
export type RemindersMode = (typeof REMINDERS_MODES)[number];

function isRemindersMode(value: unknown): value is RemindersMode {
  return typeof value === 'string' && (REMINDERS_MODES as readonly string[]).includes(value);
}

export type DisplayThemePreference = 'auto' | 'day' | 'night' | 'eink' | 'eink-dark';
export const DISPLAY_TEXT_SIZES = ['small', 'normal', 'large', 'xlarge'] as const;
export type DisplayTextSize = (typeof DISPLAY_TEXT_SIZES)[number];

function isDisplayTextSize(value: unknown): value is DisplayTextSize {
  return typeof value === 'string' && (DISPLAY_TEXT_SIZES as readonly string[]).includes(value);
}

export const CALL_CAPTION_LANGUAGES = ['off', 'nl', 'en'] as const;
export type CallCaptionLanguage = (typeof CALL_CAPTION_LANGUAGES)[number];

function isCallCaptionLanguage(value: unknown): value is CallCaptionLanguage {
  return typeof value === 'string' && (CALL_CAPTION_LANGUAGES as readonly string[]).includes(value);
}

export interface VideoCallSettings {
  enabled: boolean;
  captionLanguage: CallCaptionLanguage;
}

export interface NightCardSettings {
  enabled: boolean;
  title: string;
  description: string;
}

export interface DashboardViewModel {
  appVersion: string;
  generatedAt: string;
  language: SupportedLanguage;
  timezone: string;
  recipientName: string;
  dateIso: string;
  weekday: string;
  shortDate: string;
  humanDate: string;
  timeString: string;
  partOfDay: PartOfDay;
  partOfDayLabel: string;
  greeting: string;
  isNightMode: boolean;
  displayTheme: DisplayThemePreference;
  displayTextSize: DisplayTextSize;
  refreshIntervalSec: number;
  nightStartHour: number;
  nightEndHour: number;
  defaultDinnerTime: string;
  videoCall: VideoCallSettings;
  remindersMode: RemindersMode;
  nightCard: NightCardSettings;
  activeCall: ActiveCallRecord | null;
  featuredDinner: DashboardMeal | null;
  todayMeals: DashboardMeal[];
  todayActivities: DashboardActivity[];
  todayReminders: DashboardReminder[];
  todayVisits: DashboardVisit[];
  nextUpcomingVisit: DashboardVisit | null;
  messages: MessageRecord[];
  labels: {
    mealsTitle: string;
    activitiesTitle: string;
    remindersTitle: string;
    visitsTitle: string;
    messagesTitle: string;
    nextBadge: string;
    nowBadge: string;
    mealsEmpty: string;
    visitsEmptyToday: string;
    nextVisitPrefix: string;
    fromPrefix: string;
    messagesEmpty: string;
    offlineBanner: string;
    updatedAt: string;
    nightCardBadge: string;
    call: {
      answer: string;
      decline: string;
      hangup: string;
      camOn: string;
      camOff: string;
      calling: string;
      tapToAnswerHint: string;
    };
  };
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function resolveActiveLanguage(
  db: DichtbijDatabase,
  config: AppConfig,
  override?: string,
): SupportedLanguage {
  if (override === 'nl' || override === 'en') return override;
  const saved = db.getSetting('language');
  if (saved === 'nl' || saved === 'en') return saved;
  return config.displayLanguage;
}

export function resolveRecipientName(db: DichtbijDatabase, config: AppConfig): string {
  return db.getSetting('recipientName')?.trim() || config.recipientName;
}

export function resolveDisplayTheme(db: DichtbijDatabase): DisplayThemePreference {
  const saved = db.getSetting('displayTheme');
  if (
    saved === 'day' ||
    saved === 'night' ||
    saved === 'eink' ||
    saved === 'eink-dark' ||
    saved === 'auto'
  ) {
    return saved;
  }
  return 'auto';
}

export function resolveDisplayTextSize(db: DichtbijDatabase): DisplayTextSize {
  const saved = db.getSetting('displayTextSize');
  return isDisplayTextSize(saved) ? saved : 'normal';
}

export function resolveRefreshIntervalSec(db: DichtbijDatabase): number {
  const raw = db.getSetting('refreshIntervalSec');
  if (raw === null) return 60;
  const parsed = Number(raw);
  if (parsed === 0 || (Number.isInteger(parsed) && parsed >= 15 && parsed <= 3600)) {
    return parsed;
  }
  return 60;
}

export function resolveNightHours(
  db: DichtbijDatabase,
  config: AppConfig,
): { nightStartHour: number; nightEndHour: number } {
  const rawStart = db.getSetting('nightStartHour');
  const rawEnd = db.getSetting('nightEndHour');
  const parsedStart = rawStart !== null ? Number(rawStart) : Number.NaN;
  const parsedEnd = rawEnd !== null ? Number(rawEnd) : Number.NaN;
  const nightStartHour =
    Number.isInteger(parsedStart) && parsedStart >= 0 && parsedStart <= 23
      ? parsedStart
      : config.nightStartHour;
  const nightEndHour =
    Number.isInteger(parsedEnd) && parsedEnd >= 0 && parsedEnd <= 23
      ? parsedEnd
      : config.nightEndHour;
  return { nightStartHour, nightEndHour };
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function isWithinNightHours(
  db: DichtbijDatabase,
  config: AppConfig,
  now = new Date(),
): { isNight: boolean; nightRange: string } {
  const { nightStartHour, nightEndHour } = resolveNightHours(db, config);
  const zoned = getZonedDateParts(now, config.timezone);
  const isNight = getPartOfDay(zoned.hour, nightStartHour, nightEndHour) === 'night';
  return {
    isNight,
    nightRange: `${formatHourLabel(nightStartHour)}–${formatHourLabel(nightEndHour)}`,
  };
}

export function resolveDefaultDinnerTime(db: DichtbijDatabase): string {
  const raw = db.getSetting('defaultDinnerTime')?.trim() ?? '';
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : '17:30';
}

export function resolveVideoCallSettings(db: DichtbijDatabase): VideoCallSettings {
  const rawCaptionLang = db.getSetting('callCaptionLanguage');
  return {
    enabled: db.getSetting('videoCallEnabled') === 'true',
    captionLanguage: isCallCaptionLanguage(rawCaptionLang) ? rawCaptionLang : 'off',
  };
}

export function resolveRemindersMode(db: DichtbijDatabase): RemindersMode {
  const raw = db.getSetting('remindersMode');
  return isRemindersMode(raw) ? raw : 'off';
}

export function resolveNightCardSettings(
  db: DichtbijDatabase,
  language: SupportedLanguage,
): NightCardSettings {
  const defaults = getTranslations(language).nightCard;
  const savedTitle = db.getSetting('nightCardTitle');
  const savedDesc = db.getSetting('nightCardDescription');
  return {
    enabled: db.getSetting('nightCardEnabled') === 'true',
    title: savedTitle !== null && savedTitle.trim() ? savedTitle.trim() : defaults.defaultTitle,
    description: savedDesc !== null ? savedDesc.trim() : defaults.defaultDescription,
  };
}

export function buildDashboardViewModel(
  db: DichtbijDatabase,
  config: AppConfig,
  options?: {
    now?: Date;
    languageOverride?: string;
  },
): DashboardViewModel {
  const now = options?.now ?? new Date();
  const language = resolveActiveLanguage(db, config, options?.languageOverride);
  const recipientName = resolveRecipientName(db, config);
  const displayTheme = resolveDisplayTheme(db);
  const displayTextSize = resolveDisplayTextSize(db);
  const refreshIntervalSec = resolveRefreshIntervalSec(db);
  const { nightStartHour, nightEndHour } = resolveNightHours(db, config);
  const defaultDinnerTime = resolveDefaultDinnerTime(db);
  const videoCall = resolveVideoCallSettings(db);
  const remindersMode = resolveRemindersMode(db);
  const nightCard = resolveNightCardSettings(db, language);
  const activeCall = videoCall.enabled ? db.getActiveCall(now.getTime()) : null;
  const t = getTranslations(language);
  const callT = getCallTranslations(language);
  const zoned = getZonedDateParts(now, config.timezone);
  const partOfDay = getPartOfDay(zoned.hour, nightStartHour, nightEndHour);
  const nowMinutes = zoned.hour * 60 + zoned.minute;

  const tomorrowIso = addDaysToIsoDate(zoned.isoDate, 1);
  const weekAheadIso = addDaysToIsoDate(zoned.isoDate, 7);
  const upcomingMeals = db.listMealsRange(zoned.isoDate, weekAheadIso);
  const todaysMeals = upcomingMeals.filter((meal) => meal.date === zoned.isoDate);

  // Show today's next upcoming meal (breakfast, lunch, dinner, or snack);
  // roll over 20 minutes after a meal starts ONLY when there is a later meal on the same day.
  // Once today's last meal is reached, keep it visible until midnight instead of jumping to tomorrow.
  // If no meals are scheduled for today at all, show the next upcoming future meal.
  const activeMealRecord =
    todaysMeals.find((meal) => nowMinutes < timeToMinutes(meal.time) + DINNER_HIDE_AFTER_MINUTES) ??
    todaysMeals.at(-1) ??
    upcomingMeals.find((meal) => meal.date > zoned.isoDate) ??
    null;

  let featuredDinner: DashboardMeal | null = null;
  if (activeMealRecord) {
    const isToday = activeMealRecord.date === zoned.isoDate;
    const isTomorrow = activeMealRecord.date === tomorrowIso;
    const isDinner = activeMealRecord.mealType === 'dinner';
    const mealTypeLabel = t.meals[activeMealRecord.mealType];
    const mealMinutes = timeToMinutes(activeMealRecord.time);
    const isPast = isToday && nowMinutes >= mealMinutes + DINNER_HIDE_AFTER_MINUTES;
    const isNow =
      isToday &&
      nowMinutes >= mealMinutes - 15 &&
      nowMinutes < mealMinutes + DINNER_HIDE_AFTER_MINUTES;

    let dayLabel: string;
    let badgeLabel: string;
    if (isToday) {
      dayLabel = `${t.meals.todayAt} ${activeMealRecord.time}`;
      if (isNow) {
        badgeLabel = t.meals.nowBadge;
      } else {
        badgeLabel = isDinner ? t.meals.tonightBadge : mealTypeLabel;
      }
    } else if (isTomorrow) {
      dayLabel = `${t.meals.tomorrowAt} ${activeMealRecord.time}`;
      badgeLabel = isDinner ? t.meals.tomorrowBadge : mealTypeLabel;
    } else {
      const weekdayName = formatWeekday(activeMealRecord.date, language);
      dayLabel = `${weekdayName} ${formatShortDate(activeMealRecord.date, language)} · ${activeMealRecord.time}`;
      badgeLabel = isDinner ? weekdayName : mealTypeLabel;
    }

    featuredDinner = {
      ...activeMealRecord,
      mealTypeLabel,
      dayLabel,
      badgeLabel,
      isToday,
      isTomorrow,
      isNow,
      isNext: true,
      isPast,
    };
  }

  const todayMeals: DashboardMeal[] = featuredDinner ? [featuredDinner] : [];

  // Activities for today (one-off or matching today's weekday) that haven't ended yet
  const todayActivities: DashboardActivity[] = db
    .listActivitiesForDate(zoned.isoDate)
    .filter((act) => nowMinutes < timeToMinutes(act.endTime))
    .map((act) => {
      const startMin = timeToMinutes(act.startTime);
      const endMin = timeToMinutes(act.endTime);
      return {
        ...act,
        timeRange: `${act.startTime} – ${act.endTime}`,
        isNow: nowMinutes >= startMin && nowMinutes < endMin,
        isRepeating: act.repeatDays.length > 0,
      };
    });

  const todayReminders: DashboardReminder[] =
    remindersMode === 'off'
      ? []
      : db.listRemindersForDate(zoned.isoDate).map((rem) => ({
          ...rem,
          isCompleted: rem.completedDate === zoned.isoDate,
          isRepeating: rem.repeatDays.length > 0,
        }));

  const twoWeeksIso = addDaysToIsoDate(zoned.isoDate, 14);
  const upcomingRaw = db.listUpcomingVisits(zoned.isoDate, twoWeeksIso);
  const telegramAliases = db.getTelegramAliases();
  const telegramUsers = db.listTelegramUsers();
  const avatarDir = resolveAvatarDir(config.databasePath);

  const mapVisit = (visit: VisitRecord): DashboardVisit => {
    const isToday = visit.date === zoned.isoDate;
    let dayLabel: string;
    if (isToday) {
      dayLabel = `${t.visits.todayAt} ${visit.time}`;
    } else if (visit.date === tomorrowIso) {
      dayLabel = `${t.visits.tomorrowAt} ${visit.time}`;
    } else {
      dayLabel = `${formatWeekday(visit.date, language)} ${formatShortDate(visit.date, language)} · ${visit.time}`;
    }
    const visitorAvatar =
      visit.visitorAvatar ||
      resolvePersonByName(
        { name: visit.visitorName, relationship: visit.relationship },
        telegramAliases,
        telegramUsers,
        avatarDir,
      ).avatarUrl;
    return {
      ...visit,
      visitorAvatar,
      dayLabel,
      isToday,
    };
  };

  const todayVisits = upcomingRaw.filter((v) => v.date === zoned.isoDate).map(mapVisit);
  const futureVisits = upcomingRaw.filter((v) => v.date > zoned.isoDate).map(mapVisit);
  const nextUpcomingVisit = futureVisits[0] ?? null;

  const messages = db.listActiveMessages(2, now.toISOString()).map((msg) => {
    const senderAvatar =
      msg.senderAvatar ||
      resolvePersonByName({ name: msg.senderName }, telegramAliases, telegramUsers, avatarDir)
        .avatarUrl;
    return senderAvatar !== msg.senderAvatar ? { ...msg, senderAvatar } : msg;
  });

  return {
    appVersion: APP_VERSION,
    generatedAt: now.toISOString(),
    language,
    timezone: config.timezone,
    recipientName,
    dateIso: zoned.isoDate,
    weekday: t.weekdays[zoned.weekdayIndex],
    shortDate: formatShortDate(zoned.isoDate, language),
    humanDate: formatHumanDate(zoned.isoDate, language),
    timeString: zoned.timeString,
    partOfDay,
    partOfDayLabel: t.partsOfDay[partOfDay],
    greeting: `${t.greetings[partOfDay]}, ${recipientName}`,
    isNightMode: partOfDay === 'night',
    displayTheme,
    displayTextSize,
    refreshIntervalSec,
    nightStartHour,
    nightEndHour,
    defaultDinnerTime,
    videoCall,
    remindersMode,
    nightCard,
    activeCall,
    featuredDinner,
    todayMeals,
    todayActivities,
    todayReminders,
    todayVisits,
    nextUpcomingVisit,
    messages,
    labels: {
      mealsTitle: t.sections.mealsTitle,
      activitiesTitle: t.sections.activitiesTitle,
      remindersTitle: t.sections.remindersTitle,
      visitsTitle: t.sections.visitsTitle,
      messagesTitle: t.sections.messagesTitle,
      nextBadge: t.meals.nextBadge,
      nowBadge: t.meals.nowBadge,
      mealsEmpty: t.meals.empty,
      visitsEmptyToday: t.visits.emptyToday,
      nextVisitPrefix: t.visits.nextVisitPrefix,
      fromPrefix: t.messages.fromPrefix,
      messagesEmpty: t.messages.empty,
      offlineBanner: t.status.offlineBanner,
      updatedAt: t.status.updatedAt,
      nightCardBadge: t.nightCard.badge,
      call: {
        answer: callT.kiosk.answer,
        decline: callT.kiosk.decline,
        hangup: callT.kiosk.hangup,
        camOn: callT.kiosk.camOn,
        camOff: callT.kiosk.camOff,
        calling: activeCall ? callT.kiosk.calling(activeCall.callerName) : '',
        tapToAnswerHint: callT.kiosk.tapToAnswerHint,
      },
    },
  };
}
