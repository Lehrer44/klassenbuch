import { api, appTitle } from './api.js';
import {
  AccessError, ICON, esc, el, $, $$, fmtDay, fmtDate, fmtTimestamp, todayISO, parseISO, toISO,
  MONTHS, toast, confirmDialog, errorText
} from './util.js';

const root = $('#app');
const LAST_TEACHER = 'kb-last-teacher';
const KEY_STORE = 'kb-key';
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
let cache = { classes: null, teachers: null, dates: null };
let isAdmin = false;
let view; // <main> für die jeweilige Ansicht

const FIELDS = [
  { key: 'quran', label: 'Qur’an', icon: ICON.quran, tone: 'green', ph: 'z. B. Sure 114, Verse 1–6' },
  { key: 'bildung', label: 'Islamische Bildung', icon: ICON.book, tone: 'blue', ph: 'z. B. Band 1, Seite 10' },
  { key: 'themen', label: 'Weitere Themen', icon: ICON.moon, tone: 'amber', ph: 'z. B. Die Gefährten' },
  { key: 'bemerkungen', label: 'Bemerkungen', icon: ICON.note, tone: 'slate', ph: 'Optional – erscheint nur, wenn ausgefüllt' }
];

const longDay = (iso) => `${WD_LONG[parseISO(iso).getDay()]}, ${fmtDate(iso)}`;
const initials = (name) => name.replace(/^Klasse\s+/i, '').slice(0, 3);

// ---------------------------------------------------------------- Start
boot();

async function boot() {
  const urlKey = new URLSearchParams(location.search).get('k');
  if (urlKey) localStorage.setItem(KEY_STORE, urlKey);
  const key = urlKey || localStorage.getItem(KEY_STORE);
  try {
    await api.teacherJoin(key);
  } catch (e) {
    if (e instanceof AccessError) return renderMessage('🔒', key ? 'Dieser Link ist nicht mehr gültig.' : 'Kein Zugang',
      'Bitte öffnen Sie das Klassenbuch über den Link, den Sie von der Schulleitung erhalten haben.');
    return renderMessage('⚠️', 'Verbindungsproblem', errorText(e), true);
  }
  isAdmin = !!(await api.adminCurrent().catch(() => null));
  renderShell();
  window.addEventListener('hashchange', route);
  route();
}

function topbar() {
  const demo = api.mode === 'demo'
    ? '<div class="demo-banner">Demo-Modus – Daten werden nur in diesem Browser gespeichert.</div>' : '';
  return `${demo}<header class="topbar"><div class="topbar-inner">
    <a class="brand" href="#/"><span class="brand-mark">${ICON.book}</span>
      <span class="brand-text"><strong>${esc(appTitle)}</strong><small>Digitales Klassenbuch</small></span></a>
    ${isAdmin ? '<a class="btn btn-ghost-light" href="admin.html">Verwaltung</a>' : ''}
  </div></header>`;
}

function renderMessage(emoji, title, text, retry) {
  root.innerHTML = `${topbar()}<div class="message-page"><div class="card message-card">
    <div class="message-emoji">${emoji}</div><h1>${esc(title)}</h1><p>${esc(text)}</p>
    ${retry ? '<button class="btn btn-primary" onclick="location.reload()">Erneut versuchen</button>' : ''}
  </div></div>`;
}

function renderShell() {
  root.innerHTML = `${topbar()}
    <div class="layout">
      <aside class="sidebar" id="sidebar" aria-label="Klassen"></aside>
      <main class="content" id="view"></main>
    </div>`;
  view = $('#view');
}

async function getClasses(force) { if (!cache.classes || force) cache.classes = await api.listClasses(); return cache.classes; }
async function getTeachers() { if (!cache.teachers) cache.teachers = await api.listTeachers(); return cache.teachers; }
async function getDates() { if (!cache.dates) cache.dates = await api.listDates(); return cache.dates; }

const loading = () => { view.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; };

function pageHead({ eyebrow, title, back, backLabel, actions = '' }) {
  return `<div class="page-head">
    ${back ? `<a class="back-link ${back === "#/" ? "mobile-only" : ""}" href="${back}">${ICON.back}<span>${esc(backLabel || 'Zurück')}</span></a>` : ''}
    <div class="page-head-row">
      <div class="page-title">${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h1>${esc(title)}</h1></div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </div></div>`;
}

// ---------------------------------------------------------------- Router
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const classId = parts[0] === 'k' ? parts[1] : null;
  document.body.classList.toggle('at-root', !classId);
  window.scrollTo(0, 0);
  try {
    await renderSidebar(classId);
    if (!classId) return viewWelcome();
    const cls = cache.classes.find((c) => c.id === classId);
    if (!cls) { location.hash = '#/'; return; }
    if (parts[2] === 'neu') return await viewForm(cls, null);
    if (parts[2] === 'e' && parts[3]) return await viewForm(cls, parts[3]);
    if (parts[2] === 'stvp') return await viewPlan(cls);
    return await viewBook(cls);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card error-card"><strong>Fehler</strong><p>${esc(errorText(e))}</p>
      <button class="btn btn-secondary" onclick="location.reload()">Neu laden</button></div>`;
  }
}

