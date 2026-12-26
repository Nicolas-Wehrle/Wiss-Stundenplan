// Timetable change notifications, on the real background.js with invented lessons.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../../chrome addon/background.js', import.meta.url), 'utf8');
const NOW = Date.parse('2026-11-27T12:00:00+01:00');   // a Friday
const L = (id, day, over = {}) => ({ id, event: 'e' + id, start: `2026-11-${day}T08:15:00+01:00`, end: `2026-11-${day}T11:30:00+01:00`, label: 'M' + id + ' Modul', room: 'ZH-404', type: 'Präsenz', comment: '', ...over });
function env(store = {}) {
  const sent = [], evt = { addListener() {} };
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
  const chrome = {
    runtime: { id: 'x', onMessage: evt, onInstalled: evt, onStartup: evt, getURL: (p) => p, getManifest: () => ({ version: '0' }) },
    storage: { local: { get: async (k) => Object.fromEntries([].concat(k ?? Object.keys(store)).filter((x) => x in store).map((x) => [x, store[x]])), set: async (o) => { Object.assign(store, o); } }, onChanged: evt },
    alarms: { create() {}, clear: async () => true, getAll: async () => [], onAlarm: evt },
    notifications: { create: async (id, o) => { sent.push({ id, title: o.title, body: o.message }); }, onClicked: evt }, tabs: {}, action: {}
  };
  const ctx = vm.createContext({ chrome, navigator: { onLine: true, userAgent: '' }, console, setTimeout, clearTimeout, setInterval, URL, Intl, Date: FakeDate, fetch: async () => { throw new TypeError('no network in tests'); } });
  vm.runInContext(src, ctx);
  return { store, sent, save: (lessons, username = 'a') => ctx.save({ lessons }, { username }) };
}
const run = async (old, fresh, extra = {}) => { const e = env({ user: { username: 'a' }, lessons: old, ...extra }); await e.save(fresh); return e.sent; };

test('room, time and day changes say what is new and what it was', async () => {
  const s = await run([L(1, 28), L(2, 29), L(3, 30)], [L(1, 28, { room: 'ZH-212' }), L(2, 29, { start: '2026-11-29T10:00:00+01:00' }), L(3, 30, { start: '2026-12-01T08:15:00+01:00', end: '2026-12-01T11:30:00+01:00' })]);
  assert.equal(s.length, 3);
  assert.match(s[0].title, /Geändert: M1/); assert.match(s[0].body, /Raum ZH-212 statt ZH-404/);
  assert.match(s[1].body, /10:00–11:30 statt 08:15–11:30/);
  assert.match(s[2].body, /Di 1\.12\..* statt Mo 30\.11\./);
});
test('removed and added lessons', async () => {
  const s = await run([L(1, 28), L(9, 29)], [L(2, 28), L(9, 29)]);
  assert.deepEqual(s.map((x) => x.title).sort(), ['Gestrichen: M1 Modul', 'Neue Lektion: M2 Modul']);
});
test('a lesson entered again under a new id is no change, or one change', async () => {
  assert.equal((await run([L(1, 28)], [L(5, 28, { event: 'e1', label: 'M1 Modul' })])).length, 0);
  const s = await run([L(1, 28)], [L(5, 28, { event: 'e1', label: 'M1 Modul', room: 'ZH-1' })]);
  assert.equal(s.length, 1); assert.match(s[0].title, /Geändert/);
});
test('silent: nothing changed, past, more than 3 days away, first load, empty answer, other account, turned off', async () => {
  const ch = { room: 'ZH-1' };
  assert.equal((await run([L(1, 28)], [L(1, 28)])).length, 0);
  assert.equal((await run([L(1, 27)], [L(1, 27, ch)])).length, 0);
  assert.equal((await run([L(1, 30, { start: '2026-12-01T08:15:00+01:00', end: '2026-12-01T09:00:00+01:00' })], [L(1, 30, { start: '2026-12-01T08:15:00+01:00', end: '2026-12-01T09:00:00+01:00', ...ch })])).length, 0);
  assert.equal((await run([], [L(1, 28)])).length, 0);
  assert.equal((await run([L(1, 28)], [])).length, 0);
  assert.equal((await run([L(1, 28)], [L(1, 28, ch)], { user: { username: 'b' } })).length, 0);
  assert.equal((await run([L(1, 28)], [L(1, 28, ch)], { prefs: { notifyChanges: false } })).length, 0);
});
test('told once, and again if it changes again', async () => {
  const e = env({ user: { username: 'a' }, lessons: [L(1, 28)] });
  await e.save([L(1, 28, { room: 'B' })]); await e.save([L(1, 28, { room: 'B' })]); assert.equal(e.sent.length, 1);
  await e.save([L(1, 28, { room: 'C' })]); assert.equal(e.sent.length, 2);
});
test('many changes become one message, English works', async () => {
  const old = [1, 2, 3, 4, 5].map((i) => L(i, 28));
  const s = await run(old, old.map((l) => ({ ...l, room: 'X' })), { prefs: { lang: 'en' } });
  assert.equal(s.length, 1); assert.equal(s[0].title, '5 timetable changes'); assert.match(s[0].body, /Room X instead of ZH-404/);
});
