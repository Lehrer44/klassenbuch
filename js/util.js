export class AccessError extends Error {}

export const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli',
  'August', 'September', 'Oktober', 'November', 'Dezember'];

const pad = (n) => String(n).padStart(2, '0');
export function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function toISO(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function fmtDate(s) { const d = parseISO(s); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; }
export function fmtDay(s) { return `${WD[parseISO(s).getDay()]} ${fmtDate(s)}`; }
export const todayISO = () => toISO(new Date());
export function fmtTimestamp(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${fmtDate(toISO(d))}, ${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`;
}
export function fmtSize(b) { return b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; }

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function randomId(len = 20) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map((b) => abc[b % abc.length]).join('');
}

export function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function b64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

let toastTimer;
export function toast(msg, type = 'ok') {
  let t = $('#toast');
  if (!t) { t = el('<div id="toast" role="status" aria-live="polite"></div>'); document.body.append(t); }
  t.textContent = msg;
  t.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 3200);
}

// Einfacher Dialog. Gibt bei OK die Formulardaten (Objekt) zurück, sonst null.
export function dialog({ title, body = '', ok = 'OK', cancel = 'Abbrechen', danger = false }) {
  return new Promise((resolve) => {
    const d = el(`<dialog class="dlg">
      <form method="dialog">
        <h2>${esc(title)}</h2>
        <div class="dlg-body">${body}</div>
        <div class="dlg-actions">
          ${cancel ? `<button type="button" class="btn btn-secondary" value="cancel">${esc(cancel)}</button>` : ''}
          <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="ok">${esc(ok)}</button>
        </div>
      </form></dialog>`);
    document.body.append(d);
    const form = $('form', d);
    let result = null;
    form.addEventListener('submit', () => { result = Object.fromEntries(new FormData(form)); });
    $('[value=cancel]', d)?.addEventListener('click', () => d.close());
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    d.showModal();
    $('input, textarea, select', d)?.focus();
  });
}
export const confirmDialog = (title, text, ok = 'Löschen') =>
  dialog({ title, body: `<p>${esc(text)}</p>`, ok, danger: true }).then((r) => r !== null);

export function errorText(e) {
  const code = e?.code || '';
  if (code.includes('permission-denied')) return 'Keine Berechtigung.';
  if (code.includes('unavailable') || code.includes('network')) return 'Keine Verbindung. Bitte später erneut versuchen.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'E-Mail oder Passwort ist falsch.';
  if (code.includes('too-many-requests')) return 'Zu viele Versuche. Bitte kurz warten.';
  return e?.message || 'Unbekannter Fehler.';
}

// Inline-SVG-Symbole
const svg = (inner, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${inner}</svg>`;
const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
export const ICON = {
  quran: svg(`<path ${S} d="M3 7.5c3-1.6 6-1.6 9 .8 3-2.4 6-2.4 9-.8v7c-3-1.6-6-1.6-9 .8-3-2.4-6-2.4-9-.8z"/><path ${S} d="M12 8.3v7M5 21l14-6.5M19 21L5 14.5"/>`),
  book: svg(`<path ${S} d="M2.5 5.5C5 4.5 8.5 4.5 12 6.5c3.5-2 7-2 9.5-1v13c-2.5-1-6-1-9.5 1-3.5-2-7-2-9.5-1z"/><path ${S} d="M12 6.5v13M5 8.5c1.6-.3 3.3 0 4.8.7M5 11.5c1.6-.3 3.3 0 4.8.7M14.2 9.2c1.5-.7 3.2-1 4.8-.7M14.2 12.2c1.5-.7 3.2-1 4.8-.7"/>`),
  moon: svg('<path fill="currentColor" d="M15.5 3.2A9 9 0 1 0 20.8 17 7.4 7.4 0 0 1 15.5 3.2z"/>'),
  note: svg(`<path ${S} d="M4 4h16v12H9l-5 4z"/><path ${S} d="M8 9h8M8 12h5"/>`),
  chevron: svg(`<path ${S} stroke-width="2.4" d="M6 9l6 6 6-6"/>`),
  back: svg(`<path ${S} stroke-width="2.2" d="M15 5l-7 7 7 7"/>`),
  next: svg(`<path ${S} stroke-width="2.2" d="M9 5l7 7-7 7"/>`),
  calendar: svg(`<rect ${S} x="3" y="4.5" width="18" height="16" rx="2"/><path ${S} d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path fill="currentColor" d="M6.5 12h3v2.5h-3zM10.5 12h3v2.5h-3zM14.5 12h3v2.5h-3zM6.5 16h3v2.5h-3zM10.5 16h3v2.5h-3z"/>`),
  edit: svg(`<path ${S} d="M4 20h4L19 9l-4-4L4 16z"/><path ${S} d="M13.5 6.5l4 4"/>`),
  trash: svg(`<path ${S} d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>`),
  up: svg(`<path ${S} stroke-width="2.2" d="M6 15l6-6 6 6"/>`),
  down: svg(`<path ${S} stroke-width="2.2" d="M6 9l6 6 6-6"/>`),
  copy: svg(`<rect ${S} x="8" y="8" width="12" height="12" rx="2"/><path ${S} d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>`),
  share: svg(`<path ${S} d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>`),
  file: svg(`<path ${S} d="M6 2.5h8l5 5v14H6z"/><path ${S} d="M14 2.5v5h5"/>`),
  user: svg(`<circle ${S} cx="12" cy="8" r="4"/><path ${S} d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>`),
  users: svg(`<circle ${S} cx="9" cy="8" r="3.5"/><path ${S} d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path ${S} d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2.2.8 3.5 2.8 3.5 5.5"/>`),
  link: svg(`<path ${S} d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path ${S} d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>`),
  logout: svg(`<path ${S} d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>`),
  plus: svg(`<path ${S} stroke-width="2.4" d="M12 5v14M5 12h14"/>`)
};
