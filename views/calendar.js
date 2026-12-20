// מסך: יומן. הימים החשובים של כל אחד ושל שניכם, על לוח שנה שתלוי על הקיר.
import { icon } from '../art.js';
import { newCode } from '../store.js';
import { ctx, $, esc, S, C, me, them, other, colorOf, nameOf, fmt, seg, toast, openSheet, closeSheet } from '../ui.js';
import { today, parse, iso, addDays, diffDays, occurrence, daysIn, label, inDays, hebrewLabel } from '../dates.js';

export const KINDS = { birthday: 'יום הולדת', anniversary: 'יום שנה', family: 'משפחה', busy: 'תקופה עמוסה', other: 'אחר' };
const YEARLY = new Set(['birthday', 'anniversary', 'family']);
const show = (s, o) => fmt(parse(s), { timeZone: 'UTC', ...o });
const dayLine = (s) => show(s, { weekday: 'long', day: 'numeric', month: 'long' });
let month = null; // החודש שמוצג, YYYY-MM

const list = () => Object.entries(S().dates || {}).map(([id, x]) => ({ ...x, id }));

// מה מגיע מהיום והלאה, לפי הסדר
// 385 ימים: שנה עברית מעוברת ארוכה משנה לועזית
export function upcoming(within = 385, max = Infinity) {
  const t = today();
  return list().map((x) => ({ x, o: occurrence(x, t) }))
    .filter(({ o }) => o && diffDays(t, o.date) <= within)
    .sort((a, b) => a.o.date.localeCompare(b.o.date) || a.x.title.localeCompare(b.x.title))
    .slice(0, max);
}

// תקופה עמוסה של אחד מכם בשבוע הקרוב. אז מציעים קודם רעיונות של חצי שעה.
export function busySoon() {
  const t = today(), last = addDays(t, 6);
  const x = list().find((d) => d.kind === 'busy' && d.end && d.date <= last && d.end >= t);
  if (!x) return null;
  const end = show(x.end, { day: 'numeric', month: 'long' });
  const who = x.owner === 'both' ? 'שניכם בתקופה עמוסה' : x.owner === ctx.who ? 'יש לך תקופה עמוסה' : `ל${esc(nameOf(x.owner))} יש תקופה עמוסה`;
  return { x, note: `${who} עד ${end}, אז מתחילים מרעיונות של חצי שעה.` };
}

// יום שנה בשבועיים הקרובים: הצעה לתכנן לכבודו משהו
export function anniversarySoon() {
  const hit = upcoming(14).find(({ x }) => x.kind === 'anniversary');
  if (!hit) return '';
  const days = diffDays(today(), hit.o.date), mine = C().turn === ctx.who && !C().plan;
  return `<div class="napkin soon"><p><b>${inDays(days)}: ${esc(label(hit.x, hit.o.n))}.</b> אולי לתכנן לכבוד זה פעם ראשונה?</p>${mine ? '<button class="link" data-act="plan">לתכנן</button>' : ''}</div>`;
}

const dot = (x) => `<i style="--dot:${colorOf(x.owner)}"></i>`;
export function dateRow(x, o) {
  const t = today(), days = diffDays(t, o.date);
  const when = x.kind === 'busy' ? (x.date <= t ? `עד ${dayLine(x.end)}` : `${dayLine(x.date)} עד ${show(x.end, { day: 'numeric', month: 'long' })}`) : `${dayLine(o.date)}${x.hebrew ? `, ${hebrewLabel(o.date)}` : ''}`;
  return `<button class="when-row" data-act="editDate" data-id="${esc(x.id)}">${dot(x)}<span><b>${esc(label(x, o.n))}</b><span>${when}</span></span><span class="in">${x.kind === 'busy' && x.date <= t ? 'עכשיו' : inDays(days)}</span></button>`;
}

