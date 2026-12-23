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
    const first = new Promise((res, rej) => {
      this.listen('couple', root, (s) => {
        // בלי רשת ובלי עותק מקומי עדיין לא יודעים אם הזוג קיים
        if (!s.exists() && s.metadata.fromCache) return;
        this.state.couple = s.exists() ? s.data() : null;
        res(s.exists());
        onChange();
      }, rej);
    });
    for (const col of COLS) {
      this.listen(col, fb.collection(root, col), (s) => {
        const next = {};
        s.forEach((d) => { next[d.id] = d.data(); });
        this.state[col] = next;
        onChange();
      });
    }
    if (!this.wired) {
      this.wired = true;
      const again = () => this.relisten();
      addEventListener('online', again);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
    }
    return first;
  }

  // מה שלא מסתנכרן כרגע ('read:shop', 'write:tasks', 'slow'). ההודעה נשארת על המסך עד שזה מסתדר
  issues = new Map();
  report(key, err) {
    if (err ? this.issues.get(key) === err : !this.issues.has(key)) return;
    if (err) this.issues.set(key, err); else this.issues.delete(key);
    this.onSync?.(this.issues);
  }

  // Firestore לא מנסה שוב מאזין שהשרת דחה: הוא פשוט נעצר, והטלפון מפסיק לקבל עדכונים.
  // לכן שומרים איך להאזין, ומנסים שוב רק את מי שנעצר: כשחוזרים לאפליקציה, כשהרשת חוזרת,
  // ובזמן שהאפליקציה פתוחה אחרי המתנה שגדלה פי 2 בכל פעם (30 שניות עד 10 דקות).
  // מאזין שעובד לא נוגעים בו: כל חיבור מחדש עולה קריאות, ובתוכנית החינמית יש מכסה יומית.
  subs = {};
  waits = {};
  listen(key, target, onData, onFail) {
    const old = this.subs[key];
    old?.unsub();
    clearTimeout(old?.timer);
    const sub = (this.subs[key] = { target, onData, dead: false });
    sub.unsub = this.fb.onSnapshot(target, { includeMetadataChanges: true }, (s) => {
      // שינוי שהוא רק ״השרת אישר״ לא צריך לצייר מחדש את המסך
      if (!sub.seen || !s.docChanges || s.docChanges().length) onData(s);
      sub.seen = true;
      if (!s.metadata.fromCache) { this.waits[key] = 0; this.report('read:' + key, null); }
    }, (e) => {
      console.error('sync read', key, e);
      sub.dead = true;
      onFail?.(e);
      this.report('read:' + key, e);
      const wait = (this.waits[key] = Math.min((this.waits[key] || 15000) * 2, 600000));
      // ברקע לא מנסים. כשחוזרים לאפליקציה מנסים מיד
      sub.timer = setTimeout(() => { if (!document.hidden) this.retry(key); }, wait);
    });
  }
  retry(key) { const s = this.subs[key]; if (s?.dead) this.listen(key, s.target, s.onData); }
  relisten() { for (const key in this.subs) this.retry(key); }

  ref(col, id) {
    return col ? this.fb.doc(this.db, 'couples', this.code, col, id) : this.fb.doc(this.db, 'couples', this.code);
  }
  // לא מחכים לשרת: מעדכנים מיד את המסך, ו־Firestore שולח כשיש רשת.
  // אם השרת דוחה, מחזירים את המסך למה שהיה ומשאירים הודעה. אם זה לוקח יותר מדי זמן, גם.
  pending = 0;
  send(col, p, undo) {
    this.pending++;
    const slow = setTimeout(() => this.report('slow', true), 20000);
    p.then(() => this.report('write:' + col, null), (e) => {
      console.error('sync write', col, e);
      if (undo?.()) this.onChange?.();
      this.report('write:' + col, e);
    }).finally(() => { clearTimeout(slow); if (!--this.pending) this.report('slow', null); });
  }
  // מחזיר את מה שהיה לפני השינוי, רק אם אף אחד לא שינה את זה מאז
  undoFor(col, id, mine) {
    const before = this.state[col][id];
    return () => {
      if (this.state[col][id] !== mine) return false;
      this.put(col, id, before);
      return true;
    };
  }
  put(col, id, v) {
    const c = { ...this.state[col] };
    if (v === undefined) delete c[id]; else c[id] = v;
    this.state[col] = c;
  }
  change(col, id, v, write) {
    const undo = this.undoFor(col, id, v);
    this.put(col, id, v);
    this.onChange?.();
    this.send(col, write, undo);
  }
  async createCouple(data) { this.state.couple = data; this.send('couple', this.fb.setDoc(this.ref(), data)); }
  async patchCouple(p) {
    const before = this.state.couple, next = applyPatch(before, p);
    this.state.couple = next;
    this.onChange?.();
    this.send('couple', this.fb.updateDoc(this.ref(), p), () => this.state.couple === next && ((this.state.couple = before), true));
  }
  async set(col, id, data) { this.change(col, id, data, this.fb.setDoc(this.ref(col, id), data)); }
  async patch(col, id, p) { this.change(col, id, applyPatch(this.state[col][id], p), this.fb.updateDoc(this.ref(col, id), p)); }
  async del(col, id) { this.change(col, id, undefined, this.fb.deleteDoc(this.ref(col, id))); }
}

// ?local בכתובת: עובדים רק במכשיר הזה, גם כשיש Firebase. לבדיקות, בלי לגעת במידע האמיתי.
export const forcedLocal = new URLSearchParams(location.search).has('local');
export const makeStore = () => (firebaseConfig && !forcedLocal ? new CloudStore() : new LocalStore());
