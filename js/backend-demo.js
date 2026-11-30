// Demo-Modus: gleiche Schnittstelle wie backend-firebase.js, Daten liegen im localStorage dieses Browsers.
import { randomId, toISO, todayISO, bytesToB64, b64ToBytes } from './util.js';

const KEY = 'klassenbuch-demo-v1';
const wait = (v) => new Promise((r) => setTimeout(() => r(v), 60));

function seed() {
  const classes = ['1a', '2a', '3a', '4a', '5a', '6a'].map((n, i) => ({ id: `k${i + 1}`, name: `Klasse ${n}`, order: i }));
  const teachers = ['Frau Yilmaz', 'Herr Demir', 'Frau Kaya', 'Herr Öztürk'].map((name, i) => ({ id: `t${i + 1}`, name }));
  const dates = [];
  const d = new Date(); d.setDate(d.getDate() - 21);
  for (let i = 0; i < 49; i++, d.setDate(d.getDate() + 1)) {
    if (d.getDay() >= 1 && d.getDay() <= 5) dates.push({ date: toISO(d), classIds: [], note: '' });
  }
  const today = todayISO();
  const past = dates.filter((x) => x.date <= today).slice(-6);
  const entries = past.map((x, i) => ({
    id: `k1_${x.date}`, classId: 'k1', date: x.date, teacherId: 't1', teacherName: 'Frau Yilmaz',
    quran: `Sure ${114 - i}`, bildung: `Band 1, Seite ${10 - i}`, themen: i % 2 ? 'Die Gefährten' : 'Die Propheten',
    bemerkungen: i === 1 ? 'Hausaufgabe: Sure auswendig lernen.' : '', createdAt: Date.now(), updatedAt: Date.now()
  }));
  return { classes, teachers, dates, entries, plans: {}, key: 'DEMO' };
}

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return s; } catch { /* ignore */ }
  const s = seed(); save(s); return s;
}
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {
    throw new Error('Speicher des Browsers voll – im Demo-Modus sind nur kleine PDFs möglich.');
  }
}

export function createBackend() {
  let s = load();
  const commit = () => save(s);
  let admin = sessionStorage.getItem('kb-demo-admin');

  return {
    mode: 'demo',
    async teacherJoin() { return wait(); },
    async adminCurrent() { return wait(admin ? { email: admin } : null); },
    async adminSignIn(email) { admin = email || 'demo@schule.de'; sessionStorage.setItem('kb-demo-admin', admin); return wait({ email: admin }); },
    async signOut() { admin = null; sessionStorage.removeItem('kb-demo-admin'); return wait(); },
    resetDemo() { localStorage.removeItem(KEY); s = load(); },

    async listClasses() { return wait(structuredClone(s.classes).sort((a, b) => a.order - b.order)); },
    async saveClass(c) {
      if (c.id) Object.assign(s.classes.find((x) => x.id === c.id), { name: c.name });
      else { c = { ...c, id: randomId(8) }; s.classes.push(c); }
      commit(); return wait(c.id);
    },
    async saveClassOrder(list) { list.forEach((c, i) => { s.classes.find((x) => x.id === c.id).order = i; }); commit(); return wait(); },
    async deleteClass(id) { s.classes = s.classes.filter((c) => c.id !== id); delete s.plans[id]; commit(); return wait(); },

    async listTeachers() { return wait(structuredClone(s.teachers).sort((a, b) => a.name.localeCompare(b.name, 'de'))); },
    async saveTeacher(t) {
      if (t.id) s.teachers.find((x) => x.id === t.id).name = t.name;
      else { t = { ...t, id: randomId(8) }; s.teachers.push(t); }
      commit(); return wait(t.id);
    },
    async deleteTeacher(id) { s.teachers = s.teachers.filter((t) => t.id !== id); commit(); return wait(); },

    async listDates() { return wait(structuredClone(s.dates).sort((a, b) => a.date.localeCompare(b.date))); },
    async addDates(list) {
      list.forEach((d) => { s.dates = s.dates.filter((x) => x.date !== d.date); s.dates.push({ classIds: [], note: '', ...d }); });
      commit(); return wait();
    },
    async deleteDate(date) { s.dates = s.dates.filter((d) => d.date !== date); commit(); return wait(); },

    async listEntries(classId) {
      return wait(structuredClone(s.entries.filter((e) => !classId || e.classId === classId))
        .sort((a, b) => b.date.localeCompare(a.date)));
    },
    async saveEntry(e, isNew) {
      if (!s.dates.some((d) => d.date === e.date)) throw new Error('Dieser Termin existiert nicht.');
      const id = `${e.classId}_${e.date}`;
      const old = s.entries.find((x) => x.id === id);
      const rec = { ...old, ...e, id, updatedAt: Date.now(), createdAt: old?.createdAt || Date.now() };
      s.entries = s.entries.filter((x) => x.id !== id); s.entries.push(rec);
      commit(); return wait();
    },
    async deleteEntry(classId, date) { s.entries = s.entries.filter((x) => x.id !== `${classId}_${date}`); commit(); return wait(); },

    async getPlanMeta(classId) { const p = s.plans[classId]; return wait(p ? { ...p, data: undefined } : null); },
    async listPlanMetas() {
      const out = {};
      Object.entries(s.plans).forEach(([k, p]) => { out[k] = { ...p, data: undefined }; });
      return wait(out);
    },
    async getPlanBlob(classId) {
      const p = s.plans[classId];
      return wait(p ? new Blob([b64ToBytes(p.data)], { type: 'application/pdf' }) : null);
    },
    async uploadPlan(classId, file, onProgress = () => {}) {
      const data = bytesToB64(new Uint8Array(await file.arrayBuffer()));
      const prev = s.plans[classId];
      s.plans[classId] = { fileName: file.name, size: file.size, chunks: 1, version: 'demo', updatedAt: Date.now(), data };
      try { commit(); } catch (e) { if (prev) s.plans[classId] = prev; else delete s.plans[classId]; throw e; }
      onProgress(1); return wait();
    },
    async deletePlan(classId) { delete s.plans[classId]; commit(); return wait(); },

    async getTeacherKey() { return wait(s.key); },
    async setTeacherKey(key) { s.key = key; commit(); return wait(); }
  };
}
