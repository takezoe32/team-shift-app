import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVE_KINDS, leaveKindOf, leaveYearOf, leaveYearMonths, summarizeLeave, leaveKindSources } from '../src/leaveSummary.mjs';
const types = [
  { id: 'work', label: '出勤' }, { id: 'off', label: '休み' }, { id: 'summer', label: '夏休' }, { id: 'paid', label: '有給' },
  { id: 'winter', label: '冬休' }, { id: 'course', label: '講習' }, { id: 'none', label: '未定' }, { id: 'c1', label: '希望休' }, { id: 'c2', label: '花火' },
];
test('集計の対象は 有給・休み（希望休を含む）・冬休み・夏休み の4つ', () => {
  assert.deepEqual(LEAVE_KINDS.map(kind => kind.label), ['有給', '休み', '冬休み', '夏休み']);
});
test('シフトの種類は表示名で判定する。ふつうの休み（公休）と希望休は同じ「休み」に数える', () => {
  assert.equal(leaveKindOf('paid', types), 'paid');
  assert.equal(leaveKindOf('off', types), 'off');
  assert.equal(leaveKindOf('c1', types), 'off');
  assert.equal(leaveKindOf('winter', types), 'winter');
  assert.equal(leaveKindOf('summer', types), 'summer');
  for (const id of ['work', 'course', 'none', 'c2', 'deleted', '', undefined]) assert.equal(leaveKindOf(id, types), null);
  // Other spellings of the same kinds.
  const more = [{ id: 'a', label: '有休' }, { id: 'b', label: '有' }, { id: 'c', label: '希望' }, { id: 'd', label: '冬休み' }, { id: 'e', label: '夏季休暇' }, { id: 'f', label: '冬季休暇' }, { id: 'g', label: '公休' }, { id: 'h', label: '休' }, { id: 'i', label: '休日' }, { id: 'j', label: '休み（希望）' }];
  assert.deepEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map(id => leaveKindOf(id, more)), ['paid', 'paid', 'off', 'winter', 'summer', 'winter', 'off', 'off', 'off', 'off']);
  // 夏休・冬休・有休 contain 休 but are not the ordinary day off; other absences are not counted.
  for (const label of ['夏休', '冬休', '有休', '欠勤', '休憩当番']) assert.notEqual(leaveKindOf('x', [{ id: 'x', label }]), 'off', label);
  // A default type that was renamed is judged by its new name, not by its old id.
  assert.equal(leaveKindOf('summer', [{ id: 'summer', label: '花火' }]), null);
  assert.equal(leaveKindOf('off', [{ id: 'off', label: '出張' }]), null);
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
    '2026-10-16': { u: 'off' },                        // an ordinary day off and a 希望休 are both 休み
    '2026-11-03': { u: 'off', v: 'c1' },
    '2026-12-30': { u: 'winter', v: 'winter' },
    '2026-12-31': { u: 'winter' },
    '2027-01-02': { u: 'winter' },
    '2027-08-12': { u: 'summer', v: 'summer' },
    '2027-09-30': { u: 'summer' },
    '2027-10-01': { u: 'paid' },                       // after the year: not counted
    'broken': { u: 'paid' },
  };
  const result = summarizeLeave(shifts, types, ['u', 'v', 'w'], 2026);
  assert.deepEqual(result.u.months['2026-10'], { paid: 2, off: 2, winter: 0, summer: 0, total: 4 });
  assert.deepEqual(result.u.months['2026-11'], { paid: 0, off: 1, winter: 0, summer: 0, total: 1 });
  assert.deepEqual(result.u.months['2026-12'], { paid: 0, off: 0, winter: 2, summer: 0, total: 2 });
  assert.deepEqual(result.u.months['2027-01'], { paid: 0, off: 0, winter: 1, summer: 0, total: 1 });
  assert.deepEqual(result.u.total, { paid: 2, off: 3, winter: 3, summer: 2, total: 10 });
  assert.deepEqual(result.v.total, { paid: 0, off: 2, winter: 1, summer: 1, total: 4 });
  // A member without any of these shifts still has a row of zeros for every month.
  assert.deepEqual(result.w.total, { paid: 0, off: 0, winter: 0, summer: 0, total: 0 });
  assert.equal(Object.keys(result.w.months).length, 12);
  // Missing data does not throw.
  assert.deepEqual(summarizeLeave(null, null, ['u'], 2026).u.total, { paid: 0, off: 0, winter: 0, summer: 0, total: 0 });
});
test('どのシフト名を数えているかを一覧で返す（画面の説明用）', () => {
  assert.deepEqual(leaveKindSources(types), { paid: ['有給'], off: ['休み', '希望休'], winter: ['冬休'], summer: ['夏休'] });
  assert.deepEqual(leaveKindSources([{ id: 'work', label: '出勤' }]), { paid: [], off: [], winter: [], summer: [] });
});
