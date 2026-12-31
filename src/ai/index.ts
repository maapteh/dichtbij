import type { AppConfig } from '../config.js';
import { GeminiAIProvider } from './providers/gemini.js';
import { MockAIProvider } from './providers/mock.js';
import { NoneAIProvider } from './providers/none.js';
import { OllamaAIProvider } from './providers/ollama.js';
import { OpenAIAIProvider } from './providers/openai.js';
import type { AIProvider, SimplifyMessageInput, SimplifyMessageResult } from './types.js';

export type {
  AIProvider,
  ExtractedMeal,
  ExtractWeeklyMenuInput,
  ExtractWeeklyMenuResult,
  SimplifyMessageInput,
  SimplifyMessageResult,
} from './types.js';

export async function simplifyMessageResilient(
  ai: AIProvider,
  input: SimplifyMessageInput,
  options: { retries?: number; retryDelayMs?: number } = {},
): Promise<SimplifyMessageResult> {
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 600;

  const tryAttempt = async (attempt: number): Promise<SimplifyMessageResult> => {
    try {
      return await ai.simplifyMessage(input);
    } catch (err) {
      if (attempt < retries) {
        if (retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
        return tryAttempt(attempt + 1);
      }
      console.warn(
        `[AI] simplifyMessage failed after ${retries + 1} attempt(s), falling back to original text:`,
        err instanceof Error ? err.message : err,
      );
      return {
        simplifiedText: input.rawText.trim(),
        changesSummary: 'AI unavailable; kept original message.',
        provider: `${ai.name}-fallback`,
        fallback: true,
      };
    }
  };

  return tryAttempt(0);
}

export function createAIProvider(config: AppConfig): AIProvider {
  switch (config.ai.provider) {
    case 'none':
      return new NoneAIProvider();

    case 'gemini':
      if (!config.ai.geminiApiKey) {
        console.warn(
          '[AI] AI_PROVIDER=gemini but GEMINI_API_KEY is missing. Falling back to mock mode.',
        );
        return new MockAIProvider();
      }
      return new GeminiAIProvider(config.ai.geminiApiKey, config.ai.geminiModel);

    case 'openai':
      if (!config.ai.openaiApiKey) {
        console.warn(
          '[AI] AI_PROVIDER=openai but OPENAI_API_KEY is missing. Falling back to mock mode.',
        );
        return new MockAIProvider();
      }
      return new OpenAIAIProvider(config.ai.openaiApiKey, config.ai.openaiModel);

    case 'ollama':
      return new OllamaAIProvider(
        config.ai.ollamaBaseUrl,
        config.ai.ollamaModel,
        config.ai.ollamaVisionModel,
      );

    default:
      return new MockAIProvider();
  }
}
