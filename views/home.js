// מסך: בית. דלת המקרר: רשימת קניות, משימות, ודברים שצריך להחליט.
// כלל: שום דבר מכאן לא מופיע בשולחן או בתכנון. במסך היום מופיעות רק עד 3 משימות שהגיע זמנן.
import { cup, icon } from '../art.js';
import { newCode } from '../store.js';
import { ctx, $, esc, S, C, me, them, other, g, nameOf, fmt, seg, toast, openSheet, closeSheet } from '../ui.js';
import { today, parse, diffDays, nextDue, dueGroup } from '../dates.js';

let area = 'shop', filter = 'all';
const rows = (col) => Object.entries(S()[col] || {}).map(([id, x]) => ({ ...x, id }));
const show = (s, o) => fmt(parse(s), { timeZone: 'UTC', ...o });
const REPEATS = { none: 'לא חוזר', d1: 'כל יום', w1: 'כל שבוע', w2: 'כל שבועיים', m1: 'כל חודש' };
const UNITS = { d: 'day', w: 'week', m: 'month' };
const repeatKey = (r) => (r ? `${r.unit[0]}${r.every}` : 'none');
const repeatOf = (k) => (k === 'none' ? null : { unit: UNITS[k[0]], every: +k.slice(1) });

// ספל קטן בצבע של מי שאחראי
const miniCup = (p) => `<svg class="mini-cup" viewBox="-90 -86 180 176" aria-hidden="true">${cup(C().people[p].color, { art: C().people[p].latte, saucer: false })}</svg>`;
function ownerMark(t) {
  if (!t.owner) return `<button class="chip take" data-act="takeTask" data-id="${esc(t.id)}">מי לוקח?</button>`;
  const who = t.owner === 'both' ? ['a', 'b'] : [t.owner];
  return `<span class="owner" title="${esc(nameOf(t.owner))}">${who.map(miniCup).join('')}<span class="sr">${esc(nameOf(t.owner))}</span></span>`;
}
function dueText(due) {
  if (!due) return '';
  const n = diffDays(today(), due);
  return n === 0 ? 'היום' : n === -1 ? 'אתמול' : n < 0 ? `מ־${show(due, { day: 'numeric', month: 'long' })}` : n === 1 ? 'מחר' : n <= 6 ? show(due, { weekday: 'long' }) : show(due, { day: 'numeric', month: 'long' });
}

/* ---------- למסך היום ---------- */
// משימות שהגיע זמנן ושייכות לך, לשניכם, או שעוד אין להן אחראי
export function dueTasks(max = 3) {
  const t = today();
  return rows('tasks').filter((x) => !x.done && x.due && x.due <= t && (!x.owner || x.owner === 'both' || x.owner === ctx.who))
    .sort((a, b) => a.due.localeCompare(b.due)).slice(0, max);
}
export const taskRow = (t) => `<div class="task${t.due && t.due < today() ? ' late' : ''}">
  <button class="tick" data-act="doneTask" data-id="${esc(t.id)}" aria-label="לסמן ש״${esc(t.title)}״ נעשה"></button>
  <button class="task-body" data-act="editTask" data-id="${esc(t.id)}"><b>${esc(t.title)}</b><span>${[dueText(t.due), t.repeat ? REPEATS[repeatKey(t.repeat)] : ''].filter(Boolean).join(' · ')}</span></button>
  ${ownerMark(t)}</div>`;

/* ---------- קניות ---------- */
function shopArea() {
  const all = rows('shop'), open = all.filter((x) => !x.done).sort((a, b) => a.createdAt - b.createdAt);
  const done = all.filter((x) => x.done).sort((a, b) => b.doneAt - a.doneAt);
  const onList = new Set(open.map((x) => x.name));
  const hist = (C().shopHistory || []).filter((n) => !onList.has(n));
  const item = (x) => `<li class="${x.done ? 'got' : ''}"><button class="shop-item" data-act="shopToggle" data-id="${esc(x.id)}" aria-pressed="${!!x.done}"><span class="box">${x.done ? icon('yes') : ''}</span><span><b>${esc(x.name)}</b>${x.note ? `<span>${esc(x.note)}</span>` : ''}</span></button><button class="more" data-act="editShop" data-id="${esc(x.id)}" aria-label="לשנות את ${esc(x.name)}">${icon('dots')}</button></li>`;
  return `<section class="pad">
    <form data-form="shop" class="add-row"><label class="sr" for="shopInput">מה צריך לקנות</label><input id="shopInput" name="name" list="shopHist" maxlength="40" autocomplete="off" placeholder="מה צריך לקנות?" required><button class="btn" aria-label="להוסיף לרשימה">להוסיף</button></form>
    <datalist id="shopHist">${hist.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    ${open.length || done.length ? `<ul class="shop">${open.map(item).join('')}${done.map(item).join('')}</ul>` : '<p class="empty">הרשימה ריקה. מה שתוסיפו כאן יופיע אצל שניכם.</p>'}
    ${done.length ? '<button class="link" data-act="clearShop">לנקות מה שנקנה</button>' : ''}</section>`;
}

