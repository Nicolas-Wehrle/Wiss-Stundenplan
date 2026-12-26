// Shutting the sync server down must save open uploads first and still answer them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, shutdown } from '../../sync-server/server.mjs';
test('an upload that waits for the commit is saved and answered on shutdown', { timeout: 8000 }, async () => {
  let commit, arrived;
  const saved = new Promise((r) => { commit = r; }), waiting = new Promise((r) => { arrived = r; });
  const server = createServer({ mutate: () => { arrived(); return saved; }, close: async () => commit(null) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const id = 'a'.repeat(43);
  const answer = fetch(`http://127.0.0.1:${server.address().port}/v1/accounts/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + id } });
  await waiting;
  const t = Date.now(); await shutdown(server, { close: async () => commit(null) }, 3000);
  assert.equal((await answer).status, 204);
  assert.ok(Date.now() - t < 2900, 'does not wait for the time limit');
});
