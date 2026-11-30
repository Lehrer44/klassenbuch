import { api, appTitle } from './api.js';
import {
  AccessError, ICON, esc, el, $, $$, fmtDay, fmtDate, fmtTimestamp, todayISO, parseISO, toISO,
  MONTHS, toast, dialog, confirmDialog, errorText
} from './util.js';

const app = $('#app');
const LAST_TEACHER = 'kb-last-teacher';
const KEY_STORE = 'kb-key';
let cache = { classes: null, teachers: null, dates: null };
let isAdmin = false;

const FIELDS = [
  { key: 'quran', label: 'Qur’an', icon: ICON.quran },
  { key: 'bildung', label: 'Islamische Bildung', icon: ICON.book },
  { key: 'themen', label: 'Weitere Themen', icon: ICON.moon },
  { key: 'bemerkungen', label: 'Bemerkungen', icon: ICON.note }
];

// ---------------------------------------------------------------- Start
boot();

async function boot() {
  const params = new URLSearchParams(location.search);
  const urlKey = params.get('k');
  if (urlKey) localStorage.setItem(KEY_STORE, urlKey);
  const key = urlKey || localStorage.getItem(KEY_STORE);
  try {
    await api.teacherJoin(key);
  } catch (e) {
    if (e instanceof AccessError) return renderNoAccess(!!key);
    return renderError(e);
  }
  isAdmin = !!(await api.adminCurrent().catch(() => null));
  window.addEventListener('hashchange', route);
  route();
}

function renderNoAccess(hadKey) {
  app.innerHTML = `
    <header class="bar"><h1>${esc(appTitle)}</h1></header>
    <div class="empty-state">
      <p style="font-size:2.2rem;margin:0 0 8px">🔒</p>
      <p><strong>${hadKey ? 'Dieser Link ist nicht mehr gültig.' : 'Kein Zugang.'}</strong></p>
      <p>Bitte öffnen Sie das Klassenbuch über den Link, den Sie von der Schulleitung erhalten haben.</p>
    </div>`;
}
function renderError(e) {
  app.innerHTML = `<header class="bar"><h1>${esc(appTitle)}</h1></header>
    <div class="pad"><div class="error-box">${esc(errorText(e))}</div>
    <button class="btn" onclick="location.reload()">Erneut versuchen</button></div>`;
}
const loading = () => { app.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; };

async function getClasses(force) { if (!cache.classes || force) cache.classes = await api.listClasses(); return cache.classes; }
async function getTeachers() { if (!cache.teachers) cache.teachers = await api.listTeachers(); return cache.teachers; }
async function getDates() { if (!cache.dates) cache.dates = await api.listDates(); return cache.dates; }

function header(title, backHref) {
  const demo = api.mode === 'demo'
    ? '<div class="demo-banner">Demo-Modus – Daten werden nur in diesem Browser gespeichert.</div>' : '';
  return `${demo}<header class="bar">
    ${backHref ? `<a class="icon-btn" href="${backHref}" aria-label="Zurück">${ICON.back}</a>` : ''}
    <h1>${esc(title)}</h1></header>`;
}

// ---------------------------------------------------------------- Router
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  try {
    if (parts[0] === 'k' && parts[1]) {
      const cls = (await getClasses()).find((c) => c.id === parts[1]);
      if (!cls) { location.hash = '#/'; return; }
      if (parts[2] === 'neu') return await viewForm(cls, null);
      if (parts[2] === 'e' && parts[3]) return await viewForm(cls, parts[3]);
      if (parts[2] === 'stvp') return await viewPlan(cls);
      return await viewBook(cls);
    }
    return await viewClasses();
  } catch (e) {
    console.error(e);
    renderError(e);
  }
}

// ---------------------------------------------------------------- Klassenliste
async function viewClasses() {
  loading();
  const classes = await getClasses(true);
  document.title = `${appTitle} – Klassen`;
  app.innerHTML = `${header(appTitle)}
    <div class="section-label">Klassen</div>
    ${classes.length ? `<ul class="list">${classes.map((c) => `
      <li><a class="class-link" href="#/k/${esc(c.id)}">${esc(c.name)}<span class="chev">${ICON.chevron}</span></a></li>`).join('')}
    </ul>` : '<div class="empty-state">Es wurden noch keine Klassen angelegt.</div>'}`;
}

