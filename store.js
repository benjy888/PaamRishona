// שכבת הנתונים. אותו ממשק לשני מצבים:
//   local: הכול נשמר במכשיר הזה (לניסיון)
//   cloud: Firestore, מסונכרן בין שני הטלפונים
import { firebaseConfig } from './config.js';

// אוספים חדשים מוסיפים גם כאן וגם ב־firestore.rules
export const COLS = ['ideas', 'votes', 'memories', 'dates', 'shop', 'tasks', 'decisions', 'goals'];
const empty = () => ({ couple: null, ...Object.fromEntries(COLS.map((c) => [c, {}])) });

export function newCode() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const out = [];
  while (out.length < 24) {
    for (const b of crypto.getRandomValues(new Uint8Array(32))) {
      if (b < 248 && out.length < 24) out.push(abc[b % 31]);
    }
  }
  return out.join('');
}

function applyPatch(obj, patch) {
  const next = { ...obj };
  for (const [k, v] of Object.entries(patch)) {
    if (k.includes('.')) {
      const [a, b] = k.split('.');
      next[a] = { ...(next[a] || {}), [b]: v };
    } else next[k] = v;
  }
  return next;
}

class LocalStore {
  mode = 'local';
  state = empty();
  async start(code, onChange) {
    this.key = 'pr:data:' + code;
    this.onChange = onChange;
    this.load();
    addEventListener('storage', (e) => { if (e.key === this.key) { this.load(); onChange(); } });
    return !!this.state.couple;
  }
  load() {
    let raw = null;
    try { raw = localStorage.getItem(this.key); } catch { /* אין אחסון */ }
    if (raw) this.state = { ...empty(), ...JSON.parse(raw) };
  }
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.state)); }
    catch { throw new Error('אין מספיק מקום במכשיר. אפשר לשמור בלי תמונה.'); }
    this.onChange();
  }
  async createCouple(data) { this.state.couple = data; this.save(); }
  async patchCouple(p) { this.state.couple = applyPatch(this.state.couple, p); this.save(); }
  async set(col, id, data) { this.state[col] = { ...this.state[col], [id]: data }; this.save(); }
  async patch(col, id, p) { await this.set(col, id, applyPatch(this.state[col][id], p)); }
  async del(col, id) { const c = { ...this.state[col] }; delete c[id]; this.state[col] = c; this.save(); }
}

class CloudStore {
  mode = 'cloud';
  state = empty();
  async start(code, onChange) {
    this.onChange = onChange;
    const fb = (this.fb = await import('./vendor/firebase.js'));
    if (!this.db) {
      this.app = fb.initializeApp(firebaseConfig);
      this.db = fb.initializeFirestore(this.app, {
        localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }),
      });
    }
    const auth = fb.getAuth(this.app);
    await auth.authStateReady();
    if (!auth.currentUser) await fb.signInAnonymously(auth);
    this.code = code;
    const root = fb.doc(this.db, 'couples', code);
    const fail = (e) => onChange(e);
    const first = new Promise((res, rej) => {
      fb.onSnapshot(root, (s) => {
        // בלי רשת ובלי עותק מקומי עדיין לא יודעים אם הזוג קיים
        if (!s.exists() && s.metadata.fromCache) return;
        this.state.couple = s.exists() ? s.data() : null;
        res(s.exists());
        onChange();
      }, (e) => { rej(e); fail(e); });
    });
    for (const col of COLS) {
      fb.onSnapshot(fb.collection(root, col), (s) => {
        const next = {};
        s.forEach((d) => { next[d.id] = d.data(); });
        this.state[col] = next;
        onChange();
      }, fail);
    }
    return first;
  }
  ref(col, id) {
    return col ? this.fb.doc(this.db, 'couples', this.code, col, id) : this.fb.doc(this.db, 'couples', this.code);
  }
  // לא מחכים לשרת: Firestore שומר מקומית ומסנכרן כשיש רשת
  send(p) { p.catch((e) => this.onError?.(e)); }
  async createCouple(data) { this.state.couple = data; this.send(this.fb.setDoc(this.ref(), data)); }
  // מעדכנים מיד גם את המסך, בלי לחכות לסנכרון
  async patchCouple(p) { this.state.couple = applyPatch(this.state.couple, p); this.onChange?.(); this.send(this.fb.updateDoc(this.ref(), p)); }
  async set(col, id, data) { this.state[col] = { ...this.state[col], [id]: data }; this.onChange?.(); this.send(this.fb.setDoc(this.ref(col, id), data)); }
  async patch(col, id, p) { this.state[col] = { ...this.state[col], [id]: applyPatch(this.state[col][id], p) }; this.onChange?.(); this.send(this.fb.updateDoc(this.ref(col, id), p)); }
  async del(col, id) { const c = { ...this.state[col] }; delete c[id]; this.state[col] = c; this.onChange?.(); this.send(this.fb.deleteDoc(this.ref(col, id))); }
}

// ?local בכתובת: עובדים רק במכשיר הזה, גם כשיש Firebase. לבדיקות, בלי לגעת במידע האמיתי.
export const forcedLocal = new URLSearchParams(location.search).has('local');
export const makeStore = () => (firebaseConfig && !forcedLocal ? new CloudStore() : new LocalStore());
