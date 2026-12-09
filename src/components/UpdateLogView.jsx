import { useState } from 'react';
import { History } from 'lucide-react';
import { UPDATE_LOG, updateMonths, updateDayLabel } from '../updateLog.mjs';
// その他 ▶ 更新一覧: what changed in the app, newest first. The newest month is open; the older months are folded.
export default function UpdateLogView() {
  const months = updateMonths();
  const [open, setOpen] = useState(() => new Set(months.slice(0, 1).map(month => month.month)));
  const toggle = month => setOpen(current => { const next = new Set(current); if (next.has(month)) next.delete(month); else next.add(month); return next; });
  // pb-24: the fixed bottom menu covers the end of the screen, so the last month must be able to scroll above it.
  return <main className="flex-1 overflow-y-auto bg-slate-100 px-2 py-3 pb-24 sm:px-4"><div className="max-w-3xl mx-auto space-y-3">
    <header className="rounded-2xl bg-white border border-gray-200 p-4">
      <h2 className="flex items-center gap-2 text-xl font-black text-gray-900"><History size={22} aria-hidden="true"/>更新一覧</h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-700">これまでにアプリで変わったことの一覧です。新しいものが上です。月の名前を押すと、開いたり閉じたりします。</p>
      <p className="mt-1 text-xs text-gray-500">見た目だけの小さな直しは省いています。最新：{updateDayLabel(UPDATE_LOG[0].date)}</p>
    </header>
    {months.map(month => {
      const isOpen = open.has(month.month);
      return <section key={month.month} className="rounded-2xl bg-white border border-gray-200 overflow-hidden">
        <button type="button" aria-expanded={isOpen} onClick={() => toggle(month.month)} className="w-full min-h-12 px-4 py-3 flex items-center justify-between gap-2 text-left bg-blue-700 text-white active:bg-blue-800">
          <span className="text-base font-black">{isOpen ? '－' : '＋'} {month.label}</span>
          <span className="shrink-0 rounded-full bg-white text-blue-800 px-2.5 py-0.5 text-xs font-black">{month.count}件</span>
        </button>
        {isOpen && <div className="divide-y divide-gray-200">
          {month.days.map(day => <div key={day.date} className="p-3 sm:p-4">
            <h3 className="inline-block rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-sm font-black text-blue-900">{updateDayLabel(day.date)}</h3>
            <ul className="mt-2 space-y-1.5">{day.items.map(item => <li key={item} className="flex gap-2 text-base leading-snug text-gray-900"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600"/><span className="min-w-0 break-words">{item}</span></li>)}</ul>
          </div>)}
        </div>}
      </section>;
    })}
  </div></main>;
}