// ---------------------------------------------------------------- Seitenleiste (Klassenliste)
async function renderSidebar(activeId) {
  const sb = $('#sidebar');
  const classes = await getClasses(!activeId || !cache.classes);
  sb.innerHTML = `<div class="side-head"><h2>Klassen</h2><span class="count">${classes.length}</span></div>
    ${classes.length ? `<nav class="class-nav">${classes.map((c) => `
      <a class="class-item ${c.id === activeId ? 'active' : ''}" href="#/k/${esc(c.id)}" ${c.id === activeId ? 'aria-current="page"' : ''}>
        <span class="class-avatar">${esc(initials(c.name))}</span>
        <span class="class-name">${esc(c.name)}</span>
        <span class="class-chev">${ICON.next}</span></a>`).join('')}</nav>`
      : '<p class="side-empty">Es wurden noch keine Klassen angelegt.</p>'}`;
}

function viewWelcome() {
  document.title = `${appTitle} – Klassenbuch`;
  view.innerHTML = `<div class="welcome">
    <div class="welcome-icon">${ICON.book}</div>
    <h1>Willkommen im Klassenbuch</h1>
    <p>Wählen Sie links eine Klasse aus, um die Einträge zu sehen, einen neuen Eintrag zu schreiben oder den Stoffverteilungsplan zu öffnen.</p>
  </div>`;
}

// ---------------------------------------------------------------- Klassenbuch
async function viewBook(cls) {
  loading();
  const entries = await api.listEntries(cls.id);
  document.title = `Klassenbuch – ${cls.name}`;
  const openDate = sessionStorage.getItem('kb-open');
  sessionStorage.removeItem('kb-open');
  const today = todayISO();

  let lastMonth = '';
  const items = entries.map((e) => {
    const d = parseISO(e.date);
    const month = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    const head = month !== lastMonth ? `<h2 class="month-sep">${month}</h2>` : '';
    lastMonth = month;
    return head + entryCard(cls, e, today);
  }).join('');

  view.innerHTML = `${pageHead({
    eyebrow: 'Klassenbuch', title: cls.name, back: '#/', backLabel: 'Alle Klassen',
    actions: `<a class="btn btn-secondary" href="#/k/${esc(cls.id)}/stvp">${ICON.file}<span>StVP</span></a>
              <a class="btn btn-primary" href="#/k/${esc(cls.id)}/neu">${ICON.plus}<span>Eintrag</span></a>`
  })}
    ${entries.length ? `<div class="entry-list">${items}</div>`
      : `<div class="card empty-card"><div class="empty-icon">${ICON.note}</div>
          <h3>Noch keine Einträge</h3><p>Legen Sie mit „Eintrag“ den ersten Klassenbucheintrag an.</p>
          <a class="btn btn-primary" href="#/k/${esc(cls.id)}/neu">${ICON.plus}<span>Eintrag anlegen</span></a></div>`}`;

  $$('.entry-head', view).forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    b.closest('.entry-card').classList.toggle('open', open);
  }));
  const target = openDate ? $(`.entry-head[data-date="${openDate}"]`, view) : $('.entry-head', view);
  if (target) {
    target.click();
    if (openDate) target.scrollIntoView({ block: 'center' });
  }
}

