// Homework, "requested" absences, final grade forecast and calendar export.
// Uses the globals of popup.js / settings.js (S, D, P, tr, esc, persist, render, …).
// Homework and the "requested" marks are part of the optional device sync, everything else stays on this device.

// ---------- absences: "requested" (you sent the excuse, it isn't confirmed yet) ----------
const isRequested = (a) => !!(a && (S.absRequested || {})[a.lesson]);
const absToDo = (a) => needsAction(a) && deadline(a).open && !isRequested(a);
function requestChip(a) {
  if (!needsAction(a) || !deadline(a).open) return '';
  const on = isRequested(a);
  return `<button class="chip reqchip ${on ? 'on' : ''}" data-act="abs-request" data-lesson="${esc(a.lesson)}" aria-pressed="${on}">${on ? '✓ ' : ''}${tr('Beantragt')}</button>`;
}

// ---------- homework ----------
// stored as { [id]: { event, label, text, due: 'YYYY-MM-DD', done: ms | null } }
const homeworkList = () => Object.entries(S.homework || {}).map(([id, t]) => ({ id, ...t }));
// only what changed, null deletes
function saveHomework(patch) {
  for (const t of homeworkList()) if (t.done && Date.now() - t.done > 14 * 86400000 && !(t.id in patch)) patch[t.id] = null;   // done two weeks ago
  S.homework = { ...(S.homework || {}), ...patch };
  for (const k of Object.keys(patch)) if (patch[k] == null) delete S.homework[k];
  return persist({ homework: patch });
}
function nextModuleDay(l) {
  const days = D.mods.get(l._ev)?.days || [];
  return days.find((d) => d > l._day && d >= todayKey()) || keyAdd(l._day > todayKey() ? l._day : todayKey(), 7);
}
function homeworkRow(t, withModule) {
  const late = !t.done && t.due < todayKey();
  return `<div class="hwrow ${t.done ? 'done' : ''}"><button class="hwcheck" data-act="hw-toggle" data-id="${esc(t.id)}" role="checkbox" aria-checked="${!!t.done}" aria-label="${esc(tr('Erledigt'))}">${t.done ? '✓' : ''}</button>
    <span class="hwt"><b data-raw>${esc(t.text)}</b><small><span class="${late ? 'gval bad' : ''}">${esc(late ? tr('überfällig seit {D}', { D: fmtShort(t.due) }) : tr('bis {D}', { D: fmtDay(t.due) }))}</span>${withModule ? ` · <span>${esc(splitLabel(t.label).name)}</span>` : ''}</small></span>
    <button class="icon xs" data-act="hw-delete" data-id="${esc(t.id)}" aria-label="${esc(tr('Löschen'))}" title="${esc(tr('Löschen'))}">${ICON.x}</button></div>`;
}
const byDue = (a, b) => (!!a.done - !!b.done) || a.due.localeCompare(b.due);
// week view, this week and (at the weekend the app opens there) the next: only when there is something to do
function renderHomework() {
  if (weekOffset !== 0 && weekOffset !== 1) return '';
  const list = homeworkList().filter((t) => !t.done || Date.now() - t.done < 86400000).sort(byDue);
  const open = list.filter((t) => !t.done).length;
  if (!open) return '';
  return `<div class="section-title">${tr('Aufgaben')} <small>${tr('{N} offen', { N: open })}</small></div><div class="card hwcard">${list.map((t) => homeworkRow(t, true)).join('')}</div>`;
}
// lesson sheet
function sheetHomework(l) {
  const list = homeworkList().filter((t) => t.event === l._ev).sort(byDue);
  return `<h4>${tr('Aufgaben')}</h4>${list.length ? `<div class="hwlist">${list.map((t) => homeworkRow(t)).join('')}</div>` : ''}
    <div class="hwadd"><input id="hwText" type="text" maxlength="300" placeholder="${esc(tr('Neue Aufgabe'))}" aria-label="${esc(tr('Neue Aufgabe'))}">
      <input id="hwDue" type="date" value="${nextModuleDay(l)}" aria-label="${esc(tr('Fällig am'))}"><button class="btn" data-act="hw-add">${tr('Hinzufügen')}</button></div>`;
}
function addHomework() {
  const box = $('hwText'), text = box?.value.trim(), l = D.lessons.find((x) => x.id === $('sheet').dataset.sheetLid);
  if (!text || !l) { box?.focus(); return; }
  const due = /^\d{4}-\d\d-\d\d$/.test($('hwDue').value) ? $('hwDue').value : nextModuleDay(l);
  saveHomework({ [Date.now().toString(36) + Math.random().toString(36).slice(2, 6)]: { event: String(l._ev).slice(0, 300), label: String(l.label).slice(0, 300), text: text.slice(0, 300), due, done: null } });
  openSheet(l.id);
}

