// מסך: מטרות. לוח שעם עם סיכות: מטרות אישיות ופרויקטים משותפים.
// בלי אחוזים, בלי רצפים ובלי השוואה. רואים רק את הצעד הבא.
import { newCode } from '../store.js';
import { ctx, esc, S, C, me, them, other, g, nameOf, colorOf, fmt, seg, toast, openSheet, closeSheet } from '../ui.js';
import { parse } from '../dates.js';

const LIMIT = 3; // מטרות אישיות פעילות לכל אחד. גבול רך: אפשר להמשיך בכל זאת
const rows = () => Object.entries(S().goals || {}).map(([id, x]) => ({ steps: [], cheers: [], ...x, id }));
const show = (s, o) => fmt(parse(s), { timeZone: 'UTC', ...o });
const canEdit = (x) => x.owner === 'both' || x.owner === ctx.who;
export const nextStep = (x) => (x.steps || []).find((s) => !s.done);
const sid = () => newCode().slice(0, 8);
// צעד שכבר הפך לרעיון בשולחן
const asIdea = (goalId, stepId) => Object.values(S().ideas).some((i) => i.fromGoal === goalId && i.fromStep === stepId);

/* ---------- למסך היום ---------- */
// הצעד הבא בכל מטרה פעילה שלך או של שניכם, עד 2
export function myNextSteps(max = 2) {
  return rows().filter((x) => x.status === 'active' && (x.owner === ctx.who || x.owner === 'both') && nextStep(x))
    .sort((a, b) => a.createdAt - b.createdAt).slice(0, max)
    .map((x) => `<button class="step-line" data-act="openGoal" data-id="${esc(x.id)}"><i style="--dot:${colorOf(x.owner)}"></i><span><b>${esc(nextStep(x).text)}</b><span>${esc(x.title)}</span></span></button>`);
}

/* ---------- הלוח ---------- */
function card(x) {
  const step = nextStep(x), last = x.cheers?.at(-1);
  const line = step ? `<p class="next"><span>הצעד הבא</span>${esc(step.text)}</p>`
    : x.steps?.length ? '<p class="next">כל הצעדים נעשו. אולי זה הזמן לסמן שהושג?</p>' : '<p class="next">עוד אין צעדים. מה הדבר הראשון?</p>';
  return `<button class="goal-card" data-act="openGoal" data-id="${esc(x.id)}" style="--pin:${colorOf(x.owner)}">
    <b>${esc(x.title)}</b>${line}${x.target ? `<span class="hint">עד ${show(x.target, { month: 'long', year: 'numeric' })}</span>` : ''}
    ${last ? `<span class="cheer-line">${esc(C().people[last.by]?.name)}: ${esc(last.text)}</span>` : ''}</button>`;
}

export function goalsView() {
  const all = rows(), active = all.filter((x) => x.status === 'active');
  const groups = [['both', 'ביחד'], [ctx.who, `של ${esc(me().name)}`], [other(), `של ${esc(them().name)}`]]
    .map(([o, h]) => [h, active.filter((x) => x.owner === o).sort((a, b) => a.createdAt - b.createdAt)]);
  const done = all.filter((x) => x.status === 'done').sort((a, b) => b.doneAt - a.doneAt);
  const aside = all.filter((x) => x.status === 'archived');
  const body = active.length
    ? groups.filter(([, xs]) => xs.length).map(([h, xs]) => `<section class="board-group"><h2>${h}</h2><div class="board">${xs.map(card).join('')}</div></section>`).join('')
    : '<p class="empty paper">עוד אין מטרות. אפשר להתחיל ממשהו אחד שכל אחד רוצה, או מפרויקט משותף.</p>';
  const list = (xs, h) => (xs.length ? `<section class="paper later-list"><h3>${h}</h3>${xs.map((x) => `<button class="done-row" data-act="openGoal" data-id="${esc(x.id)}"><span><b>${esc(x.title)}</b><span>${esc(nameOf(x.owner))}</span></span></button>`).join('')}</section>` : '');
  return `<h1>מטרות</h1><p class="lead">מה כל אחד רוצה להגיע אליו, ומה בונים ביחד.</p>
    <button class="btn wide" data-act="newGoal" style="margin-top:1rem">להוסיף מטרה</button>${body}${list(done, 'הושגו')}${list(aside, 'בצד')}`;
}