function entryCard(cls, e, today) {
  const d = parseISO(e.date);
  const fields = FIELDS.filter((f) => f.key !== 'bemerkungen' || (e.bemerkungen || '').trim());
  const preview = FIELDS.slice(0, 3).map((f) => (e[f.key] || '').trim()).filter(Boolean).join(' · ');
  const tag = e.date === today ? '<span class="tag tag-today">Heute</span>'
    : e.date > today ? '<span class="tag">Geplant</span>' : '';
  return `<article class="entry-card">
    <button class="entry-head" aria-expanded="false" data-date="${esc(e.date)}">
      <span class="date-badge"><span class="db-day">${d.getDate()}</span><span class="db-mon">${MON_SHORT[d.getMonth()]}</span></span>
      <span class="entry-title">
        <span class="et-line"><strong>${longDay(e.date)}</strong>${tag}${(e.bemerkungen || '').trim() ? `<span class="tag tag-note" title="Bemerkung vorhanden">${ICON.note}</span>` : ''}</span>
        <span class="et-meta">${esc(e.teacherName || 'Unbekannt')}${preview ? `<span class="et-preview"> · ${esc(preview)}</span>` : ''}</span>
      </span>
      <span class="chev">${ICON.chevron}</span>
    </button>
    <div class="entry-body">
      <div class="field-grid">${fields.map((f) => {
        const v = (e[f.key] || '').trim();
        return `<section class="fcard tone-${f.tone} ${f.key === 'bemerkungen' ? 'wide' : ''}">
          <h3 class="fcard-head"><span class="ficon">${f.icon}</span>${esc(f.label)}</h3>
          <p class="${v ? '' : 'empty'}">${v ? esc(v) : 'Kein Eintrag'}</p></section>`;
      }).join('')}</div>
      <div class="entry-foot">
        <span class="muted">${e.updatedAt ? `Zuletzt geändert am ${fmtTimestamp(e.updatedAt)}` : ''}</span>
        <a class="btn btn-secondary btn-sm" href="#/k/${esc(cls.id)}/e/${esc(e.date)}">${ICON.edit}<span>Bearbeiten</span></a>
      </div>
    </div>
  </article>`;
}

