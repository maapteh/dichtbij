import { z } from 'zod';
import type { SupportedLanguage } from '../config.js';
import type { MealType } from '../db/database.js';

export interface SimplifyMessageInput {
  rawText: string;
  senderName: string;
  recipientName: string;
  language: SupportedLanguage;
  todayIsoDate: string;
}

export interface SimplifyMessageResult {
  simplifiedText: string;
  changesSummary: string;
  provider: string;
  fallback?: boolean;
}

export interface ExtractWeeklyMenuInput {
  imageBase64: string;
  mimeType: string;
  language: SupportedLanguage;
  referenceDate: string; // YYYY-MM-DD
  defaultDinnerTime?: string; // HH:MM (defaults to "17:30")
}

export interface ExtractedMeal {
  date: string; // YYYY-MM-DD
  mealType: MealType;
  time: string; // HH:MM
  title: string;
  description?: string;
}

export interface ExtractWeeklyMenuResult {
  meals: ExtractedMeal[];
  notes: string;
  provider: string;
}

export interface AIProvider {
  readonly name: string;
  simplifyMessage(input: SimplifyMessageInput): Promise<SimplifyMessageResult>;
  extractWeeklyMenu(input: ExtractWeeklyMenuInput): Promise<ExtractWeeklyMenuResult>;
}

export const simplifiedMessageSchema = z.object({
  simplifiedText: z.string().min(1).max(400),
  changesSummary: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
});

const mealItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().min(1).max(200),
  description: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? ''),
});

export const extractedMenuSchema = z.object({
  meals: z.array(mealItemSchema).max(84),
  notes: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
});

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  // Strip optional markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('AI response did not contain valid JSON.');
  }
}
