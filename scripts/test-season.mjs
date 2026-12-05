// Tests for the seasonal default of the winter themes (assets/js/season.js). Run: node --test scripts/test-season.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../assets/js/season.js', import.meta.url), 'utf8'), ctx);
const { awSeasonId, awWinterWindow, awWinterOn, awWinterButtons } = ctx;
const day = (y, m, d) => new Date(y, m - 1, d, 12);

test('default window is 1 December to 6 January inclusive', () => {
  assert.equal(awWinterOn(day(2026, 11, 30), null, null), false);
  assert.equal(awWinterOn(day(2026, 12, 1), null, null), true);
  assert.equal(awWinterOn(day(2026, 12, 31), null, null), true);
  assert.equal(awWinterOn(day(2027, 1, 1), null, null), true);
  assert.equal(awWinterOn(day(2027, 1, 6), null, null), true);
  assert.equal(awWinterOn(day(2027, 1, 7), null, null), false);
  assert.equal(awWinterOn(day(2027, 7, 15), null, null), false);
});

test('window edges hold at the first and last moments of a day', () => {
  assert.equal(awWinterWindow(new Date(2026, 11, 1, 0, 0, 0)), true);
  assert.equal(awWinterWindow(new Date(2026, 10, 30, 23, 59, 59)), false);
  assert.equal(awWinterWindow(new Date(2027, 0, 6, 23, 59, 59)), true);
  assert.equal(awWinterWindow(new Date(2027, 0, 7, 0, 0, 0)), false);
});

test('season id rolls over with December, not with the calendar year', () => {
  assert.equal(awSeasonId(day(2026, 11, 30)), 2025);
  assert.equal(awSeasonId(day(2026, 12, 1)), 2026);
  assert.equal(awSeasonId(day(2026, 12, 31)), 2026);
  assert.equal(awSeasonId(day(2027, 1, 1)), 2026);
  assert.equal(awSeasonId(day(2027, 1, 6)), 2026);
  assert.equal(awSeasonId(day(2027, 1, 7)), 2026);
});

test('a choice made this season wins over the default, across New Year', () => {
  assert.equal(awWinterOn(day(2026, 12, 10), 'off', '2026'), false);
  assert.equal(awWinterOn(day(2027, 1, 2), 'off', '2026'), false);
  assert.equal(awWinterOn(day(2026, 12, 10), 'winter', '2026'), true);
  assert.equal(awWinterOn(day(2027, 1, 6), 'winter', '2026'), true);
});

test('outside the window the themes are off, whatever was stored', () => {
  assert.equal(awWinterOn(day(2027, 1, 7), 'winter', '2026'), false);
  assert.equal(awWinterOn(day(2027, 3, 1), 'winter', '2026'), false);
  assert.equal(awWinterOn(day(2026, 11, 30), 'winter', '2025'), false);
});

test('the tree and Hide Snow buttons show only from 1 December to 6 January', () => {
  assert.equal(awWinterButtons(day(2026, 11, 30)), false);
  assert.equal(awWinterButtons(day(2026, 12, 1)), true);
  assert.equal(awWinterButtons(day(2026, 12, 31)), true);
  assert.equal(awWinterButtons(day(2027, 1, 1)), true);
  assert.equal(awWinterButtons(day(2027, 1, 6)), true);
  assert.equal(awWinterButtons(day(2027, 1, 7)), false);
  assert.equal(awWinterButtons(day(2027, 7, 1)), false);
});

test('last season\'s choice no longer applies next December', () => {
  assert.equal(awWinterOn(day(2027, 12, 1), 'off', '2026'), true);
  assert.equal(awWinterOn(day(2027, 12, 1), 'winter', '2026'), true);
});

test('unknown or missing choices fall back to the default', () => {
  assert.equal(awWinterOn(day(2026, 12, 5), 'winter', null), true);
  assert.equal(awWinterOn(day(2026, 6, 5), null, null), false);
  assert.equal(awWinterOn(day(2026, 12, 5), 'maybe', '2026'), true);
});
