import { isDailyWorkFinished, isRepeatOver } from './periodTask.mjs';
import { calendarTaskDay, compareCalendarTasks } from './calendarTaskSort.mjs';

// 「本日のタスク（全員）」 under the calendar: every open member task (not a private memo), grouped like the partner list.
//   overdue  — its day is before today (未終了のまま, folded)
//   today    — today's rows, and the rows up to the chosen day when a later day is chosen on the calendar (always shown)
//   upcoming — the rows after that (これからの予定, folded), so a task moved to a later day stays in sight
// A task's day is the day the lists show it on (calendarTaskDay): its period or next repeat when it has one.
// tasksByDate: teamData.tasks ({ 'YYYY-MM-DD': { uid: [task] } }); members: the users whose tasks are listed, in order.
// Returns { overdue, today, upcoming, count (the rows up to the chosen day), day (the day the shown rows go up to) };
// each row is the task with ownerUid, member, taskDate and assigneeIds.
export function calendarMemberGroups(tasksByDate, members, selected, today) {
  const day = selected > today ? selected : today, rows = [];
  for (const taskDate of Object.keys(tasksByDate || {})) for (const member of members || []) for (const task of tasksByDate[taskDate]?.[member.id] || []) {
    if (task.visibility === 'private' || task.completed || isRepeatOver(task, today)) continue;
    // 本日の作業終了 is recorded: the task is done for today (it comes back tomorrow).
    if (selected === today && isDailyWorkFinished(task, today)) continue;
    rows.push({ ...task, ownerUid: member.id, member, taskDate, assigneeIds: Array.isArray(task.assigneeIds) && task.assigneeIds.length ? task.assigneeIds : [member.id] });
  }
  const groups = { overdue: [], today: [], upcoming: [] };
  for (const row of rows.sort((a, b) => compareCalendarTasks(a, b, today))) {
    const shown = calendarTaskDay(row, row.taskDate, today);
    groups[shown && shown < today ? 'overdue' : shown && shown <= day ? 'today' : 'upcoming'].push(row);
  }
  return { ...groups, count: groups.overdue.length + groups.today.length, day };
}
