import { api } from './api.js';
import {
  ICON, esc, $, $$, fmtDay, fmtDate, fmtTimestamp, fmtSize, todayISO, parseISO, toISO, MONTHS,
  toast, dialog, confirmDialog, errorText, randomId
} from './util.js';

const app = $('#app');
const TABS = [
  ['termine', 'Termine', 'calendar', 'Unterrichtstermine anlegen – nur diese Daten können die Lehrkräfte im Klassenbuch auswählen.'],
  ['klassen', 'Klassen', 'users', 'Klassen anlegen, umbenennen und in die gewünschte Reihenfolge bringen.'],
  ['lehrer', 'Lehrkräfte', 'user', 'Diese Namen erscheinen im Klassenbuch-Eintrag in der Auswahl „Lehrkraft“.'],
  ['stvp', 'Stoffverteilungspläne', 'file', 'Pro Klasse ein PDF (max. 20 MB) hinterlegen. Eine neue Datei ersetzt die alte sofort.'],
  ['link', 'Lehrer-Link', 'link', 'Über diesen Link öffnen die Lehrkräfte das Klassenbuch – ohne eigenes Konto.']
];
let user = null;

start();

async function start() {
  try { user = await api.adminCurrent(); } catch { user = null; }
  user ? shell() : login();
}

const demoBanner = () => (api.mode === 'demo'
  ? '<div class="demo-banner">Demo-Modus – beliebige Anmeldedaten funktionieren, Daten bleiben in diesem Browser. Firebase in <code>js/config.js</code> eintragen.</div>' : '');
const topbar = (right = '') => `${demoBanner()}<header class="topbar"><div class="topbar-inner">
    <a class="brand" href="admin.html"><span class="brand-mark">${ICON.book}</span>
      <span class="brand-text"><strong>Klassenbuch</strong><small>Verwaltung</small></span></a>
    <span class="spacer"></span>${right}</div></header>`;

// ---------------------------------------------------------------- Login
function login(err) {
  app.innerHTML = `${topbar()}
    <div class="login-wrap"><form class="card login-card" id="login">
      <h1>Anmelden</h1>
      <p>Bitte melden Sie sich mit Ihrem Admin-Konto an.</p>
      ${err ? `<div class="error-box">${esc(err)}</div>` : ''}
      <label class="field"><span class="field-label">E-Mail</span><input type="email" name="email" autocomplete="username" required></label>
      <label class="field"><span class="field-label">Passwort</span><input type="password" name="password" autocomplete="current-password" ${api.mode === 'demo' ? '' : 'required'}></label>
      <button class="btn btn-primary" style="width:100%;margin-top:6px">Anmelden</button>
    </form></div>`;
  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    $('button', e.target).disabled = true;
    try { user = await api.adminSignIn(f.email.trim(), f.password); shell(); } catch (er) { login(errorText(er)); }
  });
}

// ---------------------------------------------------------------- Rahmen mit Navigation
function shell() {
  app.innerHTML = `${topbar(`
      <span class="user">${esc(user?.email || '')}</span>
      <a class="btn btn-ghost-light btn-sm" href="index.html" target="_blank" rel="noopener">${ICON.book}<span>Klassenbuch</span></a>
      <button class="btn btn-ghost-light btn-sm" id="logout" aria-label="Abmelden">${ICON.logout}<span>Abmelden</span></button>`)}
    <div class="layout">
      <aside class="sidebar admin-side" id="sidebar">
        <div class="side-head"><h2>Verwaltung</h2></div>
        <nav class="admin-nav" role="tablist">${TABS.map(([id, label, icon]) =>
          `<button role="tab" data-tab="${id}">${ICON[icon]}<span>${label}</span></button>`).join('')}</nav>
      </aside>
      <main class="content" id="panel-wrap"></main>
    </div>`;
  $('#logout').addEventListener('click', async () => { await api.signOut(); user = null; login(); });
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.tab; }));
  window.addEventListener('hashchange', showTab);
  showTab();
}

