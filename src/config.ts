import 'dotenv/config';
import path from 'node:path';

export type SupportedLanguage = 'nl' | 'en';
export type AIProviderType = 'none' | 'mock' | 'gemini' | 'openai' | 'ollama';

export interface AppConfig {
  port: number;
  host: string;
  databasePath: string;
  displayLanguage: SupportedLanguage;
  recipientName: string;
  timezone: string;
  nightStartHour: number;
  nightEndHour: number;
  seedDemoData: boolean;
  adminToken: string;
  displayToken: string;
  publicUrl: string;
  ai: {
    provider: AIProviderType;
    geminiApiKey: string;
    geminiModel: string;
    openaiApiKey: string;
    openaiModel: string;
    ollamaBaseUrl: string;
    ollamaModel: string;
    ollamaVisionModel: string;
  };
  telegram: {
    botToken: string;
    allowedUserIds: number[];
    familyChatId: number | null;
  };
}

function parseLanguage(value: string | undefined): SupportedLanguage {
  const normalized = (value ?? 'nl').trim().toLowerCase();
  return normalized === 'en' ? 'en' : 'nl';
}

function parseAIProvider(value: string | undefined): AIProviderType {
  const normalized = (value ?? 'mock').trim().toLowerCase();
  if (
    normalized === 'none' ||
    normalized === 'gemini' ||
    normalized === 'openai' ||
    normalized === 'ollama'
  ) {
    return normalized;
  }
  return 'mock';
}

function parseNumberList(value: string | undefined): number[] {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((num) => Number.isInteger(num) && num !== 0);
}

function parseOptionalInt(value: string | undefined): number | null {
  if (!value || !value.trim()) return null;
  const parsed = Number(value.trim());
  return Number.isInteger(parsed) ? parsed : null;
}

function parseHour(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 23) {
    return parsed;
  }
  return fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const databasePath = path.resolve(env.DATABASE_PATH?.trim() || './data/dichtbij.db');

  return {
    port: Number(env.PORT) || 3000,
    host: env.HOST?.trim() || '0.0.0.0',
    databasePath,
    displayLanguage: parseLanguage(env.DISPLAY_LANGUAGE),
    recipientName: env.RECIPIENT_NAME?.trim() || 'Mama',
    timezone: env.TIMEZONE?.trim() || 'Europe/Amsterdam',
    nightStartHour: parseHour(env.NIGHT_START_HOUR, 21),
    nightEndHour: parseHour(env.NIGHT_END_HOUR, 7),
    seedDemoData: (env.SEED_DEMO_DATA ?? 'true').trim().toLowerCase() !== 'false',
    adminToken: env.ADMIN_TOKEN?.trim() || '',
    displayToken: env.DISPLAY_TOKEN?.trim() || '',
    publicUrl:
      env.PUBLIC_URL?.trim().replace(/\/+$/, '') ||
      (env.FLY_APP_NAME?.trim() ? `https://${env.FLY_APP_NAME.trim()}.fly.dev` : ''),
    ai: {
      provider: parseAIProvider(env.AI_PROVIDER),
      geminiApiKey: env.GEMINI_API_KEY?.trim() || '',
      geminiModel: env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
      openaiApiKey: env.OPENAI_API_KEY?.trim() || '',
      openaiModel: env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
      ollamaBaseUrl: (env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434').replace(/\/$/, ''),
      ollamaModel: env.OLLAMA_MODEL?.trim() || 'llama3.2',
      ollamaVisionModel: env.OLLAMA_VISION_MODEL?.trim() || 'llama3.2-vision',
    },
    telegram: {
      botToken: env.TELEGRAM_BOT_TOKEN?.trim() || '',
      allowedUserIds: parseNumberList(env.TELEGRAM_ALLOWED_USER_IDS),
      familyChatId: parseOptionalInt(env.TELEGRAM_FAMILY_CHAT_ID),
    },
  };
}
