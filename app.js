import { IDEAS, RITUAL } from './ideas.js';
import { cup, icon } from './art.js';
import { makeStore, newCode, forcedLocal } from './store.js';
import * as gcal from './gcal.js';
import { shabbatFor, inShabbat } from './shabbat.js';
import { ctx, $, esc, disk, S, C, ideaById, matches, hour, table, toast, openSheet, closeSheet } from './ui.js';
import * as tbl from './views/table.js';
import * as settings from './views/settings.js';
import { todayView } from './views/today.js';
import * as cal from './views/calendar.js';
import * as home from './views/home.js';
import * as goals from './views/goals.js';
import { today as dayNow, addDays } from './dates.js';

const view = $('#view'), nav = $('#nav'), sheet = $('#sheet'), party = $('#party');

const store = makeStore();
ctx.store = store;
// ?local שומר את מי שמשתמש במכשיר בנפרד, כדי לא לנתק את השולחן האמיתי
const ME = forcedLocal ? 'pr:me:local' : 'pr:me';
ctx.ME = ME;
// tab: המסך בסרגל. המסך בתוך השולחן נשמר ב־tbl.T.sub
let code = null, tab = 'today', back = 'today', started = null;
ctx.wakeShabbat = false;

/* ---------- פתיחה ---------- */
const { personFields, readPerson } = settings;
function welcome() {
  nav.hidden = true;
  view.innerHTML = `<h1 style="font-size:6.2rem">פעם ראשונה</h1><p class="lead">פעם בשבוע, משהו אחד ששניכם עוד לא עשיתם.</p>${welcomeCups()}
    <div class="stack"><button class="btn" data-act="begin">להתחיל</button><button class="btn soft" data-act="haveInvite">יש לי הזמנה</button>${store.mode === 'local' ? '<button class="link" data-act="demo">קודם להציץ בדוגמה</button>' : ''}</div>`;
}
const welcomeCups = () => `<svg class="table" viewBox="0 0 400 228">${[['#3A4FE0', 'leaf', 118, 150], ['#FF6F91', 'heart', 282, 30]].map(([c, a, x, t]) => `<g transform="translate(${x} 112)"><g class="tap" data-act="stir" role="button" tabindex="0" aria-label="לערבב את הקפה"><circle class="ring" r="88" fill="none"/>${cup(c, { art: a, turn: t })}</g></g>`).join('')}</svg>`;

const isIosTab = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
const codeFrom = (s) => (s.match(/[a-hjkmnp-z2-9]{24}/) || [])[0];

function joinScreen(c) {
  nav.hidden = true;
  const link = `${location.origin}${location.pathname}#join=${c}`;
  view.innerHTML = `<h1>הוזמנת לשולחן</h1><p class="lead">פעם בשבוע, משהו אחד ששניכם עוד לא עשיתם.</p>${welcomeCups()}
    ${isIosTab() ? `<div class="napkin stack" style="margin-bottom:1rem"><h2>באייפון, קודם למסך הבית</h2><p>1. להעתיק את ההזמנה.<br>2. בתפריט השיתוף של Safari לבחור ״הוספה למסך הבית״.<br>3. לפתוח משם, לבחור ״יש לי הזמנה״ ולהדביק.</p><button class="btn" data-act="copy" data-id="${esc(link)}">להעתיק את ההזמנה</button></div>` : ''}
    <button class="btn wide ${isIosTab() ? 'soft' : ''}" data-act="join" data-id="${esc(c)}">${isIosTab() ? 'להמשיך בדפדפן' : 'להצטרף'}</button>`;
}

async function enter(c) {
  code = c; ctx.code = c;
  view.innerHTML = `<p class="lead" role="status">פותחים את השולחן…</p>`;
  const slow = setTimeout(() => { view.innerHTML += '<p class="lead">זה לוקח יותר מהרגיל. כדאי לבדוק שיש חיבור לאינטרנט.</p>'; }, 8000);
  try {
    if (started === c && C()) return true;
    store.onSync = showSync;
    const ok = await store.start(c, render);
    started = c;
    return ok;
  } finally { clearTimeout(slow); }
}
function syncError(e) { console.error(e); toast(e?.code === 'permission-denied' ? 'אין הרשאה לשמור. כדאי לבדוק את הכללים ב־Firebase.' : 'הסנכרון נעצר. כדאי לבדוק את החיבור ולפתוח מחדש.'); }

