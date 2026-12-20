// לשונית: שולחן. השבוע, לבחור ואלבום, התכנון, הזיכרונות והרעיונות.
import { RITUAL, CATS, SIZES } from '../ideas.js';
import { cup, art, icon } from '../art.js';
import { newCode } from '../store.js';
import * as gcal from '../gcal.js';
import { shabbatFor, inShabbat } from '../shabbat.js';
import { ctx, $, esc, disk, S, C, me, other, them, g, allIdeas, ideaById, vote, openIdeas, matches, fmt, hour, dayName, longDate, table, seg, toast, openSheet, closeSheet } from '../ui.js';
import * as cal from './calendar.js';

const party = $('#party'), sheet = $('#sheet');
// מצב השולחן. sub: השבוע, לבחור או אלבום. busyDrag: באמצע החלקה של כרטיס, לא מציירים מחדש
export const T = { sub: 'week', size: null, albumTab: 'all', lastVote: null, busyDrag: false };

/* ---------- רעיונות ---------- */
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) / 2 ** 32;
// רעיון שהצד השני כבר רצה מופיע קצת קודם, בלי לגלות את זה
// בתקופה עמוסה מתחילים מרעיונות של חצי שעה, עד שבוחרים אחרת
const curSize = () => T.size ?? (cal.busySoon() ? 'half' : 'all');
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
async function refreshBusy() { await ctx.store.patchCouple({ [`busy_${ctx.who}`]: await gcal.busy() }); }
function shared(hours, okShabbat) {
  const cals = ['a', 'b'].filter((p) => linked(p) && C()[`busy_${p}`]?.to > Date.now()).map((p) => C()[`busy_${p}`]);
  if (!cals.length) return null;
  const blocked = (day) => (okShabbat || !C().quiet ? null : shabbatFor(new Date(+day + 12 * 36e5), C().place));
  return { both: cals.length === 2, list: gcal.freeSlots(cals, hours, { blocked }) };
}
// מוחק אירוע של תוכנית שבוטלה, ואז כותב את התוכנית הנוכחית
async function syncCalendar() {
  const drop = C()[`drop_${ctx.who}`];
  if (drop) { await gcal.dropEvent(C()[`cal_${ctx.who}`], drop); await ctx.store.patchCouple({ [`drop_${ctx.who}`]: null }); }
  const p = C().plan;
  if (!p || inCalendar()) return;
  const z = (t) => ({ dateTime: new Date(t).toISOString(), timeZone: 'Asia/Jerusalem' });
  const r = await gcal.saveEvent(C()[`cal_${ctx.who}`], p[`ev_${ctx.who}`], {
    summary: `פעם ראשונה עם ${them().name}`, description: p.bring ? `ללבוש ולהביא: ${p.bring}` : '',
    start: z(p.when), end: z(p.when + HOURS[ideaById(p.ideaId).size] * 36e5), reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 120 }] },
  });
  await ctx.store.patchCouple({ [`cal_${ctx.who}`]: r.cal, [`plan.ev_${ctx.who}`]: r.ev, [`plan.mark_${ctx.who}`]: planMark(p) });
}

/* ---------- רכיבים ---------- */
const calBtn = (cls = '') => (gcal.available && linked() && inCalendar() ? `<button class="btn ${cls}" disabled>${icon('yes')}ביומן שלך</button>` : `<button class="btn ${cls}" data-act="calendar">${C().plan?.[`ev_${ctx.who}`] ? 'לעדכן ביומן' : 'להוסיף ליומן'}</button>`);
const mini = (i, act = 'idea') => `<button class="mini ${i.cat}" data-act="${act}" data-id="${esc(i.id)}">${art(i.cat, i.art)}<b>${esc(i.title)}</b></button>`;
const choiceRow = (i, checked) => `<label class="choice ${i.cat}"><input type="radio" name="idea" value="${esc(i.id)}" ${checked ? 'checked' : ''} required><span class="pic">${art(i.cat, i.art)}</span><span><b>${esc(i.title)}</b><span>${SIZES[i.size]}${i.shabbat ? ', מתאים לשבת' : ''}</span></span></label>`;


