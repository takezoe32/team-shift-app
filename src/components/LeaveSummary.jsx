import { useEffect, useState } from 'react';
import { LEAVE_KINDS, leaveYearMonths, leaveKindSources, summarizeLeave } from '../leaveSummary.mjs';

// 休みの集計 (shift screen): the days of 有給・休み（公休と希望休）・冬休み・夏休み per month and in total, over a year from October
// to the next September. One member at a time (months down the side) or everyone (members down the side, year totals).
// users: the members of the shift table. initialYear: the year (of its October) that holds the month on screen.
const Count = ({ value, strong = false }) => <span className={value ? (strong ? 'font-bold text-gray-900' : 'font-bold text-gray-800') : 'text-gray-300'}>{value}</span>;
const cell = 'border-b border-gray-200 px-1 py-2 text-center tabular-nums';
export default function LeaveSummary({ shifts, shiftTypes, users, currentUserUid, initialYear, thisMonth, onClose }) {
  const [year, setYear] = useState(initialYear);
  const [uid, setUid] = useState(() => users.some(user => user.id === currentUserUid) ? currentUserUid : 'all');
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const months = leaveYearMonths(year);
  const summary = summarizeLeave(shifts, shiftTypes, users.map(user => user.id), year);
  const sources = leaveKindSources(shiftTypes);
  const member = users.find(user => user.id === uid);
  const head = <tr className="bg-gray-50 text-xs text-gray-600">
    <th className="border-b border-gray-200 px-2 py-2 text-left font-bold">{member ? '月' : 'メンバー'}</th>
    {LEAVE_KINDS.map(kind => <th key={kind.key} className="border-b border-gray-200 px-1 py-2 font-bold">{kind.key === 'off' ? <>休み<br/><span className="text-[10px] font-normal">（希望休含む）</span></> : kind.label}</th>)}
    <th className="border-b border-gray-200 px-1 py-2 font-bold">計</th>
  </tr>;
  const counts = (count, strong) => <>{LEAVE_KINDS.map(kind => <td key={kind.key} className={cell}><Count value={count[kind.key]} strong={strong}/></td>)}<td className={cell + ' bg-gray-50'}><Count value={count.total} strong={strong}/></td></>;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-2 sm:p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label="休みの集計" className="flex max-h-[calc(100dvh-1rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={event => event.stopPropagation()}>
      <div className="flex shrink-0 items-center justify-between border-b px-4 py-3">
        <h2 className="text-base font-bold text-gray-800">休みの集計（10月〜翌年9月）</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-gray-300 px-3 text-sm font-bold text-gray-700">閉じる</button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="前の年度" onClick={() => setYear(year - 1)} className="min-h-11 min-w-11 rounded-lg border border-gray-300 text-lg font-bold">‹</button>
          <p className="text-center text-sm font-bold text-gray-800" aria-live="polite">{year}年10月 〜 {year + 1}年9月</p>
          <button type="button" aria-label="次の年度" onClick={() => setYear(year + 1)} className="min-h-11 min-w-11 rounded-lg border border-gray-300 text-lg font-bold">›</button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="表示するメンバー">
          {[{ id: 'all', name: '全員' }, ...users].map(user => <button type="button" key={user.id} aria-pressed={uid === user.id} onClick={() => setUid(user.id)} className={`min-h-11 rounded-xl border-2 px-3 text-sm font-bold ${uid === user.id ? 'border-purple-600 bg-purple-600 text-white' : 'border-gray-200 bg-white text-gray-700'}`}>{user.id === 'all' ? user.name : user.name.split(' ')[0]}</button>)}
        </div>
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{member ? member.name + 'の月ごとの日数' : '全員の年度の合計日数'}</caption>
            <thead>{head}</thead>
            {member ? <tbody>
              {months.map(month => <tr key={month} className={month === thisMonth ? 'bg-blue-50' : ''}><th scope="row" className="whitespace-nowrap border-b border-gray-200 px-2 py-2 text-left font-bold text-gray-700">{Number(month.slice(5))}月{month === thisMonth && <span className="ml-1 text-[10px] font-bold text-blue-700">今月</span>}</th>{counts(summary[member.id].months[month])}</tr>)}
              <tr className="bg-purple-50"><th scope="row" className="whitespace-nowrap px-2 py-2 text-left font-bold text-purple-800">合計</th>{counts(summary[member.id].total, true)}</tr>
            </tbody> : <tbody>
              {users.map(user => <tr key={user.id}><th scope="row" className="whitespace-nowrap border-b border-gray-200 px-2 py-2 text-left font-bold text-gray-700">{user.name.split(' ')[0]}</th>{counts(summary[user.id].total, true)}</tr>)}
              {users.length === 0 && <tr><td colSpan={6} className="px-2 py-4 text-center text-gray-500">シフト表に表示するメンバーがいません。</td></tr>}
            </tbody>}
          </table>
        </div>
        <p className="text-xs text-gray-600">{member ? '数字は日数です。メンバーを「全員」にすると、年度の合計を全員分まとめて見られます。' : '数字は、この年度（10月〜翌年9月）の合計日数です。名前を選ぶと、月ごとの日数を見られます。'}</p>
        <div className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
          <p className="font-bold text-gray-700">数えているシフト</p>
          <ul className="mt-1 space-y-0.5">{LEAVE_KINDS.map(kind => <li key={kind.key}>{kind.label}：{sources[kind.key].length ? sources[kind.key].map(label => '「' + label + '」').join('') : <span className="font-bold text-orange-700">当てはまるシフトの種類がありません</span>}</li>)}</ul>
          <p className="mt-1">「休み」は、ふつうの休み（公休）と希望休を合わせた日数です。出勤・講習などは数えていません。どの列に数えるかは、「設定」の「シフト名称のカスタマイズ」にある「数え方」で変えられます。</p>
        </div>
      </div>
    </div>
  </div>;
}
