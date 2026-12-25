export interface Translations {
  locale: string;
  partsOfDay: {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
  };
  greetings: {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
  };
  sections: {
    mealsTitle: string;
    activitiesTitle: string;
    visitsTitle: string;
    messagesTitle: string;
  };
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
    snack: string;
    nextBadge: string;
    tonightBadge: string;
    nowBadge: string;
    tomorrowBadge: string;
    todayAt: string;
    tomorrowAt: string;
    empty: string;
  };
  visits: {
    emptyToday: string;
    nextVisitPrefix: string;
    todayAt: string;
    tomorrowAt: string;
    withNote: string;
  };
  messages: {
    fromPrefix: string;
    empty: string;
  };
  status: {
    offlineBanner: string;
    updatedAt: string;
  };
  weekdays: string[];
  months: string[];
  relative: {
    today: string;
    tomorrow: string;
  };
}

export const nl: Translations = {
  locale: 'nl-NL',
  partsOfDay: {
    morning: 'Ochtend',
    afternoon: 'Middag',
    evening: 'Avond',
    night: 'Nacht',
  },
  greetings: {
    morning: 'Goedemorgen',
    afternoon: 'Goedemiddag',
    evening: 'Goedenavond',
    night: 'Slaap lekker',
  },
  sections: {
    mealsTitle: 'Avondeten',
    activitiesTitle: 'Activiteiten',
    visitsTitle: 'Bezoek',
    messagesTitle: 'Bericht van familie',
  },
  meals: {
    breakfast: 'Ontbijt',
    lunch: 'Lunch',
    dinner: 'Avondeten',
    snack: 'Tussendoor',
    nextBadge: 'Straks',
    tonightBadge: 'Vanavond',
    nowBadge: 'Nu',
    tomorrowBadge: 'Morgen',
    todayAt: 'Vandaag om',
    tomorrowAt: 'Morgen om',
    empty: 'Het avondeten is nog niet ingevuld.',
  },
  visits: {
    emptyToday: 'Vandaag is er geen bezoek gepland.',
    nextVisitPrefix: 'Volgend bezoek:',
    todayAt: 'Vandaag om',
    tomorrowAt: 'Morgen om',
    withNote: '—',
  },
  messages: {
    fromPrefix: 'Liefs,',
    empty: 'We denken aan je!',
  },
  status: {
    offlineBanner: 'Even geen internet — de gegevens van vandaag blijven zichtbaar.',
    updatedAt: 'Bijgewerkt om',
  },
  weekdays: ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'],
  months: [
    'januari',
    'februari',
    'maart',
    'april',
    'mei',
    'juni',
    'juli',
    'augustus',
    'september',
    'oktober',
    'november',
    'december',
  ],
  relative: {
    today: 'Vandaag',
    tomorrow: 'Morgen',
  },
};
