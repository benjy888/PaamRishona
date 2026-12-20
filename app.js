import { IDEAS, RITUAL, CATS, SIZES } from './ideas.js';
import { cup, art, icon } from './art.js';
import { makeStore, newCode, forcedLocal } from './store.js';
import * as gcal from './gcal.js';
import { PLACES, shabbatFor, inShabbat } from './shabbat.js';
import { ctx, $, esc, disk, S, C, me, other, them, g, allIdeas, ideaById, vote, openIdeas, matches, fmt, hour, dayName, longDate, table, seg, toast, openSheet, closeSheet } from './ui.js';
import { todayView } from './views/today.js';
import * as cal from './views/calendar.js';
import * as home from './views/home.js';
import * as goals from './views/goals.js';
import { today as dayNow, addDays } from './dates.js';

const view = $('#view'), nav = $('#nav'), sheet = $('#sheet'), party = $('#party');
const CUP_COLORS = { '#FF6F91': 'ורוד', '#3A4FE0': 'כחול', '#1F8A5B': 'ירוק', '#FF8A5C': 'אפרסק', '#8A4FC7': 'סגול', '#2FA9C9': 'טורקיז' };
const CLOTHS = { pistachio: 'פיסטוק', sea: 'ים', grapefruit: 'אשכולית', lemon: 'לימון', night: 'לילה' };
const CLOTH_COLORS = { pistachio: '#A5D69A', sea: '#8CC9EF', grapefruit: '#FFA9AE', lemon: '#FFD54A', night: '#2B1036' };
const LATTES = { heart: 'לב', leaf: 'עלה', swirl: 'מערבולת' };

const store = makeStore();
ctx.store = store;
// ?local שומר את מי שמשתמש במכשיר בנפרד, כדי לא לנתק את השולחן האמיתי
const ME = forcedLocal ? 'pr:me:local' : 'pr:me';
// tab: המסך בסרגל. sub: המסך בתוך השולחן (השבוע, לבחור, אלבום)
let code = null, tab = 'today', sub = 'week', back = 'today', size = null, albumTab = 'all';
let wakeShabbat = false, busyDrag = false, lastVote = null, started = null;

/* ---------- רעיונות ---------- */
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) / 2 ** 32;
// רעיון שהצד השני כבר רצה מופיע קצת קודם, בלי לגלות את זה
// בתקופה עמוסה מתחילים מרעיונות של חצי שעה, עד שבוחרים אחרת
const curSize = () => size ?? (cal.busySoon() ? 'half' : 'all');
const deck = () => openIdeas().filter((i) => !vote(ctx.who, i.id) && (curSize() === 'all' || i.size === curSize()))
  .sort((x, y) => rank(x) - rank(y))
  // שני כרטיסים רצופים לא באותו צבע
  .reduce((out, i, n, all) => {
    if (!n) { const rest = [...all]; while (rest.length) { const k = rest.findIndex((r) => r.cat !== out.at(-1)?.cat); out.push(...rest.splice(Math.max(k, 0), 1)); } }
    return out;
  }, []);
const rank = (i) => hash(ctx.who + i.id) - (vote(other(), i.id) === 'yes' ? 0.45 : 0);

/* ---------- תאריכים ---------- */
const toInput = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

function slots() {
  const now = new Date(), out = [];
  const at = (day, h, m = 0) => {
    const d = new Date(now); d.setDate(d.getDate() + ((day - d.getDay() + 7) % 7)); d.setHours(h, m, 0, 0);
    if (d <= now) d.setDate(d.getDate() + 7);
    return d;
  };
  const tonight = new Date(now); tonight.setHours(20, 0, 0, 0);
  if (tonight - now > 45 * 6e4 && !inShabbat(tonight, C().place)) out.push(['הערב', tonight]);
  out.push(['חמישי בערב', at(4, 20)], ['שישי בבוקר', at(5, 10)]);
  let end = shabbatFor(now, C().place).end;
  if (end < now) end = shabbatFor(new Date(+now + 2 * 864e5), C().place).end;
  const motz = new Date(Math.ceil((+end + 60 * 6e4) / 18e5) * 18e5);
  if (motz.getHours() < 22 && motz.getDay() === 6) out.push(['מוצאי שבת', motz]);
  const seen = new Set();
  return out.filter(([, d]) => !seen.has(+d) && seen.add(+d)).sort((a, b) => a[1] - b[1]);
}

/* ---------- יומן Google ---------- */
const HOURS = { half: 1, eve: 3, day: 5 };
const linked = (p = ctx.who) => !!C()[`cal_${p}`];
const planMark = (p) => `${p.when}|${p.ideaId}|${p.bring}`;
const inCalendar = () => C().plan?.[`mark_${ctx.who}`] === planMark(C().plan);
async function refreshBusy() { await store.patchCouple({ [`busy_${ctx.who}`]: await gcal.busy() }); }
function shared(hours, okShabbat) {
  const cals = ['a', 'b'].filter((p) => linked(p) && C()[`busy_${p}`]?.to > Date.now()).map((p) => C()[`busy_${p}`]);
  if (!cals.length) return null;
  const blocked = (day) => (okShabbat || !C().quiet ? null : shabbatFor(new Date(+day + 12 * 36e5), C().place));
  return { both: cals.length === 2, list: gcal.freeSlots(cals, hours, { blocked }) };
}
// מוחק אירוע של תוכנית שבוטלה, ואז כותב את התוכנית הנוכחית
async function syncCalendar() {
  const drop = C()[`drop_${ctx.who}`];
  if (drop) { await gcal.dropEvent(C()[`cal_${ctx.who}`], drop); await store.patchCouple({ [`drop_${ctx.who}`]: null }); }
  const p = C().plan;
  if (!p || inCalendar()) return;
  const z = (t) => ({ dateTime: new Date(t).toISOString(), timeZone: 'Asia/Jerusalem' });
  const r = await gcal.saveEvent(C()[`cal_${ctx.who}`], p[`ev_${ctx.who}`], {
    summary: `פעם ראשונה עם ${them().name}`, description: p.bring ? `ללבוש ולהביא: ${p.bring}` : '',
    start: z(p.when), end: z(p.when + HOURS[ideaById(p.ideaId).size] * 36e5), reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 120 }] },
  });
  await store.patchCouple({ [`cal_${ctx.who}`]: r.cal, [`plan.ev_${ctx.who}`]: r.ev, [`plan.mark_${ctx.who}`]: planMark(p) });
}

/* ---------- רכיבים ---------- */
const calBtn = (cls = '') => (gcal.available && linked() && inCalendar() ? `<button class="btn ${cls}" disabled>${icon('yes')}ביומן שלך</button>` : `<button class="btn ${cls}" data-act="calendar">${C().plan?.[`ev_${ctx.who}`] ? 'לעדכן ביומן' : 'להוסיף ליומן'}</button>`);
const mini = (i, act = 'idea') => `<button class="mini ${i.cat}" data-act="${act}" data-id="${esc(i.id)}">${art(i.cat, i.art)}<b>${esc(i.title)}</b></button>`;
const choiceRow = (i, checked) => `<label class="choice ${i.cat}"><input type="radio" name="idea" value="${esc(i.id)}" ${checked ? 'checked' : ''} required><span class="pic">${art(i.cat, i.art)}</span><span><b>${esc(i.title)}</b><span>${SIZES[i.size]}${i.shabbat ? ', מתאים לשבת' : ''}</span></span></label>`;


