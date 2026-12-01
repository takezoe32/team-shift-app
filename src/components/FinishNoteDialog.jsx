import { useEffect, useRef, useState } from 'react';
import { FINISH_NOTE_MAX, cleanFinishNote } from '../finishNote.mjs';
import { RequiredBadge } from './RequiredField';

// 終了時の状況: asked every time a task is finished. 「タスクを終了」 cannot be pressed until something is entered.
// title: the task. warning: what finishing means for a period or repeating task. onDone(note) / onCancel().
// The dark area around the dialog does not close it, so a slip of the finger does not lose what was typed.
// On a phone the dialog sits at the top and the buttons come right under the input, so the keyboard does not cover them.
// It is the top layer of the app (tests/finish-note.test.mjs): the 登録・終了 screen (QuickEntry) is a high layer with its
// own 「タスクを終了」 buttons, and under it the dialog could not be seen while its dark area still covered the bottom menu.
export default function FinishNoteDialog({ title, warning, onDone, onCancel }) {
  const [note, setNote] = useState('');
  const input = useRef(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape') { event.stopPropagation(); onCancel(); } };
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [onCancel]);
  const cleaned = cleanFinishNote(note), ready = !!cleaned;
  return <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/40 p-3 sm:items-center">
    <form role="dialog" aria-modal="true" aria-labelledby="finish-note-heading" onSubmit={event => { event.preventDefault(); if (ready) onDone(cleaned); }} className="max-h-full w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
      <h2 id="finish-note-heading" className="text-base font-bold text-gray-800">タスクを終了</h2>
      <p className="break-words rounded-lg bg-gray-50 p-2 text-sm font-bold text-gray-900">{title}</p>
      {warning && <p className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-bold text-amber-900">{warning}</p>}
      <div>
        <label htmlFor="finish-note" className="text-sm font-bold text-gray-800">終了時の状況<RequiredBadge filled={ready}/></label>
        <textarea id="finish-note" ref={input} value={note} onChange={event => setNote(event.target.value)} maxLength={FINISH_NOTE_MAX} rows={2} placeholder="例：無事に工事終わりました。" className={`mt-1 block w-full rounded-lg border-2 px-3 py-2 text-base text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 ${ready ? 'border-gray-300 bg-white' : 'border-yellow-500 bg-yellow-50'}`}/>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="min-h-12 rounded-xl border border-gray-300 bg-white px-3 text-sm font-bold text-gray-700">キャンセル</button>
        <button type="submit" disabled={!ready} className="min-h-12 rounded-xl border border-green-600 bg-green-600 px-3 text-sm font-bold text-white hover:bg-green-700 disabled:border-gray-300 disabled:bg-gray-200 disabled:text-gray-500">タスクを終了</button>
      </div>
      <p role="status" className="text-xs text-gray-600">{ready ? '「タスクを終了」を押すと終了します。' : <span className="font-bold text-gray-800">終了時の状況を入力すると、「タスクを終了」を押せます。</span>}<br/>どういう状況で終了するのかを、一言で入力してください。例：「無事に工事終わりました。」「部品が足りず作業完了していません。」</p>
    </form>
  </div>;
}
