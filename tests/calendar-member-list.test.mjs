import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarMemberGroups } from '../src/calendarMemberList.mjs';

const today = '2026-12-03';
const members = [{ id: 'u1', name: '山田 太郎' }, { id: 'u2', name: '佐藤 花子' }];
const ids = list => list.map(task => task.id);
const tasks = {
  '2026-11-30': { u1: [{ id: 'old', subject: '過ぎた作業', createdAt: '1' }, { id: 'done', subject: '終了済み', completed: true }] },
  '2026-12-03': { u1: [{ id: 'now', subject: '今日の作業', createdAt: '2' }, { id: 'memo', subject: '個人メモ', visibility: 'private' }] },
  '2026-12-06': { u2: [{ id: 'sat', subject: '12/6の作業', createdAt: '3', assigneeIds: ['u1', 'u2'] }] },
  '2026-12-20': { u1: [{ id: 'far', subject: '12/20の作業', createdAt: '4' }] },
};

test('今日を選んでいるとき：過ぎた分は「未終了のまま」、今日の分、先の分はすべて「これからの予定」に入る', () => {
  const groups = calendarMemberGroups(tasks, members, today, today);
  assert.deepEqual(ids(groups.overdue), ['old']);
  assert.deepEqual(ids(groups.today), ['now']);
  assert.deepEqual(ids(groups.upcoming), ['sat', 'far']);
  assert.equal(groups.count, 2, '件数は選んだ日までの分（これからの予定は見出しに件数が出る）');
  assert.equal(groups.day, today);
});

test('終了済みと個人メモは出さない。行には登録者・日付・担当者が付く', () => {
  const groups = calendarMemberGroups(tasks, members, today, today);
  const all = [...groups.overdue, ...groups.today, ...groups.upcoming];
  assert.ok(!ids(all).includes('done') && !ids(all).includes('memo'));
  const sat = groups.upcoming[0];
  assert.deepEqual([sat.ownerUid, sat.taskDate, sat.member.name, sat.assigneeIds], ['u2', '2026-12-06', '佐藤 花子', ['u1', 'u2']]);
  assert.deepEqual(groups.today[0].assigneeIds, ['u1'], '担当者の記録がなければ登録者');
});

test('先の日を選んだとき：その日までの分は開いて見せ、それより先だけを「これからの予定」に畳む', () => {
  const groups = calendarMemberGroups(tasks, members, '2026-12-06', today);
  assert.deepEqual(ids(groups.overdue), ['old']);
  assert.deepEqual(ids(groups.today), ['now', 'sat']);
  assert.deepEqual(ids(groups.upcoming), ['far']);
  assert.equal(groups.count, 3);
  assert.equal(groups.day, '2026-12-06');
});

test('過ぎた日を選んだときは、今日を選んだときと同じ一覧にする', () => {
  const groups = calendarMemberGroups(tasks, members, '2026-11-20', today);
  assert.deepEqual([ids(groups.overdue), ids(groups.today), ids(groups.upcoming)], [['old'], ['now'], ['sat', 'far']]);
  assert.equal(groups.day, today);
});

test('期間のあるタスク：期間中は今日の分、まだ始まっていなければ「これからの予定」。本日の作業終了を押した分は今日は出さない', () => {
  const period = {
    '2026-12-01': { u1: [
      { id: 'running', subject: '期間中', periodStartDate: '2026-12-01', periodEndDate: '2026-12-10' },
      { id: 'finishedToday', subject: '今日は終了', periodStartDate: '2026-12-01', periodEndDate: '2026-12-10', dailyWork: { [today]: { date: today } } },
      { id: 'later', subject: 'これから始まる', periodStartDate: '2026-12-08', periodEndDate: '2026-12-12' },
    ] },
  };
  const groups = calendarMemberGroups(period, members, today, today);
  assert.deepEqual([ids(groups.overdue), ids(groups.today), ids(groups.upcoming)], [[], ['running'], ['later']]);
});

test('繰り返しのタスク：次の回が先なら「これからの予定」、今日が回なら今日の分。最終日を過ぎたものは出さない', () => {
  // 2026-12-03 is a Thursday (4).
  const repeat = {
    '2026-11-02': { u1: [
      { id: 'monday', subject: '毎週月曜', periodStartDate: '2026-11-02', periodEndDate: '', repeat: { type: 'weekly', weekdays: [1] } },
      { id: 'thursday', subject: '毎週木曜', periodStartDate: '2026-11-05', periodEndDate: '', repeat: { type: 'weekly', weekdays: [4] } },
      { id: 'over', subject: '終わった繰り返し', periodStartDate: '2026-11-02', periodEndDate: '2026-11-30', repeat: { type: 'weekly', weekdays: [1] } },
    ] },
  };
  const groups = calendarMemberGroups(repeat, members, today, today);
  assert.deepEqual([ids(groups.overdue), ids(groups.today), ids(groups.upcoming)], [[], ['thursday'], ['monday']]);
});

test('何もないときは空の一覧を返す', () => {
  assert.deepEqual(calendarMemberGroups(undefined, members, today, today), { overdue: [], today: [], upcoming: [], count: 0, day: today });
});
