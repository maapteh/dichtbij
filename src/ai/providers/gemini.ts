import { buildMenuExtractionPrompt, buildSimplifyPrompt } from '../prompts.js';
import {
  extractedMenuSchema,
  extractJsonFromText,
  simplifiedMessageSchema,
  type AIProvider,
  type ExtractWeeklyMenuInput,
  type ExtractWeeklyMenuResult,
  type SimplifyMessageInput,
  type SimplifyMessageResult,
} from '../types.js';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

export class GeminiAIProvider implements AIProvider {
  readonly name = 'gemini';

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  private async generate(
    system: string,
    parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
    timeoutMs = 12_000,
  ): Promise<string> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = (await response.json()) as GeminiResponse;
    if (!response.ok) {
      throw new Error(
        `Gemini API error (${response.status}): ${data.error?.message ?? 'Unknown error'}`,
      );
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }
    return text;
  }

  async simplifyMessage(input: SimplifyMessageInput): Promise<SimplifyMessageResult> {
    const { system, user } = buildSimplifyPrompt(input);
    const raw = await this.generate(system, [{ text: user }]);
    const parsed = simplifiedMessageSchema.parse(extractJsonFromText(raw));
    return { ...parsed, provider: this.name };
  }

  async extractWeeklyMenu(input: ExtractWeeklyMenuInput): Promise<ExtractWeeklyMenuResult> {
    const { system, user } = buildMenuExtractionPrompt(input);
    const raw = await this.generate(
      system,
      [{ text: user }, { inlineData: { mimeType: input.mimeType, data: input.imageBase64 } }],
      25_000,
    );
    const parsed = extractedMenuSchema.parse(extractJsonFromText(raw));
    return { ...parsed, provider: this.name };
  }
}
