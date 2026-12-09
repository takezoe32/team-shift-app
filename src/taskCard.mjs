import { isPeriodTask, isRecurringTask, repeatLabel, taskOnDay } from './periodTask.mjs';
// The folded task card (member and partner lists) shows only the main points; these are its date text and
// the rule for which finish button comes first.
const short = (day, today) => (day.slice(0, 4) === String(today || '').slice(0, 4) ? '' : Number(day.slice(0, 4)) + '/') + Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10));
// When the task is: 今日, the day, the period, or the repeat rule. sourceDate: the day the task is stored under.
export function taskCardWhen(item, sourceDate, today) {
  if (isRecurringTask(item)) return repeatLabel(item.repeat) + (item.periodEndDate ? `（${short(item.periodEndDate, today)}まで）` : '');
  if (isPeriodTask(item)) return `期間 ${short(item.periodStartDate, today)}〜${short(item.periodEndDate, today)}`;
  if (!sourceDate) return '';
  return sourceDate === today ? '今日' : short(sourceDate, today);
}
const japanese = (day, withYear) => (withYear ? Number(day.slice(0, 4)) + '年' : '') + Number(day.slice(5, 7)) + '月' + Number(day.slice(8, 10)) + '日';
// The period of a task for the calendar screen: 「12月1日〜12月17日」. '' when the task has no period (a single day, or a
// repeat). The year is written on both days when either of them is not in this year.
export function taskPeriodText(item, today) {
  if (!isPeriodTask(item) || isRecurringTask(item)) return '';
  const year = String(today || '').slice(0, 4);
  const withYear = item.periodStartDate.slice(0, 4) !== year || item.periodEndDate.slice(0, 4) !== year;
  return japanese(item.periodStartDate, withYear) + '〜' + japanese(item.periodEndDate, withYear);
}
// The rule of a repeating task for the calendar screen: 「毎週 月・木曜日」「毎月15日」. '' when the task does not repeat.
export const taskRepeatText = item => isRecurringTask(item) ? repeatLabel(item.repeat) : '';
// True while today's 「本日の作業終了」 is still to be recorded: the card then offers that first, and 「期間全体を終了」／
// 「繰り返しを終了」 moves inside the opened card (so the whole task is not ended by mistake).
export const dailyWorkDue = (item, sourceDate, today) => !!item && !item.completed && isPeriodTask(item) && taskOnDay(item, sourceDate, today) && !item.dailyWork?.[today];
