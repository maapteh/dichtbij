import { loadConfig, type SupportedLanguage } from '../config.js';
import { addDaysToIsoDate, getZonedDateParts } from '../i18n/index.js';
import { DichtbijDatabase, type CreateMealInput, type CreateVisitInput } from './database.js';

export function seedDemoData(
  db: DichtbijDatabase,
  options: { language: SupportedLanguage; timezone: string; force?: boolean; now?: Date },
): boolean {
  if (!options.force && !db.isEmpty()) {
    return false;
  }

  const today = getZonedDateParts(options.now ?? new Date(), options.timezone).isoDate;
  const tomorrow = addDaysToIsoDate(today, 1);
  const dayAfter = addDaysToIsoDate(today, 2);

  if (options.language === 'en') {
    const meals: CreateMealInput[] = [
      {
        date: today,
        mealType: 'dinner',
        time: '17:30',
        title: 'Mashed potatoes, green beans and tender chicken',
        description: 'Vanilla custard for dessert',
        source: 'seed',
      },
      {
        date: tomorrow,
        mealType: 'dinner',
        time: '17:30',
        title: 'Baked salmon with boiled potatoes and spinach',
        description: 'Fresh fruit yogurt for dessert',
        source: 'seed',
      },
      {
        date: dayAfter,
        mealType: 'dinner',
        time: '17:30',
        title: 'Soft pasta with mild tomato sauce and vegetables',
        description: 'Apple compote for dessert',
        source: 'seed',
      },
    ];

    const visits: CreateVisitInput[] = [
      {
        date: today,
        time: '15:00',
        visitorName: 'Maarten',
        relationship: 'son',
        note: 'Walking together in the woods',
        createdBy: 'seed',
      },
      {
        date: tomorrow,
        time: '14:00',
        visitorName: 'Irene',
        relationship: 'daughter',
        note: 'Short walk in the garden',
        createdBy: 'seed',
      },
      {
        date: dayAfter,
        time: '11:00',
        visitorName: 'Rogier',
        relationship: 'son-in-law',
        note: 'Coffee together',
        createdBy: 'seed',
      },
    ];

    db.saveMealsBatch(meals);
    for (const visit of visits) {
      db.addVisit(visit);
    }
    db.addActivity({
      title: 'Coffee & music together',
      repeatDays: [1, 3, 5],
      startTime: '10:30',
      endTime: '11:30',
      location: 'Living room',
      createdBy: 'seed',
    });
    db.addActivity({
      title: 'Movement with Saskia',
      date: today,
      startTime: '14:30',
      endTime: '15:30',
      location: 'Main room',
      createdBy: 'seed',
    });
    db.addMessage({
      senderName: 'Irene (daughter)',
      rawText: 'Hey mom! Having a great time on our ski trip, thinking of you a lot, see you soon!',
      displayText: 'I am on a ski trip, but I am thinking of you. See you soon!',
      pinned: true,
    });
  } else {
    const meals: CreateMealInput[] = [
      {
        date: today,
        mealType: 'dinner',
        time: '17:30',
        title: 'Aardappelpuree, sperziebonen en een stukje kip',
        description: 'Vanillevla als toetje',
        source: 'seed',
      },
      {
        date: tomorrow,
        mealType: 'dinner',
        time: '17:30',
        title: 'Gekookte aardappelen, spinazie en gebakken vis',
        description: 'Yoghurt met fruit als toetje',
        source: 'seed',
      },
      {
        date: dayAfter,
        mealType: 'dinner',
        time: '17:30',
        title: 'Zachte pasta met milde tomatensaus en groenten',
        description: 'Appelmoes als toetje',
        source: 'seed',
      },
    ];

    const visits: CreateVisitInput[] = [
      {
        date: today,
        time: '15:00',
        visitorName: 'Maarten',
        relationship: 'zoon',
        note: 'Samen wandelen in het bos',
        createdBy: 'seed',
      },
      {
        date: tomorrow,
        time: '14:00',
        visitorName: 'Irene',
        relationship: 'dochter',
        note: 'Even samen wandelen',
        createdBy: 'seed',
      },
      {
        date: dayAfter,
        time: '11:00',
        visitorName: 'Rogier',
        relationship: 'schoonzoon',
        note: 'Samen een kopje thee drinken',
        createdBy: 'seed',
      },
    ];

    db.saveMealsBatch(meals);
    for (const visit of visits) {
      db.addVisit(visit);
    }
    db.addActivity({
      title: 'Koffie & muziek samen',
      repeatDays: [1, 3, 5],
      startTime: '10:30',
      endTime: '11:30',
      location: 'Huiskamer',
      createdBy: 'seed',
    });
    db.addActivity({
      title: 'Bewegen met Saskia',
      date: today,
      startTime: '14:30',
      endTime: '15:30',
      location: 'Grote zaal',
      createdBy: 'seed',
    });
    db.addMessage({
      senderName: 'Irene (dochter)',
      rawText: 'Hoi mam! We zijn op wintersport maar ik denk veel aan je, tot snel!',
      displayText: 'Ik ben op wintersport, maar ik denk veel aan je. Tot snel!',
      pinned: true,
    });
  }

  return true;
}

// Allow running directly via `npm run seed`
const isDirectExecution =
  process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectExecution) {
  const config = loadConfig();
  const db = new DichtbijDatabase(config.databasePath);
  const seeded = seedDemoData(db, {
    language: config.displayLanguage,
    timezone: config.timezone,
    force: true,
  });
  db.close();
  console.log(seeded ? 'Seeded demo data into Dichtbij database.' : 'Database already had data.');
}
