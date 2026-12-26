// Loaded only by the background context (and once in each mobile app page).
(() => {
  'use strict';
  let timer;
  const permission = async (server) => {
    const ok = await browser.permissions.contains({ origins: [server + '/*'] });
    if (!ok) return false;
    if (typeof browser !== 'undefined' && browser.runtime?.getManifest().browser_specific_settings?.gecko?.data_collection_permissions?.optional)
      return browser.permissions.contains({ data_collection: ['personalCommunications'] });
    return true;
  };
  const engine = WissSyncEngine.create({
    storage: browser.storage.local,
    vault: globalThis.__wissSyncVault,
    permission,
    onApprenticeship: (degree) => browser.runtime.sendMessage({ type: 'mbkLoad', id: degree.id, extraNums: [] }).catch(() => {}),
    schedule: (delay) => {
      clearTimeout(timer);
      // Alarms survive MV3 worker suspension; the short timer just avoids a needless delay when awake.
      browser.alarms?.create('device-sync-retry', { delayInMinutes: Math.max(0.5, delay / 60000) });
      timer = setTimeout(() => run(), delay);
    }
  });
  // background.js changes synced data too (a "requested" mark that has done its job)
  globalThis.WissDeviceWrite = (patch) => engine.write(patch);
  const run = async () => {
    try {
      if ((await browser.storage.local.get('demoMode')).demoMode) return;
      await engine.sync();
      const { deviceSync } = await browser.storage.local.get('deviceSync');
      if (!deviceSync?.enabled || deviceSync.status === 'synced') browser.alarms?.clear?.('device-sync-retry');
    } catch {}
  };
  let demoWrites = Promise.resolve();   // demo-mode writes, one after the other
  const trusted = (sender) => {
    if (sender.id && sender.id !== browser.runtime.id) return false;
    if (!sender.tab) return true;
    const base = browser.runtime.getURL('popup.html');
    return !!sender.url && (sender.url === base || sender.url.startsWith(base + '?') || sender.url.startsWith(base + '#'));
  };
  browser.runtime.onMessage.addListener((msg, sender, respond) => {
    if (!msg || !['deviceSyncWrite', 'deviceSyncConnect', 'deviceSyncNow', 'deviceSyncDisconnect', 'deviceSyncDelete', 'deviceSyncRecovery', 'deviceSyncReset', 'deviceSyncPairOffer', 'deviceSyncPairJoin'].includes(msg.type)) return;
    if (!trusted(sender)) { respond({ error: 'permission-denied' }); return false; }
    const task = async () => {
      if ((await browser.storage.local.get('demoMode')).demoMode) {
        if (msg.type === 'deviceSyncWrite') {
          // same merge as engine.write: prefs and the note maps are patches, not replacements
          const writeDemo = demoWrites.then(async () => {
            const patch = { ...(msg.patch || {}) }, maps = ['prefs', ...WissSyncCore.MAPS].filter((k) => patch[k]);
            const cur = maps.length ? await browser.storage.local.get(maps) : {};
            for (const k of maps) {
              const m = { ...(cur[k] || {}), ...patch[k] };
              if (k !== 'prefs') for (const [n, v] of Object.entries(patch[k])) if (v == null) delete m[n];
              patch[k] = m;
            }
            await browser.storage.local.set(patch);
          });
          demoWrites = writeDemo.catch(() => {}); await writeDemo; return;
        }
        if (msg.type !== 'deviceSyncReset') throw new Error('demo-mode');
      }
      if (msg.type === 'deviceSyncWrite') return engine.write(msg.patch || {});
      if (msg.type === 'deviceSyncConnect') return engine.connect({ server: msg.server, code: msg.code });
      if (msg.type === 'deviceSyncNow') return engine.sync();
      if (msg.type === 'deviceSyncRecovery') return { recovery: await engine.recover() };
      if (msg.type === 'deviceSyncPairOffer') return engine.pairOffer();
      if (msg.type === 'deviceSyncPairJoin') return engine.pairJoin({ server: msg.server, code: msg.code });
      if (msg.type === 'deviceSyncReset') {
        await engine.disconnect(); await browser.storage.local.clear();
        // apps: also sign out of the extranet, or the app would sign in again right away
        if (globalThis.__wissApp && globalThis.__wissApp.signOut) await globalThis.__wissApp.signOut();
        return;
      }
      await engine.disconnect({ erase: msg.type === 'deviceSyncDelete' });
    };
    task().then((result) => respond({ ok: true, ...result }), (e) => respond({ error: e.message || 'server-unavailable' }));
    return true;
  });
  // The popup closes while the browser asks for the sync permission. Finish what was pressed.
  const session = browser.storage.session;
  if (session && browser.permissions?.onAdded) browser.permissions.onAdded.addListener(() => setTimeout(async () => {
    if ((await browser.storage.local.get('demoMode')).demoMode) return;
    const { syncIntent: it } = await session.get('syncIntent');
    if (!it || Date.now() - it.at > 5 * 60000) return;   // the popup is still open and does it itself
    await session.remove('syncIntent');
    try {
      if (it.act === 'pair') await engine.pairJoin({ server: it.server, code: it.code });
      else await engine.connect(it.act === 'join' ? { code: it.code } : { server: it.server });
      await session.set({ syncDone: { showRecovery: it.act === 'enable', at: Date.now() } });
    } catch (e) { await session.set({ syncDone: { error: e.message || 'server-unavailable', at: Date.now() } }); }
  }, 1500));
  const start = async () => {
    const { deviceSync } = await browser.storage.local.get('deviceSync');
    if (!deviceSync?.enabled) return;
    browser.alarms?.create('device-sync-poll', { periodInMinutes: 15 });
    run();
  };
  browser.alarms?.onAlarm?.addListener((a) => { if (a.name.startsWith('device-sync-')) run(); });
  browser.runtime.onStartup.addListener(start);
  browser.runtime.onInstalled.addListener(start);
  browser.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local' || !ch.deviceSync) return;
    if (ch.deviceSync.newValue?.enabled) browser.alarms?.create('device-sync-poll', { periodInMinutes: 15 });
    else { clearTimeout(timer); browser.alarms?.clear?.('device-sync-poll'); browser.alarms?.clear?.('device-sync-retry'); }
  });
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
  // Restrict extension storage (including the key) to extension pages/background, not content scripts.
  browser.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
  start().catch(() => {});
})();
