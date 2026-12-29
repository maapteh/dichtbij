import { addDaysToIsoDate, formatHumanDate } from '../i18n/index.js';
import type { ExtractWeeklyMenuInput, SimplifyMessageInput } from './types.js';

export function buildSimplifyPrompt(input: SimplifyMessageInput): { system: string; user: string } {
  const todayLabel = formatHumanDate(input.todayIsoDate, input.language);
  const tomorrowIso = addDaysToIsoDate(input.todayIsoDate, 1);
  const tomorrowLabel = formatHumanDate(tomorrowIso, input.language);
  const langName = input.language === 'nl' ? 'Dutch (Nederlands)' : 'English';

  const langTone =
    input.language === 'nl'
      ? '- Use warm, natural family Dutch ("je" / "jij"), NEVER formal "u" (unless the original explicitly uses "u").'
      : '- Use warm, natural, everyday family English.';

  const system = [
    `You rewrite short family messages for a loved one named "${input.recipientName}" who is living with dementia.`,
    `Write strictly in ${langName}.`,
    'Dementia-friendly guidelines:',
    langTone,
    '- Be calm, warm, respectful, and reassuring (never childish or condescending).',
    '- Start directly with the reassuring fact. Do NOT start with greetings like "Hoi Mama", "Hallo mam", or "Hi Mom".',
    `- Refer to the sender by name ("${input.senderName}") instead of "Ik" / "I" when helpful so they immediately know who the message is about without having to check the signature.`,
    '- Keep it to 1 or 2 very short, concrete sentences (under 180 characters total), one clear idea per sentence.',
    '- Remove stressful, rushed, or apologetic filler (such as "druk op werk", "sorry", "helaas", "busy", "running late").',
    '- NEVER ask memory-testing questions (like "Weet je nog?", "Herinner je je?", or "Do you remember?") — turn them into gentle, reassuring statements.',
    '- Never invent facts, times, or promises not in the original message.',
    `- Today is ${todayLabel} (${input.todayIsoDate}). Tomorrow is ${tomorrowLabel} (${tomorrowIso}). Replace relative words like "morgen" / "tomorrow" with the explicit weekday and date (e.g. "${tomorrowLabel}").`,
    '- Do NOT include a signature like "Liefs, Name" or "Love, Name" because the dashboard shows the sender name separately.',
    '- Return ONLY valid JSON with keys: {"simplifiedText": string, "changesSummary": string}.',
  ].join('\n');

  const user = [
    `Sender: ${input.senderName}`,
    `Original message: "${input.rawText}"`,
    'Rewrite this message so it is easy and comforting to read on the daily dashboard.',
  ].join('\n');

  return { system, user };
}

export function buildMenuExtractionPrompt(input: ExtractWeeklyMenuInput): {
  system: string;
  user: string;
} {
  const langName = input.language === 'nl' ? 'Dutch (Nederlands)' : 'English';
  const defaultDinnerTime = input.defaultDinnerTime || '17:30';
  const weekDates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const iso = addDaysToIsoDate(input.referenceDate, i);
    weekDates.push(`${iso} (${formatHumanDate(iso, input.language)})`);
  }

  const system = [
    'You extract structured evening dinners from a photo of a weekly menu.',
    `Output dish titles and descriptions in clear, simple ${langName} suitable for someone living with dementia.`,
    'Guidelines:',
    '- Extract ONLY the evening dinner (main warm meal, mealType: "dinner") for each day. Skip meals explicitly labeled as breakfast, lunch, or snack.',
    '- If the menu does NOT explicitly mention breakfast, lunch, or dinner, assume the listed meals are dinner (mealType: "dinner").',
    '- Expand abbreviations (e.g., "Aard." -> "Aardappelen", "Sp.bonen" -> "Sperziebonen") into friendly, readable dish names.',
    '- Put the main dish in "title" and any dessert or soup/side note in "description" (or leave "description" empty if none).',
    '- Match each day on the menu to the exact ISO date (YYYY-MM-DD).',
    `- Reference upcoming dates starting today: ${weekDates.join(', ')}.`,
    '- Use mealType: "dinner".',
    `- Use 24-hour HH:MM format for time. For dinner meals without a printed time on the menu (or as the default dinner time), use "${defaultDinnerTime}".`,
    '- Return ONLY valid JSON matching: {"meals": [{"date": "YYYY-MM-DD", "mealType": "dinner", "time": "HH:MM", "title": string, "description": string}], "notes": string}.',
  ].join('\n');

  const user =
    'Please read this weekly menu photo carefully and extract each day’s evening dinner into the JSON format specified.';

  return { system, user };
}