/* ---------- מסך: השבוע ---------- */
function weekView() {
  const c = C(), p = c.plan, now = Date.now(), list = matches();
  let h, lead, box, gap = 102, lidOver = null;
  const waiting = ctx.store.mode === 'cloud' && !c.joined;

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
  const busy = T.size === null && cal.busySoon();
  const chips = [['all', 'הכול'], ...Object.entries(SIZES)].map(([k, v]) => `<button class="chip" data-act="size" data-id="${k}" aria-pressed="${curSize() === k}">${v}</button>`).join('');
  return `<h1>בא לי או לא?</h1><p class="lead">${esc(them().name)} ${g('בוחר', 'בוחרת', them())} בנפרד. מגלים רק את מה ששניכם רוצים.</p><div class="filters">${chips}</div>${busy ? `<p class="hint busy-note">${busy.note}</p>` : ''}
    ${d.length ? `<div class="deck">${d[1] ? cardHtml(d[1], 'next') : ''}${cardHtml(d[0], 'top')}</div>
    <div class="votes"><button class="btn no" data-act="no">${icon('x')}לא בשבילי</button><button class="btn undo" data-act="undo" aria-label="לבטל את הבחירה האחרונה" ${T.lastVote ? '' : 'disabled'}>${icon('undo')}</button><button class="btn yes" data-act="yes">${icon('yes')}בא לי</button></div>`
    : `<div class="napkin"><h2>עברת על הכול</h2><p style="margin:.6rem 0 1.1rem">יש לך רעיון משלך? הוא יופיע בחפיסה של ${esc(them().name)}.</p><button class="btn wide" data-act="newIdea">להוסיף רעיון</button>${T.lastVote ? '<button class="link" data-act="undo">לבטל את הבחירה האחרונה</button>' : ''}</div>`}`;
}

/* ---------- מסך: אלבום ---------- */
const memList = () => Object.entries(S().memories).map(([id, m]) => ({ ...m, id })).sort((a, b) => b.date - a.date);
function albumView() {
  const all = memList(), coffee = all.filter((m) => m.ideaId === RITUAL.id);
  if (!all.length) return `<h1>הפעמים הראשונות שלכם</h1><p class="lead">אחרי שתעשו משהו חדש, הוא יישמר כאן: תמונה אחת ומשפט מכל אחד.</p>${table(102)}<div class="row"><button class="btn" data-act="addMemory">להוסיף משהו שכבר עשיתם</button></div>`;
  const body = T.albumTab === 'coffee'
    ? (coffee.length ? `<div class="cups">${coffee.map((m, n) => `<button data-act="memory" data-id="${esc(m.id)}"><svg viewBox="-90 -86 180 176">${cup(C().people[m.by]?.color || '#FF6F91', { art: C().people[m.by]?.latte, turn: n * 70 + 20 })}</svg>${esc(m.place || m.title)}</button>`).join('')}</div>` : '<div class="napkin" style="margin-top:1rem"><p>כל ״קפה במקום חדש״ יוסיף כאן ספל עם שם המקום.</p></div>')
    : `<div class="photos">${all.map((m) => `<button class="photo ${m.cat}" data-act="memory" data-id="${esc(m.id)}"><span class="shot">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : art(m.cat, m.art)}</span><b>${esc(m.title)}</b></button>`).join('')}</div>`;
  // מטרות שהושגו נשמרות באלבום, אבל לא נספרות כפעמים ראשונות
  const firsts = all.filter((m) => m.cat !== 'goal').length;
  return `<h1>${firsts === 0 ? 'האלבום שלכם' : firsts === 1 ? 'הפעם הראשונה שלכם' : `${firsts} פעמים ראשונות`}</h1>
    <div class="filters"><button class="chip" data-act="albumTab" data-id="all" aria-pressed="${T.albumTab === 'all'}">הכול</button><button class="chip" data-act="albumTab" data-id="coffee" aria-pressed="${T.albumTab === 'coffee'}">שולחן הקפה</button><button class="chip" data-act="addMemory">להוסיף</button></div>${body}`;
}

/* ---------- לשונית: שולחן ---------- */
// השבוע, לבחור ואלבום חולקים לשונית אחת, עם מתג קטן למעלה
function tableView() {
  const sw = [['week', 'השבוע'], ['pick', 'לבחור'], ['album', 'אלבום']]
    .map(([k, v]) => `<button data-tab="${k}" aria-pressed="${T.sub === k}">${v}</button>`).join('');
  return `<div class="switch" role="group" aria-label="השולחן">${sw}</div>${{ week: weekView, pick: pickView, album: albumView }[T.sub]()}`;
}

