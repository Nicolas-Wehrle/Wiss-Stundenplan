// Reminders for exams, homework and "requested" absences, on the real background.js with invented data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../../chrome addon/background.js', import.meta.url), 'utf8');
function env(now, store) {
  const NOW = Date.parse(now), evt = { addListener() {} };
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
  const chrome = { runtime: { id: 'x', onMessage: evt, onInstalled: evt, onStartup: evt, getURL: (p) => p, getManifest: () => ({ version: '0' }) },
    storage: { local: { get: async (k) => Object.fromEntries([].concat(k ?? Object.keys(store)).filter((x) => x in store).map((x) => [x, structuredClone(store[x])])), set: async (o) => { Object.assign(store, o); } }, onChanged: evt },
    alarms: { create() {}, clear: async () => true, getAll: async () => [], onAlarm: evt }, notifications: { create: async () => {}, onClicked: evt }, tabs: {}, action: {} };
  const ctx = vm.createContext({ chrome, navigator: { onLine: true, userAgent: '' }, console, setTimeout, clearTimeout, setInterval, URL, Intl, Date: D, fetch: async () => { throw new TypeError('no network'); } });
  vm.runInContext(src, ctx); return { ctx, store, plan: () => ctx.reminderPlan() };
}
const at = (r) => new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(r.at);
const exam = (start) => ({ lessons: [{ id: 7, start, end: start, label: 'M164 Datenbanken' }], examPlan: [{ id: '7', x: 'LB', s: start, l: 'M164 Datenbanken', r: 'ZH-404', e: true }] });

test('exam: 3 days before at 17:00, also in summer time; not for a moved lesson, not when off', async () => {
  let p = await env('2027-01-10T08:00:00+01:00', exam('2027-01-15T08:15:00+01:00')).plan();
  assert.equal(p.length, 1); assert.match(at(p[0]), /12\.01\.?,? 17:00/); assert.match(p[0].title, /^LB in 3 Tagen: M164 Datenbanken/); assert.match(p[0].body, /Fr 15\.1\., 08:15 · ZH-404 · Termin geschätzt/);
  p = await env('2027-06-10T08:00:00+02:00', { ...exam('2027-06-15T08:15:00+02:00'), prefs: { notifyExamDays: 1 } }).plan(); assert.match(at(p[0]), /14\.06\.?,? 17:00/); assert.match(p[0].title, /^LB morgen/);
  const moved = exam('2027-01-15T08:15:00+01:00'); moved.lessons[0].start = '2027-01-16T08:15:00+01:00';
  assert.equal((await env('2027-01-10T08:00:00+01:00', moved).plan()).length, 0);
  assert.equal((await env('2027-01-10T08:00:00+01:00', { ...exam('2027-01-15T08:15:00+01:00'), prefs: { notifyExams: false } }).plan()).length, 0);
});
test('homework: the evening before, not when done', async () => {
  const t = { event: 'e', label: 'M164 Datenbanken', text: 'Kapitel 3', due: '2027-01-12' };
  const p = await env('2027-01-10T08:00:00+01:00', { homework: { a: t, b: { ...t, done: 1 } } }).plan();
  assert.equal(p.length, 1); assert.match(at(p[0]), /11\.01\.?,? 18:00/); assert.equal(p[0].title, 'Morgen fällig: Kapitel 3');
});
test('absence: normal reminder; requested → only one last check a day before the deadline', async () => {
  const a = { lesson: 5, status: 'absent_unexcused', start: '2027-01-08T08:00:00+01:00', label: 'M164 Datenbanken' };
  let p = await env('2027-01-09T08:00:00+01:00', { absences: [a] }).plan(); assert.deepEqual([...p.map((x) => x.id)], ['abs-5']);
  p = await env('2027-01-09T08:00:00+01:00', { absences: [a], absRequested: { 5: 1 } }).plan();
  assert.deepEqual([...p.map((x) => x.id)], ['abs-req-5']); assert.match(at(p[0]), /14\.01\.?,? 08:00/); assert.match(p[0].title, /noch nicht bestätigt/);
  assert.equal((await env('2027-01-09T08:00:00+01:00', { absences: [a], absRequested: { 5: 1 }, notifiedAbs: { '5:req': 1 } }).plan()).length, 0);
});
test('the mark goes away once the absence is excused', async () => {
  const e = env('2027-01-09T08:00:00+01:00', { absRequested: { 5: 1, 6: 1 } });
  const written = []; e.ctx.WissDeviceWrite = async (p) => { written.push(p); };
  await e.ctx.save({ lessons: [], absences: [{ lesson: 5, status: 'absent_excused', start: '2027-01-08T08:00:00+01:00' }, { lesson: 6, status: 'absent_unexcused', start: '2027-01-08T08:00:00+01:00' }] }, { username: 'a' });
  assert.equal(JSON.stringify(written), '[{"absRequested":{"5":null}}]');
});
