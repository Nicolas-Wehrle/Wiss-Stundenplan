// Shared, platform-independent encrypted sync format. No network or storage side effects.
(() => {
  'use strict';
  const FORMAT = 1, MAX_BYTES = 256 * 1024;
  const PREFS = ['targetGrade', 'gradeStep', 'customTheme'];
  const THEME_KEYS = ['id', 'name', 'author', 'version', 'base', 'mode', 'source'];
  // Groups added after format 1 was released are optional: a package only contains them once they are used.
  // Versions up to 1.14.0 refuse packages with groups they don't know, so they keep syncing until then.
  const LATER = ['homework', 'absRequested'], GROUPS = ['notes', 'examOverrides', 'settings', ...LATER];
  const MAPS = GROUPS.filter((g) => g !== 'settings');        // stored under the same name, one entry per key
  const HOMEWORK_KEYS = ['event', 'label', 'text', 'due', 'done'], KEEP_DELETED_MS = 180 * 86400000;
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const safeKey = (k) => typeof k === 'string' && k.length > 0 && k.length <= 200 && !['__proto__', 'constructor', 'prototype'].includes(k);
  const fail = (code) => { throw new Error(code); };
  function b64(bytes) { let raw = ''; for (const x of bytes) raw += String.fromCharCode(x); return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) {
    if (typeof s !== 'string' || !/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) fail('invalid-code');
    const a = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    if (b64(a) !== s) fail('invalid-code');
    return a;
  }
  const random = (n) => b64(crypto.getRandomValues(new Uint8Array(n)));
  function endpoint(value) {
    let u;
    try { u = new URL(value); } catch { fail('invalid-server'); }
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.pathname !== '/' || u.hostname.length <= 13 || !u.hostname.endsWith('.onrender.com')) fail('invalid-server');
    return u.origin;
  }
  async function derive(master) {
    const bytes = unb64(master); if (bytes.length !== 32) fail('invalid-code');
    const key = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveBits', 'deriveKey']);
    const params = (label) => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('wiss-sync-v1'), info: enc.encode(label) });
    return {
      id: b64(new Uint8Array(await crypto.subtle.deriveBits(params('id'), key, 256))),
      auth: b64(new Uint8Array(await crypto.subtle.deriveBits(params('auth'), key, 256))),
      aes: await crypto.subtle.deriveKey(params('encryption'), key, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    };
  }
  async function checksum(s) { return b64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))).slice(0, 6)); }
  async function recovery(server, master) {
    const body = 'WISS1.' + b64(enc.encode(endpoint(server))) + '.' + master;
    return body + '.' + await checksum(body);
  }
  async function parseRecovery(code) {
    const p = String(code).trim().split('.');
    if (p.length !== 4 || p[0] !== 'WISS1' || p[3] !== await checksum(p.slice(0, 3).join('.'))) fail('invalid-code');
    let rawServer;
    try { rawServer = dec.decode(unb64(p[1])); } catch { fail('invalid-code'); }
    const server = endpoint(rawServer); await derive(p[2]);
    return { server, master: p[2] };
  }
  // ---- short-code device linking ----
  // 8 characters from Crockford's base32 (no I, L, O, U) = 40 bits. The code itself never reaches the
  // server: PBKDF2 turns it into a lookup ID and an AES key, so the server only ever holds ciphertext.
  const PAIR_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', PAIR_ROUNDS = 310000;
  function pairCode() {
    const b = crypto.getRandomValues(new Uint8Array(5)); let bits = 0n;
    for (const x of b) bits = (bits << 8n) | BigInt(x);
    let s = ''; for (let i = 0; i < 8; i++) { s = PAIR_ALPHABET[Number(bits & 31n)] + s; bits >>= 5n; }
    return s.slice(0, 4) + '-' + s.slice(4);
  }
  function normalizePair(code) {
    const s = String(code || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    if (!/^[0-9A-HJKMNP-TV-Z]{8}$/.test(s)) fail('invalid-code');
    return s;
  }
  const isPairCode = (code) => { try { normalizePair(code); return true; } catch { return false; } };
  async function pairKeys(code) {
    const base = await crypto.subtle.importKey('raw', enc.encode('WISS-PAIR:' + normalizePair(code)), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('wiss-pair-v1'), iterations: PAIR_ROUNDS }, base, 512));
    return { id: b64(bits.slice(0, 32)), key: await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  }
  async function pairSeal(code, server, master) {
    const k = await pairKeys(code), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('wiss-pair:' + k.id) }, k.key, enc.encode(JSON.stringify({ s: endpoint(server), m: master })));
    return { pair: k.id, blob: { format: FORMAT, iv: b64(iv), data: b64(new Uint8Array(data)) } };
  }
  async function pairOpen(code, blob) {
    const k = await pairKeys(code);
    if (!plain(blob) || blob.format !== FORMAT || typeof blob.iv !== 'string' || typeof blob.data !== 'string') fail('invalid-package');
    let v;
    try { v = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv), additionalData: enc.encode('wiss-pair:' + k.id) }, k.key, unb64(blob.data)))); }
    catch { fail('invalid-code'); }
    if (!plain(v)) fail('invalid-package');
    const server = endpoint(v.s); await derive(v.m);
    return { server, master: v.m };
  }
  const empty = () => ({ format: FORMAT, notes: {}, examOverrides: {}, settings: {} });
  function validValue(group, key, v) {
    if (group === 'notes') return typeof v === 'string';
    if (group === 'examOverrides') return Array.isArray(v) && v.length <= 30 && v.every((x) => typeof x === 'string' && x.length <= 150);
    if (group === 'homework') return plain(v) && Object.keys(v).every((k) => HOMEWORK_KEYS.includes(k)) &&
      ['event', 'label', 'text'].every((k) => typeof v[k] === 'string' && v[k].length <= 300) && v.text.length > 0 &&
      typeof v.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.due) && (v.done === null || (Number.isSafeInteger(v.done) && v.done > 0));
    if (group === 'absRequested') return Number.isSafeInteger(v) && v > 0;
    if (key === 'targetGrade') return [4, 4.5, 5, 5.5, 6].includes(v);
    if (key === 'gradeStep') return [0, 0.1, 0.5].includes(v);
    if (key === 'zpRule') return ['every3', 'once3', 'none'].includes(v);
    if (key === 'customTheme') return plain(v) && Object.keys(v).every((k) => THEME_KEYS.includes(k)) && typeof v.id === 'string' && /^[a-z0-9]{1,16}$/.test(v.id) &&
      typeof v.name === 'string' && v.name.length <= 60 && ['author', 'version', 'base', 'mode'].every((k) => v[k] === undefined || (typeof v[k] === 'string' && v[k].length <= 60)) &&
      (v.source === undefined || (typeof v.source === 'string' && v.source.length <= 61440));
    if (key === 'abschluss') return plain(v) && Object.keys(v).every((k) => ['id', 'name'].includes(k)) && typeof v.id === 'string' && v.id.length <= 100 && typeof v.name === 'string' && v.name.length <= 200;
    return false;
  }
  function validate(doc, checkSize = true) {
    if (!plain(doc) || doc.format !== FORMAT || Object.keys(doc).some((k) => !['format', ...GROUPS].includes(k))) fail('invalid-package');
    for (const g of GROUPS) {
      if (LATER.includes(g) && !own(doc, g)) continue;
      if (!plain(doc[g]) || Object.keys(doc[g]).length > 10000) fail('invalid-package');
      for (const [k, r] of Object.entries(doc[g])) {
        if (g === 'settings' && ![...PREFS, 'zpRule', 'abschluss'].includes(k)) fail('invalid-package');
        if (!safeKey(k) || !plain(r) || Object.keys(r).some((x) => !['at', 'device', 'deleted', 'value'].includes(x)) ||
            !Number.isSafeInteger(r.at) || r.at < 0 || r.at > Date.now() + 86400000 ||
            typeof r.device !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(r.device) || typeof r.deleted !== 'boolean' ||
            (r.deleted ? own(r, 'value') : !validValue(g, k, r.value))) fail('invalid-package');
      }
    }
    if (checkSize && enc.encode(JSON.stringify(doc)).length > Math.floor((MAX_BYTES - 1024) * 3 / 4)) fail('package-too-large');
    return doc;
  }
  const canonical = (value) => JSON.stringify(value, (_, v) => plain(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
  const equal = (a, b) => canonical(a) === canonical(b);
  const lexical = (a, b) => a === b ? 0 : a < b ? -1 : 1;
  function compare(a, b) { return a.at - b.at || lexical(a.device, b.device) || lexical(canonical(a), canonical(b)); }
  function merge(a, b) {
    validate(a, false); validate(b, false);
    const out = empty(), conflicts = [];
    for (const g of GROUPS) for (const k of new Set([...Object.keys(a[g] || {}), ...Object.keys(b[g] || {})])) {
      const x = a[g]?.[k], y = b[g]?.[k];
      const winner = !x ? y : !y ? x : compare(x, y) >= 0 ? x : y;
      // homework and marks come and go all year: forget their "deleted" entries after half a year
      if (LATER.includes(g) && winner.deleted && winner.at < Date.now() - KEEP_DELETED_MS) continue;
      (out[g] ||= {})[k] = structuredClone(winner);
      if (g === 'notes' && x && y && !equal(x, y) && !x.deleted && !y.deleted && x.value !== y.value)
        conflicts.push({ key: k, ...structuredClone(winner === x ? y : x) });
    }
    validate(out, false); return { doc: out, conflicts };
  }
  function snapshot(s) {
    const doc = empty();
    for (const g of MAPS) for (const [k, v] of Object.entries(s[g] || {}))
      if (safeKey(k) && validValue(g, k, v)) (doc[g] ||= {})[k] = { at: 0, device: 'legacy', deleted: false, value: structuredClone(v) };
    const values = { ...Object.fromEntries(PREFS.filter((k) => own(s.prefs || {}, k)).map((k) => [k, s.prefs[k]])), zpRule: s.zpRule, abschluss: s.abschluss && { id: s.abschluss.id, name: s.abschluss.name } };
    for (const [k, v] of Object.entries(values)) if (validValue('settings', k, v)) doc.settings[k] = { at: 0, device: 'legacy', deleted: false, value: structuredClone(v) };
    return validate(doc, false);
  }
  function materialize(doc, current) {
    validate(doc, false);
    const out = { ...Object.fromEntries(MAPS.map((g) => [g, {}])), prefs: { ...(current.prefs || {}) } };
    for (const g of MAPS) for (const [k, r] of Object.entries(doc[g] || {})) if (!r.deleted) out[g][k] = structuredClone(r.value);
    for (const [k, r] of Object.entries(doc.settings)) {
      if (PREFS.includes(k)) { if (r.deleted) delete out.prefs[k]; else out.prefs[k] = r.value; }
      else out[k] = r.deleted ? null : structuredClone(r.value);
    }
    return out;
  }
  async function encrypt(doc, keys) {
    validate(doc); const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('wiss-sync:1:' + keys.id) }, keys.aes, enc.encode(canonical(doc)));
    return { format: FORMAT, iv: b64(iv), data: b64(new Uint8Array(data)) };
  }
  async function decrypt(blob, keys) {
    if (!plain(blob) || blob.format !== FORMAT || typeof blob.iv !== 'string' || typeof blob.data !== 'string' || blob.data.length > MAX_BYTES * 2) fail('invalid-package');
    let iv;
    try { iv = unb64(blob.iv); } catch { fail('invalid-package'); }
    if (iv.length !== 12) fail('invalid-package');
    try {
      const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('wiss-sync:1:' + keys.id) }, keys.aes, unb64(blob.data));
      return validate(JSON.parse(dec.decode(data)));
    } catch (e) { if (e.message === 'package-too-large') throw e; fail('cannot-decrypt'); }
  }
  globalThis.WissSyncCore = { FORMAT, MAX_BYTES, PREFS, GROUPS, MAPS, b64, unb64, random, endpoint, derive, recovery, parseRecovery, pairCode, normalizePair, isPairCode, pairKeys, pairSeal, pairOpen, empty, validate, equal, merge, snapshot, materialize, encrypt, decrypt, validValue, safeKey };
})();
