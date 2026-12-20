// עזרים משותפים לכל המסכים: המצב הנוכחי, הרעיונות, תאריכים, גיליון והודעות.
import { IDEAS, RITUAL } from './ideas.js';
import { cup, icon } from './art.js';
import { shabbatFor } from './shabbat.js';

export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const mem = {}; // גיבוי אם הדפדפן חוסם אחסון
export const disk = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* נשאר בזיכרון */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* אין אחסון */ } },
};

// המצב המשותף בין הקבצים. app.js ממלא את store, render ו־go בהתחלה.
export const ctx = { store: null, who: null, render: () => {}, go: () => {} };
export const S = () => ctx.store.state;
export const C = () => S().couple;
export const me = () => C().people[ctx.who];
export const other = () => (ctx.who === 'a' ? 'b' : 'a');
export const them = () => C().people[other()];
export const g = (m, f, p = me()) => (p.g === 'f' ? f : m);
export const BOTH_COLOR = '#34113F';
export const colorOf = (owner) => (owner === 'a' || owner === 'b' ? C().people[owner].color : BOTH_COLOR);
export const nameOf = (owner) => (owner === 'a' || owner === 'b' ? C().people[owner].name : 'שניכם');

/* ---------- רעיונות ---------- */
export function allIdeas() {
  const custom = S().ideas;
  const base = [RITUAL, ...IDEAS].map((i) => ({ ...i, ...(custom[i.id] || {}) }));
  const known = new Set(base.map((i) => i.id));
  const own = Object.entries(custom).filter(([id]) => !known.has(id)).map(([id, i]) => ({ ...i, id }));
  return [...own, ...base];
}
export const ideaById = (id) => allIdeas().find((i) => i.id === id) || { id, title: 'רעיון שנמחק', desc: '', cat: 'learn', size: 'half' };
export const vote = (p, id) => S().votes[`${p}_${id}`]?.v;
const doneIds = () => new Set(Object.values(S().memories).map((m) => m.ideaId));
export const openIdeas = () => { const d = doneIds(); return allIdeas().filter((i) => i.id !== RITUAL.id && !i.hidden && !d.has(i.id)); };
export const matches = () => openIdeas().filter((i) => vote('a', i.id) === 'yes' && vote('b', i.id) === 'yes');

/* ---------- תאריכים ושעות ---------- */
export const fmt = (d, o) => new Intl.DateTimeFormat('he-IL', o).format(d);
export const hour = (d) => fmt(d, { hour: '2-digit', minute: '2-digit', hour12: false });
export const dayName = (d) => {
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? 'היום' : days === 1 ? 'מחר' : d.getDay() === 6 && d > shabbatFor(d, C()?.place).end ? 'מוצאי שבת' : fmt(d, { weekday: 'long' });
};
export const longDate = (d) => `${dayName(d)}, ${fmt(d, { day: 'numeric', month: 'long' })}, ${hour(d)}`;

/* ---------- רכיבים ---------- */
// השולחן מלמעלה: שני הספלים. הספל שלך תמיד מימין.
export function table(gap, { lidOver = null } = {}) {
  const who = ctx.who;
  const seat = (p, x, turn) => {
    const person = C()?.people[p] || { name: '', color: p === 'a' ? '#FF6F91' : '#3A4FE0', latte: 'heart' };
    return `<g class="seat" style="transform:translate(${x}px,104px)"><g class="tap" data-act="stir" role="button" tabindex="0" aria-label="לערבב את הקפה של ${esc(person.name)}">
      <circle class="ring" r="88" fill="none"/>${cup(person.color, { art: person.latte, turn })}</g><text y="116">${esc(person.name)}</text>
      ${lidOver === p ? `<g class="lid" data-act="peek" style="cursor:pointer"><circle r="60" fill="#34113F" opacity=".25" cy="5"/><circle r="59" fill="#34113F"/><circle r="44" fill="none" stroke="#FFB81C" stroke-width="5"/><circle r="15" fill="#FFB81C"/></g>` : ''}</g>`;
  };
  return `<svg class="table" viewBox="0 0 400 228">${seat(other() || 'b', 200 - gap, 150)}${seat(who || 'a', 200 + gap, 30)}</svg>`;
}

export const seg = (name, opts, val, cls = '', attrs = '') => `<div class="seg ${cls}">${opts.map(([k, v]) => `<label><input type="radio" name="${name}" value="${k}" ${k === val ? 'checked' : ''} ${cls ? `aria-label="${v}"` : ''} ${attrs}><span ${cls ? `style="--sw:${k}"` : ''}>${cls ? '' : v}</span></label>`).join('')}</div>`;

const toastEl = $('#toast'), sheet = $('#sheet');
export function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('on'), 3200); }
export function openSheet(title, body) {
  sheet.innerHTML = `<div class="sheet"><header><h2>${title}</h2><button class="close" data-act="close" aria-label="סגירה">${icon('x')}</button></header>${body}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
export const closeSheet = () => sheet.open && sheet.close();