// ---------------------------------------------------------------- Klassenbuch
async function viewBook(cls) {
  loading();
  const entries = await api.listEntries(cls.id);
  document.title = `Klassenbuch – ${cls.name}`;
  const openDate = sessionStorage.getItem('kb-open');
  sessionStorage.removeItem('kb-open');
  const today = todayISO();

  app.innerHTML = `${header(`Klassenbuch – ${cls.name}`, '#/')}
    <div class="actions">
      <a class="btn" href="#/k/${esc(cls.id)}/stvp">StVP</a>
      <a class="btn" href="#/k/${esc(cls.id)}/neu">${ICON.plus} Eintrag</a>
    </div>
    <div class="list-head"><span>Datum</span><span>Einträge</span></div>
    ${entries.length ? `<ul class="list">${entries.map((e) => entryItem(cls, e, today)).join('')}</ul>`
      : '<div class="empty-state">Noch keine Einträge vorhanden.<br>Mit „+ Eintrag“ legen Sie den ersten an.</div>'}`;

  $$('.entry-row', app).forEach((b) => b.addEventListener('click', () => {
    b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
  }));
  const target = openDate ? $(`.entry-row[data-date="${openDate}"]`, app) : $('.entry-row', app);
  if (target) {
    target.setAttribute('aria-expanded', 'true');
    if (openDate) target.scrollIntoView({ block: 'center' });
  }
}