/* ---------- מסך: השבוע ---------- */
function weekView() {
  const c = C(), p = c.plan, now = Date.now(), list = matches();
  let h, lead, box, gap = 102, lidOver = null;
  const waiting = store.mode === 'cloud' && !c.joined;

  if (!p) {
    const mine = c.turn === ctx.who;
    h = mine ? 'התור שלך לתכנן' : `התור של ${esc(them().name)} לתכנן`;
    lead = mine ? 'לבחור משהו ששניכם עוד לא עשיתם, ולקבוע מתי.' : `כשיהיה תאריך, הוא יחכה לך כאן. מה עושים? את זה רק ${esc(them().name)} ${g('יודע', 'יודעת', them())}.`;
    box = mine
      ? `<div class="row"><button class="btn" data-act="plan">לתכנן פעם ראשונה</button></div><button class="link" data-act="swap">השבוע עדיף שהתור יעבור ל${esc(them().name)}</button>`
      : `<div class="row"><button class="btn" data-act="nudge">לשלוח תזכורת ל${esc(them().name)}</button></div><button class="link" data-act="swap">אני רוצה לתכנן השבוע</button>`;
  } else {
    const when = new Date(p.when), mine = p.by === ctx.who, past = now > p.when, i = ideaById(p.ideaId);
    gap = past ? 66 : 84;
    const details = `${p.where ? `<dt>איפה</dt><dd>${esc(p.where)}</dd>` : ''}${p.bring ? `<dt>ללבוש ולהביא</dt><dd>${esc(p.bring)}</dd>` : ''}`;
    if (mine || p.open) {
      h = esc(i.title);
      lead = `${longDate(when)}.${mine && !p.open ? ` ${esc(them().name)} עוד לא ${g('יודע', 'יודעת', them())} מה מחכה.` : ''}`;
      box = `<div class="napkin"><p>${esc(i.desc)}</p><dl>${details}${mine && p.hint ? `<dt>הרמז ששלחת</dt><dd>${esc(p.hint)}</dd>` : ''}</dl></div>
        <div class="row" style="margin-top:1rem">${past ? `<button class="btn" data-act="done">עשינו את זה</button>` : `<button class="btn" data-act="share">לשלוח ל${esc(them().name)}</button>${calBtn('soft')}`}</div>
        <div class="row">${past ? '' : '<button class="link" data-act="done">כבר עשינו את זה</button>'}${mine ? '<button class="link" data-act="plan">לשנות</button>' : ''}</div>`;
    } else {
      lidOver = ctx.who;
      h = past ? 'הגיע הזמן לגלות' : `משהו חדש, ${dayName(when)} ב־${hour(when)}`;
      lead = past ? 'להקיש על המכסה של הספל שלך.' : `${esc(them().name)} כבר ${g('תכנן', 'תכננה', them())}. המכסה נפתח כשמגיע הזמן.`;
      box = `<div class="napkin"><dl style="margin:0"><dt>מתי</dt><dd>${longDate(when)}</dd><dt>כמה זמן</dt><dd>${SIZES[i.size]}</dd>${p.bring ? `<dt>ללבוש ולהביא</dt><dd>${esc(p.bring)}</dd>` : ''}${p.hint ? `<dt>רמז</dt><dd>${esc(p.hint)}</dd>` : ''}</dl></div>
        <div class="row" style="margin-top:1rem">${past ? '<button class="btn" data-act="peek">לפתוח את המכסה</button>' : calBtn()}</div>`;
    }
  }
  const drop = gcal.available && c[`drop_${ctx.who}`] && !p ? `<div class="napkin" style="margin-bottom:1.2rem"><p>התוכנית בוטלה, והאירוע עוד מופיע ביומן שלך.</p><button class="link" data-act="linkCal">להסיר אותו מהיומן</button></div>` : '';
  return `<h1>${h}</h1><p class="lead">${lead}</p>${table(gap, { lidOver })}${drop}${p ? '' : cal.anniversarySoon()}
    ${waiting ? `<div class="napkin" style="margin-bottom:1.2rem"><h2>להזמין את ${esc(them().name)}</h2><p style="margin:.5rem 0 1rem">הקישור פרטי. מי שיש לו אותו רואה הכול, אז כדאי לשלוח רק ל${esc(them().name)}.</p><button class="btn wide" data-act="invite">לשלוח הזמנה</button></div>` : ''}
    ${box}
    <section class="section"><h2>${list.length ? 'שניכם רוצים' : 'עוד אין לכם התאמות'}</h2>
    ${list.length ? `<div class="minis">${list.map((i) => mini(i)).join('')}</div>` : `<p>רעיון מופיע כאן כששניכם סימנתם ״בא לי״.</p><button class="btn soft" style="margin-top:.9rem" data-tab="pick">לבחור רעיונות</button>`}</section>`;
}

/* ---------- מסך: לבחור ---------- */
const cardHtml = (i, cls) => `<article class="card ${i.cat} ${cls}" data-id="${esc(i.id)}">${cls === 'top' ? '<span class="stamp yes">בא לי</span><span class="stamp no">לא בשבילי</span>' : ''}
  ${art(i.cat, i.art)}<h2>${esc(i.title)}</h2><p>${esc(i.desc)}</p><div class="facts"><span>${SIZES[i.size]}</span>${i.shabbat ? '<span>מתאים לשבת</span>' : ''}</div></article>`;
function pickView() {
  const d = deck();
  const busy = size === null && cal.busySoon();
  const chips = [['all', 'הכול'], ...Object.entries(SIZES)].map(([k, v]) => `<button class="chip" data-act="size" data-id="${k}" aria-pressed="${curSize() === k}">${v}</button>`).join('');
  return `<h1>בא לי או לא?</h1><p class="lead">${esc(them().name)} ${g('בוחר', 'בוחרת', them())} בנפרד. מגלים רק את מה ששניכם רוצים.</p><div class="filters">${chips}</div>${busy ? `<p class="hint busy-note">${busy.note}</p>` : ''}
    ${d.length ? `<div class="deck">${d[1] ? cardHtml(d[1], 'next') : ''}${cardHtml(d[0], 'top')}</div>
    <div class="votes"><button class="btn no" data-act="no">${icon('x')}לא בשבילי</button><button class="btn undo" data-act="undo" aria-label="לבטל את הבחירה האחרונה" ${lastVote ? '' : 'disabled'}>${icon('undo')}</button><button class="btn yes" data-act="yes">${icon('yes')}בא לי</button></div>`
    : `<div class="napkin"><h2>עברת על הכול</h2><p style="margin:.6rem 0 1.1rem">יש לך רעיון משלך? הוא יופיע בחפיסה של ${esc(them().name)}.</p><button class="btn wide" data-act="newIdea">להוסיף רעיון</button>${lastVote ? '<button class="link" data-act="undo">לבטל את הבחירה האחרונה</button>' : ''}</div>`}`;
}

/* ---------- מסך: אלבום ---------- */
const memList = () => Object.entries(S().memories).map(([id, m]) => ({ ...m, id })).sort((a, b) => b.date - a.date);
function albumView() {
  const all = memList(), coffee = all.filter((m) => m.ideaId === RITUAL.id);
  if (!all.length) return `<h1>הפעמים הראשונות שלכם</h1><p class="lead">אחרי שתעשו משהו חדש, הוא יישמר כאן: תמונה אחת ומשפט מכל אחד.</p>${table(102)}<div class="row"><button class="btn" data-act="addMemory">להוסיף משהו שכבר עשיתם</button></div>`;
  const body = albumTab === 'coffee'
    ? (coffee.length ? `<div class="cups">${coffee.map((m, n) => `<button data-act="memory" data-id="${esc(m.id)}"><svg viewBox="-90 -86 180 176">${cup(C().people[m.by]?.color || '#FF6F91', { art: C().people[m.by]?.latte, turn: n * 70 + 20 })}</svg>${esc(m.place || m.title)}</button>`).join('')}</div>` : '<div class="napkin" style="margin-top:1rem"><p>כל ״קפה במקום חדש״ יוסיף כאן ספל עם שם המקום.</p></div>')
    : `<div class="photos">${all.map((m) => `<button class="photo ${m.cat}" data-act="memory" data-id="${esc(m.id)}"><span class="shot">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : art(m.cat, m.art)}</span><b>${esc(m.title)}</b></button>`).join('')}</div>`;
  // מטרות שהושגו נשמרות באלבום, אבל לא נספרות כפעמים ראשונות
  const firsts = all.filter((m) => m.cat !== 'goal').length;
  return `<h1>${firsts === 0 ? 'האלבום שלכם' : firsts === 1 ? 'הפעם הראשונה שלכם' : `${firsts} פעמים ראשונות`}</h1>
    <div class="filters"><button class="chip" data-act="albumTab" data-id="all" aria-pressed="${albumTab === 'all'}">הכול</button><button class="chip" data-act="albumTab" data-id="coffee" aria-pressed="${albumTab === 'coffee'}">שולחן הקפה</button><button class="chip" data-act="addMemory">להוסיף</button></div>${body}`;
}

