import assert from 'node:assert/strict';
import test from 'node:test';
import { simplifyMessageResilient, type AIProvider } from '../src/ai/index.js';
import { MockAIProvider } from '../src/ai/providers/mock.js';
import { extractJsonFromText } from '../src/ai/types.js';

test('MockAIProvider simplifies messages and names tomorrow weekday explicitly', async () => {
  const ai = new MockAIProvider();
  const res = await ai.simplifyMessage({
    rawText: 'Hoi mam! Ik ben druk vandaag maar ik kom morgen om 14:00 langs!!!',
    senderName: 'Maarten',
    recipientName: 'Mama',
    language: 'nl',
    todayIsoDate: '2026-12-22', // Tuesday -> tomorrow is Wednesday (woensdag)
  });

  assert.equal(res.provider, 'mock');
  assert.ok(res.simplifiedText.toLowerCase().includes('woensdag'));
  assert.ok(res.simplifiedText.length <= 220);
});

test('MockAIProvider extracts structured meals for menu OCR testing', async () => {
  const ai = new MockAIProvider();
  const res = await ai.extractWeeklyMenu({
    imageBase64: 'ZmFrZQ==',
    mimeType: 'image/jpeg',
    language: 'en',
    referenceDate: '2026-12-22',
  });

  assert.equal(res.provider, 'mock');
  assert.ok(res.meals.length >= 3);
  assert.equal(res.meals[0].date, '2026-12-22');
});

test('extractJsonFromText unwraps fenced JSON blocks safely', () => {
  const parsed = extractJsonFromText('```json\n{"simplifiedText": "Hello"}\n```') as {
    simplifiedText: string;
  };
  assert.equal(parsed.simplifiedText, 'Hello');
});

test('simplifyMessageResilient retries and falls back to original text when AI is down', async () => {
  let attempts = 0;
  const failingAi: AIProvider = {
    name: 'gemini',
    async simplifyMessage() {
      attempts += 1;
      throw new Error('503 Service Unavailable');
    },
    async extractWeeklyMenu() {
      throw new Error('503 Service Unavailable');
    },
  };

  const res = await simplifyMessageResilient(
    failingAi,
    {
      rawText: '  Ik kom vanmiddag even langs met bloemen.  ',
      senderName: 'Maarten',
      recipientName: 'Mama',
      language: 'nl',
      todayIsoDate: '2026-12-25',
    },
    { retries: 2, retryDelayMs: 0 },
  );

  assert.equal(attempts, 3);
  assert.equal(res.fallback, true);
  assert.equal(res.provider, 'gemini-fallback');
  assert.equal(res.simplifiedText, 'Ik kom vanmiddag even langs met bloemen.');
});
