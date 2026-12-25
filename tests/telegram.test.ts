import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractAvatarFilename,
  isValidAvatarFilename,
  loadAvatarDataUri,
  resolveAvatarForPerson,
  resolvePersonByName,
} from '../src/bot/avatars.js';
import {
  getBotCommands,
  isAuthorizedTelegramContext,
  resolveTelegramSenderName,
  shouldProcessMenuPhoto,
} from '../src/bot/telegram.js';

test('isAuthorizedTelegramContext fails closed when unconfigured', () => {
  const cfg = { botToken: 'x', allowedUserIds: [], familyChatId: null };
  assert.equal(
    isAuthorizedTelegramContext({ userId: 123, chatId: 123, chatType: 'private' }, cfg),
    false,
  );
  assert.equal(
    isAuthorizedTelegramContext({ userId: 123, chatId: -1001, chatType: 'supergroup' }, cfg),
    false,
  );
});

test('isAuthorizedTelegramContext locks down DMs when only familyChatId is set', () => {
  const cfg = { botToken: 'x', allowedUserIds: [], familyChatId: -100999 };

  // Anyone in the private family group is allowed
  assert.equal(
    isAuthorizedTelegramContext({ userId: 111, chatId: -100999, chatType: 'supergroup' }, cfg),
    true,
  );
  assert.equal(
    isAuthorizedTelegramContext({ userId: 222, chatId: -100999, chatType: 'group' }, cfg),
    true,
  );

  // Other groups are blocked
  assert.equal(
    isAuthorizedTelegramContext({ userId: 111, chatId: -100888, chatType: 'supergroup' }, cfg),
    false,
  );

  // Private DMs from strangers are blocked when allowedUserIds is empty
  assert.equal(
    isAuthorizedTelegramContext({ userId: 111, chatId: 111, chatType: 'private' }, cfg),
    false,
  );
});

test('isAuthorizedTelegramContext supports combining familyChatId with allowedUserIds for DMs', () => {
  const cfg = { botToken: 'x', allowedUserIds: [111], familyChatId: -100999 };

  // Listed user can DM privately
  assert.equal(
    isAuthorizedTelegramContext({ userId: 111, chatId: 111, chatType: 'private' }, cfg),
    true,
  );
  // Unlisted user cannot DM privately
  assert.equal(
    isAuthorizedTelegramContext({ userId: 222, chatId: 222, chatType: 'private' }, cfg),
    false,
  );
  // Family members in the private family group still work in the group
  assert.equal(
    isAuthorizedTelegramContext({ userId: 222, chatId: -100999, chatType: 'supergroup' }, cfg),
    true,
  );
  // Other groups are blocked even for listed users
  assert.equal(
    isAuthorizedTelegramContext({ userId: 111, chatId: -100777, chatType: 'supergroup' }, cfg),
    false,
  );
});

test('shouldProcessMenuPhoto ignores casual family photos in groups but accepts /menu captions and DMs', () => {
  // Private DM: always scan photos
  assert.equal(shouldProcessMenuPhoto({ chatType: 'private', caption: '' }), true);
  assert.equal(shouldProcessMenuPhoto({ chatType: 'private', caption: 'weekmenu' }), true);

  // Group: ignore casual photos without /menu
  assert.equal(shouldProcessMenuPhoto({ chatType: 'group', caption: '' }), false);
  assert.equal(shouldProcessMenuPhoto({ chatType: 'supergroup', caption: 'Kijk de hond!' }), false);
  assert.equal(shouldProcessMenuPhoto({ chatType: 'supergroup', caption: 'Het weekmenu' }), false);

  // Group: accept /menu captions (with or without bot mention / extra text)
  assert.equal(shouldProcessMenuPhoto({ chatType: 'group', caption: '/menu' }), true);
  assert.equal(shouldProcessMenuPhoto({ chatType: 'supergroup', caption: '/menu week 52' }), true);
  assert.equal(
    shouldProcessMenuPhoto({ chatType: 'supergroup', caption: 'Hier is het /menu!' }),
    true,
  );
  assert.equal(
    shouldProcessMenuPhoto({
      chatType: 'supergroup',
      caption: '/menu@MamaFamilyBot',
      botUsername: 'mamafamilybot',
    }),
    true,
  );
  assert.equal(
    shouldProcessMenuPhoto({
      chatType: 'supergroup',
      caption: '/menu@OtherBot',
      botUsername: 'MamaFamilyBot',
    }),
    false,
  );
});

test('getBotCommands returns localized Telegram command menu entries', () => {
  const nl = getBotCommands('nl');
  const en = getBotCommands('en');
  assert.equal(nl.length, en.length);
  assert.ok(nl.some((c) => c.command === 'note'));
  assert.ok(nl.some((c) => c.command === 'menu'));
  assert.ok(nl.some((c) => c.command === 'whoami'));
});