/* ---------- משימות ---------- */
const GROUPS = [['late', 'עבר המועד'], ['today', 'היום'], ['week', 'השבוע'], ['later', 'אחר כך'], ['none', 'בלי תאריך']];
function tasksArea() {
  const t = today(), mine = (x) => !x.owner || x.owner === 'both' || x.owner === (filter === 'mine' ? ctx.who : other());
  const list = rows('tasks').filter((x) => !x.done && (filter === 'all' || mine(x))).sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.createdAt - b.createdAt);
  const recent = rows('tasks').filter((x) => x.done && Date.now() - x.doneAt < 7 * 864e5).sort((a, b) => b.doneAt - a.doneAt).slice(0, 5);
  const chips = [['all', 'הכול'], ['mine', 'שלי'], ['theirs', `של ${esc(them().name)}`]].map(([k, v]) => `<button class="chip" data-act="taskFilter" data-id="${k}" aria-pressed="${filter === k}">${v}</button>`).join('');
  const groups = GROUPS.map(([k, v]) => [v, list.filter((x) => dueGroup(x.due, t) === k)]).filter(([, xs]) => xs.length);
  return `<div class="filters">${chips}</div><button class="btn wide" data-act="newTask">להוסיף משימה</button>
    ${groups.length ? groups.map(([v, xs]) => `<section class="pad tasks"><h3>${v}</h3>${xs.map(taskRow).join('')}</section>`).join('') : `<p class="empty pad">${filter === 'all' ? 'אין משימות פתוחות. מה שצריך לעשות בבית נכנס לכאן.' : 'אין כאן משימות פתוחות.'}</p>`}
    ${recent.length ? `<section class="recent"><h3>נעשו השבוע</h3>${recent.map((x) => `<button class="done-row" data-act="undoTask" data-id="${esc(x.id)}"><s>${esc(x.title)}</s><span class="link">להחזיר</span></button>`).join('')}</section>` : ''}`;
}

