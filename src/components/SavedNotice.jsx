import { CheckCircle2, X } from 'lucide-react';

// The green line that tells a save went through, shown where the saved thing is. onClose hides it.
export default function SavedNotice({ children, onClose }) {
  return <div role="status" className="flex items-start gap-2 rounded-lg border-2 border-emerald-400 bg-emerald-50 p-2.5 text-sm font-bold text-emerald-900">
    <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true"/>
    <span className="min-w-0 flex-1 break-words">{children}</span>
    <button type="button" onClick={onClose} aria-label="保存完了の表示を閉じる" className="-m-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-emerald-800 active:bg-emerald-100"><X size={18} aria-hidden="true"/></button>
  </div>;
}