test('resolveTelegramSenderName maps usernames, user IDs, and names to friendly aliases', () => {
  const aliases = {
    '@maapteh': 'Maarten (zoon)',
    '999888': 'Oma’s buurvrouw',
    'Irene de Vries': 'Irene (dochter)',
    Rudy: 'Rudy (zwager)',
  };

  // Matches @username case-insensitively even when first_name differs
  assert.equal(
    resolveTelegramSenderName({ id: 123, username: 'Maapteh', first_name: 'Maarten' }, aliases),
    'Maarten (zoon)',
  );

  // User ID takes precedence over username/first_name
  assert.equal(
    resolveTelegramSenderName({ id: 999888, username: 'maapteh', first_name: 'Rudy' }, aliases),
    'Oma’s buurvrouw',
  );

  // Full name match works when no username is set
  assert.equal(
    resolveTelegramSenderName({ id: 456, first_name: 'Irene', last_name: 'de Vries' }, aliases),
    'Irene (dochter)',
  );

  // First name match works
  assert.equal(
    resolveTelegramSenderName({ id: 789, first_name: 'rudy' }, aliases),
    'Rudy (zwager)',
  );

  // Falls back cleanly when no alias matches
  assert.equal(
    resolveTelegramSenderName({ id: 555, username: 'irina', first_name: 'Irina' }, aliases),
    'Irina',
  );
  assert.equal(resolveTelegramSenderName({ id: 556, username: 'irina' }, aliases), 'irina');
  assert.equal(resolveTelegramSenderName(undefined, aliases), 'Familie');
});

test('resolveAvatarForPerson links display names and visits back to Telegram user avatars via aliases', () => {
  const telegramUsers = [
    {
      userId: 101,
      username: 'irene_nl',
      firstName: 'Irene',
      lastName: '',
      avatarUrl: '/api/avatars/tg-101.jpg',
      updatedAt: '2026-12-24T09:00:00Z',
    },
    {
      userId: 202,
      username: 'rogier_zoon',
      firstName: 'Rogier',
      lastName: '',
      avatarUrl: '/api/avatars/tg-202.jpg',
      updatedAt: '2026-12-24T09:00:00Z',
    },
    {
      userId: 303,
      username: 'rogier_buur',
      firstName: 'Rogier',
      lastName: 'Bakker',
      avatarUrl: '/api/avatars/tg-303.jpg',
      updatedAt: '2026-12-24T09:00:00Z',
    },
  ];
  const aliases = {
    irene_nl: 'Irene (dochter)',
    rogier_zoon: 'Rogier (schoonzoon)',
    rogier_buur: 'Rogier (buurman)',
  };

  // Exact match combining name + relationship
  assert.equal(
    resolveAvatarForPerson({ name: 'Irene', relationship: 'dochter' }, aliases, telegramUsers),
    '/api/avatars/tg-101.jpg',
  );

  // Unambiguous base-name match (just "Irene" -> alias "Irene (dochter)")
  assert.equal(
    resolveAvatarForPerson({ name: 'Irene' }, aliases, telegramUsers),
    '/api/avatars/tg-101.jpg',
  );

  // Disambiguated matches when two people share a first name
  assert.equal(
    resolveAvatarForPerson({ name: 'Rogier', relationship: 'schoonzoon' }, aliases, telegramUsers),
    '/api/avatars/tg-202.jpg',
  );
  assert.equal(
    resolveAvatarForPerson({ name: 'Rogier', relationship: 'buurman' }, aliases, telegramUsers),
    '/api/avatars/tg-303.jpg',
  );

  // Explicit synonyms map admin input (e.g. "Maarten" or "Pap") to displayName + local Telegram avatar
  const structuredAliases = [
    {
      telegramUser: 'maapteh',
      displayName: 'Maarten (zoon)',
      synonyms: ['Maarten', 'Pap'],
    },
  ];
  const maartenUsers = [
    {
      userId: 5878838136,
      username: 'maapteh',
      firstName: 'Maarten',
      lastName: '',
      avatarUrl: '/api/avatars/tg-5878838136.jpg',
      updatedAt: '2026-12-24T09:00:00Z',
    },
  ];
  const resolvedBySyn = resolvePersonByName({ name: 'Pap' }, structuredAliases, maartenUsers);
  assert.equal(resolvedBySyn.displayName, 'Maarten (zoon)');
  assert.equal(resolvedBySyn.avatarUrl, '/api/avatars/tg-5878838136.jpg');
  const resolvedByFirst = resolvePersonByName({ name: 'maarten' }, structuredAliases, maartenUsers);
  assert.equal(resolvedByFirst.displayName, 'Maarten (zoon)');
  assert.equal(resolvedByFirst.avatarUrl, '/api/avatars/tg-5878838136.jpg');
});

test('avatar filename validation blocks path traversal and accepts cached Telegram avatars', () => {
  assert.equal(isValidAvatarFilename('tg-123456.jpg'), true);
  assert.equal(isValidAvatarFilename('tg-999.png'), true);
  assert.equal(isValidAvatarFilename('../.env'), false);
  assert.equal(isValidAvatarFilename('foo/bar.jpg'), false);
  assert.equal(isValidAvatarFilename('tg-123.svg'), false);

  assert.equal(extractAvatarFilename('/api/avatars/tg-123456.jpg'), 'tg-123456.jpg');
  assert.equal(extractAvatarFilename('/api/avatars/../secret.jpg'), null);
  assert.equal(extractAvatarFilename('https://evil.example/a.jpg'), null);

  assert.equal(
    loadAvatarDataUri('data:image/png;base64,iVBORw0KGgo='),
    'data:image/png;base64,iVBORw0KGgo=',
  );
  assert.equal(loadAvatarDataUri('/api/avatars/nonexistent-999.jpg', '/tmp'), null);
});