/* ---------- לשונית: שולחן ---------- */
// השבוע, לבחור ואלבום חולקים לשונית אחת, עם מתג קטן למעלה
function tableView() {
  const sw = [['week', 'השבוע'], ['pick', 'לבחור'], ['album', 'אלבום']]
    .map(([k, v]) => `<button data-tab="${k}" aria-pressed="${sub === k}">${v}</button>`).join('');
  return `<div class="switch" role="group" aria-label="השולחן">${sw}</div>${{ week: weekView, pick: pickView, album: albumView }[sub]()}`;
}

/* ---------- מסך: שלנו ---------- */
function usView() {
  const c = C();
  return `<h1>שלנו</h1><div class="stack" style="margin-top:1.2rem">
    <section class="napkin">${['a', 'b'].map((p) => `<button class="setting" data-act="person" data-id="${p}"><span class="person"><svg viewBox="-90 -86 180 176">${cup(c.people[p].color, { art: c.people[p].latte })}</svg><b>${esc(c.people[p].name)}</b></span><span class="link">לשנות</span></button>`).join('')}</section>
    <section class="napkin"><span class="label">המפה על השולחן</span><div class="seg swatches">${Object.entries(CLOTHS).map(([k, v]) => `<label><input type="radio" name="cloth" data-change="cloth" value="${k}" aria-label="${v}" ${c.cloth === k ? 'checked' : ''}><span style="--sw:${CLOTH_COLORS[k]}" title="${v}"></span></label>`).join('')}</div></section>
    <section class="napkin"><button class="setting" data-act="ideas"><span>הרעיונות שלנו<br><span class="hint">להוסיף, לשנות ולהסתיר</span></span><span class="link">לפתוח</span></button>
      <label class="setting">שקט בשבת<input type="checkbox" data-change="quiet" style="width:1.5rem;height:1.5rem;accent-color:#34113F" ${c.quiet ? 'checked' : ''}></label>
      <label class="setting">אזור לזמני שבת<select data-change="place">${Object.entries(PLACES).map(([k, v]) => `<option value="${k}" ${c.place === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label></section>
    ${gcal.available ? `<section class="napkin">${linked() ? `<button class="setting" data-act="linkCal"><span>היומן שלך מחובר<br><span class="hint">עודכן ${c[`busy_${ctx.who}`] ? longDate(new Date(c[`busy_${ctx.who}`].at)) : 'עוד לא'}</span></span><span class="link">לרענן</span></button><button class="setting" data-act="unlinkCal"><span>לנתק את היומן שלך</span><span class="link">לנתק</span></button>` : `<button class="setting" data-act="linkCal"><span>יומן Google<br><span class="hint">כדי למצוא זמן ששניכם פנויים. האפליקציה רואה רק מתי תפוס, בלי שמות של אירועים.</span></span><span class="link">לחבר</span></button>`}</section>` : ''}
    <section class="napkin">${store.mode === 'cloud' ? `<button class="setting" data-act="invite"><span>הקישור הפרטי שלכם<br><span class="hint">לחיבור הטלפון של ${esc(them().name)}, או טלפון חדש שלך</span></span><span class="link">לשלוח</span></button>` : `<button class="setting" data-act="flip"><span>לראות את זה כמו ${esc(them().name)}<br><span class="hint">כרגע האפליקציה עובדת רק במכשיר הזה</span></span><span class="link">להחליף</span></button>`}
      <button class="setting" data-act="backup"><span>גיבוי<br><span class="hint">קובץ עם האלבום, הרעיונות והיומן</span></span><span class="link">להוריד</span></button>
      <button class="setting" data-act="leave"><span>להתנתק במכשיר הזה</span><span class="link">להתנתק</span></button></section></div>`;
}

/* ---------- פתיחה ---------- */
const personFields = (p, x, title) => `<fieldset style="border:0;padding:0;margin:0" class="stack"><label>${title}<input name="${p}_name" value="${esc(x.name)}" required maxlength="20" autocomplete="off"></label>
  <div><span class="label">איך לפנות?</span>${seg(`${p}_g`, [['m', 'בלשון זכר'], ['f', 'בלשון נקבה']], x.g)}</div>
  <div><span class="label">צבע הספל</span>${seg(`${p}_color`, Object.entries(CUP_COLORS), x.color, 'swatches')}</div>
  <div><span class="label">הציור על הקפה</span>${seg(`${p}_latte`, Object.entries(LATTES), x.latte)}</div></fieldset>`;
const readPerson = (f, p) => ({ name: f.get(`${p}_name`).trim(), g: f.get(`${p}_g`), color: f.get(`${p}_color`), latte: f.get(`${p}_latte`) });

function welcome() {
  nav.hidden = true;
  view.innerHTML = `<h1 style="font-size:6.2rem">פעם ראשונה</h1><p class="lead">פעם בשבוע, משהו אחד ששניכם עוד לא עשיתם.</p>${welcomeCups()}
    <div class="stack"><button class="btn" data-act="begin">להתחיל</button><button class="btn soft" data-act="haveInvite">יש לי הזמנה</button>${store.mode === 'local' ? '<button class="link" data-act="demo">קודם להציץ בדוגמה</button>' : ''}</div>`;
}
const welcomeCups = () => `<svg class="table" viewBox="0 0 400 228">${[['#3A4FE0', 'leaf', 118, 150], ['#FF6F91', 'heart', 282, 30]].map(([c, a, x, t]) => `<g transform="translate(${x} 112)"><g class="tap" data-act="stir" role="button" tabindex="0" aria-label="לערבב את הקפה"><circle class="ring" r="88" fill="none"/>${cup(c, { art: a, turn: t })}</g></g>`).join('')}</svg>`;

const isIosTab = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
const inviteLink = () => `${location.origin}${location.pathname}#join=${code}`;
const codeFrom = (s) => (s.match(/[a-hjkmnp-z2-9]{24}/) || [])[0];

function joinScreen(c) {
  nav.hidden = true;
  const link = `${location.origin}${location.pathname}#join=${c}`;
  view.innerHTML = `<h1>הוזמנת לשולחן</h1><p class="lead">פעם בשבוע, משהו אחד ששניכם עוד לא עשיתם.</p>${welcomeCups()}
    ${isIosTab() ? `<div class="napkin stack" style="margin-bottom:1rem"><h2>באייפון, קודם למסך הבית</h2><p>1. להעתיק את ההזמנה.<br>2. בתפריט השיתוף של Safari לבחור ״הוספה למסך הבית״.<br>3. לפתוח משם, לבחור ״יש לי הזמנה״ ולהדביק.</p><button class="btn" data-act="copy" data-id="${esc(link)}">להעתיק את ההזמנה</button></div>` : ''}
    <button class="btn wide ${isIosTab() ? 'soft' : ''}" data-act="join" data-id="${esc(c)}">${isIosTab() ? 'להמשיך בדפדפן' : 'להצטרף'}</button>`;
}

async function enter(c) {
  code = c;
  view.innerHTML = `<p class="lead" role="status">פותחים את השולחן…</p>`;
  const slow = setTimeout(() => { view.innerHTML += '<p class="lead">זה לוקח יותר מהרגיל. כדאי לבדוק שיש חיבור לאינטרנט.</p>'; }, 8000);
  try {
    if (started === c && C()) return true;
    store.onError = syncError;
    const ok = await store.start(c, (err) => (err ? syncError(err) : render()));
    started = c;
    return ok;
  } finally { clearTimeout(slow); }
}
function syncError(e) { console.error(e); toast(e?.code === 'permission-denied' ? 'אין הרשאה לשמור. כדאי לבדוק את הכללים ב־Firebase.' : 'הסנכרון נעצר. כדאי לבדוק את החיבור ולפתוח מחדש.'); }

/* ---------- ציור המסך ---------- */
function render() {
  const c = C();
  if (!c || !ctx.who || busyDrag) return;
  document.documentElement.dataset.cloth = c.cloth || 'pistachio';
  document.documentElement.dataset.world = 'table';
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--cloth').trim();
  if (c.quiet && !wakeShabbat && inShabbat(new Date(), c.place)) {
    nav.hidden = true; closeSheet();
    view.innerHTML = `<h1 style="font-size:6rem">שבת שלום</h1><p class="lead">האפליקציה נחה עד בערך ${hour(shabbatFor(new Date(), c.place).end)}.</p>${table(66)}<button class="link" data-act="wake">לפתוח בכל זאת</button>`;
    return;
  }
  const y = scrollY, week = tab === 'table' && sub === 'week';
  const a = document.activeElement, keep = a?.id && view.contains(a) && 'value' in a ? { id: a.id, value: a.value, start: a.selectionStart, end: a.selectionEnd } : null;
  // כל לשונית במקום אחר בבית: השולחן, הלוח על הקיר. ההגדרות נפתחות מהכפתור בפינה.
  document.documentElement.dataset.world = WORLD[tab] || 'table';
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--world').trim();
  const corner = tab === 'us'
    ? `<button class="corner" data-act="back" aria-label="לחזור">${icon('x')}</button>`
    : `<button class="corner" data-tab="us" aria-label="הגדרות">${icon('us')}</button>`;
  view.innerHTML = corner + { today: todayView, table: tableView, home: home.homeView, cal: cal.calView, goals: goals.goalsView, us: usView }[tab]();
  scrollTo(0, y);
  // סנכרון שמגיע באמצע הקלדה לא מוציא מהשדה
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.value = keep.value; el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.start, keep.end); } catch { /* לא שדה טקסט */ } } }
  nav.hidden = false;
  if (tab === 'us' && gcal.available) gcal.preload().catch(() => {});
  if (week && linked() && c.plan && !inCalendar()) gcal.preload().catch(() => {});
  const news = matches().some((i) => !seen().includes(i.id));
  nav.innerHTML = TABS.map(([k, v]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${icon(k)}${v}${k === 'table' && news && !week ? '<span class="dot" aria-label="יש התאמה חדשה"></span>' : ''}</button>`).join('');
  if (week) disk.set('pr:seen', matches().map((i) => i.id));
  bindCard();
}
const seen = () => disk.get('pr:seen') || [];
// הלשוניות בסרגל, לפי הסדר מימין
const TABS = [['today', 'היום'], ['table', 'שולחן'], ['home', 'בית'], ['cal', 'יומן'], ['goals', 'מטרות']];
const WORLD = { today: 'table', table: 'table', home: 'fridge', cal: 'wall', goals: 'cork', us: 'table' };
const SUBS = ['week', 'pick', 'album'];
function go(t) {
  if (SUBS.includes(t)) { tab = 'table'; sub = t; } else { if (t === 'us' && tab !== 'us') back = tab; tab = t; }
  render(); scrollTo(0, 0); view.focus({ preventScroll: true });
}
ctx.render = () => render();
ctx.go = go;
ctx.memoryForm = (o) => memoryForm(o);
ctx.planSheet = (id) => planSheet(id);

/* ---------- החלקה על כרטיס ---------- */
function bindCard() {
  const card = $('.card.top');
  if (!card) return;
  let x0 = null, y0 = 0, dx = 0;
  const yes = $('.stamp.yes', card), no = $('.stamp.no', card);
  card.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; });
  card.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (!busyDrag) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - y0)) return;
      busyDrag = true; card.setPointerCapture(e.pointerId); card.classList.remove('back');
    }
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    yes.style.opacity = Math.max(0, Math.min(1, dx / 90)); no.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  });
  const end = (e) => {
    if (x0 === null) return;
    x0 = null;
    if (!busyDrag) return;
    if (e.type === 'pointerup' && Math.abs(dx) > 95) return castVote(dx > 0 ? 'yes' : 'no');
    card.classList.add('back'); card.style.transform = ''; yes.style.opacity = no.style.opacity = 0;
    busyDrag = false;
  };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
}
async function castVote(v) {
  const card = $('.card.top');
  if (!card || card.classList.contains('fly')) return;
  const id = card.dataset.id, both = v === 'yes' && vote(other(), id) === 'yes';
  busyDrag = true;
  $(`.stamp.${v}`, card).style.opacity = 1;
  card.classList.add('fly');
  card.style.transform = `translateX(${v === 'yes' ? 130 : -130}%) rotate(${v === 'yes' ? 18 : -18}deg)`;
  await new Promise((r) => setTimeout(r, 300));
  lastVote = id; busyDrag = false;
  if (both) { disk.set('pr:seen', [...seen(), id]); celebrate(`גם ${esc(them().name)} רוצה!`, `${esc(ideaById(id).title)} נכנס לרשימה של שניכם.`); }
  await store.set('votes', `${ctx.who}_${id}`, { v, at: Date.now() });
  render();
}
function celebrate(title, text) {
  const drops = Array.from({ length: 16 }, (_, n) => { const a = n * 0.39, d = 85 + (n * 37) % 75; return `<circle class="drop" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d * 0.95}px" r="${5 + (n * 5) % 9}" fill="${n % 3 ? '#5A2E1A' : '#FFFDFB'}"/>`; }).join('');
  party.innerHTML = `<h1 tabindex="-1">${title}</h1><svg viewBox="-200 -140 400 280" aria-hidden="true"><g>${drops}</g><g class="l"><g transform="translate(-55 0)">${cup(them().color, { art: them().latte, turn: 190, saucer: false })}</g></g><g class="r"><g transform="translate(55 0)">${cup(me().color, { art: me().latte, turn: -10, saucer: false })}</g></g></svg><p class="lead">${text}</p><button class="btn" data-act="endParty">להמשיך</button>`;
  party.hidden = false; $('h1', party).focus({ preventScroll: true });
}