// ---------- what the reminders need to know about exams ----------
// The dates are worked out here (estimates, your corrections); background.js only gets the result.
function saveExamPlan() {
  if (!hasChrome || S.demoMode) return;
  const tk = todayKey();
  const plan = D.examList.filter((x) => x.day >= tk && x.module && daysBetween(tk, x.day) <= 60).slice(0, 40)
    .map((x) => ({ id: String(x.lesson.id), x: x.label, s: x.lesson.start, l: x.module.label, r: (x.lesson.room || '').split(',')[0].trim(), e: !!x.est }));
  if (JSON.stringify(plan) !== JSON.stringify(S.examPlan || [])) { S.examPlan = plan; persist({ examPlan: plan }); }
}

// ---------- final grade forecast ----------
// Informatiker/in EFZ, ordinance of 2020 (since 2021). Source: "Ausführungsbestimmungen zum Qualifikationsverfahren"
// by ICT-Berufsbildung Schweiz, chapter 3: practical work (IPA) 40 %, general education 20 %, computing skills 30 %
// (80 % school modules + 20 % üK, both rounded to half grades), extended basic skills 10 %; result to one decimal.
// IPA and computing skills must each be at least 4. Other apprenticeships have other rules → no forecast.
const round1 = (x) => Math.round((x + 1e-9) * 10) / 10, roundHalf = (x) => Math.round((x + 1e-9) * 2) / 2;
function qvForecast(grades, mods, input = {}) {
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const final = grades.filter((g) => g.grade != null && !/offen/i.test(g.status));
  const pick = (re) => mean(final.filter((g) => re.test(g.label)).map((g) => +g.grade));
  const inPlace = (re) => final.filter((g) => (splitLabel(g.label).num || '').split('-').some((n) => mods[n] && re.test(mods[n].ort))).map((g) => +g.grade);
  const num = (v) => (typeof v === 'number' && v >= 1 && v <= 6 ? v : null);
  const school = inPlace(/Berufsfachschule/i), ukMean = mean(inPlace(/üK/));
  if (!school.length) return null;
  const uk = num(input.uk) ?? (ukMean == null ? null : roundHalf(ukMean));
  const schoolGrade = roundHalf(mean(school)), abu = pick(/Allgemeinbildung/i), basic = pick(/Mathematik|Englisch|Grundkompetenz/i);
  const parts = [
    { k: 'ipa', w: 40, v: num(input.ipa), must: true },
    { k: 'skills', w: 30, v: uk == null ? schoolGrade : round1(0.8 * schoolGrade + 0.2 * uk), must: true },
    { k: 'abu', w: 20, v: abu == null ? null : round1(abu) },
    { k: 'basic', w: 10, v: basic == null ? null : round1(basic) }
  ];
  const has = parts.filter((p) => p.v != null), rest = has.filter((p) => p.k !== 'ipa');
  const sum = (l) => l.reduce((a, p) => a + p.w * p.v, 0), weight = (l) => l.reduce((a, p) => a + p.w, 0);
  // the IPA grade that is just enough for a final grade of T (which is rounded to one decimal)
  const needIpa = (T) => {
    const n = Math.max(4, Math.ceil((((T - 0.05) * (weight(rest) + 40) - sum(rest)) / 40) * 10 - 1e-6) / 10);
    return n > 6 ? null : n;
  };
  return { parts, uk, schoolGrade, modules: school.length, before: round1(sum(rest) / weight(rest)),
    total: parts[0].v == null ? null : round1(sum(has) / weight(has)), needIpa, missing: parts.filter((p) => p.v == null && p.k !== 'ipa').map((p) => p.k), noUk: uk == null };
}
const qvApplies = () => {
  if (S.demoMode) return true;   // the demo data is an Informatiker/in
  const name = S.abschluss ? S.abschluss.name : (detectAbschluss() || {}).name;
  return /^Informatiker/i.test(name || '') && !/2014/.test(name);
};
let qvOpen = false;
function renderForecast() {
  if (!qvApplies()) return '';
  const f = qvForecast(S.grades || [], MODS, S.qvInput || {});
  if (!f) return '';
  const names = { ipa: tr('Praktische Arbeit (IPA)'), skills: tr('Informatikkompetenzen'), abu: tr('Allgemeinbildung'), basic: tr('Mathematik und Englisch') };
  const tgt = P('targetGrade'), need = f.needIpa(tgt), low = f.parts.find((p) => p.must && p.v != null && p.v < 4);
  const field = (id, v, label) => `<input class="qvin" id="${id}" type="number" inputmode="decimal" min="1" max="6" step="0.1" value="${v ?? ''}" placeholder="–" aria-label="${esc(label)}">`;
  const row = (label, w, val) => `<div class="qvrow"><span>${esc(label)}</span><small>${w}</small>${val}</div>`;
  const main = f.total != null ? f.total : f.before;
  const line = low ? `<b class="gval bad">${tr('{X} muss mindestens eine 4 sein.', { X: names[low.k] })}</b>`
    : f.total != null ? (f.total >= 4 ? tr('Damit hättest du bestanden.') : `<b class="gval bad">${tr('Das reicht noch nicht.')}</b>`)
      : need == null ? tr('Eine {T} geht nicht mehr.', { T: fmtG(tgt) }) : tr('Für eine {T} brauchst du in der IPA eine {N}.', { T: `<b>${fmtG(tgt)}</b>`, N: `<b>${fmtG(need)}</b>` });
  return `<div class="section-title">${tr('Abschlussnote')} <small>${tr('Prognose')}</small></div>
    <details class="card qv" ${qvOpen ? 'open' : ''}><summary data-act="qv-fold"><span class="qvbig gval ${gradeCls(main)}">${fmtG(main)}</span><span class="qvt"><b>${f.total != null ? tr('Mit deiner IPA') : tr('Vor der IPA')}</b><small>${line}</small></span></summary>
      ${row(names.skills, '30 %', `<b class="gval ${gradeCls(f.parts[1].v)}">${fmtG(f.parts[1].v)}</b>`)}
      ${row('· ' + tr('Schulmodule ({N})', { N: f.modules }), '80 %', `<b>${fmtG(f.schoolGrade)}</b>`)}
      ${row('· ' + tr('Überbetriebliche Kurse'), '20 %', field('qvUk', f.uk, tr('Überbetriebliche Kurse')))}
      ${['abu', 'basic'].map((k) => { const p = f.parts.find((x) => x.k === k); return row(names[k], p.w + ' %', `<b class="gval ${gradeCls(p.v)}">${p.v == null ? '–' : fmtG(p.v)}</b>`); }).join('')}
      ${row(names.ipa, '40 %', field('qvIpa', f.parts[0].v, names.ipa))}
      <p class="shint">${[f.missing.length || f.noUk ? tr('Was fehlt, zählt noch nicht mit.') : '', tr('Schätzung nach den Regeln für Informatiker/in EFZ (2021). In der Allgemeinbildung kommen noch Vertiefungsarbeit und Schlussprüfung dazu.')].filter(Boolean).join(' ')}</p></details>`;
}