const seen = () => disk.get('pr:seen') || [];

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
    if (!T.busyDrag) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - y0)) return;
      T.busyDrag = true; card.setPointerCapture(e.pointerId); card.classList.remove('back');
    }
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    yes.style.opacity = Math.max(0, Math.min(1, dx / 90)); no.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  });
  const end = (e) => {
    if (x0 === null) return;
    x0 = null;
    if (!T.busyDrag) return;
    if (e.type === 'pointerup' && Math.abs(dx) > 95) return castVote(dx > 0 ? 'yes' : 'no');
    card.classList.add('back'); card.style.transform = ''; yes.style.opacity = no.style.opacity = 0;
    T.busyDrag = false;
  };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
}
async function castVote(v) {
  const card = $('.card.top');
  if (!card || card.classList.contains('fly')) return;
  const id = card.dataset.id, both = v === 'yes' && vote(other(), id) === 'yes';
  T.busyDrag = true;
  $(`.stamp.${v}`, card).style.opacity = 1;
  card.classList.add('fly');
  card.style.transform = `translateX(${v === 'yes' ? 130 : -130}%) rotate(${v === 'yes' ? 18 : -18}deg)`;
  await new Promise((r) => setTimeout(r, 300));
  T.lastVote = id; T.busyDrag = false;
  if (both) { disk.set('pr:seen', [...seen(), id]); celebrate(`גם ${esc(them().name)} רוצה!`, `${esc(ideaById(id).title)} נכנס לרשימה של שניכם.`); }
  await ctx.store.set('votes', `${ctx.who}_${id}`, { v, at: Date.now() });
  ctx.render();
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

export const acts = {
  endParty() { party.hidden = true; ctx.render(); },
  yes: () => castVote('yes'), no: () => castVote('no'),
  async undo() { if (!T.lastVote) return; const id = T.lastVote; T.lastVote = null; await ctx.store.del('votes', `${ctx.who}_${id}`); ctx.render(); },
  size(el) { T.size = el.dataset.id; ctx.render(); },
  albumTab(el) { T.albumTab = el.dataset.id; ctx.render(); },
  plan: () => planSheet(),
  slot(el) { el.form.when.value = el.dataset.id; checkShabbat(); },
  async swap() { await ctx.store.patchCouple({ turn: C().turn === 'a' ? 'b' : 'a' }); toast(`עכשיו התור ${C().turn === ctx.who ? 'שלך' : `של ${them().name}`}`); },
  nudge: () => share(`${them().name}, התור שלך לתכנן לנו פעם ראשונה השבוע ☕`),
  share() { const p = C().plan; share(`${them().name}, ${longDate(new Date(p.when))}. משהו ששנינו עוד לא עשינו.${p.bring ? ` ללבוש ולהביא: ${p.bring}.` : ''}${p.hint ? ` רמז: ${p.hint}.` : ''}`); },
  async calendar() {
    if (!gcal.available || !linked()) return void window.open(calendarUrl(C().plan), '_blank', 'noopener');
    await gcal.connect(); await syncCalendar(); toast('נשמר ביומן שלך');
  },
  async linkCal() {
    const first = !linked();
    await gcal.connect();
    if (first) await ctx.store.patchCouple({ [`cal_${ctx.who}`]: await gcal.makeCalendar() });
    await refreshBusy(); await syncCalendar();
    if ($('form[data-form=plan]')) { drawSlots(false); checkShabbat(); }
    toast(first ? 'היומן שלך מחובר' : 'היומן עודכן');
  },
  async unlinkCal(el) {
    if (!el.dataset.sure) { el.dataset.sure = 1; $('.link', el).textContent = 'להקיש שוב'; return; }
    gcal.disconnect(); await ctx.store.patchCouple({ [`cal_${ctx.who}`]: null, [`busy_${ctx.who}`]: null, [`drop_${ctx.who}`]: null }); toast('היומן נותק. האירועים שכבר נשמרו נשארים ביומן.');
  },
  async cancelPlan() {
    const p = C().plan, patch = { plan: null };
    for (const x of ['a', 'b']) if (p[`ev_${x}`] && linked(x)) patch[`drop_${x}`] = p[`ev_${x}`];
    closeSheet(); await ctx.store.patchCouple(patch); toast('התוכנית בוטלה');
    if (gcal.hasToken() && linked()) await syncCalendar();
  },
  peek() {
    const p = C().plan;
    if (Date.now() < p.when) return toast(`עוד לא. המכסה נפתח ${dayName(new Date(p.when))} ב־${hour(new Date(p.when))}.`);
    $('.lid')?.classList.add('lift');
    setTimeout(() => ctx.store.patchCouple({ 'plan.open': true }), 800);
  },
  done() { const p = C().plan; memoryForm({ ideaId: p.ideaId, place: p.where, planId: p.id, by: p.by }); },
  addMemory: () => memoryForm(),
  memory: (el) => memorySheet(el.dataset.id),
  async delMemory(el) { if (el.dataset.sure) { closeSheet(); await ctx.store.del('memories', el.dataset.id); toast('נמחק מהאלבום'); } else { el.dataset.sure = 1; el.textContent = 'למחוק לתמיד אצל שניכם? להקיש שוב'; } },
  idea(el) {
    const i = ideaById(el.dataset.id), mine = C().turn === ctx.who && !C().plan;
    openSheet(esc(i.title), `<div class="stack"><div class="big ${i.cat}">${art(i.cat, i.art)}</div><p>${esc(i.desc)}</p><p class="small"><b>${SIZES[i.size]}${i.shabbat ? ', מתאים לשבת' : ''}</b></p>${mine ? `<button class="btn wide" data-act="planThis" data-id="${esc(i.id)}">לתכנן את זה</button>` : ''}<button class="link" data-act="unwant" data-id="${esc(i.id)}">כבר לא בא לי</button></div>`);
  },
  planThis: (el) => planSheet(el.dataset.id),
  async unwant(el) { closeSheet(); await ctx.store.set('votes', `${ctx.who}_${el.dataset.id}`, { v: 'no', at: Date.now() }); },
  ideas: ideasSheet, newIdea: () => ideaForm(), editIdea: (el) => ideaForm(el.dataset.id),
  async hideIdea(el) { const { id, ...i } = ideaById(el.dataset.id), y = sheet.scrollTop; await ctx.store.set('ideas', id, { ...i, hidden: !i.hidden }); setTimeout(() => { ideasSheet(); sheet.scrollTop = y; }, 60); },
};

export const forms = {
  async plan(f) {
    const old = C().plan?.by === ctx.who ? C().plan : null;
    const plan = { id: old?.id || newCode().slice(0, 10), by: ctx.who, ideaId: f.get('idea'), when: +new Date(f.get('when')), where: f.get('where').trim(), bring: f.get('bring').trim(), hint: f.get('hint').trim(), open: false };
    for (const x of ['a', 'b']) if (old?.[`ev_${x}`]) Object.assign(plan, { [`ev_${x}`]: old[`ev_${x}`], [`mark_${x}`]: old[`mark_${x}`] || '' });
    closeSheet(); await ctx.store.patchCouple({ plan }); ctx.go('week'); toast('התוכנית נשמרה');
    if (gcal.hasToken() && linked()) { await syncCalendar(); toast('התוכנית נשמרה, גם ביומן שלך'); }
  },
  async memory(f, btn) {
    btn.disabled = true; btn.textContent = 'שומרים…';
    const i = f.get('ideaId') ? ideaById(f.get('ideaId')) : null, file = f.get('photo'), place = f.get('place').trim(), by = f.get('by');
    let photo = '';
    if (file?.size) { try { photo = await shrink(file); } catch { /* קובץ לא נתמך */ } if (!photo) toast('התמונה לא נשמרה. אפשר לנסות תמונה אחרת.'); }
    const id = f.get('planId') || newCode().slice(0, 10), was = S().memories[id], line = f.get('line').trim();
    const m = { ideaId: i?.id || '', title: i ? (i.id === RITUAL.id && place ? place : i.title) : f.get('title').trim(), cat: i?.cat || f.get('cat'), art: i?.art || 0, place, by, date: i ? Math.min(C().plan?.when || Date.now(), Date.now()) : +new Date(f.get('date') + 'T12:00'), photo: photo || was?.photo || '', lines: { ...(was?.lines || {}), ...(line ? { [ctx.who]: line } : {}) } };
    await ctx.store.set('memories', id, m);
    if (f.get('planId')) await ctx.store.patchCouple({ plan: null, turn: by === 'a' ? 'b' : 'a' });
    closeSheet(); T.albumTab = 'all'; ctx.go('album');
    if (f.get('planId')) celebrate('עוד פעם ראשונה!', `התור הבא לתכנן: ${C().turn === ctx.who ? 'שלך' : esc(them().name)}.`);
  },
  async line(f) { const id = f.get('id'); await ctx.store.patch('memories', id, { [`lines.${ctx.who}`]: f.get('line').trim() }); setTimeout(() => memorySheet(id), 60); },
  async idea(f) {
    const id = f.get('id') || 'own-' + newCode().slice(0, 10), was = f.get('id') ? ideaById(id) : {};
    const { id: _, ...rest } = was;
    await ctx.store.set('ideas', id, { ...rest, title: f.get('title').trim(), desc: f.get('desc').trim(), cat: f.get('cat'), size: f.get('size'), shabbat: !!f.get('shabbat'), art: rest.art ?? Math.round(Math.random()), hidden: false });
    if (!f.get('id')) { await ctx.store.set('votes', `${ctx.who}_${id}`, { v: 'yes', at: Date.now() }); closeSheet(); toast(`נוסף לחפיסה של ${them().name}`); } else setTimeout(ideasSheet, 60);
  },
};

export const changes = { when: checkShabbat };
export const onIdeaChange = () => { drawSlots(false); checkShabbat(); };
export { hash, toInput, linked, inCalendar, seen, bindCard, memoryForm, planSheet, share, copy, tableView, weekView };