function showTab() {
  const [id, label, , desc] = TABS.find(([t]) => t === location.hash.slice(1)) || TABS[0];
  $$('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
  $(`[data-tab="${id}"]`).scrollIntoView({ inline: 'nearest', block: 'nearest' });
  $('#panel-wrap').innerHTML = `<div class="page-head"><div class="page-head-row"><div class="page-title">
      <p class="eyebrow">Verwaltung</p><h1>${esc(label)}</h1></div></div>
      <p class="muted" style="margin:6px 0 0">${esc(desc)}</p></div>
    <div id="panel"><div class="loading"><div class="spinner"></div></div></div>`;
  const panel = $('#panel');
  ({ termine: tabDates, klassen: tabClasses, lehrer: tabTeachers, stvp: tabPlans, link: tabLink })[id](panel)
    .catch((e) => { console.error(e); panel.innerHTML = `<div class="error-box">${esc(errorText(e))}</div>`; });
}

const run = async (fn, okMsg) => {
  try { await fn(); if (okMsg) toast(okMsg); return true; } catch (e) { console.error(e); toast(errorText(e), 'err'); return false; }
};

// ---------------------------------------------------------------- Klassen
async function tabClasses(panel) {
  const classes = await api.listClasses();
  panel.innerHTML = `<div class="grid-2">
    <div class="card"><h3>Neue Klasse</h3>
      <form class="row" id="add"><input class="grow" type="text" name="name" placeholder="z. B. Klasse 1a" required maxlength="60">
      <button class="btn primary">${ICON.plus} Anlegen</button></form></div>
    <div class="card"><h3>Klassen (${classes.length})</h3>
      ${classes.length ? `<ul class="admin-list">${classes.map((c, i) => `<li data-id="${esc(c.id)}">
        <span class="lead">${esc(c.name.replace(/^Klasse\s+/i, '').slice(0, 3))}</span>
        <span class="name">${esc(c.name)}</span>
        <button class="icon-btn sm" data-act="up" aria-label="Nach oben" ${i === 0 ? 'disabled' : ''}>${ICON.up}</button>
        <button class="icon-btn sm" data-act="down" aria-label="Nach unten" ${i === classes.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
        <button class="icon-btn sm" data-act="edit" aria-label="Umbenennen">${ICON.edit}</button>
        <button class="icon-btn sm" data-act="del" aria-label="Löschen">${ICON.trash}</button></li>`).join('')}</ul>`
      : '<p class="muted">Noch keine Klassen.</p>'}</div></div>`;

  $('#add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = e.target.name.value.trim();
    if (!name) return;
    if (await run(() => api.saveClass({ name, order: classes.length }), 'Klasse angelegt.')) tabClasses(panel);
  });
  panel.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('li').dataset.id;
    const idx = classes.findIndex((c) => c.id === id);
    const c = classes[idx];
    if (b.dataset.act === 'edit') {
      const r = await dialog({ title: 'Klasse umbenennen', ok: 'Speichern',
        body: `<input type="text" name="name" value="${esc(c.name)}" required maxlength="60">` });
      if (r?.name?.trim() && await run(() => api.saveClass({ id, name: r.name.trim(), order: c.order }), 'Gespeichert.')) tabClasses(panel);
    } else if (b.dataset.act === 'del') {
      if (await confirmDialog('Klasse löschen?', `„${c.name}“ und ihr Stoffverteilungsplan werden gelöscht. Bereits geschriebene Klassenbucheinträge bleiben in der Datenbank erhalten, sind aber nicht mehr sichtbar.`)
        && await run(() => api.deleteClass(id), 'Klasse gelöscht.')) tabClasses(panel);
    } else {
      const j = b.dataset.act === 'up' ? idx - 1 : idx + 1;
      [classes[idx], classes[j]] = [classes[j], classes[idx]];
      if (await run(() => api.saveClassOrder(classes))) tabClasses(panel);
    }
  };
}

