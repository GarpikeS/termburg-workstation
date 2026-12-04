import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { preservePastReplacements, startScheduleService, validateScheduleItems } from './schedule-service.mjs';
import { buildWordPressSchedulePayload } from './wordpress-schedule.mjs';

test('desktop accounts save date replacements without changing the other complex; legacy edits fail safely', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'tb-day-replacement-'));
  const weekly = locationId => ({ id: `weekly-${locationId}`, locationId, daysOfWeek: [1,2,3,4,5,6,7], time: '14:00', title: 'Обычное парение', venue: 'Парная', published: true, priceKind: 'paid', price: 390 });
  const seed = { schemaVersion: 1, revision: 1, updatedAt: new Date().toISOString(), locations: [{ id: '1', timezone: 'Europe/Moscow' }, { id: '2', timezone: 'Asia/Krasnoyarsk' }], weeklyEvents: [weekly('1'), weekly('2')], exceptions: [], monthlyPosters: [] };
  const seedFile = path.join(root, 'seed.json'), dataFile = path.join(root, 'schedule.json');
  await writeFile(seedFile, JSON.stringify(seed));
  let service;
  try {
    service = await startScheduleService({ staticRoot: root, seedFile, dataFile, authFile: path.join(root, 'auth.json'), host: '127.0.0.1', port: 0, logger: { info() {}, error() {} } });
    const origin = `http://127.0.0.1:${service.port}`;
    const post = (url, body, cookie = '') => fetch(origin + url, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });
    const setup = await post('/api/auth/setup', { moscowPassword: 'Fixture-Moscow-126!', zelenogorskPassword: 'Fixture-Zelenogorsk-126!' });
    assert.equal(setup.status, 201);
    for (const [locationId, username, password] of [['1', 'moscow', 'Fixture-Moscow-126!'], ['2', 'zelenogorsk', 'Fixture-Zelenogorsk-126!']]) {
      const login = await post('/api/auth/login', { username, password });
      assert.equal(login.status, 200);
      const cookie = login.headers.get('set-cookie').split(';')[0];
      const get = async () => (await fetch(origin + '/api/schedule', { headers: { Cookie: cookie } })).json();
      const put = data => fetch(origin + '/api/schedule', { method: 'PUT', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(data) });
      const before = await get();
      const override = { ...weekly(locationId), id: `replacement-${locationId}`, date: '2026-10-17', replacesEventId: `weekly-${locationId}`, title: 'Праздничное парение', priceKind: 'free' };
      delete override.daysOfWeek; delete override.price;
      const next = { ...before, revision: before.revision + 1, exceptions: [...before.exceptions, override] };
      assert.equal((await put(next)).status, 200);
      const confirmed = await get();
      const byId = items => [...items].sort((a, b) => a.id.localeCompare(b.id));
      assert.deepEqual(byId(confirmed.weeklyEvents), byId(before.weeklyEvents));
      assert.deepEqual(confirmed.exceptions.filter(item => item.locationId !== locationId), before.exceptions.filter(item => item.locationId !== locationId));
      assert.equal(confirmed.exceptions.find(item => item.id === override.id).replacesEventId, override.replacesEventId);
      const stored = await readFile(dataFile, 'utf8');
      const legacy = structuredClone(confirmed);
      delete legacy.exceptions.find(item => item.id === override.id).replacesEventId;
      assert.equal((await put(legacy)).status, 409);
      assert.equal(await readFile(dataFile, 'utf8'), stored);
      const invalid = structuredClone(confirmed);
      invalid.revision++;
      invalid.exceptions.find(item => item.id === override.id).title = '';
      assert.equal((await put(invalid)).status, 400);
      assert.equal(await readFile(dataFile, 'utf8'), stored);
      const restored = { ...confirmed, revision: confirmed.revision + 1, exceptions: confirmed.exceptions.filter(item => item.id !== override.id) };
      assert.equal((await put(restored)).status, 200);
      assert.deepEqual((await get()).exceptions, before.exceptions);
    }
  } finally {
    await service?.close();
    await rm(root, { recursive: true, force: true });
  }
});

