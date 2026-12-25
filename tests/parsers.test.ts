import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseActivityCommandArgs,
  parseFriendlyDate,
  parseFriendlyTime,
  parseVisitCommandArgs,
} from '../src/bot/parsers.js';

test('parseFriendlyDate handles NL/EN relative days, weekdays, and ISO dates', () => {
  // 2026-12-22 is a Tuesday
  const today = '2026-12-22';

  assert.equal(parseFriendlyDate('vandaag', today), '2026-12-22');
  assert.equal(parseFriendlyDate('today', today), '2026-12-22');
  assert.equal(parseFriendlyDate('morgen', today), '2026-12-23');
  assert.equal(parseFriendlyDate('tomorrow', today), '2026-12-23');
  assert.equal(parseFriendlyDate('donderdag', today), '2026-12-24');
  assert.equal(parseFriendlyDate('fri', today), '2026-12-25');
  assert.equal(parseFriendlyDate('2026-12-30', today), '2026-12-30');
  assert.equal(parseFriendlyDate('25-12', today), '2026-12-25');
  assert.equal(parseFriendlyDate('notadate', today), null);
});

test('parseFriendlyTime handles colon, dot, and Dutch u notation', () => {
  assert.equal(parseFriendlyTime('14:30'), '14:30');
  assert.equal(parseFriendlyTime('9:05'), '09:05');
  assert.equal(parseFriendlyTime('15.00'), '15:00');
  assert.equal(parseFriendlyTime('14u'), '14:00');
  assert.equal(parseFriendlyTime('14u30'), '14:30');
  assert.equal(parseFriendlyTime('25:00'), null);
});

test('parseVisitCommandArgs parses visit commands using Telegram sender as visitor', () => {
  const parsed = parseVisitCommandArgs('morgen 15u Komt koffie drinken', '2026-12-22', 'Irene');
  assert.deepEqual(parsed, {
    date: '2026-12-23',
    time: '15:00',
    visitorName: 'Irene',
    note: 'Komt koffie drinken',
  });

  const withoutNote = parseVisitCommandArgs('vandaag 14:30', '2026-12-22', 'Maarten');
  assert.deepEqual(withoutNote, {
    date: '2026-12-22',
    time: '14:30',
    visitorName: 'Maarten',
    note: '',
  });

  assert.equal(parseVisitCommandArgs('onlyone', '2026-12-22', 'Irene'), null);
});

test('parseActivityCommandArgs parses one-off and repeating weekly activities', () => {
  const today = '2026-12-23'; // Wednesday

  assert.deepEqual(parseActivityCommandArgs('morgen 10:30-11:30 Fysiotherapie', today), {
    date: '2026-12-24',
    repeatDays: [],
    startTime: '10:30',
    endTime: '11:30',
    title: 'Fysiotherapie',
  });

  assert.deepEqual(parseActivityCommandArgs('elke wo 10:00-11:00 Samen zingen', today), {
    date: null,
    repeatDays: [3],
    startTime: '10:00',
    endTime: '11:00',
    title: 'Samen zingen',
  });

  assert.deepEqual(parseActivityCommandArgs('elke ma,wo,vr 10u-11u15 Bewegen in de zaal', today), {
    date: null,
    repeatDays: [1, 3, 5],
    startTime: '10:00',
    endTime: '11:15',
    title: 'Bewegen in de zaal',
  });

  assert.deepEqual(parseActivityCommandArgs('elke dag 10:00 10:30 Koffie samen', today), {
    date: null,
    repeatDays: [0, 1, 2, 3, 4, 5, 6],
    startTime: '10:00',
    endTime: '10:30',
    title: 'Koffie samen',
  });

  // Invalid when end <= start
  assert.equal(parseActivityCommandArgs('morgen 11:30-10:30 Fout', today), null);
});
