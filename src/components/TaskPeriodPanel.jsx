import { useEffect, useRef, useState } from 'react';
import DateInput from './DateInput';
import { useEditGuard, confirmEditDiscard } from '../editGuard';
import { japanToday, japanDateTime } from '../japanTime.mjs';
import TaskRepeatFields from './TaskRepeatFields';
import { isPeriodTask, isRecurringTask, normalizeRepeat, repeatLabel, taskOnDay } from '../periodTask.mjs';
// revealDaily: the card was opened with its 「本日の作業終了」 button, so that part is scrolled into view.
export default function TaskPeriodPanel({ item, startDate, onChange, canEdit = false, canWork = false, revealDaily = false }) {
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [repeat, setRepeat] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [fixed, setFixed] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const dailyButton = useRef(null);
  useEffect(() => { if (revealDaily) dailyButton.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [revealDaily]);
  useEditGuard(editing || clearing || !!note || busy, busy);
  const period = isPeriodTask(item), recurring = isRecurringTask(item), today = japanToday(), record = item.dailyWork?.[today];
  const save = async operation => {
    if (!onChange || lock.current) return;
    if (operation.action === 'clear' && !window.confirm(`期間を解除して、${operation.date.replaceAll('-', '/')} の1日だけのタスクにしますか？
これまでの作業終了の記録と申し送りは残ります。`)) return;
    if (operation.action === 'daily' && !window.confirm('本日の作業を終了し、申し送りと日報用の記録を保存しますか？\n期間全体のタスクは継続します。')) return;
    lock.current = true; setBusy(true); setMessage('');
    try { await onChange(operation.action === 'clear' ? { periodOperation: operation, targetDate: operation.date } : { periodOperation: operation }); setEditing(false); setClearing(false); setNote(''); setMessage(operation.action === 'clear' ? '期間を解除しました。' : operation.action === 'daily' ? '本日の作業終了を記録しました。日報の作成・更新時に反映されます。' : operation.repeat ? '繰り返しを設定しました。' : '作業期間を設定しました。'); }
    catch (error) { setMessage(error.message || '保存できませんでした。'); }
    finally { lock.current = false; setBusy(false); }
  };
  if (!period && !canEdit) return null;
  return <section className="my-3 space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-3" onClick={event => event.stopPropagation()}>
    <div className="text-sm font-bold">{recurring ? `繰り返し：${repeatLabel(item.repeat)}（${item.periodStartDate.replaceAll('-', '/')}から${item.periodEndDate ? item.periodEndDate.replaceAll('-', '/') + 'まで' : ''}）` : period ? `作業期間：${item.periodStartDate.replaceAll('-', '/')} 〜 ${item.periodEndDate.replaceAll('-', '/')}` : '複数日・繰り返しの作業'}</div>
    {canEdit && !item.completed && !editing && !clearing && <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => { setStart(item.periodStartDate || startDate); setEnd(item.periodEndDate || (recurring ? '' : startDate)); setRepeat(normalizeRepeat(item.repeat)); setEditing(true); }} className="min-h-11 rounded-lg border bg-white px-3 text-sm font-bold">{period ? '期間・繰り返しを変更' : '期間・繰り返しを設定'}</button>{period && !recurring && <button type="button" disabled={busy} onClick={() => { setFixed(item.periodStartDate <= today && today <= item.periodEndDate ? today : item.periodStartDate); setClearing(true); }} className="min-h-11 rounded-lg border bg-white px-3 text-sm font-bold">日程が確定（期間を解除）</button>}</div>}
    {clearing && <div className="space-y-2"><label className="block text-sm font-bold">確定した日<DateInput required aria-label="確定した日" value={fixed} disabled={busy} onChange={e => setFixed(e.target.value)} className="block min-h-11 w-full mt-1 rounded-lg border bg-white p-2"/></label><p className="text-xs text-gray-600">期間を解除し、この日だけのタスクにします。これまでの作業終了の記録と申し送りは残ります。</p><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => { if (confirmEditDiscard(true,busy)) setClearing(false); }} className="min-h-11 rounded-lg border bg-white px-3">キャンセル</button><button type="button" disabled={busy || !fixed} onClick={() => void save({ action:'clear', date:fixed })} className="min-h-11 rounded-lg bg-blue-600 px-3 font-bold text-white disabled:opacity-50">{busy ? '保存中…' : 'この日に確定する'}</button></div></div>}
    {editing && <div className="space-y-2"><label className="block text-sm font-bold">開始日<DateInput required value={start} disabled={busy} onChange={e => setStart(e.target.value)} className="block min-h-11 w-full rounded-lg border bg-white p-2"/></label><TaskRepeatFields repeat={repeat} onRepeat={setRepeat} periodEnd={end} onPeriodEnd={setEnd} min={start} disabled={busy} inputClassName="block min-h-11 w-full mt-1 rounded-lg border bg-white p-2"/><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => { if (confirmEditDiscard(true,busy)) setEditing(false); }} className="min-h-11 rounded-lg border bg-white px-3">キャンセル</button><button type="button" disabled={busy || !start || (repeat ? !normalizeRepeat(repeat) : !end)} onClick={() => void save(repeat ? { action:'set', startDate:start, repeat:normalizeRepeat(repeat), endDate:end } : { action:'set', startDate:start, endDate:end })} className="min-h-11 rounded-lg bg-blue-600 px-3 font-bold text-white disabled:opacity-50">保存</button></div></div>}
    {period && !item.completed && <>{record ? <p className="text-sm font-bold text-green-700">本日の作業終了済み：{record.actorName}（{japanDateTime(record.completedAt)}）</p> : canWork && taskOnDay(item, startDate, today) ? <><label className="block text-sm font-bold">本日の申し送り（任意）<textarea value={note} disabled={busy} onChange={e => setNote(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border bg-white p-2 text-base" placeholder="本日の作業内容、明日の引き継ぎなど"/></label><button ref={dailyButton} type="button" disabled={busy} onClick={() => void save({ action:'daily', note })} className="min-h-12 w-full rounded-xl bg-green-600 px-3 font-bold text-white">{busy ? '保存中…' : '本日の作業終了'}</button></> : <p className="text-xs text-gray-600">{recurring ? '本日の作業終了は、繰り返しの対象日の当日に登録できます。' : '本日の作業終了は、作業期間内の当日に登録できます。'}</p>}<p className="text-xs text-gray-600">{recurring ? '各回の作業終了を記録してもタスクは継続します。繰り返しをやめるときは「繰り返しを終了」を押してください。' : '毎日の作業終了を記録してもタスクは継続します。すべて完了したら「期間全体を終了」を押してください。'}</p></>}
    {Object.entries(item.dailyWork || {}).sort(([a],[b])=>b.localeCompare(a)).map(([day,work])=><div key={day} className="rounded-lg bg-white p-2 text-xs"><div className="font-bold">{day.replaceAll('-','/')} 作業終了 ・ {work.actorName}</div>{work.note && <p className="mt-1 whitespace-pre-wrap">{work.note}</p>}</div>)}
    {message && <p role="status" className="text-sm text-blue-800">{message}</p>}
  </section>;
}