// ---------------------------------------------------------------- Eintrag anlegen / bearbeiten
async function viewForm(cls, editDate) {
  loading();
  const [teachers, allDates, entries] = await Promise.all([getTeachers(), getDates(), api.listEntries(cls.id)]);
  const dates = allDates.filter((d) => !d.classIds?.length || d.classIds.includes(cls.id)).map((d) => d.date);
  const dateSet = new Set(dates);
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const editing = !!editDate;
  if (editing && !byDate.has(editDate)) { location.hash = `#/k/${cls.id}/neu`; return; }

  const today = todayISO();
  // Vorauswahl: heutiger Termin, sonst nächster freier Termin, sonst letzter Termin
  let selected = editDate
    || (dateSet.has(today) ? today : null)
    || dates.find((d) => d >= today && !byDate.has(d))
    || dates.find((d) => d >= today)
    || dates[dates.length - 1] || null;

  document.title = `Eintrag – ${cls.name}`;
  view.innerHTML = `${pageHead({
    eyebrow: cls.name, title: editing ? 'Eintrag bearbeiten' : 'Neuer Klassenbuch-Eintrag',
    back: `#/k/${cls.id}`, backLabel: `Klassenbuch ${cls.name}`
  })}
    <form id="entry-form" class="card form-card" novalidate>
      <div class="form-top">
        <label class="field">
          <span class="field-label">Lehrkraft</span>
          <select id="f-teacher" name="teacher" required>
            <option value="">Bitte auswählen …</option>
            ${teachers.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}
          </select>
        </label>
        <div class="field">
          <span class="field-label">Datum</span>
          <button type="button" class="date-btn" id="f-date" ${editing || !dates.length ? 'disabled' : ''}>
            <span class="date-btn-text"></span><span class="date-btn-icon">${ICON.calendar}</span>
          </button>
        </div>
      </div>
      <p class="hint" id="date-hint" hidden></p>
      <div class="field-grid edit">
        ${FIELDS.map((f) => `<label class="fcard tone-${f.tone}">
          <span class="fcard-head"><span class="ficon">${f.icon}</span>${esc(f.label)}</span>
          <textarea id="f-${f.key}" name="${f.key}" rows="3" maxlength="4000" placeholder="${esc(f.ph)}"></textarea>
        </label>`).join('')}
      </div>
      <div class="form-foot">
        ${editing && isAdmin ? `<button type="button" class="btn btn-danger-ghost" id="del-btn">${ICON.trash}<span>Löschen</span></button>` : ''}
        <span class="spacer"></span>
        <a class="btn btn-secondary" href="#/k/${esc(cls.id)}">Abbrechen</a>
        <button type="submit" class="btn btn-primary" id="save-btn">${editing ? 'Speichern' : 'Hinzufügen'}</button>
      </div>
    </form>`;

  const form = $('#entry-form');
  const teacherSel = $('#f-teacher');
  const dateBtn = $('#f-date');
  const hint = $('#date-hint');
  const saveBtn = $('#save-btn');
  let dirty = false;
  form.addEventListener('input', () => { dirty = true; });
  $$('textarea', form).forEach(autoGrow);

  const last = localStorage.getItem(LAST_TEACHER);
  if (last && teachers.some((t) => t.id === last)) teacherSel.value = last;

  function applyDate(d, loadExisting = true) {
    selected = d;
    $('.date-btn-text', dateBtn).textContent = d ? longDay(d) : 'Kein Termin verfügbar';
    const ex = d && byDate.get(d);
    if (!dates.length) {
      showHint('Die Schulleitung hat noch keine Termine angelegt.', true);
    } else if (ex && !editing) {
      showHint(`Für diesen Termin gibt es schon einen Eintrag von ${ex.teacherName || 'einer Lehrkraft'}. Er wird hier bearbeitet.`, true);
    } else if (d && d > today) {
      showHint('Dieser Termin liegt in der Zukunft.');
    } else hint.hidden = true;
    saveBtn.textContent = ex ? 'Speichern' : 'Hinzufügen';
    if (loadExisting) {
      FIELDS.forEach((f) => { const t = $(`#f-${f.key}`); t.value = ex ? ex[f.key] || '' : ''; autoGrow(t); });
      if (ex?.teacherId && teachers.some((t) => t.id === ex.teacherId)) teacherSel.value = ex.teacherId;
      dirty = false;
    }
  }
  function showHint(text, warn) { hint.textContent = text; hint.hidden = false; hint.classList.toggle('warn', !!warn); }

  applyDate(selected);
  async function pick() {
    const d = await pickDate({ dates, has: new Set(byDate.keys()), selected });
    if (!d || d === selected) return;
    const hasText = FIELDS.some((f) => $(`#f-${f.key}`).value.trim());
    const target = byDate.get(d);
    if (target && dirty && hasText && !(await confirmDialog('Termin wechseln?',
      'Für diesen Termin gibt es bereits einen Eintrag. Ihre bisherigen Eingaben werden dabei verworfen.', 'Wechseln'))) return;
    applyDate(d, !!target || !!byDate.get(selected));
  }
  dateBtn.addEventListener('click', pick);

  $('#del-btn')?.addEventListener('click', async () => {
    if (!(await confirmDialog('Eintrag löschen?', `Der Eintrag vom ${fmtDate(selected)} wird endgültig gelöscht.`))) return;
    try { await api.deleteEntry(cls.id, selected); toast('Eintrag gelöscht.'); location.hash = `#/k/${cls.id}`; }
    catch (e) { toast(errorText(e), 'err'); }
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const teacher = teachers.find((t) => t.id === teacherSel.value);
    if (!teacher) { toast('Bitte wählen Sie Ihren Namen aus.', 'err'); teacherSel.focus(); return; }
    if (!selected || !dateSet.has(selected)) { toast('Bitte wählen Sie einen Termin aus.', 'err'); return; }
    const values = Object.fromEntries(FIELDS.map((f) => [f.key, $(`#f-${f.key}`).value.trim()]));
    saveBtn.disabled = true;
    try {
      await api.saveEntry({
        classId: cls.id, date: selected, teacherId: teacher.id, teacherName: teacher.name, ...values
      }, !byDate.has(selected));
      localStorage.setItem(LAST_TEACHER, teacher.id);
      toast(byDate.has(selected) ? 'Eintrag gespeichert.' : 'Eintrag hinzugefügt.');
      sessionStorage.setItem('kb-open', selected);
      location.hash = `#/k/${cls.id}`;
    } catch (e) {
      console.error(e);
      toast(errorText(e), 'err');
      saveBtn.disabled = false;
    }
  });
}

