import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskCardWhen, dailyWorkDue, taskPeriodText, taskRepeatText } from '../src/taskCard.mjs';
const today = '2026-11-29';
test('カードの日付表示：今日・別の日・期間・繰り返し', () => {
  assert.equal(taskCardWhen({ id: 'a' }, today, today), '今日');
  assert.equal(taskCardWhen({ id: 'a' }, '2026-10-15', today), '10/15');
  assert.equal(taskCardWhen({ id: 'a' }, '2026-12-03', today), '12/3');
  // Another year shows the year so that 1/19 next year is not read as this year.
  assert.equal(taskCardWhen({ id: 'a' }, '2027-01-19', today), '2027/1/19');
  assert.equal(taskCardWhen({ periodStartDate: '2026-11-10', periodEndDate: '2026-11-30' }, '2026-11-10', today), '期間 11/10〜11/30');
  assert.equal(taskCardWhen({ periodStartDate: '2026-12-28', periodEndDate: '2027-01-05' }, '2026-12-28', today), '期間 12/28〜2027/1/5');
  assert.equal(taskCardWhen({ periodStartDate: '2026-11-02', periodEndDate: '', repeat: { type: 'weekly', weekdays: [1, 4] } }, '2026-11-02', today), '毎週 月・木曜日');
  assert.equal(taskCardWhen({ periodStartDate: '2026-11-02', periodEndDate: '2026-12-31', repeat: { type: 'monthly', day: 7 } }, '2026-11-02', today), '毎月7日（12/31まで）');
  assert.equal(taskCardWhen({}, '', today), '');
});
test('「本日の作業終了」を先に出すか：期間・繰り返しの対象日で、今日の記録がまだないときだけ', () => {
  const period = { periodStartDate: '2026-11-10', periodEndDate: '2026-11-30' };
  assert.equal(dailyWorkDue(period, '2026-11-10', today), true);
  assert.equal(dailyWorkDue({ ...period, dailyWork: { [today]: { note: '' } } }, '2026-11-10', today), false);
  assert.equal(dailyWorkDue({ ...period, dailyWork: { '2026-11-28': {} } }, '2026-11-10', today), true);
  assert.equal(dailyWorkDue({ ...period, completed: true }, '2026-11-10', today), false);
  // After the period (overdue) the whole task is what remains to be finished.
  assert.equal(dailyWorkDue({ periodStartDate: '2026-11-10', periodEndDate: '2026-11-20' }, '2026-11-10', today), false);
  // 2026-11-29 is a Sunday.
  assert.equal(dailyWorkDue({ periodStartDate: '2026-11-01', periodEndDate: '', repeat: { type: 'weekly', weekdays: [0] } }, '2026-11-01', today), true);
  assert.equal(dailyWorkDue({ periodStartDate: '2026-11-01', periodEndDate: '', repeat: { type: 'weekly', weekdays: [1] } }, '2026-11-01', today), false);
  // A single-day task has no daily record.
  assert.equal(dailyWorkDue({ id: 'a' }, today, today), false);
  assert.equal(dailyWorkDue(null, today, today), false);
});
test('カレンダー画面の期間表示：〇月〇日〜〇月〇日', () => {
  assert.equal(taskPeriodText({ periodStartDate: '2026-11-10', periodEndDate: '2026-11-30' }, today), '11月10日〜11月30日');
  assert.equal(taskPeriodText({ periodStartDate: '2026-12-01', periodEndDate: '2026-12-17' }, '2026-12-09'), '12月1日〜12月17日');
  // A period that touches another year shows the year on both days.
  assert.equal(taskPeriodText({ periodStartDate: '2026-12-28', periodEndDate: '2027-01-05' }, today), '2026年12月28日〜2027年1月5日');
  assert.equal(taskPeriodText({ periodStartDate: '2025-03-01', periodEndDate: '2025-03-04' }, today), '2025年3月1日〜2025年3月4日');
  // No period: a single-day task, a repeat (it has no last day to show as a span), nothing.
  assert.equal(taskPeriodText({ id: 'a' }, today), '');
  assert.equal(taskPeriodText({ periodStartDate: '2026-11-01', periodEndDate: '2026-12-31', repeat: { type: 'weekly', weekdays: [1] } }, today), '');
  assert.equal(taskPeriodText(null, today), '');
});
test('カレンダー画面の繰り返し表示：毎週〇曜日・毎月〇日', () => {
  assert.equal(taskRepeatText({ periodStartDate: '2026-11-01', periodEndDate: '', repeat: { type: 'weekly', weekdays: [1] } }), '毎週 月曜日');
  assert.equal(taskRepeatText({ periodStartDate: '2026-11-01', periodEndDate: '2026-12-31', repeat: { type: 'weekly', weekdays: [4, 1] } }), '毎週 月・木曜日');
  assert.equal(taskRepeatText({ periodStartDate: '2026-11-01', periodEndDate: '', repeat: { type: 'monthly', day: 15 } }), '毎月15日');
  // Not a repeat: a single day, a period, a broken rule, nothing.
  assert.equal(taskRepeatText({ id: 'a' }), '');
  assert.equal(taskRepeatText({ periodStartDate: '2026-11-10', periodEndDate: '2026-11-30' }), '');
  assert.equal(taskRepeatText({ periodStartDate: '2026-11-01', repeat: { type: 'weekly', weekdays: [] } }), '');
  assert.equal(taskRepeatText(null), '');
});
