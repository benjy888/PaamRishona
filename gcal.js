// חיבור ליומן Google. מבקש רק שתי הרשאות:
//   freebusy:    מתי עסוקים ומתי פנויים, בלי שמות של אירועים
//   app.created: יומן נפרד בשם ״פעם ראשונה״, שרק בו האפליקציה כותבת
import { googleClientId } from './config.js';

const SCOPES = ['https://www.googleapis.com/auth/calendar.freebusy', 'https://www.googleapis.com/auth/calendar.app.created'];
const API = 'https://www.googleapis.com/calendar/v3';
const NAME = 'פעם ראשונה';
let token = null, expires = 0, loading = null;

export const available = !!googleClientId;
export const hasToken = () => !!token && Date.now() < expires;

// טוענים מראש, כדי שחלון האישור ייפתח מיד בהקשה ולא ייחסם
export function preload() {
  if (!available) return Promise.reject(new Error('היומן לא הוגדר'));
  return (loading ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = ok; s.onerror = () => { loading = null; s.remove(); no(new Error('לא הצלחנו להגיע ל־Google. כדאי לבדוק את החיבור.')); };
    document.head.append(s);
  }));
}

export async function connect() {
  if (hasToken()) return;
  if (!globalThis.google?.accounts?.oauth2) await preload();
  await new Promise((ok, no) => {
    const oauth = google.accounts.oauth2;
    oauth.initTokenClient({
      client_id: googleClientId, scope: SCOPES.join(' '),
      callback: (r) => {
        if (r.error) return no(new Error('החיבור ליומן לא אושר.'));
        if (!oauth.hasGrantedAllScopes(r, ...SCOPES)) return no(new Error('כדי שזה יעבוד צריך לסמן את שתי ההרשאות במסך של Google.'));
        token = r.access_token; expires = Date.now() + (r.expires_in - 60) * 1000; ok();
      },
      error_callback: (e) => no(new Error(e.type === 'popup_failed_to_open' ? 'הדפדפן חסם את החלון של Google. כדאי לאשר חלונות קופצים ולנסות שוב.' : 'החלון של Google נסגר לפני שהחיבור הושלם.')),
    }).requestAccessToken({ prompt: '' });
  });
}

async function call(path, method = 'GET', body) {
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  if (r.status === 401) { token = null; throw new Error('החיבור ליומן פג. כדאי להקיש שוב.'); }
  if (!r.ok) throw Object.assign(new Error('היומן לא ענה. כדאי לנסות שוב.'), { status: r.status });
  return r.status === 204 ? null : r.json();
}

// רק טווחי זמן תפוסים. שמות האירועים לא מגיעים לכאן בכלל
export async function busy(days = 21) {
  const from = new Date(), to = new Date(+from + days * 864e5);
  const r = await call('/freeBusy', 'POST', { timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: 'primary' }] });
  const c = r.calendars.primary;
  if (c.errors) throw new Error('לא הצלחנו לקרוא את היומן. כדאי לנסות שוב.');
  return { at: +from, to: +to, blocks: c.busy.flatMap((b) => [+new Date(b.start), +new Date(b.end)]) };
}

export async function makeCalendar() {
  return (await call('/calendars', 'POST', { summary: NAME, timeZone: 'Asia/Jerusalem' })).id;
}
const path = (cal, ev = '') => `/calendars/${encodeURIComponent(cal)}/events${ev && '/' + encodeURIComponent(ev)}`;

// מעדכן אירוע קיים, ואם הוא נמחק יוצר חדש. מחזיר את היומן והאירוע
export async function saveEvent(cal, ev, data) {
  if (cal && ev) {
    try { return { cal, ev: (await call(path(cal, ev), 'PUT', data)).id }; } catch (e) { if (e.status !== 404 && e.status !== 410) throw e; }
  }
  if (cal) { try { return { cal, ev: (await call(path(cal), 'POST', data)).id }; } catch (e) { if (e.status !== 404) throw e; } }
  const fresh = await makeCalendar();
  return { cal: fresh, ev: (await call(path(fresh), 'POST', data)).id };
}
export async function dropEvent(cal, ev) {
  try { await call(path(cal, ev), 'DELETE'); } catch (e) { if (e.status !== 404 && e.status !== 410) throw e; }
}
export function disconnect() { if (hasToken()) globalThis.google?.accounts.oauth2.revoke(token); token = null; }

// חלונות שבהם כל מי שחיבר יומן פנוי. מחזיר עד count התחלות, לכל היותר אחת ביום
export function freeSlots(calendars, hours, { blocked = () => null, count = 4, now = new Date() } = {}) {
  const H = 36e5, half = H / 2, all = [];
  for (const c of calendars) for (let i = 0; i < c.blocks.length; i += 2) all.push([c.blocks[i] - half, c.blocks[i + 1] + half]);
  const until = Math.min(...calendars.map((c) => c.to)), out = [];
  for (let d = 0; d < 14 && out.length < count; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d), at = (h) => new Date(day).setHours(h, 0, 0, 0);
    const b = blocked(day);
    const ok = (s) => s > +now + H && s + hours * H <= until && !all.some(([x, y]) => s < y && s + hours * H > x) && !(b && s < +b.end + H && s + hours * H > +b.start - H);
    // קודם ערב, ולדברים ארוכים קודם בוקר. אחרי זה כל שעה סבירה
    const evening = [], daytime = [];
    for (let s = at(18); s + hours * H <= at(23) + 0; s += half) evening.push(s);
    for (let s = at(9); s < at(18); s += half) daytime.push(s);
    const s = (hours >= 5 ? [...daytime, ...evening] : [...evening, ...daytime]).find(ok);
    if (s) out.push(new Date(s));
  }
  return out;
}
