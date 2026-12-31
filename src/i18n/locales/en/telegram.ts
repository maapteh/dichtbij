import type { TelegramTranslations } from '../../types.js';

export const enTelegram: TelegramTranslations = {
  commands: [
    { command: 'note', description: 'Write a calm note for the screen' },
    { command: 'visit', description: 'Schedule your visit (e.g. tomorrow 15:00 Coffee)' },
    { command: 'visits', description: 'View the 7-day visit schedule' },
    {
      command: 'activity',
      description: 'Schedule an activity (e.g. every wed 10:00-11:00 Singing)',
    },
    { command: 'activities', description: 'View and remove scheduled activities' },
    { command: 'menu', description: 'View weekly menu (or scan photo with /menu)' },
    { command: 'screen', description: 'See what is currently on the screen' },
    { command: 'clear', description: 'Remove active messages from the screen' },
    { command: 'whoami', description: 'Show user & group IDs for setup' },
    { command: 'help', description: 'Help and list of commands' },
  ],
  shortDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  everyDay: 'Every day',
  everyPrefix: 'Every',
  help: (recipientName) =>
    [
      `💛 Welcome to the family dashboard for ${recipientName}!`,
      '',
      'What you can do here:',
      '• /note <message> — Write a note (AI simplifies it calmly for the display)',
      '• Send a photo with caption /menu (or reply /menu to a photo) — AI extracts each day’s meals for approval',
      '• /visit <day> <time> [note] — Schedule your visit (e.g. /visit tomorrow 15:00 Bringing strawberries)',
      '• /visits — See the 7-day visit overview (including days without a visitor yet)',
      '• /activity <day|every days> <start>-<end> <title> — Add an activity (e.g. /activity every wed 10:00-11:00 Singing)',
      '• /activities — View or remove activities',
      '• /menu — View saved upcoming meals',
      '• /screen — See a live snapshot of what is currently on the screen',
      '• /clear — Remove active notes from the screen',
    ].join('\n'),
  screenCaption: (recipientName, humanDate, timeString) =>
    `📺 Current screen for ${recipientName} (${humanDate}, ${timeString})`,
  visitUsage: 'Usage: /visit <day> <time> [note]\nExample: /visit tomorrow 15:00 Coffee together',
  visitScheduled: (dateLabel, time, visitorName, note) =>
    `✅ Visit scheduled!\n📅 ${dateLabel} at ${time}\n👤 ${visitorName}${note ? `\n📝 ${note}` : ''}`,
  visitsHeader: '📅 Visits for the next 7 days:',
  visitsEmptyDay: 'no visitor planned yet',
  activityUsage: [
    'Usage: /activity <day or every day(s)> <start>-<end> <title>',
    'Examples:',
    '• /activity tomorrow 10:30-11:30 Physio',
    '• /activity every wed 10:00-11:00 Singing together',
    '• /activity every mon,wed,fri 10:30-11:15 Gentle exercise',
  ].join('\n'),
  activitySaved: (whenLabel, startTime, endTime, title) =>
    `✅ Activity saved!\n🗓 ${whenLabel} · ${startTime}–${endTime}\n🎯 ${title}`,
  activitiesEmpty:
    'No activities planned yet. Use /activity every wed 10:00-11:00 Singing together',
  activitiesHeader: '🎯 Scheduled activities:',
  menuPhotoReceived: '📸 Photo received! Reading the weekly menu...',
  menuAiDisabled: '📷 Menu photo OCR is disabled (AI_PROVIDER=none). Add meals manually in /admin.',
  menuNoMealsFound:
    'I could not read any meals from this photo. Try a clearer photo with good lighting.',
  menuSaveBtn: '✅ Save weekly menu',
  cancelBtn: '❌ Cancel',
  menuFoundHeader: (count) => `🍽 Found ${count} meals:`,
  menuEmpty:
    'No meals saved for this week yet. Send a photo of the weekly menu with caption /menu (or reply /menu to a photo)!',
  menuSavedHeader: '🍽 Saved menu:',
  clearEmpty: 'There are no active messages on screen.',
  clearAllBtn: '🗑 Clear all',
  clearPrompt: 'Which message would you like to remove from the screen?',
  noteShowBtn: '✅ Show on screen',
  noteOriginalBtn: '📝 Use original',
  noteFallbackNotice: (recipientName) =>
    `ℹ️ AI is temporarily unavailable. Would you like to show your original message on ${recipientName}'s screen?`,
  notePreviewHeader: (recipientName) => `✨ Preview for ${recipientName}'s screen:`,
  noteOriginalLabel: 'Original:',
  callDisabled: '📹 Video calling (beta) is disabled. Enable it first in /admin → Video calling.',
  callNightBlocked: (recipientName, nightRange) =>
    `🌙 Video calling is paused during night hours (${nightRange}) so ${recipientName} can rest peacefully.`,
  callOpenBtn: '📹 Open video call',
  callEndBtn: '🔴 End call',
  callLinkNote: 'Tap below to join the video call:',
  callServerNote: (roomUrl) =>
    `Open ${roomUrl} on your server (set PUBLIC_URL in .env for a direct button).`,
  callRinging: (recipientName, callerName, linkNote) =>
    `📞 Ringing ${recipientName}'s screen (${callerName}).\n${linkNote}`,
  callNoneActive: 'No video call is active.',
  callEnded: '🔴 Video call ended. The screen is back on the daily dashboard.',
  callbacks: {
    removedToast: 'Removed!',
    activityRemoved: '✅ Activity removed.',
    messageRemoved: '✅ Message removed from screen.',
    alreadyHandledToast: 'Already handled.',
    cancelledToast: 'Cancelled',
    messageCancelled: '❌ Message cancelled.',
    messageShownToast: 'Now on screen!',
    messageShown: (displayText, senderName) =>
      `✅ Now showing on screen:\n\n“${displayText}”\n${senderName}`,
    callEndedToast: 'Call ended',
    menuCancelled: '❌ Menu cancelled.',
    menuSavedToast: 'Menu saved!',
    menuSaved: (count) =>
      `✅ Saved ${count} meals! Today's meals now appear automatically on screen.`,
  },
};