test('changing the weekly schedule keeps past replacements as dated events and still protects future replacements', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'tb-archived-replacements-'));
  const regular = { id: 'weekly-19', locationId: '2', daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
    time: '19:00', title: 'Обычное парение', venue: 'Парная', published: true, priceKind: 'paid', price: 200 };
  const dated = (id, date) => ({
    id, date, locationId: '2', replacesEventId: regular.id, title: id, time: '19:00',
    venue: 'Парная', published: true, priceKind: 'free',
  });
  const past = dated('Октябрьское парение', '2026-10-17');
  const next = dated('Будущее парение', '2099-10-18');
  const other = { ...regular, id: 'moscow-weekly', locationId: '1' };
  const seed = {
    schemaVersion: 1, revision: 122, updatedAt: '2026-12-01T09:13:17.000Z',
    locations: [{ id: '1', timezone: 'Europe/Moscow' }, { id: '2', timezone: 'Asia/Krasnoyarsk' }],
    weeklyEvents: [other, regular, { ...regular, id: 'weekly-21', time: '21:00' }],
    exceptions: [past, next], monthlyPosters: [],
  };
  const seedFile = path.join(root, 'seed.json');
  const dataFile = path.join(root, 'schedule.json');
  await writeFile(seedFile, JSON.stringify(seed));
  let service;
  try {
    service = await startScheduleService({
      staticRoot: root, seedFile, dataFile, host: '127.0.0.1', port: 0, localWritesOnly: true,
      logger: { info() {}, error() {} },
    });
    const origin = `http://127.0.0.1:${service.port}`;
    const put = value => fetch(origin + '/api/schedule', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...value, revision: 123, baseRevision: 122 }),
    });
    const draft = {
      ...seed,
      weeklyEvents: [other, { ...seed.weeklyEvents[2], time: '20:00' }],
    };
    const blocked = await put(draft);
    assert.equal(blocked.status, 400);
    assert.match((await blocked.json()).error, /Будущее парение.*2099-10-18/);

    const reply = await put({ ...draft, exceptions: [past] });
    assert.equal(reply.status, 200);
    const saved = await reply.json();
    const { replacesEventId, ...datedHistory } = past;
    assert.deepEqual(saved.exceptions, [datedHistory]);
    assert.deepEqual(saved.weeklyEvents, draft.weeklyEvents);
    const payload = buildWordPressSchedulePayload(saved, '2');
    assert.equal(payload.find(event => event.id === 'weekly-21').time, '20:00');
    const archived = payload.find(event => event.date === past.date);
    assert.equal(archived.title, past.title);
    assert(!('replacesEventId' in archived));
    assert.deepEqual((await fetch(origin + '/api/schedule').then(response => response.json())).exceptions, [datedHistory]);
  } finally {
    await service?.close();
    await rm(root, { recursive: true, force: true });
  }
});

test('historical conversion uses the complex clock and keeps explicit replacement edits strict', () => {
  const now = new Date('2026-12-04T18:00:00Z');
  const location = { id: '2', timezone: 'Asia/Krasnoyarsk' };
  const weekly = { id: 'weekly', locationId: '2', daysOfWeek: [1, 2, 3, 4, 5, 6, 7], published: true };
  const replacement = { id: 'past', date: '2026-12-04', replacesEventId: weekly.id,
    locationId: '2', title: 'Замена', time: '18:00', venue: 'Парная', published: true, priceKind: 'free' };
  const current = { locations: [location], weeklyEvents: [weekly], exceptions: [replacement] };
  const draft = { ...current, weeklyEvents: [] };
  const [archived] = preservePastReplacements(current, draft, '2', now);
  assert(!('replacesEventId' in archived));
  assert.deepEqual(preservePastReplacements(current, draft, '1', now), [replacement]);
  assert.deepEqual(preservePastReplacements(current, draft, '2', new Date('2026-12-04T16:59:00Z')), [replacement]);
  const edited = { ...draft, exceptions: [{ ...replacement, time: '18:30' }] };
  assert.deepEqual(preservePastReplacements(current, edited, '2', now), edited.exceptions);
  assert.match(validateScheduleItems(edited, '2'), /Замена.*2026-12-04.*исходного события/);
});
