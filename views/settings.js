// מסך: שלנו (ההגדרות), שנפתח מהכפתור בפינה. גם השדות של כל אחד מהשניים.
import { cup } from '../art.js';
import * as gcal from '../gcal.js';
import { PLACES } from '../shabbat.js';
import { ctx, $, esc, disk, S, C, me, other, them, g, longDate, seg, toast, openSheet, closeSheet } from '../ui.js';
import { T, linked, toInput, share } from './table.js';

const inviteLink = () => `${location.origin}${location.pathname}#join=${ctx.code}`;

export const CUP_COLORS = { '#FF6F91': 'ורוד', '#3A4FE0': 'כחול', '#1F8A5B': 'ירוק', '#FF8A5C': 'אפרסק', '#8A4FC7': 'סגול', '#2FA9C9': 'טורקיז' };
export const CLOTHS = { pistachio: 'פיסטוק', sea: 'ים', grapefruit: 'אשכולית', lemon: 'לימון', night: 'לילה' };
export const CLOTH_COLORS = { pistachio: '#A5D69A', sea: '#8CC9EF', grapefruit: '#FFA9AE', lemon: '#FFD54A', night: '#2B1036' };
export const LATTES = { heart: 'לב', leaf: 'עלה', swirl: 'מערבולת' };

/* ---------- מסך: שלנו ---------- */
export function usView() {
  const c = C();
  return `<h1>שלנו</h1><div class="stack" style="margin-top:1.2rem">
    <section class="napkin">${['a', 'b'].map((p) => `<button class="setting" data-act="person" data-id="${p}"><span class="person"><svg viewBox="-90 -86 180 176">${cup(c.people[p].color, { art: c.people[p].latte })}</svg><b>${esc(c.people[p].name)}</b></span><span class="link">לשנות</span></button>`).join('')}</section>
    <section class="napkin"><span class="label">המפה על השולחן</span><div class="seg swatches">${Object.entries(CLOTHS).map(([k, v]) => `<label><input type="radio" name="cloth" data-change="cloth" value="${k}" aria-label="${v}" ${c.cloth === k ? 'checked' : ''}><span style="--sw:${CLOTH_COLORS[k]}" title="${v}"></span></label>`).join('')}</div></section>
    <section class="napkin"><button class="setting" data-act="ideas"><span>הרעיונות שלנו<br><span class="hint">להוסיף, לשנות ולהסתיר</span></span><span class="link">לפתוח</span></button>
      <label class="setting">שקט בשבת<input type="checkbox" data-change="quiet" style="width:1.5rem;height:1.5rem;accent-color:#34113F" ${c.quiet ? 'checked' : ''}></label>
      <label class="setting">אזור לזמני שבת<select data-change="place">${Object.entries(PLACES).map(([k, v]) => `<option value="${k}" ${c.place === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label></section>
    ${gcal.available ? `<section class="napkin">${linked() ? `<button class="setting" data-act="linkCal"><span>היומן שלך מחובר<br><span class="hint">עודכן ${c[`busy_${ctx.who}`] ? longDate(new Date(c[`busy_${ctx.who}`].at)) : 'עוד לא'}</span></span><span class="link">לרענן</span></button><button class="setting" data-act="unlinkCal"><span>לנתק את היומן שלך</span><span class="link">לנתק</span></button>` : `<button class="setting" data-act="linkCal"><span>יומן Google<br><span class="hint">כדי למצוא זמן ששניכם פנויים. האפליקציה רואה רק מתי תפוס, בלי שמות של אירועים.</span></span><span class="link">לחבר</span></button>`}</section>` : ''}
    <section class="napkin">${ctx.store.mode === 'cloud' ? `<button class="setting" data-act="invite"><span>הקישור הפרטי שלכם<br><span class="hint">לחיבור הטלפון של ${esc(them().name)}, או טלפון חדש שלך</span></span><span class="link">לשלוח</span></button>` : `<button class="setting" data-act="flip"><span>לראות את זה כמו ${esc(them().name)}<br><span class="hint">כרגע האפליקציה עובדת רק במכשיר הזה</span></span><span class="link">להחליף</span></button>`}
      <button class="setting" data-act="backup"><span>גיבוי<br><span class="hint">קובץ עם האלבום, הרעיונות והיומן</span></span><span class="link">להוריד</span></button>
      <button class="setting" data-act="leave"><span>להתנתק במכשיר הזה</span><span class="link">להתנתק</span></button></section></div>`;
}

export const personFields = (p, x, title) => `<fieldset style="border:0;padding:0;margin:0" class="stack"><label>${title}<input name="${p}_name" value="${esc(x.name)}" required maxlength="20" autocomplete="off"></label>
  <div><span class="label">איך לפנות?</span>${seg(`${p}_g`, [['m', 'בלשון זכר'], ['f', 'בלשון נקבה']], x.g)}</div>
  <div><span class="label">צבע הספל</span>${seg(`${p}_color`, Object.entries(CUP_COLORS), x.color, 'swatches')}</div>
  <div><span class="label">הציור על הקפה</span>${seg(`${p}_latte`, Object.entries(LATTES), x.latte)}</div></fieldset>`;
export const readPerson = (f, p) => ({ name: f.get(`${p}_name`).trim(), g: f.get(`${p}_g`), color: f.get(`${p}_color`), latte: f.get(`${p}_latte`) });

export const acts = {
  person(el) { const p = el.dataset.id; openSheet(esc(C().people[p].name), `<form data-form="person" class="stack"><input type="hidden" name="p" value="${p}">${personFields(p, C().people[p], 'שם')}<button class="btn wide">לשמור</button></form>`); },
  flip() { ctx.who = other(); disk.set(ctx.ME, { code: ctx.code, who: ctx.who }); T.lastVote = null; ctx.go('today'); toast(`עכשיו רואים את זה כמו ${me().name}`); },
  invite: () => share(`בוא נתחיל לעשות דברים בפעם הראשונה. זו ההזמנה לשולחן שלנו: ${inviteLink()}`.replace('בוא', g('בוא', 'בואי', them()))),
  backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S(), null, 2)], { type: 'application/json' }));
    a.download = `paam-rishona-${toInput(new Date()).slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  },
  leave(el) { if (!el.dataset.sure) { el.dataset.sure = 1; $('.link', el).textContent = 'להקיש שוב'; return toast(ctx.store.mode === 'cloud' ? 'כדי לחזור צריך את הקישור הפרטי. כדאי לשמור אותו קודם.' : 'המידע שמור רק כאן, ולא תהיה דרך לחזור אליו.'); } disk.del(ctx.ME); location.hash = ''; location.reload(); },
};

export const forms = {
  async person(f) { const p = f.get('p'); closeSheet(); await ctx.store.patchCouple({ [`people.${p}`]: readPerson(f, p) }); toast('נשמר'); },
};

export const changes = {
  cloth: (el) => ctx.store.patchCouple({ cloth: el.value }),
  quiet: (el) => { ctx.wakeShabbat = true; return ctx.store.patchCouple({ quiet: el.checked }); },
  place: (el) => ctx.store.patchCouple({ place: el.value }),
};
