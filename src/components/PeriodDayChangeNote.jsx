import { periodAfterDayChange } from '../periodTask.mjs';

const short = day => `${Number(String(day).slice(5, 7))}/${Number(String(day).slice(8))}`;
// Under a day field of a task's edit / reschedule form: says that saving removes the task's period (periodAfterDayChange),
// so the task becomes a task of the chosen day. Nothing is shown when the period stays.
// item: the task as saved; from: its day now; to: the day chosen in the form.
export default function PeriodDayChangeNote({ item, from, to }) {
  if (!item || !Object.keys(periodAfterDayChange(item, from, to)).length) return null;
  return <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm font-bold text-amber-900">このタスクには期間（{short(item.periodStartDate)}〜{short(item.periodEndDate)}）が付いています。保存すると期間は解除され、{short(to)}のタスクになります。</p>;
}