// כשמשהו לא מסתנכרן, הודעה למעלה שנשארת עד שזה מסתדר. בלי זה כל אחד רואה רק את מה שהוא עצמו הוסיף.
const AREAS = { couple: 'הגדרות', ideas: 'שולחן', votes: 'שולחן', memories: 'אלבום', dates: 'יומן', shop: 'קניות', tasks: 'משימות', decisions: 'צריך להחליט', goals: 'מטרות' };
function showSync(issues) {
  const el = $('#sync'), by = { read: [], write: [] }, codes = new Set();
  for (const [k, e] of issues) {
    const [kind, col] = k.split(':');
    if (by[kind] && !by[kind].includes(AREAS[col] || col)) by[kind].push(AREAS[col] || col);
    if (e?.code) codes.add(e.code);
  }
  const denied = codes.has('permission-denied') ? ' השרת לא נותן הרשאה.' : '';
  const lines = [
    by.read.length && `הטלפון הזה לא מקבל עדכונים (${by.read.join(', ')}). מה שנוסף בטלפון השני לא יופיע כאן.${denied}`,
    by.write.length && `משהו לא נשמר (${by.write.join(', ')}), ולכן הוא לא יופיע בטלפון השני.${denied}`,
    issues.has('slow') && !by.write.length && 'שינויים מהטלפון הזה עוד לא הגיעו לשרת. מחכים לחיבור לאינטרנט.',
  ].filter(Boolean);
  el.hidden = !lines.length;
  if (!lines.length) return;
  el.innerHTML = `<div>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}${codes.size ? `<small dir="ltr">${esc([...codes].join(', '))}</small>` : ''}</div><button class="btn soft" data-act="reload">לרענן</button>`;
}

