import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDayData, dayText, taskShownOnDay } from '../src/calendarDay.mjs';
test('day view includes only selected-date tasks and partners, including completed records but excluding private memos', () => {
  const users = [{ id: 'a', name: '竹添' }, { id: 'b', name: '高橋' }];
  const data = { tasks: { '2026-10-17': { a: [{ id: 'done', completed: true, assigneeIds: ['b'] }, { id: 'pending' }, { id: 'private', visibility: 'private' }] }, '2026-10-18': { a: [{ id: 'another-day' }] } } };
  const result = calendarDayData('2026-10-17', data, [{ id: 'late', date: '2026-10-17', time: '15:00', completed: true, assigneeIds: ['a', 'b'] }, { id: 'early', date: '2026-10-17', time: '09:00', assigneeUid: 'b' }, { id: 'other', date: '2026-10-18' }], users);
  assert.deepEqual(result.tasks.map(item => item.id), ['done', 'pending']);
  assert.equal(result.tasks[0].completed, true);
  assert.deepEqual(result.tasks[0].assigneeIds, ['b']);
  assert.deepEqual(result.tasks[1].assigneeIds, ['a']);
  assert.equal(result.tasks[0].ownerUid, 'a'); assert.equal(result.tasks[0].taskDate, '2026-10-17');
  assert.equal(result.tasks[0].member.name, '竹添');
  assert.deepEqual(result.partners.map(item => item.id), ['early', 'late']);
  assert.deepEqual(result.partners[0].assigneeIds, ['b']); assert.equal(result.partners[1].completed, true);
});
test('day staff excludes leave, unset and unknown shifts and includes courses (work days); empty day stays empty', () => {
  const users = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id }));
  const result = calendarDayData('2026-10-18', { shifts: { '2026-10-18': { a: 'work', b: 'off', c: 'paid', d: 'custom', e: 'unknown', f: 'training' } } }, [], users, [{ id: 'custom', label: '遅番' }, { id: 'training', label: '講習' }]);
  assert.deepEqual(result.staff.map(user => user.id), ['a', 'd', 'f']);
  assert.deepEqual(result.tasks, []); assert.deepEqual(result.partners, []);
  assert.deepEqual(calendarDayData('2026-10-19'), { tasks: [], partners: [], staff: [] });
});
test('終了したタスクは、予定日ではなく終了した日に出る。終了予定日と終了日時を持つ', () => {
  const users = [{ id: 'a', name: '江藤' }];
  const data = { tasks: {
    '2026-11-09': { a: [{ id: 'late', completed: true, completedAt: '2026-11-27T00:01:00Z', endTime: '17:00' }, { id: 'open' }] },
    '2026-11-20': { a: [{ id: 'early', completed: true, completedAt: '2026-11-18T03:00:00Z' }, { id: 'midnight', completed: true, completedAt: '2026-11-26T15:30:00Z' }, { id: 'unknown', completed: true }] },
  } };
  const partners = [{ id: 'p', date: '2026-11-01', time: '16:00', completed: true, completedAt: '2026-11-11T08:37:00Z' }, { id: 'q', date: '2026-11-11', time: '10:00' }];
  const ids = day => { const result = calendarDayData(day, data, partners, users); return [result.tasks.map(item => item.id), result.partners.map(item => item.id)]; };
  // The planned day no longer holds the finished task; the unfinished one stays.
  assert.deepEqual(ids('2026-11-09'), [['open'], []]);
  assert.deepEqual(ids('2026-11-01'), [[], []]);
  // The day it was finished (Japan time), earlier or later than planned.
  assert.deepEqual(ids('2026-11-27'), [['late', 'midnight'], []]);
  assert.deepEqual(ids('2026-11-18'), [['early'], []]);
  assert.deepEqual(ids('2026-11-11'), [[], ['q', 'p']]);
  // A finished task without a finish time stays on its planned day.
  assert.deepEqual(ids('2026-11-20'), [['unknown'], []]);
  const late = calendarDayData('2026-11-27', data, partners, users).tasks[0];
  assert.equal(late.plannedDate, '2026-11-09'); assert.equal(late.finishedDate, '2026-11-27'); assert.equal(late.taskDate, '2026-11-09');
  const p = calendarDayData('2026-11-11', data, partners, users).partners[1];
  assert.equal(p.plannedDate, '2026-11-01'); assert.equal(p.finishedDate, '2026-11-11');
  // Unfinished tasks have a planned day and no finish day.
  const open = calendarDayData('2026-11-09', data, partners, users).tasks[0];
  assert.equal(open.plannedDate, '2026-11-09'); assert.equal(open.finishedDate, '');
});
test('期間のあるタスク：未終了は期間中の毎日、終了後は終了した日と作業終了を記録した日に出る', () => {
  const users = [{ id: 'a' }];
  const period = { id: 'period', periodStartDate: '2026-11-02', periodEndDate: '2026-11-06' };
  const open = day => calendarDayData(day, { tasks: { '2026-11-02': { a: [period] } } }, [], users).tasks.length;
  assert.deepEqual(['2026-11-01', '2026-11-02', '2026-11-04', '2026-11-06', '2026-11-07'].map(open), [0, 1, 1, 1, 0]);
  const done = { ...period, completed: true, completedAt: '2026-11-10T01:00:00Z', dailyWork: { '2026-11-03': { completedAt: '2026-11-03T08:00:00Z' } } };
  const finished = day => calendarDayData(day, { tasks: { '2026-11-02': { a: [done] } } }, [], users).tasks;
  assert.deepEqual(['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-06', '2026-11-10'].map(day => finished(day).length), [0, 1, 0, 0, 1]);
  // The planned finish of a period is its last day.
  assert.equal(finished('2026-11-10')[0].plannedDate, '2026-11-06');
});
test('カレンダーの青い点も同じ日付で判断する', () => {
  assert.equal(taskShownOnDay({ completed: true, completedAt: '2026-11-27T00:01:00Z' }, '2026-11-09', '2026-11-09'), false);
  assert.equal(taskShownOnDay({ completed: true, completedAt: '2026-11-27T00:01:00Z' }, '2026-11-09', '2026-11-27'), true);
  assert.equal(taskShownOnDay({}, '2026-11-09', '2026-11-09'), true);
  assert.equal(taskShownOnDay({}, '2026-11-09', '2026-11-27'), false);
});
test('日付の表示：○月○日。画面の年と違うときだけ年を付ける', () => {
  assert.equal(dayText('2026-11-09', '2026'), '11月9日');
  assert.equal(dayText('2026-12-31', '2027'), '2026年12月31日');
  assert.equal(dayText('2026-01-05'), '1月5日');
  assert.equal(dayText(''), ''); assert.equal(dayText(undefined, '2026'), ''); assert.equal(dayText('未設定'), '');
});
