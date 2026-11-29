import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVE_KINDS, leaveKindOf, leaveYearOf, leaveYearMonths, summarizeLeave, leaveKindSources } from '../src/leaveSummary.mjs';
const types = [
  { id: 'work', label: '出勤' }, { id: 'off', label: '休み' }, { id: 'summer', label: '夏休' }, { id: 'paid', label: '有給' },
  { id: 'winter', label: '冬休' }, { id: 'course', label: '講習' }, { id: 'none', label: '未定' }, { id: 'c1', label: '希望' }, { id: 'c2', label: '花火' },
];
test('集計の対象は 有給・休み（希望）・冬休み・夏休み の4つ', () => {
  assert.deepEqual(LEAVE_KINDS.map(kind => kind.label), ['有給', '休み（希望）', '冬休み', '夏休み']);
});
test('シフトの種類は表示名で判定する（出勤・ふつうの休み・講習などは数えない）', () => {
  assert.equal(leaveKindOf('paid', types), 'paid');
  assert.equal(leaveKindOf('c1', types), 'wish');
  assert.equal(leaveKindOf('winter', types), 'winter');
  assert.equal(leaveKindOf('summer', types), 'summer');
  for (const id of ['work', 'off', 'course', 'none', 'c2', 'deleted', '', undefined]) assert.equal(leaveKindOf(id, types), null);
  // Other spellings of the same kinds.
  const more = [{ id: 'a', label: '有休' }, { id: 'b', label: '有' }, { id: 'c', label: '希望休' }, { id: 'd', label: '冬休み' }, { id: 'e', label: '夏季休暇' }, { id: 'f', label: '冬季休暇' }];
  assert.deepEqual(['a', 'b', 'c', 'd', 'e', 'f'].map(id => leaveKindOf(id, more)), ['paid', 'paid', 'wish', 'winter', 'summer', 'winter']);
  // A default type that was renamed is judged by its new name, not by its old id.
  assert.equal(leaveKindOf('summer', [{ id: 'summer', label: '花火' }]), null);
});
test('年度は10月はじまり：10月〜翌年9月', () => {
  assert.equal(leaveYearOf('2026-10-01'), 2026);
  assert.equal(leaveYearOf('2026-11-29'), 2026);
  assert.equal(leaveYearOf('2027-09-30'), 2026);
  assert.equal(leaveYearOf('2026-09-30'), 2025);
  assert.deepEqual(leaveYearMonths(2026), ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09']);
});
test('月ごとの日数と、10月〜9月の合計を人ごとに数える', () => {
  const shifts = {
    '2026-09-30': { u: 'paid' },                       // before the year: not counted
    '2026-10-01': { u: 'paid', v: 'work' },
    '2026-10-02': { u: 'paid', v: 'c1' },
    '2026-10-15': { u: 'c1' },
    '2026-11-03': { u: 'off', v: 'c1' },               // an ordinary day off is not counted
    '2026-12-30': { u: 'winter', v: 'winter' },
    '2026-12-31': { u: 'winter' },
    '2027-01-02': { u: 'winter' },
    '2027-08-12': { u: 'summer', v: 'summer' },
    '2027-09-30': { u: 'summer' },
    '2027-10-01': { u: 'paid' },                       // after the year: not counted
    'broken': { u: 'paid' },
  };
  const result = summarizeLeave(shifts, types, ['u', 'v', 'w'], 2026);
  assert.deepEqual(result.u.months['2026-10'], { paid: 2, wish: 1, winter: 0, summer: 0, total: 3 });
  assert.deepEqual(result.u.months['2026-11'], { paid: 0, wish: 0, winter: 0, summer: 0, total: 0 });
  assert.deepEqual(result.u.months['2026-12'], { paid: 0, wish: 0, winter: 2, summer: 0, total: 2 });
  assert.deepEqual(result.u.months['2027-01'], { paid: 0, wish: 0, winter: 1, summer: 0, total: 1 });
  assert.deepEqual(result.u.total, { paid: 2, wish: 1, winter: 3, summer: 2, total: 8 });
  assert.deepEqual(result.v.total, { paid: 0, wish: 2, winter: 1, summer: 1, total: 4 });
  // A member without any of these shifts still has a row of zeros for every month.
  assert.deepEqual(result.w.total, { paid: 0, wish: 0, winter: 0, summer: 0, total: 0 });
  assert.equal(Object.keys(result.w.months).length, 12);
  // Missing data does not throw.
  assert.deepEqual(summarizeLeave(null, null, ['u'], 2026).u.total, { paid: 0, wish: 0, winter: 0, summer: 0, total: 0 });
});
test('どのシフト名を数えているかを一覧で返す（画面の説明用）', () => {
  assert.deepEqual(leaveKindSources(types), { paid: ['有給'], wish: ['希望'], winter: ['冬休'], summer: ['夏休'] });
  assert.deepEqual(leaveKindSources([{ id: 'work', label: '出勤' }]), { paid: [], wish: [], winter: [], summer: [] });
});