function autoGrow(t) {
  const fit = () => { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, 320)}px`; };
  if (!t.dataset.grow) { t.addEventListener('input', fit); t.dataset.grow = '1'; }
  requestAnimationFrame(fit);
}

// Kalender-Dialog: nur vom Admin angelegte Termine sind wählbar.
function pickDate({ dates, has, selected }) {
  return new Promise((resolve) => {
    const enabled = new Set(dates);
    const today = todayISO();
    let cur = parseISO(selected || today);
    cur = new Date(cur.getFullYear(), cur.getMonth(), 1);
    const d = el(`<dialog class="dlg dlg-cal"><form method="dialog">
      <h2>Termin wählen</h2>
      <div class="cal"></div>
      <div class="dlg-actions"><button class="btn btn-secondary" value="cancel">Schließen</button></div>
    </form></dialog>`);
    document.body.append(d);
    const cal = $('.cal', d);
    let result = null;

    function render() {
      const y = cur.getFullYear(); const m = cur.getMonth();
      const first = (new Date(y, m, 1).getDay() + 6) % 7; // Montag = 0
      const days = new Date(y, m + 1, 0).getDate();
      const cells = [];
      for (let i = 0; i < first; i++) cells.push('<span></span>');
      for (let day = 1; day <= days; day++) {
        const iso = toISO(new Date(y, m, day));
        const cls = ['cal-day', enabled.has(iso) && 'on', has.has(iso) && 'has', iso === selected && 'sel', iso === today && 'today']
          .filter(Boolean).join(' ');
        cells.push(enabled.has(iso)
          ? `<button type="button" class="${cls}" data-d="${iso}" aria-label="${fmtDay(iso)}${has.has(iso) ? ', Eintrag vorhanden' : ''}">${day}</button>`
          : `<span class="${cls}">${day}</span>`);
      }
      cal.innerHTML = `<div class="cal-head">
          <button type="button" class="icon-btn" data-nav="-1" aria-label="Vorheriger Monat">${ICON.back}</button>
          <span>${MONTHS[m]} ${y}</span>
          <button type="button" class="icon-btn" data-nav="1" aria-label="Nächster Monat">${ICON.next}</button></div>
        <div class="cal-grid">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<span class="wd">${w}</span>`).join('')}${cells.join('')}</div>
        <div class="cal-legend"><span><i class="lg-on"></i>Termin</span><span><i class="lg-has"></i>Eintrag vorhanden</span><span><i class="lg-today"></i>Heute</span></div>`;
    }
    cal.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) { cur = new Date(cur.getFullYear(), cur.getMonth() + Number(nav.dataset.nav), 1); render(); return; }
      const b = e.target.closest('[data-d]');
      if (b) { result = b.dataset.d; d.close(); }
    });
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    render();
    d.showModal();
  });
}

// ---------------------------------------------------------------- Stoffverteilungsplan
async function viewPlan(cls) {
  loading();
  const meta = await api.getPlanMeta(cls.id);
  document.title = `StVP – ${cls.name}`;
  view.innerHTML = `${pageHead({
    eyebrow: cls.name, title: 'Stoffverteilungsplan', back: `#/k/${cls.id}`, backLabel: `Klassenbuch ${cls.name}`
  })}
    ${meta ? `<div class="card pdf-card">
        <div class="pdf-toolbar">
          <span class="pdf-file"><span class="pdf-icon">${ICON.file}</span>
            <span><strong>${esc(meta.fileName)}</strong><small>Stand: ${fmtTimestamp(meta.updatedAt)}</small></span></span>
          <span class="zoom" role="group" aria-label="Zoom">
            <button class="icon-btn" data-z="-1" aria-label="Verkleinern">−</button>
            <span class="zoom-val">100 %</span>
            <button class="icon-btn" data-z="1" aria-label="Vergrößern">+</button></span>
          <a class="btn btn-secondary btn-sm" id="open-pdf" target="_blank" rel="noopener">PDF öffnen</a>
        </div>
        <div class="pdf-pages" id="pages"><div class="loading"><div class="spinner"></div></div></div>
      </div>`
      : `<div class="card empty-card"><div class="empty-icon">${ICON.file}</div><h3>Noch kein Plan hinterlegt</h3>
          <p>Für diese Klasse wurde noch kein Stoffverteilungsplan hochgeladen.</p></div>`}`;
  if (!meta) return;

  const blob = await api.getPlanBlob(cls.id);
  const url = URL.createObjectURL(blob);
  const open = $('#open-pdf');
  open.href = url; open.download = meta.fileName;
  window.addEventListener('hashchange', () => URL.revokeObjectURL(url), { once: true });

  const pdfjs = await loadPdfJs().catch(() => null);
  const pages = $('#pages');
  if (!pdfjs) { pages.innerHTML = '<p class="pdf-fallback">Vorschau nicht möglich – bitte „PDF öffnen“ verwenden.</p>'; return; }
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  let zoom = 1;
  async function renderAll() {
    const width = Math.min(Math.max(280, pages.clientWidth - 32), 900) * zoom;
    const ratio = window.devicePixelRatio || 1;
    pages.innerHTML = '';
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (width / base.width) * ratio });
      const c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height;
      c.style.width = `${vp.width / ratio}px`; c.style.height = `${vp.height / ratio}px`;
      pages.append(c);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }
  }
  $$('[data-z]').forEach((b) => b.addEventListener('click', () => {
    zoom = Math.min(3, Math.max(0.5, zoom + Number(b.dataset.z) * 0.25));
    $('.zoom-val').textContent = `${Math.round(zoom * 100)} %`;
    renderAll();
  }));
  await renderAll();
}

let pdfJsPromise;
function loadPdfJs() {
  const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  pdfJsPromise ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = `${base}pdf.min.js`;
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.js`; res(window.pdfjsLib); };
    s.onerror = rej;
    document.head.append(s);
  });
  return pdfJsPromise;
}
