import assert from 'node:assert/strict';
import test from 'node:test';
import { getHogwartsTvSlide } from '../src/features/schedule/hogwartsTvSlide.ts';

const hourStart = Date.parse('2026-12-31T12:00:00+07:00');

test('one distinct Hogwarts poster occupies the first 20 seconds of each quarter hour', () => {
  const slots = [[0, 'english'], [15, 'mathRussian'], [30, 'frenchGerman'], [45, 'chinese']];

  for (const [minute, expected] of slots) {
    const start = hourStart + minute * 60_000;
    assert.equal(getHogwartsTvSlide('2', start - 1), null);
    assert.equal(getHogwartsTvSlide('2', start), expected);
    assert.equal(getHogwartsTvSlide('2', start + 19_999), expected);
    assert.equal(getHogwartsTvSlide('2', start + 20_000), null);
  }

  const hour = Array.from({ length: 3600 }, (_, second) => getHogwartsTvSlide('2', hourStart + second * 1000));
  for (const [, expected] of slots) {
    assert.equal(hour.filter(slide => slide === expected).length, 20);
  }
  assert.equal(hour.filter(Boolean).length, 80);
  assert.equal(getHogwartsTvSlide('2', hourStart + 60 * 60_000), 'english');
});

test('the sequence starts over at midnight and is limited to the Zelenogorsk TV location', () => {
  const midnight = Date.parse('2027-01-01T00:00:00+07:00');
  assert.equal(getHogwartsTvSlide('2', midnight - 1), null);
  assert.equal(getHogwartsTvSlide('2', midnight), 'english');

  for (const location of ['1', '3', '']) {
    assert.equal(getHogwartsTvSlide(location, midnight), null);
  }
});