/* ---------- תכנון ---------- */
function planSheet(pre) {
  const p = C().plan?.by === ctx.who ? C().plan : null;
  // בתקופה עמוסה רעיונות של חצי שעה עולים לראש הרשימה, והראשון מהם נבחר
  const busy = cal.busySoon(), half = busy ? matches().filter((i) => i.size === 'half').map((i) => i.id) : [];
  const list = [...half, RITUAL.id, ...matches().map((i) => i.id).filter((id) => !half.includes(id))];
  const chosen = pre || p?.ideaId || half[0] || RITUAL.id;
  if (!list.includes(chosen)) list.unshift(chosen);
  const sl = slots(), when = p ? new Date(p.when) : sl[0][1];
  openSheet('מה עושים ומתי?', `<form data-form="plan" class="stack">
    <div><span class="label">מה עושים</span>${busy && !p ? `<span class="hint">${busy.note}</span>` : ''}${matches().length ? '' : '<span class="hint">קפה במקום חדש תמיד כאן. עוד רעיונות יצטרפו כששניכם תבחרו אותם.</span>'}<div class="choices">${list.map((id) => choiceRow(ideaById(id), id === chosen)).join('')}</div></div>
    <div><label>מתי<input type="datetime-local" name="when" value="${toInput(when)}" data-change="when" required></label><div id="slots"></div></div>
    <p class="warn" id="warn" hidden></p>
    <label>איפה <span class="hint">(חסוי עד שמגיע הזמן)</span><input name="where" maxlength="80" value="${esc(p?.where)}"></label>
    <label>מה ללבוש או להביא<input name="bring" maxlength="80" value="${esc(p?.bring)}" placeholder="נעליים סגורות ומעיל"></label>
    <label>רמז קטן<input name="hint" maxlength="80" value="${esc(p?.hint)}" placeholder="לבוא רעבים"></label>
    <button class="btn wide">לשמור את התוכנית</button>${p ? '<button type="button" class="link" data-act="cancelPlan">לבטל את התוכנית</button>' : ''}</form>`);
  drawSlots(!p); checkShabbat();
  if (gcal.available) gcal.preload().catch(() => {});
  if (linked() && gcal.hasToken() && Date.now() - C()[`busy_${ctx.who}`]?.at > 6e5) refreshBusy().then(() => drawSlots(false)).catch(console.error);
}
function drawSlots(pickFirst) {
  const f = $('form[data-form=plan]'); if (!f) return;
  const i = ideaById(f.idea.value), free = shared(HOURS[i.size], i.shabbat), found = free?.list.length;
  const list = found ? free.list.map((d) => [`${dayName(d)} ${hour(d)}`, d]) : slots();
  if (pickFirst) f.when.value = toInput(list[0][1]);
  const mine = C()[`busy_${ctx.who}`], stale = gcal.available && linked() && !gcal.hasToken() && Date.now() - (mine?.at || 0) > 12 * 36e5;
  const note = !free ? (gcal.available ? '<button type="button" class="link" data-act="linkCal">לחבר יומן Google ולראות מתי שניכם פנויים</button>' : '')
    : `<p class="hint" style="margin-top:.6rem">${found ? (free.both ? 'הזמנים האלה פנויים ביומן של שניכם.' : linked() ? `פנוי ביומן שלך. היומן של ${esc(them().name)} עוד לא מחובר.` : `פנוי ביומן של ${esc(them().name)}. היומן שלך עוד לא מחובר.`) : 'לא מצאנו חלון פנוי בשבועיים הקרובים. אולי רעיון של חצי שעה?'}</p>${stale ? '<button type="button" class="link" data-act="linkCal">לרענן מהיומן</button>' : linked() ? '' : '<button type="button" class="link" data-act="linkCal">לחבר גם את שלי</button>'}`;
  $('#slots').innerHTML = `<div class="slots">${list.map(([n, d]) => `<button type="button" class="chip" data-act="slot" data-id="${toInput(d)}">${n}</button>`).join('')}</div>${note}`;
}
function checkShabbat() {
  const f = $('form[data-form=plan]'); if (!f) return;
  const d = new Date(f.when.value), i = ideaById(f.idea.value), w = $('#warn');
  const bad = !isNaN(d) && inShabbat(d, C().place) && !i.shabbat;
  w.hidden = !bad;
  w.textContent = bad ? 'זה נופל בשבת, והרעיון הזה לא מסומן כמתאים לשבת.' : '';
  f.querySelectorAll('.slots .chip').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === f.when.value));
}

