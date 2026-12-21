import { useState } from 'react';
// The line under the month on the calendar screen, for the person who made the tasks: the unfinished tasks whose day
// has passed (overdue: the result of createdOverdue), whoever they are for. Finishing is often forgotten, so the
// person who asked for the work is told too. Nothing is shown when there are none. The rows open with a press.
export default function CreatedOverdueNotice({ overdue, renderTask, renderPartner }) {
  const [open, setOpen] = useState(false);
  if (!overdue?.count) return null;
  return <div className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-1.5">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full min-h-11 text-left text-sm font-bold text-red-800">
      {open ? '－' : '＋'} 自分が作成したタスクが、未終了のままです（{overdue.count}件）
      <span className="block text-xs font-normal text-red-700">予定の日を過ぎています。終了の操作を忘れていないか確認してください。</span>
    </button>
    {open && <div className="mt-1.5 max-h-[40vh] space-y-1.5 overflow-y-auto pb-1">{overdue.partners.map(renderPartner)}{overdue.tasks.map(renderTask)}</div>}
  </div>;
}