/* ---------- ציור המסך ---------- */
function render() {
  const c = C();
  if (!c || !ctx.who || tbl.T.busyDrag) return;
  document.documentElement.dataset.cloth = c.cloth || 'pistachio';
  document.documentElement.dataset.world = 'table';
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--cloth').trim();
  if (c.quiet && !ctx.wakeShabbat && inShabbat(new Date(), c.place)) {
    nav.hidden = true; closeSheet();
    view.innerHTML = `<h1 style="font-size:6rem">שבת שלום</h1><p class="lead">האפליקציה נחה עד בערך ${hour(shabbatFor(new Date(), c.place).end)}.</p>${table(66)}<button class="link" data-act="wake">לפתוח בכל זאת</button>`;
    return;
  }
  const y = scrollY, week = tab === 'table' && tbl.T.sub === 'week';
  const a = document.activeElement, keep = a?.id && view.contains(a) && 'value' in a ? { id: a.id, value: a.value, start: a.selectionStart, end: a.selectionEnd } : null;
  // כל לשונית במקום אחר בבית: השולחן, הלוח על הקיר. ההגדרות נפתחות מהכפתור בפינה.
  document.documentElement.dataset.world = WORLD[tab] || 'table';
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--world').trim();
  const corner = tab === 'us'
    ? `<button class="corner" data-act="back" aria-label="לחזור">${icon('x')}</button>`
    : `<button class="corner" data-tab="us" aria-label="הגדרות">${icon('us')}</button>`;
  view.innerHTML = corner + { today: todayView, table: tbl.tableView, home: home.homeView, cal: cal.calView, goals: goals.goalsView, us: settings.usView }[tab]();
  scrollTo(0, y);
  // סנכרון שמגיע באמצע הקלדה לא מוציא מהשדה
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.value = keep.value; el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.start, keep.end); } catch { /* לא שדה טקסט */ } } }
  nav.hidden = false;
  if (tab === 'us' && gcal.available) gcal.preload().catch(() => {});
  if (week && tbl.linked() && c.plan && !tbl.inCalendar()) gcal.preload().catch(() => {});
  const news = matches().some((i) => !tbl.seen().includes(i.id));
  nav.innerHTML = TABS.map(([k, v]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${icon(k)}${v}${k === 'table' && news && !week ? '<span class="dot" aria-label="יש התאמה חדשה"></span>' : ''}</button>`).join('');
  if (week) disk.set('pr:seen', matches().map((i) => i.id));
  tbl.bindCard();
}
// הלשוניות בסרגל, לפי הסדר מימין
const TABS = [['today', 'היום'], ['table', 'שולחן'], ['home', 'בית'], ['cal', 'יומן'], ['goals', 'מטרות']];
const WORLD = { today: 'table', table: 'table', home: 'fridge', cal: 'wall', goals: 'cork', us: 'table' };
const SUBS = ['week', 'pick', 'album'];
function go(t) {
  if (SUBS.includes(t)) { tab = 'table'; tbl.T.sub = t; } else { if (t === 'us' && tab !== 'us') back = tab; tab = t; }
  render(); scrollTo(0, 0); view.focus({ preventScroll: true });
}
ctx.render = () => render();
ctx.go = go;
ctx.memoryForm = (o) => tbl.memoryForm(o);
ctx.planSheet = (id) => tbl.planSheet(id);


/* ---------- פעולות ---------- */
const acts = {
  back: () => go(back),
  stir(el) { el.classList.remove('stir'); void el.getBoundingClientRect(); el.classList.add('stir'); },
  close: closeSheet,
  retry: () => location.reload(),
  reload: () => location.reload(),
  wake() { ctx.wakeShabbat = true; render(); },
  copy: (el) => tbl.copy(el.dataset.id),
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
    for (const i of IDEAS) if (tbl.hash(i.id + 'd') > 0.35) st.votes[`b_${i.id}`] = { v: 'yes', at: 1 };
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
  ...tbl.acts,
  ...settings.acts,
  ...cal.acts,
  ...home.acts,
  ...goals.acts,
};
async function open2(people) {
  code = newCode(); ctx.code = code; ctx.who = 'a';
  const c = { v: 1, createdAt: Date.now(), people, turn: 'a', plan: null, cloth: 'pistachio', place: 'north', quiet: true, joined: false };
  try { await enter(code); } catch (e) { ctx.who = null; welcome(); throw e; }
  disk.set(ME, { code, who: ctx.who });
  await store.createCouple(c);
  tab = 'today'; render();
}

const forms = {
  async create(f) { closeSheet(); await open2({ a: readPerson(f, 'a'), b: readPerson(f, 'b') }); },
  joinCode(f) { const c = codeFrom(f.get('code')); if (!c) return toast('לא מצאנו קוד בתוך מה שהודבק. כדאי להעתיק שוב את כל הקישור.'); closeSheet(); joinNow(c); },
  ...tbl.forms,
  ...settings.forms,
  ...cal.forms,
  ...home.forms,
  ...goals.forms,
};
const joinNow = (c) => acts.join({ dataset: { id: c } });

const changes = {
  ...tbl.changes,
  ...settings.changes,
  ...cal.changes,
};

const guard = async (fn) => { try { await fn(); } catch (e) { console.error(e); tbl.T.busyDrag = false; toast(e.message && /[א-ת]/.test(e.message) ? e.message : 'משהו לא נשמר. כדאי לנסות שוב.'); } };
document.addEventListener('click', (e) => {
  if (e.target === sheet) return closeSheet();
  const t = e.target.closest('[data-tab]'); if (t) return go(t.dataset.tab);
  const a = e.target.closest('[data-act]'); if (a) guard(() => acts[a.dataset.act](a));
});
document.addEventListener('keydown', (e) => { const a = e.target.closest?.('[role=button][data-act]'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); acts[a.dataset.act](a); } });
document.addEventListener('change', (e) => { const n = e.target.dataset.change; if (n) guard(() => changes[n](e.target)); else if (e.target.name === 'idea') tbl.onIdeaChange(); });
document.addEventListener('submit', (e) => { e.preventDefault(); const n = e.target.dataset.form; guard(() => forms[n](new FormData(e.target), $('.btn.wide', e.target))); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheet.open) render(); });
setInterval(() => { if (!document.hidden && !sheet.open && (tab === 'today' || (tab === 'table' && tbl.T.sub === 'week')) && party.hidden) render(); }, 60000);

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
