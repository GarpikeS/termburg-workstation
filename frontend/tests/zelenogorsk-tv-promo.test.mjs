import assert from 'node:assert/strict';
import test from 'node:test';
import { getZelenogorskTvPromo } from '../src/features/schedule/zelenogorskTvPromo.ts';

const promo = (date, location = '2') => getZelenogorskTvPromo(location, Date.parse(date));

test('Zelenogorsk shows one poster per minute after 49 seconds of schedule', () => {
  assert.equal(promo('2026-12-23T23:59:59.999+07:00'), null);
  assert.equal(promo('2026-12-24T00:00:00+07:00'), null);
  assert.equal(promo('2026-12-24T00:00:48.999+07:00'), null);
  assert.equal(promo('2026-12-24T00:00:49+07:00'), 'banniki');
  assert.equal(promo('2026-12-24T00:00:59.999+07:00'), 'banniki');
  assert.equal(promo('2026-12-24T00:01:00+07:00'), null);
  assert.equal(promo('2026-12-24T00:01:49+07:00'), 'holidayHours');
  assert.equal(promo('2026-12-24T00:02:49+07:00'), 'certificateCover');
  assert.equal(promo('2026-12-24T00:03:49+07:00'), 'certificateIntro');
  assert.equal(promo('2026-12-24T00:04:49+07:00'), 'certificateUses');
  assert.equal(promo('2026-12-24T00:05:49+07:00'), 'certificateValue');
  assert.equal(promo('2026-12-24T00:06:49+07:00'), 'banniki');
});

test('the holiday hours poster disappears after January 1 in Krasnoyarsk', () => {
  assert.equal(promo('2027-01-01T23:55:55+07:00'), 'holidayHours');
  assert.equal(promo('2027-01-02T00:00:49+07:00'), 'banniki');
  assert.equal(promo('2027-01-02T00:01:49+07:00'), 'certificateCover');
  assert.equal(promo('2027-01-02T00:02:49+07:00'), 'certificateIntro');
  assert.equal(promo('2027-01-02T00:03:49+07:00'), 'certificateUses');
  assert.equal(promo('2027-01-02T00:04:49+07:00'), 'certificateValue');
  assert.equal(promo('2027-01-02T00:05:49+07:00'), 'banniki');
});

test('other locations always show their original schedule', () => {
  assert.equal(promo('2026-12-24T12:00:53+07:00', '1'), null);
  assert.equal(promo('2026-12-24T12:00:53+07:00', ''), null);
});
