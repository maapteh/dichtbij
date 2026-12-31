import type { TelegramTranslations } from '../../types.js';

export const nlTelegram: TelegramTranslations = {
  commands: [
    { command: 'note', description: 'Schrijf een rustig bericht voor het scherm' },
    { command: 'visit', description: 'Plan je bezoek (bijv. morgen 15:00 Koffie)' },
    { command: 'visits', description: 'Bekijk het 7-dagen bezoekoverzicht' },
    {
      command: 'activity',
      description: 'Plan een activiteit (bijv. elke wo 10:00-11:00 Zingen)',
    },
    { command: 'activities', description: 'Bekijk en beheer geplande activiteiten' },
    { command: 'menu', description: 'Bekijk weekmenu (of scan foto met /menu)' },
    { command: 'screen', description: 'Bekijk wat er nu op het scherm staat' },
    { command: 'clear', description: 'Verwijder actieve berichten van het scherm' },
    { command: 'whoami', description: 'Toon gebruikers- en groeps-ID voor installatie' },
    { command: 'help', description: 'Uitleg en overzicht van commando’s' },
  ],
  shortDays: ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'],
  everyDay: 'Elke dag',
  everyPrefix: 'Elke',
  help: (recipientName) =>
    [
      `💛 Welkom bij het familie-dashboard voor ${recipientName}!`,
      '',
      'Wat je hier kunt doen:',
      '• /note <bericht> — Schrijf een bericht (AI maakt het rustig en eenvoudig voor het scherm)',
      '• Stuur een foto met bijschrift /menu (of reageer met /menu op een foto) — AI leest het weekmenu uit',
      '• /visit <dag> <tijd> [notitie] — Plan je bezoek (bijv. /visit morgen 15:00 Koffie drinken)',
      '• /visits — Bekijk het bezoekoverzicht voor de komende 7 dagen (en zie welke dagen nog leeg zijn)',
      '• /activity <dag|elke dagen> <start>-<eind> <titel> — Voeg activiteit toe (bijv. /activity elke wo 10:00-11:00 Zingen)',
      '• /activities — Bekijk of verwijder activiteiten',
      '• /menu — Bekijk de opgeslagen maaltijden',
      '• /screen — Bekijk een live afbeelding van wat er nu op het scherm staat',
      '• /clear — Verwijder actieve berichten van het scherm',
    ].join('\n'),
  screenCaption: (recipientName, humanDate, timeString) =>
    `📺 Huidig scherm van ${recipientName} (${humanDate}, ${timeString})`,
  visitUsage:
    'Gebruik: /visit <dag> <tijd> [notitie]\nVoorbeeld: /visit morgen 15:00 Koffie drinken',
  visitScheduled: (dateLabel, time, visitorName, note) =>
    `✅ Bezoek gepland!\n📅 ${dateLabel} om ${time}\n👤 ${visitorName}${note ? `\n📝 ${note}` : ''}`,
  visitsHeader: '📅 Bezoek komende 7 dagen:',
  visitsEmptyDay: 'nog geen bezoek',
  activityUsage: [
    'Gebruik: /activity <dag of elke dag(en)> <start>-<eind> <titel>',
    'Voorbeelden:',
    '• /activity morgen 10:30-11:30 Fysiotherapie',
    '• /activity elke wo 10:00-11:00 Samen zingen',
    '• /activity elke ma,wo,vr 10:30-11:15 Bewegen',
  ].join('\n'),
  activitySaved: (whenLabel, startTime, endTime, title) =>
    `✅ Activiteit opgeslagen!\n🗓 ${whenLabel} · ${startTime}–${endTime}\n🎯 ${title}`,
  activitiesEmpty:
    'Er zijn nog geen activiteiten gepland. Gebruik /activity elke wo 10:00-11:00 Samen zingen',
  activitiesHeader: '🎯 Geplande activiteiten:',
  menuPhotoReceived: '📸 Foto ontvangen! Ik lees het weekmenu uit...',
  menuAiDisabled:
    '📷 Menufoto scannen staat uit (AI_PROVIDER=none). Voeg maaltijden handmatig toe via /admin.',
  menuNoMealsFound:
    'Ik kon helaas geen maaltijden uit deze foto lezen. Probeer een scherpere foto met goed licht.',
  menuSaveBtn: '✅ Menu opslaan',
  cancelBtn: '❌ Annuleren',
  menuFoundHeader: (count) => `🍽 ${count} maaltijden gevonden:`,
  menuEmpty:
    'Er zijn nog geen maaltijden opgeslagen voor deze week. Stuur een foto van het weekmenu met bijschrift /menu (of reageer met /menu op een foto)!',
  menuSavedHeader: '🍽 Opgeslagen menu:',
  clearEmpty: 'Er staan momenteel geen actieve berichten op het scherm.',
  clearAllBtn: '🗑 Alles wissen',
  clearPrompt: 'Welk bericht wil je van het scherm halen?',
  noteShowBtn: '✅ Zet op scherm',
  noteOriginalBtn: '📝 Originele tekst',
  noteFallbackNotice: (recipientName) =>
    `ℹ️ AI is even niet bereikbaar. Wil je je originele bericht op het scherm van ${recipientName} zetten?`,
  notePreviewHeader: (recipientName) => `✨ Voorstel voor het scherm van ${recipientName}:`,
  noteOriginalLabel: 'Origineel:',
  callDisabled: '📹 Videobellen (bèta) staat uit. Zet het eerst aan via /admin → Videobellen.',
  callNightBlocked: (recipientName, nightRange) =>
    `🌙 Bellen staat uit tijdens de nachturen (${nightRange}) zodat ${recipientName} rustig kan slapen.`,
  callOpenBtn: '📹 Open videogesprek',
  callEndBtn: '🔴 Ophangen',
  callLinkNote: 'Open de link hieronder om deel te nemen:',
  callServerNote: (roomUrl) =>
    `Open ${roomUrl} op je server (stel PUBLIC_URL in .env in voor een directe knop).`,
  callRinging: (recipientName, callerName, linkNote) =>
    `📞 Het scherm van ${recipientName} gaat nu over (${callerName}).\n${linkNote}`,
  callNoneActive: 'Er loopt op dit moment geen videogesprek.',
  callEnded: '🔴 Videogesprek beëindigd. Het scherm keert terug naar het overzicht.',
  callbacks: {
    removedToast: 'Verwijderd!',
    activityRemoved: '✅ Activiteit verwijderd.',
    messageRemoved: '✅ Bericht verwijderd van het scherm.',
    alreadyHandledToast: 'Al verwerkt.',
    cancelledToast: 'Geannuleerd',
    messageCancelled: '❌ Bericht geannuleerd.',
    messageShownToast: 'Staat op het scherm!',
    messageShown: (displayText, senderName) =>
      `✅ Staat nu op het scherm:\n\n“${displayText}”\n${senderName}`,
    callEndedToast: 'Gesprek beëindigd',
    menuCancelled: '❌ Menu niet opgeslagen.',
    menuSavedToast: 'Menu opgeslagen!',
    menuSaved: (count) =>
      `✅ ${count} maaltijden opgeslagen! Vandaag wordt automatisch op het scherm getoond.`,
  },
};
