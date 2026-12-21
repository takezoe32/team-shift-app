import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskCreator, taskCreatorName, createdOverdue } from '../src/taskCreator.mjs';
import { lineTaskChanges } from '../src/lineTasks.mjs';

const users = { a: { id: 'a', name: '山田 太郎' }, b: { id: 'b', name: '佐藤 花子' }, c: { id: 'c', name: '鈴木 一郎' } };
const members = Object.values(users);

test('who made a task: the recorded creator, else the sender of a LINE task, else the author of its first entry', () => {
  assert.deepEqual(taskCreator({ createdByUid: 'a', createdByName: '山田 太郎', updates: [{ kind: 'initial', authorUid: 'b' }] }, 'c'), { uid: 'a', name: '山田 太郎' });
  // A member task made from LINE is stored under its sender.
  assert.deepEqual(taskCreator({ source: 'line', updates: [] }, 'b'), { uid: 'b', name: '' });
  // A member task made in the app before creators were recorded: stored under the person it is for (ownerUid),
  // so the creator is the author of the first entry, not the owner.
  assert.deepEqual(taskCreator({ updates: [{ kind: 'handoff', authorUid: 'c' }, { kind: 'initial', authorUid: 'a', authorName: '山田 太郎' }] }, 'b'), { uid: 'a', name: '山田 太郎' });
  // Nothing recorded: not known (the owner is not assumed to be the creator).
  assert.equal(taskCreator({ updates: [{ kind: 'handoff', authorUid: 'c' }] }, 'b'), null);
  assert.equal(taskCreator({ updates: [{ kind: 'initial', authorUid: '', authorName: '登録時の内容' }] }, 'b'), null);
  assert.equal(taskCreator({ text: '古いタスク' }, 'b'), null);
  assert.equal(taskCreator(null, 'b'), null);
});

test('the creator\'s name: today\'s name of the member, else the name kept with the task, else nothing', () => {
  assert.equal(taskCreatorName({ createdByUid: 'a', createdByName: '旧姓 太郎' }, users), '山田 太郎');
  assert.equal(taskCreatorName({ createdByUid: 'a', createdByName: '旧姓 太郎' }, members), '山田 太郎');
  assert.equal(taskCreatorName({ createdByUid: 'gone', createdByName: '退職 した人' }, users), '退職 した人');
  assert.equal(taskCreatorName({ source: 'line' }, users, 'b'), '佐藤 花子');
  assert.equal(taskCreatorName({ text: '古いタスク' }, users, 'b'), '');
});

const today = '2026-12-21';
const tasks = {
  '2026-12-10': {
    b: [
      { id: 'late', subject: '点検', completed: false, assigneeIds: ['b'], createdByUid: 'a', createdAt: '2026-12-09T00:00:00Z' },
      { id: 'done', subject: '終了済み', completed: true, createdByUid: 'a' },
      { id: 'memo', text: 'メモ', visibility: 'private', createdByUid: 'a' },
      { id: 'other', subject: '他の人が作成', completed: false, createdByUid: 'c' },
      { id: 'old', subject: '作成者の記録なし', completed: false },
      { id: 'first', subject: '最初の記入で分かる', completed: false, updates: [{ kind: 'initial', authorUid: 'a' }], createdAt: '2026-12-08T00:00:00Z' },
      { id: 'period', subject: '期間中', completed: false, createdByUid: 'a', periodStartDate: '2026-12-10', periodEndDate: '2026-12-25' },
      { id: 'periodOver', subject: '期間切れ', completed: false, createdByUid: 'a', periodStartDate: '2026-12-01', periodEndDate: '2026-12-12' },
      { id: 'weekly', subject: '毎週', completed: false, createdByUid: 'a', periodStartDate: '2026-12-01', repeat: { type: 'weekly', weekdays: [1] } }
    ],
    a: [{ id: 'mine', subject: '自分が担当', completed: false, createdByUid: 'a', createdAt: '2026-12-10T00:00:00Z' }]
  },
  '2026-12-21': { b: [{ id: 'today', subject: '今日', completed: false, createdByUid: 'a' }] },
  '2026-12-25': { b: [{ id: 'future', subject: 'これから', completed: false, createdByUid: 'a' }] }
};
const partners = [
  { id: 'p1', partnerName: '○○設備', subject: '見積', date: '2026-12-15', time: '10:00', completed: false, assigneeUid: 'b', createdByUid: 'a' },
  { id: 'p2', partnerName: '△△電気', subject: '終了済み', date: '2026-12-15', completed: true, createdByUid: 'a' },
  { id: 'p3', partnerName: '□□工業', subject: '他の人', date: '2026-12-15', completed: false, createdByUid: 'c' },
  { id: 'p4', partnerName: '☆☆商会', subject: 'これから', date: '2026-12-30', completed: false, createdByUid: 'a' },
  { id: 'p5', partnerName: '◇◇管理', subject: '先に過ぎた', date: '2026-12-03', time: '09:00', completed: false, assigneeUid: 'c', createdByUid: 'a' }
];

test('the unfinished tasks whose day has passed, of one creator: every assignee\'s, oldest day first', () => {
  const mine = createdOverdue(tasks, partners, 'a', today, members);
  assert.deepEqual(mine.tasks.map(t => t.id), ['periodOver', 'first', 'late', 'mine']);
  assert.deepEqual(mine.partners.map(p => p.id), ['p5', 'p1']);
  assert.equal(mine.count, 6);
  const late = mine.tasks.find(t => t.id === 'late');
  // A row carries what the lists and the detail need.
  assert.equal(late.ownerUid, 'b'); assert.equal(late.taskDate, '2026-12-10'); assert.deepEqual(late.assigneeIds, ['b']); assert.equal(late.member.name, '佐藤 花子');
  assert.deepEqual(mine.tasks.find(t => t.id === 'first').assigneeIds, ['b']);
  assert.deepEqual(createdOverdue(tasks, partners, 'c', today, members).tasks.map(t => t.id), ['other']);
  assert.deepEqual(createdOverdue(tasks, partners, 'b', today, members), { tasks: [], partners: [], count: 0 });
  assert.deepEqual(createdOverdue(null, null, 'a', today, members), { tasks: [], partners: [], count: 0 });
  assert.deepEqual(createdOverdue(tasks, partners, '', today, members), { tasks: [], partners: [], count: 0 });
});

test('a task made from LINE records who made it', () => {
  const state = { users: { a: { name: '山田 太郎', role: 'admin' }, b: { name: '佐藤 花子', role: 'member' } }, teamData: { tasks: {} }, partnerItems: [] };
  const changes = lineTaskChanges(state, { id: 'l1', ownerUid: 'a' }, { date: '2026-12-22', subject: '電球交換', text: '電球交換', assigneeIds: ['b'] }, 'member', Date.parse('2026-12-21T00:00:00Z'));
  const task = changes.teamData.tasks['2026-12-22'].a[0];
  assert.equal(task.createdByUid, 'a'); assert.equal(task.createdByName, '山田 太郎');
  assert.deepEqual(taskCreator(task, 'a'), { uid: 'a', name: '山田 太郎' });
});
