// מסך: היום. מבט קצר על מה שחשוב עכשיו. מציגים רק חלקים שיש בהם משהו.
import { SIZES } from '../ideas.js';
import { ctx, esc, C, them, g, ideaById, longDate, dayName, hour, fmt, table } from '../ui.js';
import { upcoming, dateRow, anniversarySoon } from './calendar.js';
import { dueTasks, taskRow } from './home.js';
import { myNextSteps } from './goals.js';
import { today, hebrewLabel } from '../dates.js';

// התוכנית של השבוע, בקטן. כשהתור של הצד השני ואין תוכנית, אין מה להראות.
function planCard() {
  const c = C(), p = c.plan, who = ctx.who;
  if (!p) {
    if (c.turn !== who) return '';
    return `<div class="napkin"><span class="label">פעם ראשונה</span><h2>התור שלך לתכנן</h2><p class="small" style="margin:.4rem 0 .9rem">לבחור משהו ששניכם עוד לא עשיתם, ולקבוע מתי.</p><button class="btn" data-act="plan">לתכנן פעם ראשונה</button></div>`;
  }
  const i = ideaById(p.ideaId), when = new Date(p.when), mine = p.by === who, past = Date.now() > p.when;
  const title = mine || p.open ? esc(i.title) : past ? 'הגיע הזמן לגלות' : `משהו חדש, ${dayName(when)} ב־${hour(when)}`;
  const line = mine || p.open ? longDate(when) : past ? 'המכסה מחכה על השולחן.' : `${esc(them().name)} ${g('תכנן', 'תכננה', them())}. ${SIZES[i.size]}${p.bring ? `, ללבוש ולהביא: ${esc(p.bring)}` : ''}.`;
  return `<div class="napkin"><span class="label">פעם ראשונה</span><h2>${title}</h2><p class="small" style="margin:.4rem 0 .9rem">${line}</p><button class="btn soft" data-tab="week">לשולחן</button></div>`;
}

export function todayView() {
  const t = today(), parts = [];
  const plan = planCard();
  if (plan) parts.push(plan);
  const soon = anniversarySoon();
  if (soon) parts.push(soon);
  const dates = upcoming(14, 3);
  if (dates.length) parts.push(`<section class="napkin"><span class="label">תאריכים קרובים</span><div class="when-list">${dates.map(({ x, o }) => dateRow(x, o)).join('')}</div><button class="link" data-tab="cal">ליומן</button></section>`);
  // מהבית רק משימות שהגיע זמנן, עד 3. שום דבר אחר מהבית לא עולה לכאן.
  const tasks = dueTasks(3);
  if (tasks.length) parts.push(`<section class="napkin"><span class="label">בבית</span><div class="tasks">${tasks.map(taskRow).join('')}</div><button class="link" data-act="toTasks">לכל המשימות</button></section>`);
  // שורה אחת לכל מטרה פעילה שלך או של שניכם: רק הצעד הבא, עד 2
  const steps = myNextSteps(2);
  if (steps.length) parts.push(`<section class="napkin"><span class="label">הצעד הבא</span><div class="when-list">${steps.join('')}</div></section>`);

  const head = `<h1>היום</h1><p class="lead">${fmt(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}, ${hebrewLabel(t)}</p>`;
  if (!parts.length) {
    return `${head}${table(102)}<p class="lead" style="margin-bottom:1rem">אין היום שום דבר שמחכה. ${esc(them().name)} ${g('מתכנן', 'מתכננת', them())} את הפעם הבאה, ובינתיים אפשר לבחור רעיונות.</p><button class="btn wide" data-tab="pick">לבחור רעיונות</button>`;
  }
  return `${head}<div class="stack today">${parts.join('')}</div>`;
}
