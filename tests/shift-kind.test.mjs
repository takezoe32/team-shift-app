import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIFT_KINDS, shiftKindOf, shiftKindById, isWorkShift, withShiftLabel } from '../src/shiftKind.mjs';
import { calendarDayData } from '../src/calendarDay.mjs';
import { collectDailyReport } from '../src/dailyReport.mjs';
import { leaveKindOf, leaveKindSources, summarizeLeave } from '../src/leaveSummary.mjs';

test('数え方は 出勤・有給・休み・冬休み・夏休み・数えない の6つ', () => {
  assert.deepEqual(SHIFT_KINDS.map(kind => kind.key), ['work', 'paid', 'off', 'winter', 'summer', 'none']);
  assert.ok(SHIFT_KINDS.every(kind => kind.label));
});
test('設定で選んだ数え方は、名前より優先する', () => {
  assert.equal(shiftKindOf({ id: 'a', label: '休日出勤', kind: 'work' }), 'work');
  assert.equal(shiftKindOf({ id: 'b', label: '出張', kind: 'none' }), 'none');
  assert.equal(shiftKindOf({ id: 'c', label: '代休', kind: 'off' }), 'off');
  assert.equal(shiftKindOf({ id: 'd', label: '有給', kind: 'work' }), 'work');
  // A broken saved value falls back to the name.
  assert.equal(shiftKindOf({ id: 'e', label: '有給', kind: 'x' }), 'paid');
});
test('数え方を選んでいない種類は、名前から決める（今ある種類の集計は変わらない）', () => {
  // The shift types registered now (ids as they are in the app).
  const now = [['early', '出勤', 'work'], ['day', '休み', 'off'], ['late', '有給', 'paid'], ['night', '夏休', 'summer'], ['off', '冬休', 'winter'], ['s1', '花火', 'work'], ['s2', 'プール', 'work'], ['s3', '希望休', 'off'], ['s4', '固定出勤', 'work'], ['none', '未定', 'none']];
  for (const [id, label, kind] of now) assert.equal(shiftKindOf({ id, label }), kind, label);
  // 講習・研修 are work days.
  for (const label of ['講習', '研修', '早番', '遅番', '夜勤', '出張']) assert.equal(shiftKindOf({ id: 'x', label }), 'work', label);
  assert.equal(shiftKindOf({ id: 'course', label: '講習' }), 'work');
  // Other absences are neither work nor a column of 休みの集計.
  for (const label of ['欠勤', '代休', '特休', '未定', '／', '/', '休憩当番']) assert.equal(shiftKindOf({ id: 'x', label }), 'none', label);
  for (const [label, kind] of [['有休', 'paid'], ['有', 'paid'], ['希望', 'off'], ['公休', 'off'], ['休', 'off'], ['休日', 'off'], ['冬季休暇', 'winter'], ['夏季休暇', 'summer']]) assert.equal(shiftKindOf({ id: 'x', label }), kind, label);
  // 未定 itself, and a default leave type whose new name says nothing, are not work.
  assert.equal(shiftKindOf({ id: 'none', label: '出勤' }), 'none');
  assert.equal(shiftKindOf({ id: 'off', label: '出張' }), 'none');
  assert.equal(shiftKindOf(null), 'none');
});
test('シフトの記録（種類のid）から数え方を引く。消した種類は数えない', () => {
  const types = [{ id: 'a', label: '固定出勤' }, { id: 'b', label: '出張', kind: 'none' }];
  assert.equal(shiftKindById('a', types), 'work');
  assert.equal(shiftKindById('b', types), 'none');
  assert.equal(shiftKindById('deleted', types), 'none');
  assert.equal(shiftKindById('', types), 'none');
  assert.equal(shiftKindById(undefined, null), 'none');
  // The first 出勤 type counts even when the list does not hold it.
  assert.equal(shiftKindById('work', types), 'work');
  assert.equal(isWorkShift('a', types), true);
  assert.equal(isWorkShift('b', types), false);
});
test('名前を変えても数え方は変わらない', () => {
  assert.deepEqual(withShiftLabel({ id: 'a', label: '固定出勤', color: 'c' }, '固定休'), { id: 'a', label: '固定休', color: 'c', kind: 'work' });
  assert.deepEqual(withShiftLabel({ id: 'b', label: '休み' }, 'A'), { id: 'b', label: 'A', kind: 'off' });
  assert.deepEqual(withShiftLabel({ id: 'c', label: '出張', kind: 'none' }, '出勤'), { id: 'c', label: '出勤', kind: 'none' });
});
test('カレンダーと日報の出勤者は、数え方が「出勤」の人', () => {
  const types = [{ id: 'k', label: '講習' }, { id: 'h', label: '休日出勤', kind: 'work' }, { id: 't', label: '出張', kind: 'none' }, { id: 'p', label: '有給' }, { id: 'f', label: '固定出勤' }];
  const shifts = { '2026-12-01': { a: 'k', b: 'h', c: 't', d: 'p', e: 'f', g: 'deleted' } };
  const ids = ['a', 'b', 'c', 'd', 'e', 'g'];
  assert.deepEqual(calendarDayData('2026-12-01', { shifts }, [], ids.map(id => ({ id })), types).staff.map(user => user.id), ['a', 'b', 'e']);
  const report = collectDailyReport({ users: Object.fromEntries(ids.map(id => [id, { name: id }])), userOrder: ids, shiftTypes: types, teamData: { shifts } }, '2026-12-01');
  assert.deepEqual(report.staff, ['a', 'b', 'e']);
});
test('休みの集計は、数え方が 有給・休み・冬休み・夏休み の種類を数える', () => {
  const types = [{ id: 'd', label: '代休', kind: 'off' }, { id: 'p', label: '有給', kind: 'work' }, { id: 'w', label: '年末', kind: 'winter' }, { id: 'o', label: '休み' }];
  assert.equal(leaveKindOf('d', types), 'off');
  assert.equal(leaveKindOf('p', types), null);
  assert.equal(leaveKindOf('w', types), 'winter');
  assert.deepEqual(leaveKindSources(types), { paid: [], off: ['代休', '休み'], winter: ['年末'], summer: [] });
  const result = summarizeLeave({ '2026-12-01': { u: 'd' }, '2026-12-02': { u: 'p' }, '2026-12-30': { u: 'w' }, '2026-12-31': { u: 'o' } }, types, ['u'], 2026);
  assert.deepEqual(result.u.total, { paid: 0, off: 2, winter: 1, summer: 0, total: 3 });
});