// ---------------------------------------------------------------- Lehrkräfte
async function tabTeachers(panel) {
  const teachers = await api.listTeachers();
  panel.innerHTML = `<div class="grid-2">
    <div class="card"><h3>Neue Lehrkraft</h3>
      <form class="row" id="add"><input class="grow" type="text" name="name" placeholder="z. B. Frau Yilmaz" required maxlength="80">
      <button class="btn primary">${ICON.plus} Anlegen</button></form></div>
    <div class="card"><h3>Lehrkräfte (${teachers.length})</h3>
      ${teachers.length ? `<ul class="admin-list">${teachers.map((t) => `<li data-id="${esc(t.id)}">
        <span class="lead">${esc(t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</span>
        <span class="name">${esc(t.name)}</span>
        <button class="icon-btn sm" data-act="edit" aria-label="Umbenennen">${ICON.edit}</button>
        <button class="icon-btn sm" data-act="del" aria-label="Löschen">${ICON.trash}</button></li>`).join('')}</ul>`
      : '<p class="muted">Noch keine Lehrkräfte.</p>'}</div></div>`;

  $('#add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = e.target.name.value.trim();
    if (name && await run(() => api.saveTeacher({ name }), 'Lehrkraft angelegt.')) tabTeachers(panel);
  });
  panel.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const t = teachers.find((x) => x.id === b.closest('li').dataset.id);
    if (b.dataset.act === 'edit') {
      const r = await dialog({ title: 'Lehrkraft umbenennen', ok: 'Speichern',
        body: `<input type="text" name="name" value="${esc(t.name)}" required maxlength="80">` });
      if (r?.name?.trim() && await run(() => api.saveTeacher({ id: t.id, name: r.name.trim() }), 'Gespeichert.')) tabTeachers(panel);
    } else if (await confirmDialog('Lehrkraft löschen?', `„${t.name}“ wird aus der Auswahlliste entfernt. Bestehende Einträge behalten den Namen.`)
      && await run(() => api.deleteTeacher(t.id), 'Lehrkraft gelöscht.')) tabTeachers(panel);
  };
}

