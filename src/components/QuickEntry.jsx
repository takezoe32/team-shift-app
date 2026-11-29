import { useRef, useState } from 'react';
import { useEditGuard } from '../editGuard';

// The 登録・終了 screen of the task page: 「＋ 新しく登録」 shows one short form (required entries first, the rest folded
// by the caller) that is saved with one press; 「✓ タスクを終了」 shows the open tasks.
// header: shown above everything (the 個人タスク／パートナータスク／個人メモ row). validate: () => message ('' = ok).
// switchLabel: the button that leaves this screen for the list screen underneath.
export default function QuickEntry({ title, form, validate, onSave, onClose, tasksContent, tasksDescription, hasDraft = false, header = null, switchLabel = '一覧の画面に切り替える' }) {
  const [mode, setMode] = useState('entry');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  useEditGuard(hasDraft || saving, saving);
  const save = async () => {
    if (lock.current) return;
    const message = validate?.() || '';
    if (message) { setError(message); return; }
    lock.current = true; setSaving(true); setError('');
    try {
      if (await onSave()) setMode('tasks');
      else setError('登録できませんでした。入力内容を確認して、もう一度お試しください。');
    } catch { setError('登録できませんでした。入力内容は残っています。もう一度お試しください。'); }
    finally { lock.current = false; setSaving(false); }
  };
  return <div className="fixed inset-x-0 top-0 bottom-[68px] z-[100] bg-slate-50 overflow-y-auto" role="region" aria-label={title} onKeyDown={event => { if (event.key === 'Escape' && !saving) onClose(); }}>
    <div className="max-w-xl mx-auto p-5 pb-12 text-base">
      {header}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button type="button" disabled={saving} aria-pressed={mode === 'entry'} onClick={() => { setError(''); setMode('entry'); }} className={`min-h-14 rounded-xl font-bold border-2 ${mode === 'entry' ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-700'}`}>＋ 新しく登録</button>
        <button type="button" disabled={saving} aria-pressed={mode === 'tasks'} onClick={() => setMode('tasks')} className={`min-h-14 rounded-xl font-bold border-2 ${mode === 'tasks' ? 'bg-green-600 border-green-600 text-white' : 'bg-white border-slate-200 text-slate-700'}`}>✓ タスクを終了</button>
      </div>
      {mode === 'tasks' ? <><h2 className="text-2xl font-bold mb-3">終わったタスクを選ぶ</h2><p className="text-slate-600 mb-5">{tasksDescription}</p>{tasksContent}</> : <>
      <h2 className="sr-only">{title}</h2>
      <fieldset disabled={saving} className="space-y-4 min-w-0">{form}</fieldset>
      {error && <p role="alert" className="my-4 text-red-700 font-bold">{error}</p>}
      <button type="button" disabled={saving} onClick={save} className="mt-6 w-full min-h-14 px-4 bg-blue-600 text-white rounded-xl text-lg font-bold disabled:opacity-50">{saving ? '登録しています…' : '登録する'}</button>
      <p className="mt-3 text-center text-sm text-gray-500">登録したあとでも、すべての項目を直せます。</p>
      </>}
      <button type="button" disabled={saving} onClick={onClose} className="mt-10 w-full min-h-12 px-4 rounded-xl border border-gray-300 bg-white text-gray-700">{switchLabel}</button>
    </div>
  </div>;
}
