// Homework, "requested" absences, final grade forecast and calendar export in the real extension (demo account).
// SHOTS=<folder> also saves screenshots.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url)), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'erix-extras-'));
const context = await chromium.launchPersistentContext(profile, { executablePath: process.env.BROWSER_EXECUTABLE, headless: true, acceptDownloads: true, viewport: { width: 420, height: 900 }, ignoreDefaultArgs: ['--disable-extensions'], args: ['--enable-unsafe-extension-debugging'] });
const shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null);
try {
  const cdp = await context.browser().newBrowserCDPSession(), { id } = await cdp.send('Extensions.loadUnpacked', { path: path.join(root, 'chrome addon') });
  const worker = context.serviceWorkers().find((w) => w.url().includes(id)) || await context.waitForEvent('serviceworker');
  for (let i = 0; i < 50 && !(await worker.evaluate(() => typeof chrome !== 'undefined' && !!chrome.storage)); i++) await new Promise((r) => setTimeout(r, 100));
  await worker.evaluate(() => { globalThis.fetch = async () => new Response('{"username":"anonymous"}'); return chrome.storage.local.set({ privacyOk: true }); });
  const errors = [], p = await context.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`chrome-extension://${id}/popup.html`); await p.getByRole('button', { name: 'Demokonto testen', exact: true }).click(); await p.getByRole('button', { name: 'Demo beenden', exact: true }).waitFor();
  const stored = (k) => worker.evaluate((k) => chrome.storage.local.get(k).then((o) => o[k]), k), tab = (t) => p.locator(`#tabs [data-tab=${t}]`).click();
  // a fresh, open absence (the demo's own may be past its deadline)
  // The demo account writes its data again on every start, so it goes into the demo data itself.
  await worker.evaluate(async () => {
    const make = WissDemo.data, s = new Date(Date.now() - 2 * 864e5).toISOString();
    WissDemo.data = () => { const d = make(); d.absences = [{ ...d.absences[0], lesson: 'open-1', status: 'absent_unexcused', start: s, end: s }, ...d.absences.filter((a) => a.status === 'absent_excused')]; return d; };
    await chrome.storage.local.set({ absences: WissDemo.data().absences });
  });

  // requested
  await tab('absences'); const chip = p.locator('[data-act=abs-request]').first(); await chip.waitFor(); assert.equal((await p.locator('#absCount').innerText()).trim(), '1'); await shot(p, 'abs-1');
  await chip.click(); assert.equal((await p.locator('#absCount').innerText()).trim(), ''); assert.equal(await p.locator('.section-title', { hasText: 'Beantragt' }).count(), 1); assert.equal(await p.locator('#sheetWrap').isVisible(), false); await shot(p, 'abs-2');
  await p.waitForTimeout(200); assert.ok((await stored('absRequested'))['open-1']); await p.reload(); await tab('absences'); await p.locator('[data-act=abs-request][aria-pressed=true]').waitFor({ timeout: 5000 });
  await p.locator('[data-act=abs-request]').click(); await p.waitForTimeout(200); assert.deepEqual(await stored('absRequested'), {});

  // homework
  await tab('week'); await p.locator('#tabs [data-tab=week].on, #tabs [data-tab=week][aria-selected=true]').first().waitFor(); await p.evaluate(() => { const l = D.lessons.find((x) => new Date(x.start) > Date.now()); openSheet(l.id); });
  await p.fill('#hwText', 'Kapitel 3 <b>lesen</b>'); await p.locator('#hwText').scrollIntoViewIfNeeded(); await shot(p, 'hw-1'); await p.press('#hwText', 'Enter'); assert.equal(await p.locator('#sheet .hwrow').count(), 1); assert.equal(await p.locator('#sheet .hwrow b b').count(), 0);
  await p.locator('[data-act=close]').click(); assert.equal(await p.locator('#view .hwrow').count(), 1); await shot(p, 'hw-2');
  await p.locator('#view .hwcheck').click(); await p.waitForTimeout(200); assert.equal(await p.locator('#view .hwrow').count(), 0); assert.ok(Object.values(await stored('homework'))[0].done);

  // forecast
  await tab('grades'); await p.locator('.qv summary').click(); await p.fill('#qvUk', '5.4'); await p.press('#qvUk', 'Tab'); await p.waitForTimeout(250); assert.equal(await p.inputValue('#qvUk'), '5.5'); assert.equal(await p.locator('.qv').getAttribute('open'), ''); await shot(p, 'qv-1');
  await p.fill('#qvIpa', '5'); await p.press('#qvIpa', 'Tab'); await p.waitForTimeout(250); assert.match(await p.locator('.qv').innerText(), /Mit deiner IPA[\s\S]*bestanden/); assert.deepEqual(await stored('qvInput'), { uk: 5.5, ipa: 5 });

  // calendar + settings, English
  await p.locator('#btnSettings').click(); await shot(p, 'set-1'); const dl = p.waitForEvent('download'); await p.locator('[data-act=ics-all]').click(); const f = await dl; assert.equal(f.suggestedFilename(), 'erix-stundenplan.ics');
  assert.match(fs.readFileSync(await f.path(), 'utf8'), /^BEGIN:VCALENDAR[\s\S]+END:VCALENDAR\r\n$/);
  await p.locator('[data-act=pref][data-k=notifyExamDays][data-v="7"]').click(); await p.waitForTimeout(200); assert.equal((await stored('prefs')).notifyExamDays, 7);
  await worker.evaluate(async () => { const { prefs } = await chrome.storage.local.get('prefs'); await chrome.storage.local.set({ prefs: { ...prefs, lang: 'en' } }); }); await p.reload(); await tab('grades'); await p.locator('.qv summary').click(); const en = await p.locator('.qv').innerText(); assert.ok(!/Prognose|Allgemeinbildung|Schulmodule|Überbetrieblich/.test(en.replace(/Informatiker\/in/g, '')), en); await shot(p, 'qv-en');
  assert.deepEqual(errors, []); console.log('PASS: requested absences, homework, final grade forecast, calendar file, settings, English.');
} finally { await context.close(); fs.rmSync(profile, { recursive: true, force: true }); }