export function calView() {
  const t = today();
  month ||= t.slice(0, 7);
  const first = `${month}-01`, start = parse(first), lead = start.getUTCDay();
  const last = iso(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)));
  const byDay = {};
  for (const x of list()) for (const d of daysIn(x, first, last)) (byDay[d] ||= []).push(x);
  const cells = Array.from({ length: lead }, () => '<span></span>').join('')
    + Array.from({ length: diffDays(first, last) + 1 }, (_, n) => {
      const d = addDays(first, n), xs = byDay[d] || [];
      const names = xs.map((x) => x.title).join(', ');
      return `<button class="day${d === t ? ' now' : ''}${xs.some((x) => x.kind === 'busy') ? ' busy' : ''}" data-act="calDay" data-id="${d}" aria-label="${show(d, { day: 'numeric', month: 'long' })}${names ? `: ${esc(names)}` : ''}"${d === t ? ' aria-current="date"' : ''}><span>${n + 1}</span><span class="dots">${xs.slice(0, 3).map(dot).join('')}</span></button>`;
    }).join('');
  const hebrewSpan = [...new Set([hebrewLabel(first), hebrewLabel(last)].map((s) => s.replace(/^\d+ ב?/, '')))].join('–');
  const next = upcoming(385, 12);
  return `<h1>יומן</h1><p class="lead">הימים החשובים של שניכם, ומתי מישהו עמוס.</p>
    <section class="wall-cal" aria-label="לוח החודש">
      <header><button class="nav-month" data-act="month" data-id="-1" aria-label="החודש הקודם">${icon('right')}</button>
        <div><h2>${show(first, { month: 'long', year: 'numeric' })}</h2><span class="hint">${hebrewSpan}</span></div>
        <button class="nav-month" data-act="month" data-id="1" aria-label="החודש הבא">${icon('left')}</button></header>
      <div class="week">${['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="days">${cells}</div>
      ${month !== t.slice(0, 7) ? '<button class="link" data-act="month" data-id="0">לחזור לחודש הזה</button>' : ''}
    </section>
    <div class="legend"><span>${dot({ owner: ctx.who })}${esc(me().name)}</span><span>${dot({ owner: other() })}${esc(them().name)}</span><span>${dot({ owner: 'both' })}שניכם</span></div>
    <button class="btn wide" data-act="newDate">להוסיף תאריך</button>
    <section class="section"><h2>בקרוב</h2>
    ${next.length ? `<div class="when-list">${next.map(({ x, o }) => dateRow(x, o)).join('')}</div>` : `<p>עוד אין כאן תאריכים. אפשר להתחיל מימי ההולדת של שניכם.</p>`}</section>`;
}

/* ---------- טופס ---------- */
function dateForm(id, pre = {}) {
  const was = id ? S().dates[id] : null;
  const x = was || { title: '', owner: ctx.who, kind: 'birthday', date: today(), end: null, yearly: true, hebrew: false, noYear: false, notes: '', ...pre };
  const busy = x.kind === 'busy';
  openSheet(was ? esc(was.title) : 'תאריך חדש', `<form data-form="date" class="stack"><input type="hidden" name="id" value="${esc(id || '')}">
    <label>מה קורה<input name="title" required maxlength="40" value="${esc(x.title)}" placeholder="יום ההולדת של סבתא"></label>
    <div><span class="label">סוג</span>${seg('kind', Object.entries(KINDS), x.kind, '', 'data-change="dateKind"')}</div>
    <div><span class="label">של מי</span>${seg('owner', [[ctx.who, me().name], [other(), them().name], ['both', 'של שנינו']].map(([k, v]) => [k, esc(v)]), x.owner)}</div>
    <div class="pair"><label><span data-from>${busy ? 'מתאריך' : 'תאריך'}</span><input type="date" name="date" required value="${esc(x.date)}" data-change="dateDay"></label>
      <label data-busy ${busy ? '' : 'hidden'}>עד תאריך<input type="date" name="end" value="${esc(x.end || x.date)}"></label></div>
    <div data-yearly ${busy ? 'hidden' : ''} class="stack" style="gap:0">
      <label class="check"><input type="checkbox" name="yearly" ${x.yearly ? 'checked' : ''}>חוזר כל שנה</label>
      <label class="check"><input type="checkbox" name="hebrew" ${x.hebrew ? 'checked' : ''}>לפי התאריך העברי <span class="hint" id="hebDay">(${hebrewLabel(x.date)})</span></label>
      <label class="check"><input type="checkbox" name="noYear" ${x.noYear ? 'checked' : ''}>לא יודעים באיזו שנה זה התחיל</label></div>
    <label>הערות לשניכם<textarea name="notes" maxlength="300">${esc(x.notes)}</textarea></label>
    <label>פתק רק בשבילך <span class="hint">(למשל רעיונות למתנה)</span><textarea class="hand" name="secret" maxlength="300">${esc(x.secret?.[ctx.who])}</textarea></label>
    <p class="hint">${esc(them().name)} לא רואה את הפתק במסך. הוא עדיין נשמר במידע המשותף שלכם, כמו ההפתעות.</p>
    <button class="btn wide">לשמור</button>
    ${was ? `<div class="row"><button type="button" class="link" data-act="dateToGoogle" data-id="${esc(id)}">להוסיף ליומן Google</button><button type="button" class="link" data-act="delDate" data-id="${esc(id)}">למחוק</button></div>` : ''}</form>`);
}

