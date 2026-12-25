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

interface OpenAIResponse {
  choices?: Array<{
    message?: { content?: string };
  }>;
  error?: { message?: string };
}

export class OpenAIAIProvider implements AIProvider {
  readonly name = 'openai';

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  private async chat(system: string, userContent: unknown): Promise<string> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY is not configured.');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: this.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userContent },
        ],
      }),
    });

    const data = (await response.json()) as OpenAIResponse;
    if (!response.ok) {
      throw new Error(
        `OpenAI API error (${response.status}): ${data.error?.message ?? 'Unknown error'}`,
      );
    }

    const text = data.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error('OpenAI returned an empty response.');
    }
    return text;
  }

  async simplifyMessage(input: SimplifyMessageInput): Promise<SimplifyMessageResult> {
    const { system, user } = buildSimplifyPrompt(input);
    const raw = await this.chat(system, user);
    const parsed = simplifiedMessageSchema.parse(extractJsonFromText(raw));
    return { ...parsed, provider: this.name };
  }

  async extractWeeklyMenu(input: ExtractWeeklyMenuInput): Promise<ExtractWeeklyMenuResult> {
    const { system, user } = buildMenuExtractionPrompt(input);
    const raw = await this.chat(system, [
      { type: 'text', text: user },
      {
        type: 'image_url',
        image_url: { url: `data:${input.mimeType};base64,${input.imageBase64}` },
      },
    ]);
    const parsed = extractedMenuSchema.parse(extractJsonFromText(raw));
    return { ...parsed, provider: this.name };
  }
}
