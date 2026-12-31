import type {
  AIProvider,
  ExtractWeeklyMenuInput,
  ExtractWeeklyMenuResult,
  SimplifyMessageInput,
  SimplifyMessageResult,
} from '../types.js';

/**
 * Pure zero-AI privacy provider (`AI_PROVIDER=none`).
 * Never calls any model or external API; keeps messages verbatim and disables menu photo OCR.
 */
export class NoneAIProvider implements AIProvider {
  readonly name = 'none';

  async simplifyMessage(input: SimplifyMessageInput): Promise<SimplifyMessageResult> {
    return {
      simplifiedText: input.rawText.trim(),
      changesSummary: '',
      provider: this.name,
    };
  }

  async extractWeeklyMenu(_input: ExtractWeeklyMenuInput): Promise<ExtractWeeklyMenuResult> {
    return {
      meals: [],
      notes: 'Menu photo OCR is disabled (AI_PROVIDER=none).',
      provider: this.name,
    };
  }
}
