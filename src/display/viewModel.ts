import { resolveAvatarDir, resolvePersonByName } from '../bot/avatars.js';
import type { AppConfig, SupportedLanguage } from '../config.js';
import type {
  ActivityRecord,
  MamaDatabase,
  MealRecord,
  MessageRecord,
  VisitRecord,
} from '../db/database.js';
import {
  addDaysToIsoDate,
  formatHumanDate,
  formatShortDate,
  formatWeekday,
  getPartOfDay,
  getTranslations,
  getZonedDateParts,
  type PartOfDay,
} from '../i18n/index.js';

export const DINNER_HIDE_AFTER_MINUTES = 20;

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

export interface DashboardViewModel {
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
  featuredDinner: DashboardMeal | null;
  todayMeals: DashboardMeal[];
  todayActivities: DashboardActivity[];
  todayVisits: DashboardVisit[];
  nextUpcomingVisit: DashboardVisit | null;
  messages: MessageRecord[];
  labels: {
    mealsTitle: string;
    activitiesTitle: string;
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
  };
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function resolveActiveLanguage(
  db: MamaDatabase,
  config: AppConfig,
  override?: string,
): SupportedLanguage {
  if (override === 'nl' || override === 'en') return override;
  const saved = db.getSetting('language');
  if (saved === 'nl' || saved === 'en') return saved;
  return config.displayLanguage;
}

export function resolveRecipientName(db: MamaDatabase, config: AppConfig): string {
  return db.getSetting('recipientName')?.trim() || config.recipientName;
}

export function buildDashboardViewModel(
  db: MamaDatabase,
  config: AppConfig,
  options?: {
    now?: Date;
    languageOverride?: string;
  },
): DashboardViewModel {
  const now = options?.now ?? new Date();
  const language = resolveActiveLanguage(db, config, options?.languageOverride);
  const recipientName = resolveRecipientName(db, config);
  const t = getTranslations(language);
  const zoned = getZonedDateParts(now, config.timezone);
  const partOfDay = getPartOfDay(zoned.hour, config.nightStartHour, config.nightEndHour);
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
    featuredDinner,
    todayMeals,
    todayActivities,
    todayVisits,
    nextUpcomingVisit,
    messages,
    labels: {
      mealsTitle: t.sections.mealsTitle,
      activitiesTitle: t.sections.activitiesTitle,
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
    },
  };
}
