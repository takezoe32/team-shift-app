import { periodTaskChanges, periodAfterDayChange } from './periodTask.mjs';
import { changeHandoff } from './handoffEdit.mjs';
import { mergeTaskImages } from './taskImages.mjs';
export function planTaskEdit(teamData, sourceDate, ownerUid, taskId, input, actor) {
  const changes = typeof input === 'object' && input ? { ...input } : { text: input };
  const period = changes.periodOperation;
  // Removing a period (日程が確定) moves the task to the chosen day.
  const dayGiven = Object.hasOwn(changes, 'targetDate');
  const targetDate = period?.action === 'clear' ? period.date : dayGiven ? changes.targetDate : sourceDate;
  delete changes.targetDate;
  const date = new Date(targetDate + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== targetDate) throw new Error('有効な日付を選択してください。');
  const tasks = teamData.tasks || {};
  const source = tasks[sourceDate]?.[ownerUid] || [];
  const task = source.find(item => item.id === taskId);
  if (!task) throw new Error('タスクが削除または移動されています。画面を更新してください。');
  if (period) Object.assign(changes, periodTaskChanges(task, period, actor, sourceDate, ownerUid));
  // The edit form's day (タスクの日付) changed on a period task: it becomes a task of that day.
  else if (dayGiven) Object.assign(changes, periodAfterDayChange(task, sourceDate, targetDate));
  delete changes.periodOperation;
  const destination = tasks[targetDate]?.[ownerUid] || [];
  if (targetDate !== sourceDate && destination.some(item => item.id === taskId)) throw new Error('変更先に同じタスクがあります。画面を更新してください。');
  if (changes.handoffOperation) Object.assign(changes, changeHandoff(task, changes.handoffOperation, 'text', actor));
  const editingHandoff = !!changes.handoffOperation;
  delete changes.handoffOperation;
  if (!period && !editingHandoff && Array.isArray(changes.updates)) changes.updates = [...(task.updates || []), ...changes.updates.slice(-1)];
  if (Array.isArray(changes.newImages)) changes.images = mergeTaskImages(task, changes.newImages);
  delete changes.newImages;
  const edited = { ...task, ...changes };
  const updates = targetDate === sourceDate
    ? { [`teamData.tasks.${sourceDate}.${ownerUid}`]: source.map(item => item.id === taskId ? edited : item) }
    : { [`teamData.tasks.${sourceDate}.${ownerUid}`]: source.filter(item => item.id !== taskId), [`teamData.tasks.${targetDate}.${ownerUid}`]: [...destination, edited] };
  const nextTasks = { ...tasks, [sourceDate]: { ...tasks[sourceDate], [ownerUid]: updates[`teamData.tasks.${sourceDate}.${ownerUid}`] } };
  if (targetDate !== sourceDate) nextTasks[targetDate] = { ...tasks[targetDate], [ownerUid]: [...destination, edited] };
  return { updates, teamData: { ...teamData, tasks: nextTasks } };
}

