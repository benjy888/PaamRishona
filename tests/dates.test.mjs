// בדיקות לחישובי התאריכים. להרצה: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { hebrew, nextHebrew, nextGregorian, occurrence, daysIn, addDays, label } from '../dates.js';

const find = (from, ok) => { for (let n = 0; n < 4000; n++) { const s = addDays(from, n); if (ok(hebrew(s), s)) return s; } throw new Error('not found'); };

test('תאריך עברי רגיל חוזר באותו יום ובאותו חודש', () => {
  assert.deepEqual(hebrew('2026-12-21'), { day: 11, month: 'Tevet', year: 5787 });
  const next = nextHebrew('2026-12-21', '2027-01-01');
  assert.deepEqual(hebrew(next), { day: 11, month: 'Tevet', year: 5788 });
  assert.equal(nextHebrew('2026-12-21', '2026-12-21'), '2026-12-21');
});

test('אדר של שנה רגילה נופל באדר ב׳ בשנה מעוברת', () => {
  // פורים תשפ״ו (שנה רגילה) ופורים תשפ״ז (שנה מעוברת)
  assert.deepEqual(hebrew('2026-03-03'), { day: 14, month: 'Adar', year: 5786 });
  assert.equal(nextHebrew('2026-03-03', '2026-06-01'), '2027-03-23');
  assert.deepEqual(hebrew('2027-03-23'), { day: 14, month: 'Adar II', year: 5787 });
});

test('אדר א׳ נופל באדר בשנה רגילה, ובאדר א׳ בשנה מעוברת', () => {
  assert.equal(hebrew('2027-02-15').month, 'Adar I');
  const next = nextHebrew('2027-02-15', '2027-06-01');
  assert.deepEqual(hebrew(next), { day: 8, month: 'Adar', year: 5788 });
  // השנה המעוברת הבאה אחרי תשפ״ז היא תש״צ (2030)
  const leap = find('2029-06-01', (h) => h.month === 'Adar I' && h.day === 8);
  assert.equal(hebrew(leap).year, 5790);
  assert.equal(nextHebrew('2027-02-15', '2029-06-01'), leap);
});

test('יום הולדת עברי לאורך שנה מעוברת: הגיל נספר בשנים עבריות', () => {
  const born = '2000-03-21'; // ט״ו באדר ב׳ תש״ס, שנה מעוברת
  assert.equal(hebrew(born).month, 'Adar II');
  const o = occurrence({ kind: 'birthday', date: born, yearly: true, hebrew: true }, '2026-01-01');
  assert.deepEqual(hebrew(o.date), { day: hebrew(born).day, month: 'Adar', year: 5786 });
  assert.equal(o.n, 26);
  const o2 = occurrence({ kind: 'birthday', date: born, yearly: true, hebrew: true }, addDays(o.date, 1));
  assert.equal(hebrew(o2.date).month, 'Adar II');
  assert.equal(o2.n, 27);
});

test('יום 30 שלא קיים השנה עובר לראשון בחודש הבא', () => {
  // ל׳ בחשוון בשנה שבה יש לחשוון 30 ימים
  const orig = find('2020-01-01', (h) => h.month === 'Heshvan' && h.day === 30);
  let from = addDays(orig, 1);
  for (let k = 0; k < 6; k++) {
    const next = nextHebrew(orig, from), h = hebrew(next);
    if (h.month === 'Heshvan') assert.equal(h.day, 30);
    else {
      assert.deepEqual([h.month, h.day], ['Kislev', 1]);
      assert.equal(hebrew(addDays(next, -1)).day, 29, 'באותה שנה לחשוון יש רק 29 ימים');
    }
    from = addDays(next, 1);
  }
});

test('תאריך לועזי שנתי ו־29 בפברואר', () => {
  assert.equal(nextGregorian('1990-05-10', '2026-05-11'), '2027-05-10');
  assert.equal(nextGregorian('1990-05-10', '2026-05-10'), '2026-05-10');
  assert.equal(nextGregorian('2000-02-29', '2027-01-01'), '2027-03-01');
  assert.equal(nextGregorian('2000-02-29', '2028-01-01'), '2028-02-29');
});

test('מספרים: יום הולדת ושנים ביחד', () => {
  const b = { kind: 'birthday', title: 'נועם', date: '2002-12-30', yearly: true, hebrew: false };
  const o = occurrence(b, '2026-12-20');
  assert.deepEqual(o, { date: '2026-12-30', n: 24 });
  assert.equal(label(b, o.n), 'נועם: יום הולדת 24');
  const a = { kind: 'anniversary', title: 'הכרנו', date: '2024-12-25', yearly: true, hebrew: false };
  assert.equal(label(a, occurrence(a, '2026-12-20').n), 'הכרנו: שנתיים ביחד');
  assert.equal(occurrence({ ...b, noYear: true }, '2026-12-20').n, null);
});

test('תקופה עמוסה', () => {
  const x = { kind: 'busy', date: '2026-12-15', end: '2026-12-24', yearly: false };
  assert.deepEqual(occurrence(x, '2026-12-20'), { date: '2026-12-20', start: '2026-12-15', end: '2026-12-24', n: null });
  assert.equal(occurrence(x, '2026-12-25'), null);
  assert.equal(daysIn(x, '2026-12-01', '2026-12-31').length, 10);
});

test('ימים בחודש לתאריך שנתי', () => {
  const x = { kind: 'family', date: '1980-12-05', yearly: true, hebrew: false };
  assert.deepEqual(daysIn(x, '2026-12-01', '2026-12-31'), ['2026-12-05']);
  assert.deepEqual(daysIn({ ...x, yearly: false }, '2026-12-01', '2026-12-31'), []);
});

import { nextDue, dueGroup } from '../dates.js';

test('משימה שחוזרת: המועד הבא נספר מהמועד, לא מהיום', () => {
  assert.equal(nextDue('2026-12-15', { every: 1, unit: 'week' }), '2026-12-22');
  assert.equal(nextDue('2026-12-15', { every: 2, unit: 'week' }), '2026-12-29');
  assert.equal(nextDue('2026-12-31', { every: 1, unit: 'day' }), '2027-01-01');
  assert.equal(nextDue('2026-12-15', { every: 1, unit: 'month' }), '2027-01-15');
  assert.equal(nextDue('2027-01-31', { every: 1, unit: 'month' }), '2027-02-28');
  assert.equal(nextDue('2028-01-31', { every: 1, unit: 'month' }), '2028-02-29');
  assert.equal(nextDue('2026-11-30', { every: 3, unit: 'month' }), '2027-02-28');
});

test('קבוצות של משימות לפי מועד', () => {
  const t = '2026-12-20';
  assert.equal(dueGroup(null, t), 'none');
  assert.equal(dueGroup('2026-12-19', t), 'late');
  assert.equal(dueGroup('2026-12-20', t), 'today');
  assert.equal(dueGroup('2026-12-26', t), 'week');
  assert.equal(dueGroup('2026-12-27', t), 'later');
});