/* ---------- זיכרון ---------- */
// goal: מטרה שהושגה נשמרת באלבום בקטגוריה משלה, עם ציור של פסגה
function memoryForm({ ideaId, place = '', planId = '', by = ctx.who, goal = null } = {}) {
  const i = ideaId ? ideaById(ideaId) : null, day = toInput(new Date()).slice(0, 10);
  openSheet(i ? 'איך היה?' : goal ? 'לשמור באלבום' : 'פעם ראשונה שכבר הייתה', `<form data-form="memory" class="stack"><input type="hidden" name="ideaId" value="${esc(ideaId)}"><input type="hidden" name="planId" value="${esc(planId)}"><input type="hidden" name="by" value="${by}">
    ${i ? `<p><b>${esc(i.title)}</b></p>` : goal ? `<input type="hidden" name="cat" value="goal"><label>מה השגתם<input name="title" required maxlength="50" value="${esc(goal)}"></label><label>מתי<input type="date" name="date" required value="${day}" max="${day}"></label>` : `<label>מה עשיתם<input name="title" required maxlength="50"></label><div><span class="label">סוג</span>${seg('cat', Object.entries(CATS), 'trip')}</div><label>מתי<input type="date" name="date" required value="${toInput(new Date()).slice(0, 10)}" max="${toInput(new Date()).slice(0, 10)}"></label>`}
    <label>משפט אחד שלך<textarea class="hand" name="line" maxlength="200" placeholder="מה תרצה לזכור מזה?"></textarea></label>
    <label>איפה הייתם<input name="place" maxlength="80" value="${esc(place)}"></label>
    <label>תמונה אחת<input type="file" name="photo" accept="image/*" style="display:block;margin-top:.5rem;max-width:100%"></label>
    <button class="btn wide">לשמור באלבום</button></form>`.replace('מה תרצה', g('מה תרצה', 'מה תרצי')));
}
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    for (let side = 1200, q = 0.78; side > 300; side *= 0.8, q -= 0.05) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = img.naturalWidth * k; cv.height = img.naturalHeight * k;
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const out = cv.toDataURL('image/jpeg', q);
      if (out.length < 450000) return out; // מסמך ב־Firestore מוגבל ל־1MB
    }
    return '';
  } finally { URL.revokeObjectURL(url); }
}
function memorySheet(id) {
  const m = S().memories[id]; if (!m) return closeSheet();
  const mine = m.lines?.[ctx.who], theirs = m.lines?.[other()];
  openSheet(esc(m.title), `<div class="stack"><div class="big ${m.cat}">${m.photo ? `<img src="${esc(m.photo)}" alt="התמונה מהיום הזה">` : art(m.cat, m.art)}</div>
    <p>${fmt(new Date(m.date), { day: 'numeric', month: 'long', year: 'numeric' })}${m.place ? `<br>${esc(m.place)}` : ''}</p>
    ${mine ? `<blockquote><p>${esc(mine)}</p><footer>${esc(me().name)}</footer></blockquote>${theirs ? `<blockquote><p>${esc(theirs)}</p><footer>${esc(them().name)}</footer></blockquote>` : `<p>${esc(them().name)} עוד לא ${g('כתב', 'כתבה', them())}.</p>`}`
    : `<form data-form="line" class="stack"><input type="hidden" name="id" value="${esc(id)}"><label>המשפט שלך<textarea class="hand" name="line" required maxlength="200"></textarea></label>${theirs ? `<p class="hint">${esc(them().name)} כבר ${g('כתב', 'כתבה', them())}. המשפט ייחשף אחרי שלך.</p>` : ''}<button class="btn wide">לשמור</button></form>`}
    <button class="link" data-act="delMemory" data-id="${esc(id)}">למחוק מהאלבום</button></div>`);
}

