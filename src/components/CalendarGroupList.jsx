import { useState } from 'react';
// A folded part of a list under the calendar: its name and count are always visible, the rows open with a press.
// warn: the overdue fold (orange, and it says how many of its rows are 重要).
function Fold({ label, items, render, warn = false }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const important = items.filter(item => item.important === true).length;
  return <div>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`w-full min-h-11 rounded-lg border border-dashed px-3 text-left text-sm font-bold ${warn ? 'border-orange-300 bg-orange-50 text-orange-800' : 'border-blue-300 bg-blue-50/60 text-blue-700'}`}>{open ? '－' : '＋'} {label}（{items.length}件）{warn && important > 0 && <span className="ml-2 text-red-600">うち重要 {important}件</span>}</button>
    {open && <div className="mt-1.5 space-y-1.5">{items.map(render)}</div>}
  </div>;
}
// groups: { today, overdue, upcoming } from splitCalendarList. The overdue fold comes first (above today's rows,
// so it is not missed), today's rows are always shown, and the coming rows are folded below.
// foldUpcoming: false shows the coming rows with today's (the member list of a chosen later day).
export default function CalendarGroupList({ groups, render, emptyToday, foldUpcoming = true }) {
  const shown = foldUpcoming ? groups.today : [...groups.today, ...groups.upcoming];
  return <div className="space-y-1.5">
    <Fold label="未終了のまま" items={groups.overdue} render={render} warn/>
    {shown.length ? shown.map(render) : <p className="py-1 text-[11px] text-gray-500">{emptyToday}</p>}
    {foldUpcoming && <Fold label="これからの予定" items={groups.upcoming} render={render}/>}
  </div>;
}
