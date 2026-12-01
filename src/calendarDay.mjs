import { isPeriodTask, taskOnDay } from './periodTask.mjs';
import { partnerAssigneeIds } from './partnerAssignees.mjs';
import { isWorkShift } from './shiftKind.mjs';
import { japanToday } from './japanTime.mjs';
// The calendar shows a finished task on the day it was finished (Japan time), not on the day it was planned for: a task
// may be finished earlier or later than planned. An unfinished task stays on its planned day (every day of its period).
// A finished task without a finish time (old records) stays on its planned day.
// sourceDate: the day a member task is stored under, or a partner task's own date.
export const finishedDay = task => task?.completed && task.completedAt ? japanToday(task.completedAt) : '';
// 終了予定日: the last day of a period, or the day the task was registered for ('' for a repeat without a last day).
export const plannedDay = (task, sourceDate) => isPeriodTask(task) ? task.periodEndDate || '' : sourceDate || '';
// A finished task with a period is also shown on the days whose work was recorded as finished (本日分終了), like 終了履歴.
export function taskShownOnDay(task, sourceDate, day) {
  const done = finishedDay(task);
  return done ? done === day || (isPeriodTask(task) && !!task.dailyWork?.[day]) : taskOnDay(task, sourceDate, day);
}
// '2026-11-09' -> '11月9日'; the year is added when it is not `year` (the year of the day on screen).
export function dayText(day, year) {
  const [y, m, d] = /^\d{4}-\d{2}-\d{2}$/.test(day || '') ? day.split('-').map(Number) : [];
  return y ? (year && y !== Number(year) ? y + '年' : '') + m + '月' + d + '日' : '';
}
const dates = (task, sourceDate) => ({ plannedDate: plannedDay(task, sourceDate), finishedDate: finishedDay(task) });
export function calendarDayData(date, teamData = {}, partnerItems = [], users = [], shiftTypes = []) {
  const userById = new Map(users.map(user => [user.id, user]));
  const tasks = Object.entries(teamData.tasks || {}).flatMap(([sourceDate, owners]) => Object.entries(owners || {}).flatMap(([ownerUid, items]) =>
    (items || []).filter(task => task && task.visibility !== 'private' && taskShownOnDay(task, sourceDate, date)).map(task => ({
      ...task, ownerUid, member: userById.get(ownerUid) || { id: ownerUid, name: '登録者不明' }, taskDate: sourceDate, ...dates(task, sourceDate),
      assigneeIds: Array.isArray(task.assigneeIds) && task.assigneeIds.length ? task.assigneeIds : [ownerUid]
    }))
  )).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id)));
  const partners = partnerItems.filter(item => item && taskShownOnDay(item, item.date, date)).map(item => ({ ...item, assigneeIds: partnerAssigneeIds(item), ...dates(item, item.date) }))
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')) || String(a.id).localeCompare(String(b.id)));
  // 出勤者: the members whose shift of the day is counted as work (shiftKind.mjs).
  const staff = users.filter(user => isWorkShift(teamData.shifts?.[date]?.[user.id], shiftTypes));
  return { tasks, partners, staff };
}
