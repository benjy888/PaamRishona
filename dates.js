// חישובי תאריכים ליומן. בלי DOM, כדי שאפשר יהיה לבדוק אותם גם מחוץ לדפדפן.
// כל התאריכים כאן הם ימים שלמים בפורמט YYYY-MM-DD, ומחושבים ב־UTC כדי ששעון קיץ לא יזיז יום.

const DAY = 864e5;
export const parse = (s) => new Date(s + 'T00:00:00Z');
export const iso = (d) => d.toISOString().slice(0, 10);
export const addDays = (s, n) => iso(new Date(parse(s).getTime() + n * DAY));
export const diffDays = (from, to) => Math.round((parse(to) - parse(from)) / DAY);
// היום המקומי של המכשיר, לא של UTC
export const today = (now = new Date()) => iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));

/* ---------- לוח עברי ---------- */
// לחישוב משתמשים בשמות החודשים באנגלית, שהם קבועים. להצגה משתמשים בעברית.
const heb = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const hebLabel = new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const cache = new Map();
export function hebrew(s) {
  let h = cache.get(s);
  if (!h) {
    const p = Object.fromEntries(heb.formatToParts(parse(s)).map((x) => [x.type, x.value]));
    h = { day: +p.day, month: p.month, year: +p.year };
    if (cache.size > 5000) cache.clear();
    cache.set(s, h);
  }
  return h;
}
export const hebrewLabel = (s) => hebLabel.format(parse(s));
const isLeap = (y) => (7 * y + 1) % 19 < 7;

// החודש שבו התאריך נופל בשנה עברית נתונה: אדר של שנה רגילה נופל באדר ב׳ בשנה מעוברת,
// ואדר א׳ או ב׳ נופלים באדר בשנה רגילה.
function monthIn(month, year) {
  if (!month.startsWith('Adar')) return month;
  if (!isLeap(year)) return 'Adar';
  return month === 'Adar I' ? 'Adar I' : 'Adar II';
}

// המופע הבא של תאריך עברי, מהיום from והלאה (כולל from)
export function nextHebrew(orig, from) {
  const o = hebrew(orig);
  let prev = null;
  for (let n = 0; n < 420; n++) {
    const s = addDays(from, n), h = hebrew(s), want = monthIn(o.month, h.year);
    if (h.month === want && h.day === o.day) return s;
    // יום 30 שלא קיים השנה: עוברים לראשון בחודש הבא
    if (o.day === 30 && h.day === 1 && prev && prev.month === monthIn(o.month, prev.year) && prev.day === 29) return s;
    prev = h;
  }
  return null;
}

// המופע הבא של תאריך לועזי שחוזר כל שנה. 29 בפברואר עובר ל־1 במרץ בשנה לא מעוברת.
export function nextGregorian(orig, from) {
  const [, m, d] = orig.split('-').map(Number), y0 = +from.slice(0, 4);
  for (const y of [y0, y0 + 1]) {
    let s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (iso(parse(s)) !== s) s = `${y}-03-01`;
    if (s >= from) return s;
  }
  return null;
}

// מתי התאריך יופיע בפעם הבאה (או מתי התקופה העמוסה פעילה), ואיזה מספר זה
export function occurrence(x, from) {
  if (x.kind === 'busy' && x.end) {
    if (x.end < from) return null;
    return { date: x.date < from ? from : x.date, start: x.date, end: x.end, n: null };
  }
  if (!x.yearly) return x.date >= from ? { date: x.date, n: null } : null;
  const date = x.hebrew ? nextHebrew(x.date, from) : nextGregorian(x.date, from);
  if (!date) return null;
  const n = x.noYear ? null : x.hebrew ? hebrew(date).year - hebrew(x.date).year : +date.slice(0, 4) - +x.date.slice(0, 4);
  return { date, n: n > 0 ? n : null };
}

// כל הימים בטווח [first, last] שבהם התאריך מופיע, לתצוגת החודש
export function daysIn(x, first, last) {
  if (x.kind === 'busy' && x.end) {
    const out = [];
    for (let s = x.date < first ? first : x.date; s <= last && s <= x.end; s = addDays(s, 1)) out.push(s);
    return out;
  }
  if (!x.yearly) return x.date >= first && x.date <= last ? [x.date] : [];
  const out = [];
  for (let s = first; s <= last;) {
    const o = occurrence(x, s);
    if (!o || o.date > last) break;
    out.push(o.date); s = addDays(o.date, 1);
  }
  return out;
}

/* ---------- מילים ---------- */
// ״שנתיים ביחד״, ״יום הולדת 24״
export function years(n) { return n === 1 ? 'שנה' : n === 2 ? 'שנתיים' : `${n} שנים`; }
export function label(x, n) {
  if (!n) return x.title;
  if (x.kind === 'birthday') return `${x.title}: יום הולדת ${n}`;
  if (x.kind === 'anniversary') return `${x.title}: ${years(n)} ביחד`;
  return x.title;
}
export function inDays(n) {
  return n === 0 ? 'היום' : n === 1 ? 'מחר' : n === 2 ? 'מחרתיים' : n < 7 ? `בעוד ${n} ימים` : n === 7 ? 'בעוד שבוע' : n < 14 ? `בעוד ${n} ימים` : n === 14 ? 'בעוד שבועיים' : `בעוד ${n} ימים`;
}

/* ---------- משימות שחוזרות ---------- */
// המועד הבא נספר מהמועד הקודם, לא מהיום. חודש: אותו יום בחודש, או היום האחרון אם אין כזה.
export function nextDue(due, { every = 1, unit = 'week' } = {}) {
  if (unit === 'day') return addDays(due, every);
  if (unit === 'week') return addDays(due, 7 * every);
  const d = parse(due), y = d.getUTCFullYear(), m = d.getUTCMonth() + every;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last))));
}

// לאיזו קבוצה משימה שייכת: באיחור, היום, השבוע, אחר כך, בלי תאריך
export function dueGroup(due, t) {
  if (!due) return 'none';
  const n = diffDays(t, due);
  return n < 0 ? 'late' : n === 0 ? 'today' : n <= 6 ? 'week' : 'later';
}