// ---------------------------------------------------------------- Termine
async function tabDates(panel) {
  const [dates, classes, entries] = await Promise.all([api.listDates(), api.listClasses(), api.listEntries()]);
  const counts = {};
  entries.forEach((e) => { counts[e.date] = (counts[e.date] || 0) + 1; });
  const className = Object.fromEntries(classes.map((c) => [c.id, c.name]));
  const today = todayISO();
  const showPast = sessionStorage.getItem('kb-showpast') === '1';
  const visible = dates.filter((d) => showPast || d.date >= today);
  const pastCount = dates.length - dates.filter((d) => d.date >= today).length;

  const classChecks = (name) => classes.map((c) =>
    `<label class="chk"><input type="checkbox" name="${name}" value="${esc(c.id)}">${esc(c.name)}</label>`).join('');

  let lastMonth = '';
  const list = visible.map((d) => {
    const dt = parseISO(d.date);
    const month = `${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
    const head = month !== lastMonth ? `</ul><div class="month-title">${month}</div><ul class="admin-list">` : '';
    lastMonth = month;
    const scope = d.classIds?.length ? d.classIds.map((id) => className[id] || '?').join(', ') : 'alle Klassen';
    return `${head}<li class="${d.date < today ? 'past' : ''}" data-date="${d.date}">
      <span class="name">${fmtDay(d.date)}${d.date === today ? ' <span class="pill">heute</span>' : ''}
        <span class="sub">${esc(scope)}${d.note ? ` · ${esc(d.note)}` : ''}</span></span>
      ${counts[d.date] ? `<span class="pill">${counts[d.date]} Eintr.</span>` : ''}
      <button class="icon-btn sm" data-act="del" aria-label="Termin löschen">${ICON.trash}</button></li>`;
  }).join('');

  panel.innerHTML = `<div class="grid-2" style="margin-bottom:20px">
    <div class="card"><h3>Einzelnen Termin anlegen</h3>
      <form id="single">
        <div class="row"><label class="field grow"><span class="field-label">Datum</span><input type="date" name="date" required></label>
        <label class="field grow"><span class="field-label">Notiz (optional)</span><input type="text" name="note" maxlength="80" placeholder="z. B. Projekttag"></label></div>
        ${classes.length ? `<p class="sub-label">Nur für bestimmte Klassen? (leer = alle Klassen)</p><div class="weekdays">${classChecks('cls')}</div>` : ''}
        <div class="actions" style="padding:12px 0 0"><button class="btn primary">${ICON.plus} Termin anlegen</button></div>
      </form></div>
    <div class="card"><h3>Terminserie anlegen</h3>
      <form id="series">
        <div class="row"><label class="field grow"><span class="field-label">Von</span><input type="date" name="from" required></label>
        <label class="field grow"><span class="field-label">Bis</span><input type="date" name="to" required></label></div>
        <p class="sub-label">Wochentage</p>
        <div class="weekdays">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w, i) =>
          `<label class="chk"><input type="checkbox" name="wd" value="${(i + 1) % 7}">${w}</label>`).join('')}</div>
        <label class="field" style="margin-top:14px"><span class="field-label">Ausnahmen (optional, z. B. Ferien – Daten mit Komma)</span>
          <input type="text" name="skip" placeholder="24.12.2026, 31.12.2026"></label>
        ${classes.length ? `<p class="sub-label">Nur für bestimmte Klassen? (leer = alle Klassen)</p><div class="weekdays">${classChecks('cls')}</div>` : ''}
        <div class="actions" style="padding:12px 0 0"><button class="btn primary">Serie anlegen</button></div>
      </form></div></div>
    <div class="card"><h3>Termine (${dates.length})</h3>
      <label class="chk"><input type="checkbox" id="past" ${showPast ? 'checked' : ''}>Vergangene Termine anzeigen (${pastCount})</label>
      ${visible.length ? `<ul class="admin-list">${list}</ul>` : '<p class="muted">Keine anstehenden Termine.</p>'}
    </div>`;

  $('#past').addEventListener('change', (e) => { sessionStorage.setItem('kb-showpast', e.target.checked ? '1' : '0'); tabDates(panel); });

  $('#single').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const date = fd.get('date');
    if (!date) return;
    if (await run(() => api.addDates([{ date, note: fd.get('note').trim(), classIds: fd.getAll('cls') }]),
      `Termin ${fmtDate(date)} angelegt.`)) tabDates(panel);
  });

  $('#series').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const from = fd.get('from'); const to = fd.get('to');
    const wds = fd.getAll('wd').map(Number);
    if (!from || !to || from > to) { toast('Bitte einen gültigen Zeitraum wählen.', 'err'); return; }
    if (!wds.length) { toast('Bitte mindestens einen Wochentag wählen.', 'err'); return; }
    const skip = new Set(fd.get('skip').split(/[,;\s]+/).map(parseGerman).filter(Boolean));
    const list = [];
    for (let d = parseISO(from); toISO(d) <= to; d.setDate(d.getDate() + 1)) {
      const iso = toISO(d);
      if (wds.includes(d.getDay()) && !skip.has(iso)) list.push({ date: iso, note: '', classIds: fd.getAll('cls') });
    }
    if (list.length > 400) { toast('Höchstens 400 Termine auf einmal.', 'err'); return; }
    if (!list.length) { toast('Im Zeitraum liegt kein passender Tag.', 'err'); return; }
    if (await confirmDialog('Serie anlegen?', `${list.length} Termine von ${fmtDate(list[0].date)} bis ${fmtDate(list.at(-1).date)} anlegen? Bereits vorhandene Termine an diesen Tagen werden überschrieben.`, 'Anlegen')
      && await run(() => api.addDates(list), `${list.length} Termine angelegt.`)) tabDates(panel);
  });

  panel.onclick = async (e) => {
    const b = e.target.closest('[data-act="del"]');
    if (!b) return;
    const date = b.closest('li').dataset.date;
    const n = counts[date] || 0;
    const ok = await confirmDialog('Termin löschen?', `${fmtDay(date)} löschen?${n ? ` Achtung: Es gibt ${n} Eintrag/Einträge an diesem Tag. Sie bleiben sichtbar, können aber nicht mehr neu angelegt werden.` : ''}`);
    if (ok && await run(() => api.deleteDate(date), 'Termin gelöscht.')) tabDates(panel);
  };
}

function parseGerman(s) {
  const m = s.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

// ---------------------------------------------------------------- Stoffverteilungspläne
async function tabPlans(panel) {
  const [classes, metas] = await Promise.all([api.listClasses(), api.listPlanMetas()]);
  panel.innerHTML = `
    <div class="card"><h3>Pläne je Klasse</h3>
      ${classes.length ? `<ul class="admin-list">${classes.map((c) => {
        const m = metas[c.id];
        return `<li data-id="${esc(c.id)}" style="flex-wrap:wrap">
          <span class="lead">${esc(c.name.replace(/^Klasse\s+/i, '').slice(0, 3))}</span><span class="name"><strong>${esc(c.name)}</strong>
            <span class="sub">${m ? `${esc(m.fileName)} · ${fmtSize(m.size)} · Stand ${fmtTimestamp(m.updatedAt)}` : 'Noch kein Plan hinterlegt'}</span>
            <div class="progress" hidden><div></div></div></span>
          <label class="btn ${m ? 'ghost' : 'primary'}" style="min-height:36px">${m ? 'Ersetzen' : 'PDF hochladen'}
            <input type="file" accept="application/pdf,.pdf" hidden></label>
          ${m ? `<button class="icon-btn sm" data-act="view" aria-label="Ansehen">${ICON.file}</button>
                 <button class="icon-btn sm" data-act="del" aria-label="Löschen">${ICON.trash}</button>` : ''}
        </li>`;
      }).join('')}</ul>` : '<p class="muted">Bitte zuerst Klassen anlegen.</p>'}</div>`;

  $$('input[type=file]', panel).forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files[0];
    if (!file) return;
    const li = inp.closest('li');
    if (file.type && file.type !== 'application/pdf') { toast('Bitte eine PDF-Datei wählen.', 'err'); return; }
    const bar = $('.progress', li); bar.hidden = false;
    $$('button, label', li).forEach((x) => { x.style.pointerEvents = 'none'; x.style.opacity = '.5'; });
    if (await run(() => api.uploadPlan(li.dataset.id, file, (p) => { $('div', bar).style.width = `${Math.round(p * 100)}%`; }),
      'Stoffverteilungsplan hochgeladen.')) tabPlans(panel);
    else tabPlans(panel);
  }));
  panel.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('li').dataset.id;
    if (b.dataset.act === 'view') {
      const win = window.open('', '_blank');
      const blob = await api.getPlanBlob(id);
      const url = URL.createObjectURL(blob);
      if (win) win.location = url; else location.href = url;
    } else if (await confirmDialog('Plan löschen?', 'Der Stoffverteilungsplan dieser Klasse wird gelöscht.')
      && await run(() => api.deletePlan(id), 'Plan gelöscht.')) tabPlans(panel);
  };
}

// ---------------------------------------------------------------- Lehrer-Link
async function tabLink(panel) {
  const key = await api.getTeacherKey();
  const url = key ? new URL(`index.html?k=${encodeURIComponent(key)}`, location.href).href : '';
  panel.innerHTML = `
    <div class="card"><h3>Link für die Lehrkräfte</h3>
      ${key ? `<p class="small muted" style="margin-top:0">Diesen Link an alle Lehrkräfte verteilen (z. B. per Messenger oder als QR-Code). Wer den Link hat, kann das Klassenbuch öffnen und Einträge schreiben – nicht aber die Verwaltung.</p>
        <div class="link-box"><input type="text" readonly value="${esc(url)}" id="url">
          <button class="btn" id="copy">${ICON.copy}<span>Kopieren</span></button>
          ${navigator.share ? `<button class="btn" id="share" aria-label="Teilen">${ICON.share}</button>` : ''}</div>
        <div id="qr"></div>`
      : '<p>Es wurde noch kein Link erstellt.</p>'}
    </div>
    <div class="card"><h3>${key ? 'Neuen Link erzeugen' : 'Link erzeugen'}</h3>
      ${key ? '<p class="small muted" style="margin-top:0">Ein neuer Link macht den alten sofort ungültig (z. B. wenn eine Lehrkraft die Schule verlässt). Danach müssen alle den neuen Link erhalten.</p>' : ''}
      <button class="btn ${key ? 'danger' : 'primary'}" id="regen">${key ? 'Neuen Link erzeugen' : 'Link erzeugen'}</button>
    </div>`;

  if (key) {
    $('#copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(url); } catch { $('#url').select(); document.execCommand('copy'); }
      toast('Link kopiert.');
    });
    $('#share')?.addEventListener('click', () => navigator.share({ title: 'Klassenbuch', url }).catch(() => {}));
    const drawQr = () => {
      if (window.QRCode) new window.QRCode($('#qr'), { text: url, width: 360, height: 360, correctLevel: window.QRCode.CorrectLevel.M });
    };
    window.QRCode ? drawQr() : window.addEventListener('load', drawQr, { once: true });
  }
  $('#regen').addEventListener('click', async () => {
    if (key && !(await confirmDialog('Neuen Link erzeugen?', 'Der bisherige Link funktioniert danach nicht mehr.', 'Neu erzeugen'))) return;
    if (await run(() => api.setTeacherKey(randomId(24)), 'Neuer Link erzeugt.')) tabLink(panel);
  });
}
