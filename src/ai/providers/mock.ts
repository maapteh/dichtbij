import { addDaysToIsoDate, formatWeekday } from '../../i18n/index.js';
import type {
  AIProvider,
  ExtractWeeklyMenuInput,
  ExtractWeeklyMenuResult,
  SimplifyMessageInput,
  SimplifyMessageResult,
} from '../types.js';

export class MockAIProvider implements AIProvider {
  readonly name = 'mock';

  async simplifyMessage(input: SimplifyMessageInput): Promise<SimplifyMessageResult> {
    const tomorrowIso = addDaysToIsoDate(input.todayIsoDate, 1);
    const tomorrowDay = formatWeekday(tomorrowIso, input.language);

    let text = input.rawText.replaceAll(/\s+/g, ' ').replaceAll(/!{2,}/g, '.').trim();

    // Remove informal greeting prefixes so the card stays focused and calm
    text = text.replace(/^(hoi|hey|hallo|hi|hello)\s+(mam|mama|oma|mom|mum)[,!.\s]*/i, '');

    if (input.language === 'nl') {
      text = text.replaceAll(/\bmorgen\b/gi, `morgen (${tomorrowDay.toLowerCase()})`);
    } else {
      text = text.replaceAll(/\btomorrow\b/gi, `tomorrow (${tomorrowDay})`);
    }

    // Break long run-on sentences cleanly and keep max 2 sentences
    const parts = text
      .split(/(?<=[.!?])\s+|\s+(?:maar|want|en toen|but|because)\s+/i)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);

    let simplified = parts
      .map((sentence) => {
        const capitalized = sentence.charAt(0).toUpperCase() + sentence.slice(1);
        return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
      })
      .join(' ');

    if (!simplified) {
      simplified =
        input.language === 'nl' ? 'Ik denk aan je vandaag.' : 'I am thinking of you today.';
    }

    if (simplified.length > 220) {
      simplified = `${simplified.slice(0, 217).trimEnd()}...`;
    }

    const changesSummary =
      input.language === 'nl'
        ? 'Lokaal vereenvoudigd (mock-modus): korte zinnen en duidelijke dagvermelding.'
        : 'Simplified locally (mock mode): short clear sentences and explicit day naming.';

    return {
      simplifiedText: simplified,
      changesSummary,
      provider: this.name,
    };
  }

  async extractWeeklyMenu(input: ExtractWeeklyMenuInput): Promise<ExtractWeeklyMenuResult> {
    const d0 = input.referenceDate;
    const d1 = addDaysToIsoDate(d0, 1);
    const d2 = addDaysToIsoDate(d0, 2);
    const dinnerTime = input.defaultDinnerTime || '17:30';

    const meals =
      input.language === 'nl'
        ? [
            {
              date: d0,
              mealType: 'dinner' as const,
              time: dinnerTime,
              title: 'Stamppot wortelen met een gehaktbal',
              description: 'Yoghurt als toetje',
            },
            {
              date: d1,
              mealType: 'dinner' as const,
              time: dinnerTime,
              title: 'Gekookte aardappelen, bloemkool en visfilet',
              description: 'Vanillevla als toetje',
            },
            {
              date: d2,
              mealType: 'dinner' as const,
              time: dinnerTime,
              title: 'Pasta met zachte tomatensaus en groenten',
              description: 'Vers fruit als toetje',
            },
          ]
        : [
            {
              date: d0,
              mealType: 'dinner' as const,
              time: dinnerTime,
              title: 'Mashed potatoes, carrots and tender meatballs',
              description: 'Yogurt for dessert',
            },
            {
              date: d1,
              mealType: 'dinner' as const,
              time: dinnerTime,
              title: 'Boiled potatoes, cauliflower and baked fish',
              description: 'Vanilla custard for dessert',
            },
            {
              date: d2,
              mealType: 'dinner' as const,
              time: dinnerTime,
              title: 'Pasta with mild tomato sauce and vegetables',
              description: 'Fresh fruit for dessert',
            },
          ];

    return {
      meals,
      notes:
        input.language === 'nl'
          ? 'Mock-modus actief: voorbeeldmenu gegenereerd. Configureer Gemini, OpenAI of Ollama in .env voor echte fotoherkenning.'
          : 'Mock mode active: sample menu generated. Configure Gemini, OpenAI, or Ollama in .env for real photo OCR.',
      provider: this.name,
    };
  }
}