/* ---------- רעיונות: עריכה ---------- */
function ideasSheet() {
  openSheet('הרעיונות שלנו', `<button class="btn wide" data-act="newIdea">להוסיף רעיון</button><ul class="ideas" style="margin-top:1rem">${allIdeas().filter((i) => i.id !== RITUAL.id).map((i) => `<li class="${i.cat}"><button data-act="editIdea" data-id="${esc(i.id)}"><i></i><span class="${i.hidden ? 'off' : ''}">${esc(i.title)}</span></button><button class="link" data-act="hideIdea" data-id="${esc(i.id)}">${i.hidden ? 'להחזיר' : 'להסתיר'}</button></li>`).join('')}</ul>`);
}
function ideaForm(id) {
  const i = id ? ideaById(id) : { title: '', desc: '', cat: 'trip', size: 'half' };
  openSheet(id ? 'לשנות רעיון' : 'רעיון חדש', `<form data-form="idea" class="stack"><input type="hidden" name="id" value="${esc(id)}">
    <label>איך קוראים לזה<input name="title" required maxlength="40" value="${esc(i.title)}"></label>
    <label>מה עושים<textarea name="desc" maxlength="160">${esc(i.desc)}</textarea></label>
    <div><span class="label">סוג</span>${seg('cat', Object.entries(CATS), i.cat)}</div><div><span class="label">כמה זמן</span>${seg('size', Object.entries(SIZES), i.size)}</div>
    <label class="check"><input type="checkbox" name="shabbat" ${i.shabbat ? 'checked' : ''}>מתאים גם לשבת</label><button class="btn wide">לשמור</button></form>`);
}

/* ---------- שיתוף ---------- */
async function share(text) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('הועתק'); } catch { openSheet('להעתיק מכאן', `<textarea readonly rows="4" dir="ltr">${esc(t)}</textarea>`); } }
function calendarUrl(p) {
  const i = ideaById(p.ideaId), s = new Date(p.when), e = new Date(p.when + { half: 1, eve: 3, day: 5 }[i.size] * 36e5);
  const z = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `פעם ראשונה עם ${them().name}`, dates: `${z(s)}/${z(e)}`, details: p.bring ? `ללבוש ולהביא: ${p.bring}` : '' });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/* ---------- פעולות ---------- */