// קישור ליצירת אירוע ביומן Google, כמו בתוכנית של פעם ראשונה
function googleUrl(x) {
  const o = occurrence(x, today()) || { date: x.date, n: null };
  const start = x.kind === 'busy' ? x.date : o.date, end = addDays(x.kind === 'busy' ? x.end : o.date, 1);
  // אירוע שחוזר כל שנה בלי מספר, כדי שבשנה הבאה לא יהיה כתוב גיל ישן
  const recur = x.yearly && !x.hebrew && x.kind !== 'busy';
  const text = !recur ? label(x, o.n) : x.kind === 'birthday' || x.kind === 'anniversary' ? `${x.title}: ${KINDS[x.kind]}` : x.title;
  const q = new URLSearchParams({ action: 'TEMPLATE', text, dates: `${start.replaceAll('-', '')}/${end.replaceAll('-', '')}`, details: x.notes || '' });
  if (recur) q.set('recur', 'RRULE:FREQ=YEARLY');
  return `https://calendar.google.com/calendar/render?${q}`;
}

export const acts = {
  month(el) {
    const n = +el.dataset.id, d = parse(`${month}-01`);
    month = n ? iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))).slice(0, 7) : today().slice(0, 7);
    ctx.render();
  },
  newDate: () => dateForm(null),
  editDate: (el) => dateForm(el.dataset.id),
  calDay(el) {
    const d = el.dataset.id, xs = list().filter((x) => daysIn(x, d, d).length);
    if (!xs.length) return dateForm(null, { date: d, kind: 'other', yearly: false });
    openSheet(dayLine(d), `<div class="when-list">${xs.map((x) => dateRow(x, occurrence(x, d))).join('')}</div>
      <button class="btn wide soft" style="margin-top:1rem" data-act="newDateOn" data-id="${d}">להוסיף בתאריך הזה</button>`);
  },
  newDateOn: (el) => dateForm(null, { date: el.dataset.id, kind: 'other', yearly: false }),
  dateToGoogle(el) {
    const x = S().dates[el.dataset.id];
    window.open(googleUrl(x), '_blank', 'noopener');
    if (x.hebrew && x.yearly) toast('ביומן Google אין חזרה לפי התאריך העברי, אז נוסף רק המועד הקרוב.');
  },
  async delDate(el) {
    if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'למחוק אצל שניכם? להקיש שוב'; return; }
    closeSheet(); await ctx.store.del('dates', el.dataset.id); toast('נמחק מהיומן');
  },
};

export const forms = {
  async date(f) {
    const id = f.get('id') || newCode().slice(0, 10), was = S().dates[id], kind = f.get('kind');
    const date = f.get('date'), end = f.get('end') || date, busy = kind === 'busy';
    if (busy && end < date) return toast('תאריך הסיום לפני תאריך ההתחלה.');
    const yearly = !busy && !!f.get('yearly'), mine = f.get('secret').trim();
    const secret = { ...(was?.secret || {}) };
    if (mine) secret[ctx.who] = mine; else delete secret[ctx.who];
    await ctx.store.set('dates', id, {
      title: f.get('title').trim(), owner: f.get('owner'), kind, date, end: busy ? end : null,
      yearly, hebrew: yearly && !!f.get('hebrew'), noYear: yearly && !!f.get('noYear'),
      notes: f.get('notes').trim(), secret, by: was?.by || ctx.who, createdAt: was?.createdAt || Date.now(),
    });
    closeSheet(); month = date.slice(0, 7); ctx.render(); toast('נשמר ביומן');
  },
};

export const changes = {
  dateKind(el) {
    const f = el.form, busy = el.value === 'busy';
    $('[data-busy]', f).hidden = !busy; $('[data-yearly]', f).hidden = busy;
    $('[data-from]', f).textContent = busy ? 'מתאריך' : 'תאריך';
    if (YEARLY.has(el.value)) f.yearly.checked = true;
    if (el.value === 'other') f.yearly.checked = false;
  },
  dateDay(el) { if (el.value) $('#hebDay').textContent = `(${hebrewLabel(el.value)})`; const e = el.form.end; if (e && e.value < el.value) e.value = el.value; },
};
