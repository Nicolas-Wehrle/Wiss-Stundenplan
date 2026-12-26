// Homework and "requested" absences: added after format 1 was released.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, Engine, memory } from './helpers.mjs';
const task = { event: 'e', label: '164 - Datenbanken', text: 'Kapitel 3', due: '2027-01-12', done: null };
const rec = (value, at = Date.now(), device = 'a') => (value === null ? { at, device, deleted: true } : { at, device, deleted: false, value });

test('a package looks exactly like before until they are used (1.14.0 refuses unknown groups)', async () => {
  const known = ['examOverrides', 'format', 'notes', 'settings'], s = memory({ notes: { a: 'x' } }), e = Engine.create({ storage: s });
  await e.write({ notes: { b: 'y' }, absRequested: { 5: null }, homework: { a: null } });
  assert.deepEqual(Object.keys(s.data.syncMeta.doc).sort(), known);
  assert.deepEqual(Object.keys(C.merge(s.data.syncMeta.doc, C.empty()).doc).sort(), known);
});
test('two devices: both lists come together, ticking off and removing wins over older entries', async () => {
  const a = memory(), b = memory(), ea = Engine.create({ storage: a, clock: () => Date.now() - 5000 }), eb = Engine.create({ storage: b });
  await ea.write({ homework: { one: task, two: task }, absRequested: { 5: 1000, 6: 1000 } });
  // b only knows format 1 without the new groups so far, then changes something itself
  let m = C.merge(a.data.syncMeta.doc, C.empty()).doc; await b.set({ syncMeta: { device: 'b', revision: 0, clock: 0, doc: m }, ...C.materialize(m, {}) });
  assert.deepEqual(b.data.homework, { one: task, two: task }); assert.deepEqual(b.data.absRequested, { 5: 1000, 6: 1000 });
  await eb.write({ homework: { one: { ...task, done: 5 }, two: null, three: task }, absRequested: { 5: null } });
  m = C.merge(a.data.syncMeta.doc, b.data.syncMeta.doc).doc; assert.deepEqual(m, C.merge(b.data.syncMeta.doc, a.data.syncMeta.doc).doc);
  const out = C.materialize(m, {}); assert.deepEqual(out.homework, { one: { ...task, done: 5 }, three: task }); assert.deepEqual(out.absRequested, { 6: 1000 });
});
test('encrypted round trip, and bad values are refused', async () => {
  const key = await C.derive(C.random(32)), doc = { ...C.empty(), homework: { a: rec(task) }, absRequested: { 5: rec(1000) } };
  assert.deepEqual(await C.decrypt(await C.encrypt(doc, key), key), doc);
  for (const bad of [{ ...task, due: '12.1.2027' }, { ...task, extra: 1 }, { ...task, text: '' }, { ...task, text: 'x'.repeat(301) }, { ...task, done: true }, 'text', []])
    assert.throws(() => C.validate({ ...C.empty(), homework: { a: rec(bad) } }), /invalid-package/);
  for (const bad of [0, -1, '5', true]) assert.throws(() => C.validate({ ...C.empty(), absRequested: { 5: rec(bad) } }), /invalid-package/);
  assert.throws(() => C.validate({ ...C.empty(), homework: [] }), /invalid-package/); assert.throws(() => C.validate({ ...C.empty(), grades: {} }), /invalid-package/);
});
test('old "deleted" entries are forgotten, recent ones and deleted notes are not', () => {
  const old = Date.now() - 200 * 86400000, a = { ...C.empty(), homework: { x: rec(null, old), y: rec(null) } }; a.notes.n = rec(null, old);
  const m = C.merge(a, C.empty()).doc; assert.deepEqual(Object.keys(m.homework), ['y']); assert.ok(m.notes.n);
});