const acts = {
  back: () => go(back),
  stir(el) { el.classList.remove('stir'); void el.getBoundingClientRect(); el.classList.add('stir'); },
  close: closeSheet,
  retry: () => location.reload(),
  endParty() { party.hidden = true; render(); },
  wake() { wakeShabbat = true; render(); },
  yes: () => castVote('yes'), no: () => castVote('no'),
  async undo() { if (!lastVote) return; const id = lastVote; lastVote = null; await store.del('votes', `${ctx.who}_${id}`); render(); },
  size(el) { size = el.dataset.id; render(); },
  albumTab(el) { albumTab = el.dataset.id; render(); },
  plan: () => planSheet(),
  slot(el) { el.form.when.value = el.dataset.id; checkShabbat(); },
  async swap() { await store.patchCouple({ turn: C().turn === 'a' ? 'b' : 'a' }); toast(`עכשיו התור ${C().turn === ctx.who ? 'שלך' : `של ${them().name}`}`); },
  nudge: () => share(`${them().name}, התור שלך לתכנן לנו פעם ראשונה השבוע ☕`),
  share() { const p = C().plan; share(`${them().name}, ${longDate(new Date(p.when))}. משהו ששנינו עוד לא עשינו.${p.bring ? ` ללבוש ולהביא: ${p.bring}.` : ''}${p.hint ? ` רמז: ${p.hint}.` : ''}`); },
  async calendar() {
    if (!gcal.available || !linked()) return void window.open(calendarUrl(C().plan), '_blank', 'noopener');
    await gcal.connect(); await syncCalendar(); toast('נשמר ביומן שלך');
  },
  async linkCal() {
    const first = !linked();
    await gcal.connect();
    if (first) await store.patchCouple({ [`cal_${ctx.who}`]: await gcal.makeCalendar() });
    await refreshBusy(); await syncCalendar();
    if ($('form[data-form=plan]')) { drawSlots(false); checkShabbat(); }
    toast(first ? 'היומן שלך מחובר' : 'היומן עודכן');
  },
  async unlinkCal(el) {
    if (!el.dataset.sure) { el.dataset.sure = 1; $('.link', el).textContent = 'להקיש שוב'; return; }
    gcal.disconnect(); await store.patchCouple({ [`cal_${ctx.who}`]: null, [`busy_${ctx.who}`]: null, [`drop_${ctx.who}`]: null }); toast('היומן נותק. האירועים שכבר נשמרו נשארים ביומן.');
  },
  async cancelPlan() {
    const p = C().plan, patch = { plan: null };
    for (const x of ['a', 'b']) if (p[`ev_${x}`] && linked(x)) patch[`drop_${x}`] = p[`ev_${x}`];
    closeSheet(); await store.patchCouple(patch); toast('התוכנית בוטלה');
    if (gcal.hasToken() && linked()) await syncCalendar();
  },
  peek() {
    const p = C().plan;
    if (Date.now() < p.when) return toast(`עוד לא. המכסה נפתח ${dayName(new Date(p.when))} ב־${hour(new Date(p.when))}.`);
    $('.lid')?.classList.add('lift');
    setTimeout(() => store.patchCouple({ 'plan.open': true }), 800);
  },
  done() { const p = C().plan; memoryForm({ ideaId: p.ideaId, place: p.where, planId: p.id, by: p.by }); },
  addMemory: () => memoryForm(),
  memory: (el) => memorySheet(el.dataset.id),
  async delMemory(el) { if (el.dataset.sure) { closeSheet(); await store.del('memories', el.dataset.id); toast('נמחק מהאלבום'); } else { el.dataset.sure = 1; el.textContent = 'למחוק לתמיד אצל שניכם? להקיש שוב'; } },
  idea(el) {
    const i = ideaById(el.dataset.id), mine = C().turn === ctx.who && !C().plan;
    openSheet(esc(i.title), `<div class="stack"><div class="big ${i.cat}">${art(i.cat, i.art)}</div><p>${esc(i.desc)}</p><p class="small"><b>${SIZES[i.size]}${i.shabbat ? ', מתאים לשבת' : ''}</b></p>${mine ? `<button class="btn wide" data-act="planThis" data-id="${esc(i.id)}">לתכנן את זה</button>` : ''}<button class="link" data-act="unwant" data-id="${esc(i.id)}">כבר לא בא לי</button></div>`);
  },
  planThis: (el) => planSheet(el.dataset.id),
  async unwant(el) { closeSheet(); await store.set('votes', `${ctx.who}_${el.dataset.id}`, { v: 'no', at: Date.now() }); },
  ideas: ideasSheet, newIdea: () => ideaForm(), editIdea: (el) => ideaForm(el.dataset.id),
  async hideIdea(el) { const { id, ...i } = ideaById(el.dataset.id), y = sheet.scrollTop; await store.set('ideas', id, { ...i, hidden: !i.hidden }); setTimeout(() => { ideasSheet(); sheet.scrollTop = y; }, 60); },
  person(el) { const p = el.dataset.id; openSheet(esc(C().people[p].name), `<form data-form="person" class="stack"><input type="hidden" name="p" value="${p}">${personFields(p, C().people[p], 'שם')}<button class="btn wide">לשמור</button></form>`); },
  flip() { ctx.who = other(); disk.set(ME, { code, who: ctx.who }); lastVote = null; go('today'); toast(`עכשיו רואים את זה כמו ${me().name}`); },
  invite: () => share(`בוא נתחיל לעשות דברים בפעם הראשונה. זו ההזמנה לשולחן שלנו: ${inviteLink()}`.replace('בוא', g('בוא', 'בואי', them()))),
  copy: (el) => copy(el.dataset.id),
  backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S(), null, 2)], { type: 'application/json' }));
    a.download = `paam-rishona-${toInput(new Date()).slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  },
  leave(el) { if (!el.dataset.sure) { el.dataset.sure = 1; $('.link', el).textContent = 'להקיש שוב'; return toast(store.mode === 'cloud' ? 'כדי לחזור צריך את הקישור הפרטי. כדאי לשמור אותו קודם.' : 'המידע שמור רק כאן, ולא תהיה דרך לחזור אליו.'); } disk.del(ME); location.hash = ''; location.reload(); },
  begin() {
    openSheet('מי יושב בשולחן?', `<form data-form="create" class="stack">${personFields('a', { name: '', g: 'm', color: '#FF6F91', latte: 'heart' }, 'השם שלך')}<hr style="width:100%;border:0;border-top:1px solid #E4D9E8">${personFields('b', { name: '', g: 'f', color: '#3A4FE0', latte: 'leaf' }, 'השם של הצד השני')}<button class="btn wide">לפתוח שולחן</button></form>`);
  },
  haveInvite: () => openSheet('להצטרף', '<form data-form="joinCode" class="stack"><label>הקישור או הקוד שקיבלת<textarea name="code" required dir="ltr" autocomplete="off"></textarea></label><button class="btn wide">להמשיך</button></form>'),
  async join(el) {
    const c = el.dataset.id;
    try { if (!(await enter(c))) throw new Error('missing'); } catch (e) { if (e.message !== 'missing') console.error(e); joinScreen(c); return toast('לא הצלחנו לפתוח את ההזמנה. כדאי לבדוק את החיבור ושהקישור שלם.'); }
    openSheet('מי פותח עכשיו?', `<div class="stack">${['b', 'a'].map((p) => `<button class="btn wide ${p === 'a' ? 'soft' : ''}" data-act="iAm" data-id="${p}">${esc(C().people[p].name)}</button>`).join('')}</div>`);
  },
  async iAm(el) { ctx.who = el.dataset.id; disk.set(ME, { code, who: ctx.who }); history.replaceState(null, '', location.pathname + location.search); closeSheet(); if (ctx.who === 'b') await store.patchCouple({ joined: true }); go('today'); },
  async demo() {
    await open2({ a: { name: 'נועם', g: 'm', color: '#FF6F91', latte: 'heart' }, b: { name: 'מאיה', g: 'f', color: '#3A4FE0', latte: 'leaf' } });
    const st = S(), d = 864e5;
    for (const i of IDEAS) if (hash(i.id + 'd') > 0.35) st.votes[`b_${i.id}`] = { v: 'yes', at: 1 };
    for (const id of ['blind-beans', 'stars', 'teach-20']) { st.votes[`a_${id}`] = { v: 'yes', at: 1 }; st.votes[`b_${id}`] = { v: 'yes', at: 1 }; }
    const m = (id, ago, place, a, b) => { const i = ideaById(id); st.memories['demo-' + id + ago] = { ideaId: id, title: id === RITUAL.id ? place : i.title, cat: i.cat, art: i.art, place, date: Date.now() - ago * d, by: ago % 2 ? 'a' : 'b', lines: { a, b } }; };
    m('climb', 9, 'קיר הטיפוס', 'מאיה הגיעה למעלה לפניי ולא הפסיקה להזכיר את זה', 'נועם ירד חיוור אבל גאה');
    m(RITUAL.id, 16, 'מצפור מעל העמק', 'שכחנו כוסות ושתינו מהמכסה', 'הכי טעים ששתיתי');
    m(RITUAL.id, 23, 'ליד הנחל', 'ברווז אחד גנב לנו עוגייה', 'צדק איתו');
    m('handmade-pasta', 30, 'במטבח', 'קמח על התקרה', 'קראנו לצורה הזאת ״טעות״');
    // יומן לדוגמה: יום שנה קרוב, תקופה עמוסה, יום הולדת עברי ופתק פרטי
    const t = dayNow(), ago = (n, y) => `${+addDays(t, n).slice(0, 4) - y}${addDays(t, n).slice(4)}`;
    const dt = (id, x) => { st.dates['demo-' + id] = { end: null, yearly: true, hebrew: false, noYear: false, notes: '', secret: {}, by: 'a', createdAt: Date.now(), ...x }; };
    dt('us', { title: 'הכרנו', owner: 'both', kind: 'anniversary', date: ago(9, 3) });
    dt('noam', { title: 'נועם', owner: 'a', kind: 'birthday', date: ago(40, 27) });
    dt('maya', { title: 'מאיה', owner: 'b', kind: 'birthday', date: ago(12, 19), hebrew: true, secret: { a: 'הספר שהיא הסתכלה עליו בחנות' } });
    dt('exams', { title: 'מבחנים', owner: 'b', kind: 'busy', date: addDays(t, -2), end: addDays(t, 11), yearly: false });
    // בית לדוגמה: קניות, משימות (אחת באיחור, אחת שחוזרת, אחת בלי אחראי) ונושא להחליט
    const sh = (n, name, note = '', done = false) => { st.shop['demo-s' + n] = { name, note, by: n % 2 ? 'a' : 'b', done, doneAt: done ? Date.now() - n * 6e4 : null, createdAt: Date.now() - (10 - n) * 6e4 }; };
    sh(1, 'חלב'); sh(2, 'לחם', 'מחמצת'); sh(3, 'עגבניות', '1 קילו'); sh(4, 'קפה', '', true);
    st.couple.shopHistory = ['ביצים', 'גבינה צהובה', 'שמפו', 'אורז'];
    const tk = (id, x) => { st.tasks['demo-' + id] = { notes: '', owner: null, due: null, repeat: null, done: false, doneBy: null, doneAt: null, by: 'a', createdAt: Date.now(), ...x }; };
    tk('bill', { title: 'לשלם חשמל', owner: 'a', due: addDays(t, -2) });
    tk('plants', { title: 'להשקות עציצים', owner: 'both', due: t, repeat: { every: 1, unit: 'week' } });
    tk('trash', { title: 'להוריד מחזור', due: t });
    tk('car', { title: 'טסט לאוטו', owner: 'b', due: addDays(t, 5) });
    tk('shelf', { title: 'לתלות מדף בסלון' });
    st.decisions['demo-d1'] = { topic: 'איפה עושים את ליל הסדר', notes: { b: 'אצל ההורים שלי, ובשבועות אצל שלך' }, status: 'open', decision: '', by: 'b', createdAt: Date.now(), decidedAt: null };
    st.decisions['demo-d2'] = { topic: 'מנוי לחדר כושר', notes: { a: 'רק אם זה קרוב לבית', b: 'מסכימה' }, status: 'decided', decision: 'נרשמים למקום ליד הבית מינואר', by: 'a', createdAt: Date.now() - 864e6, decidedAt: Date.now() - 432e6 };
    // מטרות לדוגמה: שתיים של נועם, אחת של מאיה עם מילה טובה, ופרויקט משותף
    const gl = (id, x) => { st.goals['demo-' + id] = { why: '', target: null, steps: [], cheers: [], status: 'active', by: x.owner === 'both' ? 'a' : x.owner, createdAt: Date.now() - id.length * 6e4, doneAt: null, ...x }; };
    const stp = (...xs) => xs.map(([text, done], n) => ({ id: 's' + n, text, done: !!done, doneAt: done ? Date.now() - 864e5 : null }));
    gl('run', { title: 'לרוץ 10 ק״מ', owner: 'a', why: 'להרגיש חזק יותר', target: addDays(t, 90), steps: stp(['לקנות נעליים', 1], ['לרוץ 3 ק״מ ברצף'], ['לרוץ 5 ק״מ']) });
    gl('guitar', { title: 'לנגן שיר שלם בגיטרה', owner: 'a', steps: stp(['ללמוד 4 אקורדים']) });
    gl('course', { title: 'לסיים את קורס הצילום', owner: 'b', steps: stp(['שיעור 3', 1], ['שיעור 4'], ['פרויקט סיום']), cheers: [{ by: 'a', text: 'התמונות מהשבוע היו מדהימות', kind: 'cheer', at: Date.now() - 36e5 }] });
    gl('trip', { title: 'טיול בצפון לשלושה ימים', owner: 'both', steps: stp(['לבחור תאריכים', 1], ['לישון בצימר על הכנרת'], ['לרדת לנחל עם כלי קפה']) });
    gl('read', { title: 'לקרוא 12 ספרים', owner: 'b', status: 'done', doneAt: Date.now() - 864e6 });
    dt('grandma', { title: 'סבתא רחל', owner: 'a', kind: 'family', date: ago(3, 81), notes: 'להתקשר בבוקר' });
    await store.patchCouple({ demo: true });
  },
  ...cal.acts,
  ...home.acts,
  ...goals.acts,
};
async function open2(people) {
  code = newCode(); ctx.who = 'a';
  const c = { v: 1, createdAt: Date.now(), people, turn: 'a', plan: null, cloth: 'pistachio', place: 'north', quiet: true, joined: false };
  try { await enter(code); } catch (e) { ctx.who = null; welcome(); throw e; }
  disk.set(ME, { code, who: ctx.who });
  await store.createCouple(c);
  tab = 'today'; render();
}

const forms = {
  async create(f) { closeSheet(); await open2({ a: readPerson(f, 'a'), b: readPerson(f, 'b') }); },
  joinCode(f) { const c = codeFrom(f.get('code')); if (!c) return toast('לא מצאנו קוד בתוך מה שהודבק. כדאי להעתיק שוב את כל הקישור.'); closeSheet(); joinNow(c); },
  async person(f) { const p = f.get('p'); closeSheet(); await store.patchCouple({ [`people.${p}`]: readPerson(f, p) }); toast('נשמר'); },
  async plan(f) {
    const old = C().plan?.by === ctx.who ? C().plan : null;
    const plan = { id: old?.id || newCode().slice(0, 10), by: ctx.who, ideaId: f.get('idea'), when: +new Date(f.get('when')), where: f.get('where').trim(), bring: f.get('bring').trim(), hint: f.get('hint').trim(), open: false };
    for (const x of ['a', 'b']) if (old?.[`ev_${x}`]) Object.assign(plan, { [`ev_${x}`]: old[`ev_${x}`], [`mark_${x}`]: old[`mark_${x}`] || '' });
    closeSheet(); await store.patchCouple({ plan }); go('week'); toast('התוכנית נשמרה');
    if (gcal.hasToken() && linked()) { await syncCalendar(); toast('התוכנית נשמרה, גם ביומן שלך'); }
  },
  async memory(f, btn) {
    btn.disabled = true; btn.textContent = 'שומרים…';
    const i = f.get('ideaId') ? ideaById(f.get('ideaId')) : null, file = f.get('photo'), place = f.get('place').trim(), by = f.get('by');
    let photo = '';
    if (file?.size) { try { photo = await shrink(file); } catch { /* קובץ לא נתמך */ } if (!photo) toast('התמונה לא נשמרה. אפשר לנסות תמונה אחרת.'); }
    const id = f.get('planId') || newCode().slice(0, 10), was = S().memories[id], line = f.get('line').trim();
    const m = { ideaId: i?.id || '', title: i ? (i.id === RITUAL.id && place ? place : i.title) : f.get('title').trim(), cat: i?.cat || f.get('cat'), art: i?.art || 0, place, by, date: i ? Math.min(C().plan?.when || Date.now(), Date.now()) : +new Date(f.get('date') + 'T12:00'), photo: photo || was?.photo || '', lines: { ...(was?.lines || {}), ...(line ? { [ctx.who]: line } : {}) } };
    await store.set('memories', id, m);
    if (f.get('planId')) await store.patchCouple({ plan: null, turn: by === 'a' ? 'b' : 'a' });
    closeSheet(); albumTab = 'all'; go('album');
    if (f.get('planId')) celebrate('עוד פעם ראשונה!', `התור הבא לתכנן: ${C().turn === ctx.who ? 'שלך' : esc(them().name)}.`);
  },
  async line(f) { const id = f.get('id'); await store.patch('memories', id, { [`lines.${ctx.who}`]: f.get('line').trim() }); setTimeout(() => memorySheet(id), 60); },
  async idea(f) {
    const id = f.get('id') || 'own-' + newCode().slice(0, 10), was = f.get('id') ? ideaById(id) : {};
    const { id: _, ...rest } = was;
    await store.set('ideas', id, { ...rest, title: f.get('title').trim(), desc: f.get('desc').trim(), cat: f.get('cat'), size: f.get('size'), shabbat: !!f.get('shabbat'), art: rest.art ?? Math.round(Math.random()), hidden: false });
    if (!f.get('id')) { await store.set('votes', `${ctx.who}_${id}`, { v: 'yes', at: Date.now() }); closeSheet(); toast(`נוסף לחפיסה של ${them().name}`); } else setTimeout(ideasSheet, 60);
  },
  ...cal.forms,
  ...home.forms,
  ...goals.forms,
};
const joinNow = (c) => acts.join({ dataset: { id: c } });

const changes = {
  cloth: (el) => store.patchCouple({ cloth: el.value }),
  quiet: (el) => { wakeShabbat = true; return store.patchCouple({ quiet: el.checked }); },
  place: (el) => store.patchCouple({ place: el.value }),
  when: checkShabbat,
  ...cal.changes,
};

const guard = async (fn) => { try { await fn(); } catch (e) { console.error(e); busyDrag = false; toast(e.message && /[א-ת]/.test(e.message) ? e.message : 'משהו לא נשמר. כדאי לנסות שוב.'); } };
document.addEventListener('click', (e) => {
  if (e.target === sheet) return closeSheet();
  const t = e.target.closest('[data-tab]'); if (t) return go(t.dataset.tab);
  const a = e.target.closest('[data-act]'); if (a) guard(() => acts[a.dataset.act](a));
});
document.addEventListener('keydown', (e) => { const a = e.target.closest?.('[role=button][data-act]'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); acts[a.dataset.act](a); } });
document.addEventListener('change', (e) => { const n = e.target.dataset.change; if (n) guard(() => changes[n](e.target)); else if (e.target.name === 'idea') { drawSlots(false); checkShabbat(); } });
document.addEventListener('submit', (e) => { e.preventDefault(); const n = e.target.dataset.form; guard(() => forms[n](new FormData(e.target), $('.btn.wide', e.target))); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheet.open) render(); });
setInterval(() => { if (!document.hidden && !sheet.open && (tab === 'today' || (tab === 'table' && sub === 'week')) && party.hidden) render(); }, 60000);

/* ---------- התחלה ---------- */
(async function boot() {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.PREVIEW) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
  const saved = disk.get(ME), joining = location.hash.startsWith('#join=') && codeFrom(location.hash);
  if (joining && joining !== saved?.code) return joinScreen(joining);
  if (!saved?.code) return welcome();
  ctx.who = saved.who;
  try { if (await enter(saved.code)) return render(); } catch (e) {
    syncError(e);
    view.innerHTML = `<h1>השולחן לא נפתח</h1><p class="lead">כדאי לבדוק שיש חיבור לאינטרנט ולנסות שוב. שום דבר לא נמחק.</p><button class="btn" style="margin-top:1.5rem" data-act="retry">לנסות שוב</button>`;
    return;
  }
  ctx.who = null; welcome();
})();
addEventListener('hashchange', () => { const c = location.hash.startsWith('#join=') && codeFrom(location.hash); if (c && c !== code) location.reload(); });
