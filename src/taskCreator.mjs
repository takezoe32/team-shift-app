// Who made a task (the user, 2026-12-21: 「すべてのタスクで、そのタスクを誰が作成したのかわかるようにしてください。
// 未終了になったタスクは、その作成者の画面に表示するようにして下さい。タスクの終了をする作業の忘れが多いためです。」).
// A member task is stored under the person it is for (ownerUid), who is often not the person who made it; partner
// tasks have always recorded createdByUid/createdByName, member tasks do from this day on.
import { isTaskPast, isRepeatOver } from './periodTask.mjs';
import { calendarTaskDay, compareCalendarTasks } from './calendarTaskSort.mjs';
import { compareCalendarPartners } from './calendarPartnerSort.mjs';

// Names that stand in for an unknown author.
const NOBODY = ['登録時の内容', '不明なユーザー'];

// { uid, name } (either may be ''), or null when nothing tells who made the task. ownerUid: whose list a member task
// is stored in. In order: the recorded creator; the sender of a member task made from LINE (stored under its sender);
// the author of the task's first entry (kind 'initial'), which member tasks made in the app have had for a long time.
export function taskCreator(task, ownerUid = '') {
  if (!task) return null;
  if (task.createdByUid || task.createdByName) return { uid: task.createdByUid || '', name: task.createdByName || '' };
  if (task.source === 'line' && ownerUid) return { uid: ownerUid, name: '' };
  const first = (Array.isArray(task.updates) ? task.updates : []).find(update => update?.kind === 'initial');
  const name = first && !NOBODY.includes(first.authorName) ? String(first.authorName || '') : '';
  return first && (first.authorUid || name) ? { uid: first.authorUid || '', name } : null;
}

// users: the members as a map by id or as a list. The member's name today, else the name kept with the task, else ''.
export function taskCreatorName(task, users, ownerUid = '') {
  const creator = taskCreator(task, ownerUid);
  if (!creator) return '';
  const member = Array.isArray(users) ? users.find(user => user?.id === creator.uid) : users?.[creator.uid];
  return member?.name || creator.name || '';
}

// The unfinished tasks made by `uid` whose day has passed, whoever they are for: { tasks, partners, count }.
// tasks: rows like those of the calendar's member list (the task with ownerUid, member, taskDate, assigneeIds);
// partners: the partner tasks as they are. 個人メモ and repeating tasks (which have no "passed" day) are left out.
export function createdOverdue(tasksByDate, partnerItems, uid, today, members = []) {
  const tasks = [], partners = [];
  if (!uid) return { tasks, partners, count: 0 };
  for (const [taskDate, owners] of Object.entries(tasksByDate || {})) for (const [ownerUid, list] of Object.entries(owners || {})) for (const task of Array.isArray(list) ? list : []) {
    if (!task || task.visibility === 'private' || task.completed || !isTaskPast(task, taskDate, today) || taskCreator(task, ownerUid)?.uid !== uid) continue;
    tasks.push({ ...task, ownerUid, taskDate, member: members.find(member => member.id === ownerUid) || { id: ownerUid, name: '登録者不明' }, assigneeIds: Array.isArray(task.assigneeIds) && task.assigneeIds.length ? task.assigneeIds : [ownerUid] });
  }
  for (const item of Array.isArray(partnerItems) ? partnerItems : []) {
    if (!item || item.completed || isRepeatOver(item, today) || !isTaskPast(item, item.date, today) || taskCreator(item)?.uid !== uid) continue;
    const day = calendarTaskDay(item, item.date, today);
    if (day && day < today) partners.push(item);
  }
  tasks.sort((a, b) => compareCalendarTasks(a, b, today));
  partners.sort((a, b) => compareCalendarPartners(a, b, 'time', today));
  return { tasks, partners, count: tasks.length + partners.length };
}
