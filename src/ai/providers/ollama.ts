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

interface OllamaResponse {
  message?: { content?: string };
  error?: string;
}

export class OllamaAIProvider implements AIProvider {
  readonly name = 'ollama';

  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
    private readonly visionModel: string,
  ) {}

  private async chat(
    model: string,
    system: string,
    user: string,
    images?: string[],
  ): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user, ...(images ? { images } : {}) },
        ],
      }),
    });

    const data = (await response.json()) as OllamaResponse;
    if (!response.ok) {
      throw new Error(`Ollama error (${response.status}): ${data.error ?? 'Unknown error'}`);
    }

    const text = data.message?.content;
    if (!text) {
      throw new Error('Ollama returned an empty response.');
    }
    return text;
  }

  async simplifyMessage(input: SimplifyMessageInput): Promise<SimplifyMessageResult> {
    const { system, user } = buildSimplifyPrompt(input);
    const raw = await this.chat(this.model, system, user);
    const parsed = simplifiedMessageSchema.parse(extractJsonFromText(raw));
    return { ...parsed, provider: this.name };
  }

  async extractWeeklyMenu(input: ExtractWeeklyMenuInput): Promise<ExtractWeeklyMenuResult> {
    const { system, user } = buildMenuExtractionPrompt(input);
    const raw = await this.chat(this.visionModel, system, user, [input.imageBase64]);
    const parsed = extractedMenuSchema.parse(extractJsonFromText(raw));
    return { ...parsed, provider: this.name };
  }
}
