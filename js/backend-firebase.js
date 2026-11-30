import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteDoc, query, where, limit,
  serverTimestamp, writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { AccessError, bytesToB64, b64ToBytes, randomId } from './util.js';

const CHUNK = 600 * 1024; // Rohbytes pro Firestore-Dokument (Base64 ≈ 800 KB, Grenze 1 MiB)
const MAX_PDF = 20 * 1024 * 1024;

const ms = (ts) => (ts?.toMillis ? ts.toMillis() : ts || 0);
const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

export function createBackend(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  const authReady = new Promise((res) => {
    const off = onAuthStateChanged(auth, (u) => { off(); res(u); });
  });
  const isAdminUser = async (u) => {
    if (!u || u.isAnonymous) return false;
    try { return (await getDoc(doc(db, 'admins', u.uid))).exists(); } catch { return false; }
  };

  return {
    mode: 'firebase',

    // ---------- Zugang ----------
    async teacherJoin(key) {
      let u = await authReady;
      if (!u) u = (await signInAnonymously(auth)).user;
      if (key) {
        try {
          await setDoc(doc(db, 'sessions', u.uid), { key, createdAt: serverTimestamp() });
        } catch (e) {
          if (!(await isAdminUser(u))) throw new AccessError('invalid-key');
        }
      }
      try {
        await getDocs(query(collection(db, 'classes'), limit(1)));
      } catch {
        throw new AccessError(key ? 'invalid-key' : 'no-key');
      }
    },
    async adminCurrent() {
      const u = await authReady;
      return (await isAdminUser(auth.currentUser || u)) ? { email: auth.currentUser.email } : null;
    },
    async adminSignIn(email, password) {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      if (!(await isAdminUser(user))) {
        await signOut(auth);
        throw new Error('Dieses Konto ist nicht als Admin freigeschaltet (Dokument admins/<UID> fehlt).');
      }
      return { email: user.email };
    },
    signOut: () => signOut(auth),

    // ---------- Klassen ----------
    async listClasses() {
      return rows(await getDocs(collection(db, 'classes')))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'de', { numeric: true }));
    },
    async saveClass(c) {
      const ref = c.id ? doc(db, 'classes', c.id) : doc(collection(db, 'classes'));
      await setDoc(ref, { name: c.name, order: c.order ?? 0 }, { merge: true });
      return ref.id;
    },
    async saveClassOrder(list) {
      const b = writeBatch(db);
      list.forEach((c, i) => b.set(doc(db, 'classes', c.id), { order: i }, { merge: true }));
      await b.commit();
    },
    async deleteClass(id) {
      await this.deletePlan(id).catch(() => {});
      await deleteDoc(doc(db, 'classes', id));
    },

    // ---------- Lehrkräfte ----------
    async listTeachers() {
      return rows(await getDocs(collection(db, 'teachers'))).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    },
    async saveTeacher(t) {
      const ref = t.id ? doc(db, 'teachers', t.id) : doc(collection(db, 'teachers'));
      await setDoc(ref, { name: t.name }, { merge: true });
      return ref.id;
    },
    deleteTeacher: (id) => deleteDoc(doc(db, 'teachers', id)),

    // ---------- Termine (Dokument-ID = Datum JJJJ-MM-TT) ----------
    async listDates() {
      return rows(await getDocs(collection(db, 'dates')))
        .map((d) => ({ date: d.id, classIds: d.classIds || [], note: d.note || '' }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    async addDates(list) {
      for (let i = 0; i < list.length; i += 400) {
        const b = writeBatch(db);
        list.slice(i, i + 400).forEach((d) =>
          b.set(doc(db, 'dates', d.date), { classIds: d.classIds || [], note: d.note || '' }));
        await b.commit();
      }
    },
    deleteDate: (date) => deleteDoc(doc(db, 'dates', date)),

    // ---------- Einträge (Dokument-ID = <klassenId>_<datum>) ----------
    async listEntries(classId) {
      const q = classId ? query(collection(db, 'entries'), where('classId', '==', classId)) : collection(db, 'entries');
      return rows(await getDocs(q))
        .map((e) => ({ ...e, updatedAt: ms(e.updatedAt), createdAt: ms(e.createdAt) }))
        .sort((a, b) => b.date.localeCompare(a.date));
    },
    async saveEntry(e, isNew) {
      const data = {
        classId: e.classId, date: e.date, teacherId: e.teacherId, teacherName: e.teacherName,
        quran: e.quran, bildung: e.bildung, themen: e.themen, bemerkungen: e.bemerkungen,
        updatedAt: serverTimestamp()
      };
      if (isNew) data.createdAt = serverTimestamp();
      await setDoc(doc(db, 'entries', `${e.classId}_${e.date}`), data, { merge: true });
    },
    deleteEntry: (classId, date) => deleteDoc(doc(db, 'entries', `${classId}_${date}`)),

    // ---------- Stoffverteilungspläne (PDF in Teilstücken in Firestore) ----------
    async getPlanMeta(classId) {
      const s = await getDoc(doc(db, 'plans', classId));
      return s.exists() ? { ...s.data(), updatedAt: ms(s.data().updatedAt) } : null;
    },
    async listPlanMetas() {
      const out = {};
      (await getDocs(collection(db, 'plans'))).forEach((d) => { out[d.id] = { ...d.data(), updatedAt: ms(d.data().updatedAt) }; });
      return out;
    },
    async getPlanBlob(classId) {
      const meta = await this.getPlanMeta(classId);
      if (!meta) return null;
      const parts = await Promise.all(Array.from({ length: meta.chunks }, (_, i) =>
        getDoc(doc(db, 'plans', classId, 'chunks', `${meta.version}_${i}`))));
      return new Blob(parts.map((p) => b64ToBytes(p.data().data)), { type: 'application/pdf' });
    },
    async uploadPlan(classId, file, onProgress = () => {}) {
      if (file.size > MAX_PDF) throw new Error('Die PDF-Datei ist größer als 20 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const n = Math.ceil(bytes.length / CHUNK);
      const version = Date.now().toString(36) + randomId(4);
      const old = await this.getPlanMeta(classId);
      for (let i = 0; i < n; i++) {
        await setDoc(doc(db, 'plans', classId, 'chunks', `${version}_${i}`),
          { data: bytesToB64(bytes.subarray(i * CHUNK, (i + 1) * CHUNK)) });
        onProgress((i + 1) / n);
      }
      await setDoc(doc(db, 'plans', classId), {
        fileName: file.name, size: file.size, chunks: n, version, updatedAt: serverTimestamp()
      });
      if (old) await removeChunks(classId, old);
    },
    async deletePlan(classId) {
      const old = await this.getPlanMeta(classId);
      if (!old) return;
      await deleteDoc(doc(db, 'plans', classId));
      await removeChunks(classId, old);
    },

    // ---------- Lehrer-Link ----------
    async getTeacherKey() {
      const s = await getDoc(doc(db, 'secrets', 'teacher'));
      return s.exists() ? s.data().key : null;
    },
    setTeacherKey: (key) => setDoc(doc(db, 'secrets', 'teacher'), { key })
  };

  async function removeChunks(classId, meta) {
    const b = writeBatch(db);
    for (let i = 0; i < meta.chunks; i++) b.delete(doc(db, 'plans', classId, 'chunks', `${meta.version}_${i}`));
    await b.commit();
  }
}
