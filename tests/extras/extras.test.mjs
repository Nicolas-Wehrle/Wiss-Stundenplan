// Final grade forecast and calendar file, on the real extras.js with invented data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ document: { addEventListener() {} }, TextEncoder, Date, Math, S: {}, D: { lessons: [] }, tr: (s) => s,
  splitLabel: (l) => { const m = l.match(/^(\d[\d-]*)\s*-\s*(.+)$/); return m ? { num: m[1], name: m[2] } : { num: '', name: l }; }, examsOf: (l) => l.x || [], teacherFor: (l) => l.t || '' });
vm.runInContext(fs.readFileSync(new URL('../../chrome addon/extras.js', import.meta.url), 'utf8'), ctx);
const MODS = { 164: { ort: 'Berufsfachschule' }, 319: { ort: 'Berufsfachschule' }, 106: { ort: 'überbetrieblicher Kurs (üK)' } };
const G = (label, grade, status = 'Abgeschlossen') => ({ label, grade, status });
const all = [G('164 - Datenbanken', 5), G('319 - Apps', 4.5), G('Allgemeinbildung Semester 1', 5), G('Allgemeinbildung Semester 2', 5.5), G('Mathematik Semester 1', 4), G('Englisch Niveau 3 Semester 1', 5), G('Sport Semester 1', 6)];
const v = (f, k) => f.parts.find((p) => p.k === k).v;

test('forecast by hand: skills 0.8*5 + 0.2*5.5, everything rounded like the ordinance says', () => {
  const f = ctx.qvForecast(all, MODS, { uk: 5.5, ipa: 5 });
  assert.equal(f.schoolGrade, 5);            // mean 4.75 → 5
  assert.equal(v(f, 'skills'), 5.1); assert.equal(v(f, 'abu'), 5.3); assert.equal(v(f, 'basic'), 4.5);   // sport doesn't count
  assert.equal(f.total, 5);                  // .4*5 + .3*5.1 + .2*5.3 + .1*4.5 = 5.04
});
test('the IPA grade it asks for is enough, and a tenth less is not', () => {
  for (const T of [4.5, 5, 5.5]) {
    const n = ctx.qvForecast(all, MODS, { uk: 5.5 }).needIpa(T); if (n == null) continue;
    assert.ok(ctx.qvForecast(all, MODS, { uk: 5.5, ipa: n }).total >= T, `${T}: ${n}`);
    if (n > 4) assert.ok(ctx.qvForecast(all, MODS, { uk: 5.5, ipa: Math.round((n - 0.1) * 10) / 10 }).total < T, `${T}: less than ${n}`);
  }
  const weak = [G('164 - Datenbanken', 3), G('Allgemeinbildung Semester 1', 4)];
  assert.equal(ctx.qvForecast(weak, MODS, {}).needIpa(6), null); assert.ok(ctx.qvForecast(all, MODS, {}).needIpa(4) >= 4);
});
test('missing parts are named and left out; open grades and nonsense input are ignored', () => {
  const f = ctx.qvForecast([G('164 - Datenbanken', 5), G('319 - Apps', 2, 'offen')], MODS, { uk: 9, ipa: 'x' });
  assert.equal(f.modules, 1); assert.equal(f.noUk, true); assert.equal(f.total, null); assert.equal(f.before, 5); assert.deepEqual([...f.missing], ['abu', 'basic']);
  assert.equal(ctx.qvForecast([G('Sport Semester 1', 5)], MODS, {}), null);
});
test('calendar file: escaping, line length, UTC, only what is ahead', () => {
  const l = (id, start, o) => ({ id, start, end: start.replace('T08', 'T11'), label: '164 - Datenbanken; Übung, für Lernende mit einem wirklich sehr langen Modulnamen äöü', room: 'ZH-404', ...o });
  ctx.D.lessons = [l(1, '2027-01-04T08:15:00+01:00'), l(2, '2027-01-15T08:15:00+01:00', { x: [{ label: 'LB', est: true }], t: 'Muster', comment: 'Zeile 1\nZeile 2' }), l(3, '2027-07-01T08:15:00+02:00')];
  const { ics, count } = ctx.buildIcs('all', new Date('2027-01-10T00:00:00Z')); assert.equal(count, 2);
  assert.ok(ics.split('\r\n').every((x) => Buffer.byteLength(x) <= 75)); assert.ok(!/[^\r]\n/.test(ics));
  const flat = ics.replace(/\r\n /g, '');
  assert.match(flat, /DTSTART:20270115T071500Z/); assert.match(flat, /DTSTART:20270701T061500Z/); assert.match(flat, /SUMMARY:LB\?: 164 Datenbanken\\; Übung\\, für/); assert.match(flat, /DESCRIPTION:Muster\\nZeile 1\\nZeile 2/);
  assert.equal(ctx.buildIcs('exams', new Date('2027-01-10T00:00:00Z')).count, 1);
});
