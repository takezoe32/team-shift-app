// The fold for the optional entries of a task form: closed by default so that only the required entries show.
// filled: names of the folded entries that already hold a value (shown while closed, so nothing is saved unseen).
export default function MoreFields({ open, onToggle, items, filled = [], children }) {
  return <div className="rounded-xl border border-dashed border-blue-300 bg-blue-50/60">
    <button type="button" aria-expanded={open} onClick={onToggle} className="w-full min-h-12 px-3 py-2 text-left">
      <span className="block font-bold text-blue-700">{open ? '－ ほかの項目を閉じる' : '＋ ほかの項目も入力する'}</span>
      <span className="block text-xs text-gray-600">{items}</span>
      {!open && filled.length > 0 && <span className="mt-1 block text-xs font-bold text-green-700">入力あり：{filled.join('・')}</span>}
    </button>
    {open && <div className="space-y-4 px-3 pb-3">{children}</div>}
  </div>;
}
