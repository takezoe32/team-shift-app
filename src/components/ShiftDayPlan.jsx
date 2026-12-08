import { useRef, useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { useEditGuard } from '../editGuard';
import { DAY_PLAN_MAX, cleanDayPlan, dayPlanColumns, dayPlanRowChars } from '../shiftDayPlan.mjs';

// 全体の予定 (shiftDayPlan.mjs): the row under the members' shifts, one 縦書き cell per day.
// A day's column is 48px wide: three 14px columns of text fit. The width is fixed in px because a percentage would let
// a long text widen the table's column instead of being cut.
const COLUMNS = 3, COLUMN_PX = 14;
const vertical = chars => ({ writingMode: 'vertical-rl', textOrientation: 'upright', height: `calc(${chars}em + 2px)`, maxWidth: `${COLUMNS * COLUMN_PX}px`, fontSize: '12px', lineHeight: `${COLUMN_PX}px`, whiteSpace: 'pre-wrap', lineBreak: 'anywhere', wordBreak: 'break-all', overflow: 'hidden', textAlign: 'start' });

// days: [{ day, dateStr, weekDay, holiday }] of the month shown. onOpen(day) opens the day (to edit, or to read it all).
export function ShiftDayPlanRow({ days, plans, todayStr, canEdit, onOpen }) {
  const chars = dayPlanRowChars(days.map(d => plans?.[d.dateStr] || ''));
  return <tr>
    <th scope="row" className="sticky left-0 z-10 bg-amber-50 p-2 border-r border-b border-t-2 border-gray-200 border-t-amber-300 text-left align-top shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
      <div className="font-bold text-gray-800">全体の予定</div>
      {canEdit && <div className="mt-1 text-[10px] font-normal leading-snug text-gray-500">日を押すと<br/>入力できます</div>}
    </th>
    {days.map(d => {
      const text = cleanDayPlan(plans?.[d.dateStr]);
      const cut = dayPlanColumns(text, chars) > COLUMNS;
      const openable = canEdit || !!text;
      const label = `${d.day}日（${d.weekDay}）の全体の予定：${text ? text.replace(/\n/g, ' ') : 'なし'}`;
      return <td key={d.day} title={d.holiday || undefined} className={`border-r border-b border-t-2 border-gray-100 border-t-amber-300 p-0 text-center align-top ${d.dateStr < todayStr ? 'bg-gray-200' : d.holiday ? 'bg-rose-50/60' : 'bg-amber-50/40'}`}>
        <button type="button" disabled={!openable} onClick={() => onOpen(d)} aria-label={label} className={`flex w-full flex-col items-center px-0.5 py-1 text-gray-900 ${openable ? 'cursor-pointer active:bg-amber-100' : 'cursor-default'}`}>
          {text
            ? <span style={vertical(chars)} className="inline-block font-bold">{text}</span>
            : <span style={{ height: `calc(${chars}em + 2px)`, fontSize: '12px' }} className="flex items-center justify-center text-gray-300">{canEdit ? <Plus size={14} aria-hidden="true"/> : null}</span>}
          <span className="h-3 text-[10px] leading-3 text-gray-500" aria-hidden="true">{cut ? '…' : ''}</span>
        </button>
      </td>;
    })}
  </tr>;
}

// day: one entry of days. text: the plan stored now. onSave(dateStr, text, baseText) resolves when saved, rejects with a
// message to show. Members who cannot edit get the full text only.
export function ShiftDayPlanDialog({ day, text, canEdit, onSave, onClose }) {
  const current = cleanDayPlan(text);
  const [base, setBase] = useState(current);
  const [draft, setDraft] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const cleaned = cleanDayPlan(draft);
  const count = [...cleaned.replace(/\n/g, '')].length;
  const dirty = canEdit && cleaned !== base;
  const changed = current !== base;
  const tooLong = count > DAY_PLAN_MAX;
  useEditGuard(dirty, saving);
  const close = () => { if (saving) return; if (dirty && !window.confirm('入力した内容を保存せずに閉じますか？')) return; onClose(); };
  const send = async value => {
    if (lock.current) return;
    lock.current = true; setSaving(true); setError('');
    try { await onSave(day.dateStr, value, base); onClose(); }
    catch (failure) { setError(/[ぁ-んァ-ヶ一-龠]/.test(failure?.message || '') ? failure.message : '保存できませんでした。通信を確認して、もう一度お試しください。入力内容は残っています。'); }
    finally { lock.current = false; setSaving(false); }
  };
  const remove = () => { if (window.confirm(`${day.dateStr.replace(/-/g, '/')}の全体の予定を削除しますか？`)) send(''); };
  const title = `${day.dateStr.replace(/-/g, '/')}（${day.weekDay}）`;
  return <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40 backdrop-blur-[1px] p-0 md:p-4" role="dialog" aria-modal="true" aria-label={`${title}の全体の予定`}>
    <div className="bg-white w-full md:max-w-md rounded-t-3xl md:rounded-2xl p-5 shadow-2xl space-y-3 max-h-[90vh] overflow-y-auto">
      <div className="flex justify-between items-center border-b border-gray-100 pb-3">
        <div>
          <h3 className="font-bold text-gray-800 text-base">全体の予定</h3>
          <p className="text-sm text-gray-600 mt-0.5">{title}{day.holiday && <span className="ml-2 text-red-600">{day.holiday}</span>}</p>
        </div>
        <button type="button" onClick={close} aria-label="閉じる" className="p-2 bg-gray-100 rounded-full text-gray-500 active:scale-95"><X size={18} aria-hidden="true"/></button>
      </div>
      {!canEdit ? <>
        <p className="whitespace-pre-wrap break-words rounded-xl border border-amber-200 bg-amber-50 p-3 text-base text-gray-900">{current || '予定はありません。'}</p>
        <button type="button" onClick={onClose} className="min-h-12 w-full rounded-xl border border-gray-300 text-sm font-bold text-gray-700">閉じる</button>
      </> : <>
        <label htmlFor="shift-day-plan-text" className="block text-sm font-bold text-gray-700">この日の予定（全員に共有されます）</label>
        <textarea id="shift-day-plan-text" rows={3} value={draft} disabled={saving} onChange={event => { setDraft(event.target.value); setError(''); }} placeholder="例：消防訓練" className="w-full rounded-xl border border-gray-300 p-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"/>
        <div className="flex items-start justify-between gap-3 text-xs text-gray-500">
          <span>表では縦書きの1列で表示されます（1列は12文字まで）。改行したところで次の列になります。</span>
          <span className={`shrink-0 font-bold ${tooLong ? 'text-red-600' : ''}`}>{count}／{DAY_PLAN_MAX}文字</span>
        </div>
        {tooLong && <p role="alert" className="text-sm font-bold text-red-600">{DAY_PLAN_MAX}文字以内で入力してください。</p>}
        {changed && <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 space-y-2 text-sm">
          <p className="font-bold text-orange-800">ほかの人がこの日の予定を変更しました。入力中の内容は残っています。</p>
          <p className="whitespace-pre-wrap break-words text-gray-700">最新の予定：{current || '（なし）'}</p>
          <button type="button" disabled={saving} onClick={() => { setBase(current); setDraft(current); setError(''); }} className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 font-bold">最新の内容で書き直す</button>
        </div>}
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm font-bold text-red-700">{error}</p>}
        <div className="flex gap-2 pt-1">
          {base && <button type="button" onClick={remove} disabled={saving || changed} className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl border-2 border-red-300 px-3 text-sm font-bold text-red-700 disabled:opacity-40"><Trash2 size={16} aria-hidden="true"/>削除する</button>}
          <button type="button" onClick={close} disabled={saving} className="min-h-12 flex-1 rounded-xl border border-gray-300 text-sm font-bold text-gray-700 disabled:opacity-40">取消</button>
          <button type="button" onClick={() => send(draft)} disabled={saving || !dirty || changed || tooLong} className="inline-flex min-h-12 flex-1 items-center justify-center gap-1 rounded-xl bg-purple-600 text-sm font-bold text-white disabled:opacity-40"><Save size={16} aria-hidden="true"/>{saving ? '保存中…' : '保存する'}</button>
        </div>
      </>}
    </div>
  </div>;
}