function entryItem(cls, e, today) {
  const rows = FIELDS.filter((f) => f.key !== 'bemerkungen' || (e.bemerkungen || '').trim())
    .map((f) => {
      const v = (e[f.key] || '').trim();
      return `<div class="field-row"><span class="ico" title="${esc(f.label)}">${f.icon}</span>
        <div class="box ${v ? '' : 'empty'}"><span class="lbl">${esc(f.label)}</span>${v ? esc(v) : '–'}</div></div>`;
    }).join('');
  return `<li>
    <button class="entry-row" aria-expanded="false" data-date="${esc(e.date)}">
      <span class="date">${fmtDay(e.date)}${e.date === today ? '<span class="badge-today">heute</span>' : ''}<span class="who">${esc(e.teacherName || '')}</span></span>
      <span class="chev">${ICON.chevron}</span>
    </button>
    <div class="entry-body">${rows}
      <div class="entry-foot"><span class="muted">${e.updatedAt ? `Zuletzt geändert: ${fmtTimestamp(e.updatedAt)}` : ''}</span>
        <a class="btn" href="#/k/${esc(cls.id)}/e/${esc(e.date)}">${ICON.edit} Bearbeiten</a></div>
    </div></li>`;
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
  app.innerHTML = `${header(editing ? 'Eintrag bearbeiten' : 'Klassenbuch-Eintrag', `#/k/${cls.id}`)}
    <form id="entry-form" novalidate>
      <div class="form-grid">
        <label for="f-teacher">Lehrer</label>
        <select id="f-teacher" name="teacher" required>
          <option value="">– bitte wählen –</option>
          ${teachers.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}
        </select>
        <label for="f-date">Datum</label>
        <div class="date-field">
          <button type="button" class="date-btn" id="f-date" ${editing || !dates.length ? 'disabled' : ''}></button>
          ${editing ? '' : `<button type="button" class="icon-btn" id="cal-btn" aria-label="Kalender öffnen" ${dates.length ? '' : 'disabled'}>${ICON.calendar}</button>`}
        </div>
        <p class="hint" id="date-hint" hidden></p>
      </div>
      ${FIELDS.map((f) => `<div class="block">
        <label for="f-${f.key}">${f.icon}${esc(f.label)}</label>
        <textarea id="f-${f.key}" name="${f.key}" rows="2" maxlength="4000"></textarea></div>`).join('')}
      <div class="form-foot">
        ${editing && isAdmin ? `<button type="button" class="btn ghost del" id="del-btn">${ICON.trash} Löschen</button>` : ''}
        <a class="btn ghost" href="#/k/${esc(cls.id)}">Abbrechen</a>
        <button type="submit" class="btn primary" id="save-btn">${editing ? 'Speichern' : 'Hinzufügen'}</button>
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
    dateBtn.textContent = d ? fmtDay(d) : 'Kein Termin verfügbar';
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
  // Leeres Formular beim Wechsel auf freien Termin nicht leeren, wenn schon etwas getippt wurde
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
  $('#cal-btn')?.addEventListener('click', pick);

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
    if (!Object.values(values).some(Boolean)) { toast('Bitte mindestens ein Feld ausfüllen.', 'err'); return; }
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
    let view = parseISO(selected || today);
    view = new Date(view.getFullYear(), view.getMonth(), 1);
    const d = el(`<dialog class="dlg"><form method="dialog">
      <h2>Termin wählen</h2>
      <div class="cal"></div>
      <div class="dlg-actions"><button class="btn" value="cancel">Schließen</button></div>
    </form></dialog>`);
    document.body.append(d);
    const cal = $('.cal', d);
    let result = null;

    function render() {
      const y = view.getFullYear(); const m = view.getMonth();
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
          <button type="button" class="icon-btn sm" data-nav="-1" aria-label="Vorheriger Monat">${ICON.back}</button>
          <span>${MONTHS[m]} ${y}</span>
          <button type="button" class="icon-btn sm" data-nav="1" aria-label="Nächster Monat">${ICON.next}</button></div>
        <div class="cal-grid">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<span class="wd">${w}</span>`).join('')}${cells.join('')}</div>
        <div class="cal-legend"><span><i style="background:var(--green-soft);border:1px solid var(--green)"></i>Termin</span>
          <span><i style="background:var(--navy);border-radius:50%;width:8px;height:8px"></i>Eintrag vorhanden</span>
          <span><i style="box-shadow:inset 0 0 0 2px #e08a00"></i>Heute</span></div>`;
    }
    cal.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) { view = new Date(view.getFullYear(), view.getMonth() + Number(nav.dataset.nav), 1); render(); return; }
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
  app.innerHTML = `${header(`StVP – ${cls.name}`, `#/k/${cls.id}`)}
    ${meta ? `<div class="pdf-meta">
        <span>${ICON.file}</span><span><strong>${esc(meta.fileName)}</strong><br><span class="muted small">Stand: ${fmtTimestamp(meta.updatedAt)}</span></span>
        <span class="zoom"><button class="icon-btn sm" data-z="-1" aria-label="Verkleinern">−</button><button class="icon-btn sm" data-z="1" aria-label="Vergrößern">+</button></span>
        <a class="btn" id="open-pdf" target="_blank" rel="noopener" aria-disabled="true">PDF öffnen</a>
      </div>
      <div class="pdf-pages" id="pages"><div class="loading"><div class="spinner"></div></div></div>`
      : '<div class="empty-state">Für diese Klasse wurde noch kein Stoffverteilungsplan hinterlegt.</div>'}`;
  if (!meta) return;

  const blob = await api.getPlanBlob(cls.id);
  const url = URL.createObjectURL(blob);
  const open = $('#open-pdf');
  open.href = url; open.download = meta.fileName; open.removeAttribute('aria-disabled');
  window.addEventListener('hashchange', () => URL.revokeObjectURL(url), { once: true });

  const pdfjs = await loadPdfJs().catch(() => null);
  const pages = $('#pages');
  if (!pdfjs) { pages.innerHTML = '<div class="empty-state" style="color:#fff">Vorschau nicht möglich – bitte „PDF öffnen“ verwenden.</div>'; return; }
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  let zoom = 1;
  async function renderAll() {
    const width = Math.max(280, pages.clientWidth - 20) * zoom;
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
    zoom = Math.min(3, Math.max(1, zoom + Number(b.dataset.z) * 0.5));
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