function taskForm(id) {
  const was = id ? S().tasks[id] : null;
  const x = was || { title: '', notes: '', owner: null, due: today(), repeat: null };
  openSheet(was ? 'משימה' : 'משימה חדשה', `<form data-form="task" class="stack"><input type="hidden" name="id" value="${esc(id || '')}">
    <label>מה צריך לעשות<input name="title" required maxlength="60" value="${esc(x.title)}" placeholder="לשלם ארנונה"></label>
    <div><span class="label">מי אחראי</span>${seg('owner', [[ctx.who, esc(me().name)], [other(), esc(them().name)], ['both', 'שנינו'], ['none', 'עוד לא החלטנו']], x.owner || 'none')}</div>
    <div class="pair"><label>עד מתי <span class="hint">(לא חובה)</span><input type="date" name="due" value="${esc(x.due || '')}"></label>
      <label>חוזר<select name="repeat">${Object.entries(REPEATS).map(([k, v]) => `<option value="${k}" ${repeatKey(x.repeat) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label>פרטים<textarea name="notes" maxlength="300">${esc(x.notes)}</textarea></label>
    <button class="btn wide">לשמור</button>
    ${was ? `<button type="button" class="link" data-act="delTask" data-id="${esc(id)}">למחוק</button>` : ''}</form>`);
}

/* ---------- צריך להחליט ---------- */
function decideArea() {
  const all = rows('decisions'), open = all.filter((x) => x.status !== 'decided').sort((a, b) => a.createdAt - b.createdAt);
  const done = all.filter((x) => x.status === 'decided').sort((a, b) => b.decidedAt - a.decidedAt);
  const side = (x, p) => (x.notes?.[p] ? `<p><b>${esc(C().people[p].name)}:</b> ${esc(x.notes[p])}</p>` : '');
  return `<p class="lead small">נושאים שצריך לדבר עליהם, כדי שלא יעלו באמצע זמן ביחד.</p>
    <form data-form="topic" class="add-row"><label class="sr" for="topicInput">נושא חדש</label><input id="topicInput" name="topic" maxlength="60" autocomplete="off" placeholder="נושא חדש" required><button class="btn">להוסיף</button></form>
    ${open.length ? `<div class="notes">${open.map((x) => `<button class="sticky" data-act="openTopic" data-id="${esc(x.id)}"><b>${esc(x.topic)}</b>${side(x, ctx.who)}${side(x, other())}${!x.notes?.[ctx.who] ? `<span class="hint">עוד לא כתבת מה דעתך</span>` : ''}</button>`).join('')}</div>` : '<p class="empty pad">אין כרגע מה להחליט.</p>'}
    ${done.length ? `<section class="pad decided"><h3>הוחלט</h3>${done.map((x) => `<button class="done-row" data-act="openTopic" data-id="${esc(x.id)}"><span><b>${esc(x.topic)}</b><span>${esc(x.decision)}</span></span></button>`).join('')}</section>` : ''}`;
}

function topicSheet(id) {
  const x = S().decisions[id]; if (!x) return closeSheet();
  const theirs = x.notes?.[other()];
  openSheet(esc(x.topic), `<form data-form="topicNote" class="stack"><input type="hidden" name="id" value="${esc(id)}">
    ${x.status === 'decided' ? `<div class="napkin"><span class="label">מה החלטנו</span><p>${esc(x.decision)}</p></div>` : ''}
    <label>מה ${g('אתה חושב', 'את חושבת')}<textarea name="mine" maxlength="400">${esc(x.notes?.[ctx.who])}</textarea></label>
    <div><span class="label">${esc(them().name)}</span><p>${theirs ? esc(theirs) : `עוד לא ${g('כתב', 'כתבה', them())}.`}</p></div>
    <button class="btn wide soft">לשמור את מה שכתבתי</button>
    ${x.status === 'decided' ? '<button type="button" class="link" data-act="reopenTopic" data-id="' + esc(id) + '">לפתוח את זה שוב</button>'
      : `<label>מה החלטתם, במשפט אחד<input name="decision" maxlength="120"></label><button type="button" class="btn wide" data-act="decideTopic" data-id="${esc(id)}">החלטנו</button>`}
    <button type="button" class="link" data-act="delTopic" data-id="${esc(id)}">למחוק</button></form>`);
}

/* ---------- המסך ---------- */
export function homeView() {
  const sw = [['shop', 'קניות'], ['tasks', 'משימות'], ['decide', 'צריך להחליט']]
    .map(([k, v]) => `<button data-act="homeArea" data-id="${k}" aria-pressed="${area === k}">${v}</button>`).join('');
  return `<h1>בית</h1><div class="switch fridge-switch" role="group" aria-label="בית">${sw}</div>${{ shop: shopArea, tasks: tasksArea, decide: decideArea }[area]()}`;
}
export const openArea = (a) => { area = a; };

const sure = (el, text) => { if (el.dataset.sure) return true; el.dataset.sure = 1; el.textContent = text; return false; };
export const acts = {
  homeArea(el) { area = el.dataset.id; ctx.render(); },
  taskFilter(el) { filter = el.dataset.id; ctx.render(); },
  async shopToggle(el) {
    const x = S().shop[el.dataset.id]; if (!x) return;
    await ctx.store.patch('shop', el.dataset.id, x.done ? { done: false, doneAt: null } : { done: true, doneAt: Date.now() });
  },
  editShop(el) {
    const x = S().shop[el.dataset.id]; if (!x) return;
    openSheet(esc(x.name), `<form data-form="shopEdit" class="stack"><input type="hidden" name="id" value="${esc(el.dataset.id)}">
      <label>מה<input name="name" required maxlength="40" value="${esc(x.name)}"></label>
      <label>הערה <span class="hint">(כמה, איזה סוג)</span><input name="note" maxlength="60" value="${esc(x.note)}"></label>
      <button class="btn wide">לשמור</button><button type="button" class="link" data-act="delShop" data-id="${esc(el.dataset.id)}">להוריד מהרשימה</button></form>`);
  },
  async delShop(el) { closeSheet(); await ctx.store.del('shop', el.dataset.id); },
  async clearShop() {
    const done = rows('shop').filter((x) => x.done);
    const hist = [...new Set([...done.map((x) => x.name), ...(C().shopHistory || [])])].slice(0, 100);
    await ctx.store.patchCouple({ shopHistory: hist });
    for (const x of done) await ctx.store.del('shop', x.id);
    toast('הרשימה נוקתה');
  },
  newTask: () => taskForm(null),
  editTask: (el) => taskForm(el.dataset.id),
  async takeTask(el) { await ctx.store.patch('tasks', el.dataset.id, { owner: ctx.who }); toast(`המשימה אצלך`); },
  async doneTask(el) {
    const x = S().tasks[el.dataset.id]; if (!x) return;
    // משימה שחוזרת נשארת פתוחה, עם המועד הבא שנספר מהמועד הקודם
    if (x.repeat && x.due) {
      const due = nextDue(x.due, x.repeat);
      await ctx.store.patch('tasks', el.dataset.id, { due, doneBy: ctx.who, doneAt: Date.now() });
      toast(`נעשה. הפעם הבאה: ${show(due, { weekday: 'long', day: 'numeric', month: 'long' })}`);
    } else {
      await ctx.store.patch('tasks', el.dataset.id, { done: true, doneBy: ctx.who, doneAt: Date.now() });
      toast('נעשה');
    }
  },
  async undoTask(el) { await ctx.store.patch('tasks', el.dataset.id, { done: false, doneBy: null, doneAt: null }); },
  async delTask(el) { if (!sure(el, 'למחוק אצל שניכם? להקיש שוב')) return; closeSheet(); await ctx.store.del('tasks', el.dataset.id); toast('נמחק'); },
  openTopic: (el) => topicSheet(el.dataset.id),
  toTasks() { area = 'tasks'; ctx.go('home'); },
  async decideTopic(el) {
    const f = el.form, line = f.decision.value.trim();
    if (!line) { f.decision.focus(); return toast('כדאי לכתוב במשפט אחד מה החלטתם.'); }
    await ctx.store.patch('decisions', el.dataset.id, { [`notes.${ctx.who}`]: f.mine.value.trim(), status: 'decided', decision: line, decidedAt: Date.now() });
    closeSheet(); toast('נשמר ברשימת ״הוחלט״');
  },
  async reopenTopic(el) { await ctx.store.patch('decisions', el.dataset.id, { status: 'open', decidedAt: null }); setTimeout(() => topicSheet(el.dataset.id), 60); },
  async delTopic(el) { if (!sure(el, 'למחוק אצל שניכם? להקיש שוב')) return; closeSheet(); await ctx.store.del('decisions', el.dataset.id); },
};

export const forms = {
  async shop(f) {
    const name = f.get('name').trim(); if (!name) return;
    const same = rows('shop').find((x) => x.name === name);
    if (same && !same.done) toast('זה כבר ברשימה');
    else if (same) await ctx.store.patch('shop', same.id, { done: false, doneAt: null });
    else await ctx.store.set('shop', newCode().slice(0, 10), { name, note: '', by: ctx.who, done: false, doneAt: null, createdAt: Date.now() });
    // השדה נשאר פתוח, כדי להקליד כמה דברים ברצף
    const input = $('#shopInput'); if (input) { input.value = ''; input.focus(); }
  },
  async shopEdit(f) { closeSheet(); await ctx.store.patch('shop', f.get('id'), { name: f.get('name').trim(), note: f.get('note').trim() }); },
  async task(f) {
    const id = f.get('id') || newCode().slice(0, 10), was = S().tasks[id], owner = f.get('owner');
    const repeat = repeatOf(f.get('repeat')), due = f.get('due') || null;
    if (repeat && !due) return toast('למשימה שחוזרת צריך תאריך ראשון.');
    await ctx.store.set('tasks', id, {
      title: f.get('title').trim(), notes: f.get('notes').trim(), owner: owner === 'none' ? null : owner, due, repeat,
      done: was?.done || false, doneBy: was?.doneBy || null, doneAt: was?.doneAt || null, by: was?.by || ctx.who, createdAt: was?.createdAt || Date.now(),
    });
    closeSheet(); toast('נשמר');
  },
  async topic(f) {
    const topic = f.get('topic').trim(); if (!topic) return;
    await ctx.store.set('decisions', newCode().slice(0, 10), { topic, notes: {}, status: 'open', decision: '', by: ctx.who, createdAt: Date.now(), decidedAt: null });
    const input = $('#topicInput'); if (input) { input.value = ''; input.focus(); }
  },
  async topicNote(f) { await ctx.store.patch('decisions', f.get('id'), { [`notes.${ctx.who}`]: f.get('mine').trim() }); closeSheet(); toast('נשמר'); },
};