/* ---------- מטרה אחת ---------- */
function goalSheet(id) {
  const x = rows().find((r) => r.id === id); if (!x) return closeSheet();
  const edit = canEdit(x), shared = x.owner === 'both', mineOnly = x.owner === ctx.who;
  const steps = x.steps.map((s) => `<li class="${s.done ? 'got' : ''}">
    ${edit ? `<button class="shop-item" data-act="toggleStep" data-id="${esc(id)}" data-step="${esc(s.id)}" aria-pressed="${!!s.done}"><span class="box">${s.done ? '✓' : ''}</span><span><b>${esc(s.text)}</b></span></button>` : `<span class="shop-item"><span class="box">${s.done ? '✓' : ''}</span><b>${esc(s.text)}</b></span>`}
    ${edit ? `<button class="more" data-act="delStep" data-id="${esc(id)}" data-step="${esc(s.id)}" aria-label="להוריד את הצעד">×</button>` : ''}</li>
    ${shared && !s.done && x.status === 'active' ? (asIdea(id, s.id) ? '<li class="as-first"><span class="hint">כבר ברשימה של שניכם בשולחן</span></li>' : `<li class="as-first"><button class="link" data-act="stepToPlan" data-id="${esc(id)}" data-step="${esc(s.id)}">לעשות את זה כפעם ראשונה</button></li>`) : ''}`).join('');
  const cheers = x.cheers.map((c) => `<blockquote><p>${esc(c.text)}</p><footer>${esc(C().people[c.by]?.name)}${c.kind === 'help' ? ', הצעה לעזור' : ''}</footer></blockquote>`).join('');
  const owner = mineOnly ? 'שלך' : shared ? 'של שניכם' : `של ${esc(them().name)}`;
  openSheet(esc(x.title), `<div class="stack">
    <p class="small">מטרה ${owner}${x.target ? `, עד ${show(x.target, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p>
    ${x.why ? `<blockquote><p>${esc(x.why)}</p><footer>למה זה חשוב</footer></blockquote>` : ''}
    <div><span class="label">צעדים</span>${x.steps.length ? `<ul class="shop steps">${steps}</ul>` : `<p>${edit ? 'עוד אין צעדים. מה הדבר הראשון?' : 'עוד אין צעדים.'}</p>`}
      ${shared && x.steps.some((s) => !s.done) ? '<p class="hint">רק כשהצעד הוא חוויה, לא מטלה.</p>' : ''}</div>
    ${edit && x.status === 'active' ? `<form data-form="step" class="add-row"><input type="hidden" name="id" value="${esc(id)}"><label class="sr" for="stepInput">צעד חדש</label><input id="stepInput" name="text" maxlength="80" autocomplete="off" placeholder="צעד חדש" required><button class="btn">להוסיף</button></form>` : ''}
    ${cheers ? `<div class="stack cheers"><span class="label">מילים טובות</span>${cheers}</div>` : ''}
    ${!edit && x.status !== 'archived' ? `<form data-form="cheer" class="stack"><input type="hidden" name="id" value="${esc(id)}">
      <div>${seg('kind', [['cheer', 'מילה טובה'], ['help', `איך אני ${g('יכול', 'יכולה')} לעזור`]], 'cheer')}</div>
      <label class="sr" for="cheerText">מה לכתוב ל${esc(them().name)}</label><textarea id="cheerText" class="hand" name="text" required maxlength="200"></textarea>
      <button class="btn wide soft">לשלוח ל${esc(them().name)}</button></form>` : ''}
    ${edit ? `<div class="row">
      ${x.status === 'active' ? `<button class="btn" data-act="goalDone" data-id="${esc(id)}">${shared ? 'השגנו את זה' : 'השגתי את זה'}</button>` : `<button class="btn soft" data-act="goalActive" data-id="${esc(id)}">להחזיר ללוח</button>`}
      ${x.status === 'active' ? `<button class="btn soft" data-act="editGoal" data-id="${esc(id)}">לשנות</button>` : ''}</div>
      <div class="row">${x.status === 'active' ? `<button class="link" data-act="goalAside" data-id="${esc(id)}">להניח בצד</button>` : ''}${x.status === 'done' ? `<button class="link" data-act="goalMemory" data-id="${esc(id)}">לשמור באלבום</button>` : ''}<button class="link" data-act="delGoal" data-id="${esc(id)}">למחוק</button></div>` : ''}</div>`);
}

function goalForm(id, warned = false, draft = null) {
  const was = id ? S().goals[id] : null;
  const x = draft || was || { title: '', why: '', owner: ctx.who, target: '' };
  openSheet(was ? 'לשנות מטרה' : 'מטרה חדשה', `<form data-form="goal" class="stack"><input type="hidden" name="id" value="${esc(id || '')}"><input type="hidden" name="anyway" value="${warned ? 1 : ''}">
    ${warned ? `<p class="warn">כבר יש לך ${LIMIT} מטרות פעילות. אולי קודם לסיים אחת או להניח אותה בצד? אפשר גם להוסיף בכל זאת.</p>` : ''}
    <label>מה המטרה<input name="title" required maxlength="60" value="${esc(x.title)}" placeholder="לרוץ 10 ק״מ"></label>
    <div><span class="label">של מי</span>${seg('owner', [[ctx.who, 'שלי'], ['both', 'של שנינו']], x.owner === 'both' ? 'both' : ctx.who)}</div>
    <label>למה זה חשוב <span class="hint">(לא חובה)</span><textarea name="why" maxlength="200">${esc(x.why)}</textarea></label>
    <label>עד מתי <span class="hint">(לא חובה)</span><input type="date" name="target" value="${esc(x.target || '')}"></label>
    ${!was ? '<label>הצעד הראשון <span class="hint">(לא חובה)</span><input name="first" maxlength="80"></label>' : ''}
    <button class="btn wide">${warned ? 'להוסיף בכל זאת' : 'לשמור'}</button>${warned ? '<button type="button" class="link" data-act="close">לחזור ללוח</button>' : ''}</form>`);
}

const sure = (el, text) => { if (el.dataset.sure) return true; el.dataset.sure = 1; el.textContent = text; return false; };
const goal = (el) => S().goals[el.dataset.id];
const reopen = (id) => setTimeout(() => goalSheet(id), 60);

export const acts = {
  newGoal: () => goalForm(null),
  openGoal: (el) => goalSheet(el.dataset.id),
  editGoal: (el) => goalForm(el.dataset.id),
  async toggleStep(el) {
    const x = goal(el), steps = x.steps.map((s) => (s.id === el.dataset.step ? { ...s, done: !s.done, doneAt: s.done ? null : Date.now() } : s));
    await ctx.store.patch('goals', el.dataset.id, { steps }); reopen(el.dataset.id);
  },
  async delStep(el) { const x = goal(el); await ctx.store.patch('goals', el.dataset.id, { steps: x.steps.filter((s) => s.id !== el.dataset.step) }); reopen(el.dataset.id); },
  // צעד במטרה משותפת הופך לרעיון של פעם ראשונה, ששניכם כבר רוצים
  async stepToPlan(el) {
    const x = goal(el), s = x.steps.find((t) => t.id === el.dataset.step); if (!s) return;
    const id = 'own-' + newCode().slice(0, 10);
    await ctx.store.set('ideas', id, { title: s.text.slice(0, 40), desc: `צעד מתוך ״${x.title}״`, cat: 'learn', size: 'eve', shabbat: false, art: 0, hidden: false, fromGoal: el.dataset.id, fromStep: s.id });
    for (const p of ['a', 'b']) await ctx.store.set('votes', `${p}_${id}`, { v: 'yes', at: Date.now() });
    if (C().turn === ctx.who && !C().plan) { closeSheet(); setTimeout(() => ctx.planSheet(id), 60); }
    else { closeSheet(); toast(C().plan ? 'נוסף לרשימה של שניכם בשולחן, לפעם הבאה.' : `נוסף לרשימה של שניכם. התור של ${them().name} לתכנן.`); }
  },
  async goalDone(el) {
    await ctx.store.patch('goals', el.dataset.id, { status: 'done', doneAt: Date.now() });
    const x = goal(el);
    openSheet(x.owner === 'both' ? 'השגתם את זה!' : 'השגת את זה!', `<div class="stack"><p>${esc(x.title)}. רוצים לשמור את זה באלבום, עם תמונה ומשפט?</p>
      <button class="btn wide" data-act="goalMemory" data-id="${esc(el.dataset.id)}">לשמור באלבום</button><button class="link" data-act="close">אולי אחר כך</button></div>`);
  },
  goalMemory(el) { const x = goal(el); ctx.memoryForm({ goal: x.title }); },
  async goalActive(el) { await ctx.store.patch('goals', el.dataset.id, { status: 'active', doneAt: null }); reopen(el.dataset.id); },
  async goalAside(el) { await ctx.store.patch('goals', el.dataset.id, { status: 'archived' }); closeSheet(); toast('המטרה הונחה בצד. אפשר להחזיר אותה מתי שרוצים.'); },
  async delGoal(el) { if (!sure(el, 'למחוק אצל שניכם? להקיש שוב')) return; closeSheet(); await ctx.store.del('goals', el.dataset.id); },
};

export const forms = {
  async goal(f) {
    const id = f.get('id'), was = id ? S().goals[id] : null, owner = f.get('owner');
    const draft = { title: f.get('title').trim(), why: f.get('why').trim(), owner, target: f.get('target') || null };
    // גבול רך: מטרה רביעית אישית מקבלת הודעה קצרה, ואפשר להמשיך
    const mine = rows().filter((x) => x.status === 'active' && x.owner === ctx.who && x.id !== id).length;
    if (owner === ctx.who && mine >= LIMIT && !f.get('anyway') && (!was || was.owner !== ctx.who)) return goalForm(id || null, true, draft);
    if (was) { await ctx.store.patch('goals', id, draft); reopen(id); toast('נשמר'); return; }
    const first = f.get('first')?.trim();
    const nid = newCode().slice(0, 10);
    await ctx.store.set('goals', nid, { ...draft, steps: first ? [{ id: sid(), text: first, done: false, doneAt: null }] : [], cheers: [], status: 'active', by: ctx.who, createdAt: Date.now(), doneAt: null });
    reopen(nid);
  },
  async step(f) {
    const id = f.get('id'), x = S().goals[id], text = f.get('text').trim(); if (!text) return;
    await ctx.store.patch('goals', id, { steps: [...(x.steps || []), { id: sid(), text, done: false, doneAt: null }] });
    reopen(id); setTimeout(() => document.getElementById('stepInput')?.focus(), 120);
  },
  async cheer(f) {
    const id = f.get('id'), x = S().goals[id];
    await ctx.store.patch('goals', id, { cheers: [...(x.cheers || []), { by: ctx.who, text: f.get('text').trim(), kind: f.get('kind'), at: Date.now() }] });
    reopen(id); toast(`נשלח ל${them().name}`);
  },
};
