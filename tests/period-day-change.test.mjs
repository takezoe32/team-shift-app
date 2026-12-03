import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodAfterDayChange } from '../src/periodTask.mjs';
import { planPartnerSchedule } from '../src/partnerSchedule.mjs';
import { planTaskEdit } from '../src/taskEdit.mjs';
import { mergePartnerImageChanges } from '../src/taskImages.mjs';
import { splitCalendarList } from '../src/calendarGroups.mjs';
import { calendarTaskDay } from '../src/calendarTaskSort.mjs';
import { isPartnerOverdue } from '../src/partnerOverdue.mjs';

const today = '2026-12-03', now = Date.parse('2026-12-03T10:00:00+09:00');
const NONE = { periodStartDate: '', periodEndDate: '', repeat: null };
const groupOf = item => { const groups = splitCalendarList([item], i => calendarTaskDay(i, i.date ?? i.taskDate, today), today); return Object.keys(groups).find(key => groups[key].length); };
const past = { id: 'p', partnerName: '業者', subject: '修繕', date: '2026-11-20', time: '10:00', periodStartDate: '2026-11-20', periodEndDate: '2026-11-25', dailyWork: { '2026-11-20': { date: '2026-11-20', note: '下見' } } };
const actor = { id: 'u1', name: '山田 太郎', isAdmin: false };

test('期間のあるタスクの日を変えると、期間が外れて、その日のタスクになる', () => {
  assert.deepEqual(periodAfterDayChange(past, '2026-11-20', '2026-12-06'), NONE);
  // The day is not changed (only the time, the text…): the period stays.
  assert.deepEqual(periodAfterDayChange(past, '2026-11-20', '2026-11-20'), {});
  // A day before the period starts, left as it is: the period stays.
  assert.deepEqual(periodAfterDayChange({ ...past, periodStartDate: '2026-12-10', periodEndDate: '2026-12-15' }, '2026-11-06', '2026-11-06'), {});
  // No period, or a repeat: nothing to remove.
  assert.deepEqual(periodAfterDayChange({ id: 'x', date: '2026-11-20' }, '2026-11-20', '2026-12-06'), {});
  assert.deepEqual(periodAfterDayChange({ id: 'r', periodStartDate: '2026-11-01', periodEndDate: '', repeat: { type: 'weekly', weekdays: [1] } }, '2026-11-01', '2026-12-06'), {});
});

test('日程変更の前に期間を過ぎていたタスク（日が期間より後）は、同じ日のまま保存し直しても期間が外れる', () => {
  assert.deepEqual(periodAfterDayChange({ ...past, date: '2026-12-06' }, '2026-12-06', '2026-12-06'), NONE);
});

test('パートナーの「日程を変更する」：過去の期間が付いた未終了タスクを12/6にすると「これからの予定」に入り、未終了マークも消える', () => {
  assert.equal(groupOf(past), 'overdue');
  const [moved] = planPartnerSchedule([past], 'p', { date: '2026-12-06', time: '13:00', endTime: '' });
  assert.equal(moved.date, '2026-12-06');
  assert.deepEqual([moved.periodStartDate, moved.periodEndDate, moved.repeat], ['', '', null]);
  assert.equal(groupOf(moved), 'upcoming');
  assert.equal(isPartnerOverdue(moved, now), false);
  assert.deepEqual(moved.dailyWork, past.dailyWork, '作業終了の記録は履歴として残る');
});

test('パートナーの「日程を変更する」：時間だけ変えたときは期間を残す。繰り返しはそのまま', () => {
  const running = { ...past, periodEndDate: '2026-12-10' };
  const [timeOnly] = planPartnerSchedule([running], 'p', { date: '2026-11-20', time: '15:00', endTime: '' });
  assert.deepEqual([timeOnly.periodStartDate, timeOnly.periodEndDate, timeOnly.time], ['2026-11-20', '2026-12-10', '15:00']);
  const repeat = { id: 'r', partnerName: '業者', date: '2026-11-02', time: '10:00', periodStartDate: '2026-11-02', periodEndDate: '', repeat: { type: 'weekly', weekdays: [1] } };
  const [moved] = planPartnerSchedule([repeat], 'r', { date: '2026-12-06', time: '10:00', endTime: '' });
  assert.deepEqual(moved.repeat, repeat.repeat);
  assert.equal(moved.periodStartDate, '2026-11-02');
});

test('パートナーの編集で日付を変えたときも期間が外れる。期間を一緒に保存する編集（パートナーのページ）は、その期間を使う', () => {
  const edited = mergePartnerImageChanges(past, { subject: '修繕（変更）', date: '2026-12-06', time: '10:00' }, actor);
  assert.deepEqual([edited.date, edited.periodStartDate, edited.periodEndDate], ['2026-12-06', '', '']);
  assert.equal(groupOf(edited), 'upcoming');
  const same = mergePartnerImageChanges(past, { subject: '修繕（変更）', date: '2026-11-20', time: '10:00' }, actor);
  assert.deepEqual([same.periodStartDate, same.periodEndDate], ['2026-11-20', '2026-11-25']);
  const withPeriod = mergePartnerImageChanges(past, { date: '2026-12-06', periodStartDate: '2026-12-06', periodEndDate: '2026-12-08', repeat: null }, actor);
  assert.deepEqual([withPeriod.periodStartDate, withPeriod.periodEndDate], ['2026-12-06', '2026-12-08']);
  const noDate = mergePartnerImageChanges(past, { important: true }, actor);
  assert.deepEqual([noDate.periodStartDate, noDate.periodEndDate], ['2026-11-20', '2026-11-25']);
});