// ---------- calendar export (.ics) ----------
function buildIcs(kind, now = new Date()) {
  const stamp = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const text = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  // lines may have at most 75 bytes; longer ones continue on the next line after a space
  const fold = (line) => {
    const out = []; let cur = '', size = 0;
    for (const ch of line) {
      const n = new TextEncoder().encode(ch).length;
      if (size + n > 74) { out.push(cur); cur = ' '; size = 1; }
      cur += ch; size += n;
    }
    return [...out, cur].join('\r\n');
  };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Erix Stundenplan//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + (kind === 'exams' ? tr('Prüfungen') : 'Erix Stundenplan')];
  let count = 0;
  const add = (uid, l, title, description) => {
    count++;
    lines.push('BEGIN:VEVENT', `UID:${uid}@erix-stundenplan`, 'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(l.start), 'DTEND:' + stamp(l.end), 'SUMMARY:' + text(title));
    if (l.room) lines.push('LOCATION:' + text(l.room));
    if (description) lines.push('DESCRIPTION:' + text(description));
    lines.push('END:VEVENT');
  };
  for (const l of D.lessons) {
    if (new Date(l.end) < now) continue;
    const { num, name } = splitLabel(l.label), xs = examsOf(l), title = (num ? num + ' ' : '') + name;
    const about = [teacherFor(l), l.comment].filter(Boolean).join('\n');
    if (kind === 'exams') { for (const x of xs) add(`exam-${l.id}-${x.label.replace(/\W/g, '')}`, l, `${x.label}: ${title}${x.est ? ` (${tr('geschätzt')})` : ''}`, about); }
    else add('lesson-' + l.id, l, (xs.length ? xs.map((x) => x.label + (x.est ? '?' : '')).join(', ') + ': ' : '') + title, about);
  }
  lines.push('END:VCALENDAR');
  return { count, ics: lines.map(fold).join('\r\n') + '\r\n' };
}
async function exportCalendar(btn, kind) {
  const { count, ics } = buildIcs(kind), name = `erix-${kind === 'exams' ? 'pruefungen' : 'stundenplan'}.ics`;
  if (!count) { btn.textContent = tr('Nichts zu exportieren'); return; }
  try {
    // Android and desktop app: the native side saves the file and opens it with the calendar
    if (globalThis.__wissApp && globalThis.__wissApp.saveFile) await globalThis.__wissApp.saveFile(name, 'text/calendar', ics);
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    btn.textContent = tr('{N} Termine ✓', { N: count });
  } catch (e) { btn.textContent = tr('Nicht möglich'); }
}

// ---------- events ----------
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act, sheetLid = !$('sheetWrap').hidden ? $('sheet').dataset.sheetLid : null;
  const again = () => (sheetLid ? openSheet(sheetLid) : render());
  if (act === 'abs-request') {
    const id = a.dataset.lesson, m = { ...(S.absRequested || {}) }, at = m[id] ? null : Date.now();
    if (at) m[id] = at; else delete m[id];
    S.absRequested = m; persist({ absRequested: { [id]: at } }); again(); renderStatus();
  }
  else if (act === 'hw-add') addHomework();
  else if (act === 'hw-toggle') { const t = (S.homework || {})[a.dataset.id]; if (t) saveHomework({ [a.dataset.id]: { ...t, done: t.done ? null : Date.now() } }); again(); }
  else if (act === 'hw-delete') { saveHomework({ [a.dataset.id]: null }); again(); }
  else if (act === 'qv-fold') qvOpen = !a.parentElement.open;
  else if (act === 'ics-all' || act === 'ics-exams') exportCalendar(a, act === 'ics-exams' ? 'exams' : 'all');
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'hwText') { ev.preventDefault(); addHomework(); } });
document.addEventListener('change', (ev) => {
  const key = { qvUk: 'uk', qvIpa: 'ipa' }[ev.target.id];
  if (!key) return;
  const v = parseFloat(String(ev.target.value).replace(',', '.')), q = { ...(S.qvInput || {}) };
  if (v >= 1 && v <= 6) q[key] = key === 'uk' ? roundHalf(v) : round1(v); else delete q[key];
  S.qvInput = q; persist({ qvInput: q }); render();
});