test('個人タスクの編集で日付を変えると、期間が外れてその日に移る。日付を変えない編集では期間を残す', () => {
  const task = { id: 't', subject: '点検', text: '点検', periodStartDate: '2026-11-20', periodEndDate: '2026-11-25', dailyWork: { '2026-11-20': { date: '2026-11-20' } } };
  const teamData = { tasks: { '2026-11-20': { u1: [task] } } };
  const moved = planTaskEdit(teamData, '2026-11-20', 'u1', 't', { targetDate: '2026-12-06', subject: '点検' }, actor);
  const saved = moved.teamData.tasks['2026-12-06'].u1[0];
  assert.deepEqual([saved.periodStartDate, saved.periodEndDate, saved.repeat], ['', '', null]);
  assert.deepEqual(saved.dailyWork, task.dailyWork);
  assert.deepEqual(moved.teamData.tasks['2026-11-20'].u1, []);
  assert.equal(groupOf({ ...saved, taskDate: '2026-12-06' }), 'upcoming');
  const kept = planTaskEdit(teamData, '2026-11-20', 'u1', 't', { targetDate: '2026-11-20', subject: '点検（変更）' }, actor);
  assert.deepEqual([kept.teamData.tasks['2026-11-20'].u1[0].periodStartDate, kept.teamData.tasks['2026-11-20'].u1[0].periodEndDate], ['2026-11-20', '2026-11-25']);
});

test('個人タスク：期間を設定し直す操作は、これまでどおり期間が入る', () => {
  const task = { id: 't', subject: '点検', text: '点検', periodStartDate: '2026-11-20', periodEndDate: '2026-11-25' };
  const teamData = { tasks: { '2026-11-20': { u1: [task] } } };
  const plan = planTaskEdit(teamData, '2026-11-20', 'u1', 't', { periodOperation: { action: 'set', startDate: '2026-12-05', endDate: '2026-12-08' } }, actor);
  const saved = plan.teamData.tasks['2026-11-20'].u1[0];
  assert.deepEqual([saved.periodStartDate, saved.periodEndDate], ['2026-12-05', '2026-12-08']);
});

// --- The partner page's edit form (日付 and 作業期間の終了日 are saved together) ---
import { formPeriod, periodDropsWork, periodTaskChanges } from '../src/periodTask.mjs';

test('パートナーの編集フォーム：日付を期間の終了日より後にすると、期間は付かず、その日のタスクになる', () => {
  assert.deepEqual(formPeriod('2026-12-20', '2026-11-30', null), NONE);
  assert.deepEqual(formPeriod('2026-12-20', '', null), NONE);
  assert.deepEqual(formPeriod('2026-12-01', '2026-12-05', null), { periodStartDate: '2026-12-01', periodEndDate: '2026-12-05', repeat: null });
  assert.deepEqual(formPeriod('2026-12-01', '2026-12-01', null), { periodStartDate: '2026-12-01', periodEndDate: '2026-12-01', repeat: null });
  // The saved task goes to これからの予定 and has no 未終了 mark.
  const saved = mergePartnerImageChanges({ ...past, periodStartDate: '2026-11-30', periodEndDate: '2026-11-30' }, { date: '2026-12-20', ...formPeriod('2026-12-20', '2026-11-30', null) }, actor);
  assert.equal(groupOf(saved), 'upcoming');
  assert.equal(isPartnerOverdue(saved, now), false);
});

test('パートナーの編集フォーム：繰り返しはそのまま保存する。終了日が開始日より前の繰り返しは断る', () => {
  const weekly = { type: 'weekly', weekdays: [5] };
  assert.deepEqual(formPeriod('2026-12-04', '', weekly), { periodStartDate: '2026-12-04', periodEndDate: '', repeat: weekly });
  assert.deepEqual(formPeriod('2026-12-04', '2027-03-31', weekly), { periodStartDate: '2026-12-04', periodEndDate: '2027-03-31', repeat: weekly });
  assert.throws(() => formPeriod('2026-12-04', '2026-11-30', weekly), /繰り返しの終了日は開始日以降/);
});

test('作業終了の記録：期間を外したあとのタスクは記録が履歴なので、編集や新しい期間の設定を止めない', () => {
  const cleared = { id: 'c', partnerName: '業者', subject: '漏水調査', date: '2026-12-04', time: '09:00', periodStartDate: '', periodEndDate: '', repeat: null, dailyWork: { '2026-10-28': {}, '2026-12-02': {} } };
  assert.equal(periodDropsWork(cleared, '2026-12-04', ''), false);
  assert.equal(periodDropsWork(cleared, '2026-12-10', '2026-12-15'), false);
  const changes = periodTaskChanges(cleared, { action: 'set', startDate: '2026-12-10', endDate: '2026-12-15' }, actor, cleared.date);
  assert.deepEqual([changes.periodStartDate, changes.periodEndDate], ['2026-12-10', '2026-12-15']);
});

test('作業終了の記録：期間が付いているタスクは、記録のある日を期間から外せない（これまでどおり）', () => {
  const running = { ...past, periodEndDate: '2026-12-10', dailyWork: { '2026-11-20': {}, '2026-12-02': {} } };
  assert.equal(periodDropsWork(running, '2026-11-20', '2026-12-10'), false);
  assert.equal(periodDropsWork(running, '2026-11-25', '2026-12-10'), true);
  assert.equal(periodDropsWork(running, '2026-11-20', '2026-11-30'), true);
  assert.equal(periodDropsWork(running, '2026-11-20', ''), false, '終了日のない繰り返しは開始日だけ見る');
  assert.throws(() => periodTaskChanges(running, { action: 'set', startDate: '2026-11-25', endDate: '2026-12-10' }, actor, running.date), /作業終了の記録がある日/);
});
