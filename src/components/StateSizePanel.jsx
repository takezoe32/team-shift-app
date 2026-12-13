import { AlertTriangle } from 'lucide-react';
import { capacityLevel, sizeText } from '../stateSize.mjs';
import { REPORT_FOLDER_ID } from '../dailyReport.mjs';
// size: the result of stateSizes (null until the data has been read).
// The line above every screen: when the shared data is full everyone is told why saving fails; when it is getting full
// only the people who can open 設定 are told (canManage).
export function CapacityNotice({ size, canManage }) {
  if (!size) return null;
  const level = capacityLevel(size.percent);
  if (level === 'full') return <div role="alert" className="shrink-0 flex items-start gap-2 border-b-2 border-red-300 bg-red-50 px-3 py-2 text-sm font-bold text-red-800"><AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0"/><span>データの保存場所がいっぱいです（{size.percent}%）。登録や変更を保存できないことがあります。管理者に知らせてください。</span></div>;
  if (level === 'warn' && canManage) return <div role="status" className="shrink-0 flex items-start gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900"><AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0"/><span>データの保存場所が残り少なくなっています（{size.percent}%）。「その他」→「設定」の「データの容量」を見てください。</span></div>;
  return null;
}
// 設定 ▶ データの容量: how full the shared data is, and what takes the room.
export default function StateSizePanel({ size }) {
  if (!size) return null;
  const level = capacityLevel(size.percent);
  const tone = level === 'full' ? { bar: 'bg-red-600', text: 'text-red-700' } : level === 'warn' ? { bar: 'bg-amber-500', text: 'text-amber-800' } : { bar: 'bg-green-600', text: 'text-green-700' };
  return <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 mb-6">
    <div className="border-b pb-2 mb-3">
      <h3 className="font-bold text-gray-700 text-sm">データの容量</h3>
      <p className="text-[10px] text-gray-400 mt-0.5">シフト・タスク・在庫などは1つの保存場所に入っています。上限（1,024 KB）に達すると、だれも保存できなくなります。</p>
    </div>
    <div className="flex items-end justify-between gap-2">
      <div className={`text-2xl font-black ${tone.text}`}>{size.percent}%</div>
      <div className="text-xs text-gray-600">{sizeText(size.total)} ／ {sizeText(size.limit)}</div>
    </div>
    <div className="mt-1 h-3 rounded-full bg-gray-200 overflow-hidden" role="img" aria-label={`使用量 ${size.percent}%`}><div className={`h-full ${tone.bar}`} style={{ width: Math.min(100, size.percent) + '%' }}/></div>
    {level !== 'ok' && <p className={`mt-2 text-xs font-bold ${tone.text}`}>{level === 'full' ? 'いっぱいです。保存できない状態、またはその直前です。' : '残りが少なくなっています。早めに整理が必要です。'}</p>}
    <ul className="mt-3 space-y-1.5">{size.parts.filter(part => part.bytes >= 1024).map(part => <li key={part.key} className="text-xs text-gray-700">
      <div className="flex items-center justify-between gap-2"><span className="min-w-0 truncate font-bold">{part.label}</span><span className="shrink-0 text-gray-600">{sizeText(part.bytes)}（{Math.round(part.bytes / size.limit * 1000) / 10}%）</span></div>
      <div className="mt-0.5 h-1.5 rounded-full bg-gray-100 overflow-hidden"><div className="h-full bg-blue-500" style={{ width: Math.min(100, part.bytes / size.limit * 100) + '%' }}/></div>
    </li>)}</ul>
    <p className="mt-2 text-[10px] text-gray-400">1 KB 未満のものは省いています。数字は目安です。調査ログは新しい100件、シフト変更ログは月ごとに新しい30件（2か月前の月まで）だけを残し、古いものは自動で整理します。</p>
    <p className="mt-2 text-[11px] text-gray-600">個人タスク・パートナータスク・在庫変動履歴は、毎晩0時すぎにGoogleドライブにも写しを保存しています（月ごとに1ファイル。個人メモは入りません）。場所は、<a href={`https://drive.google.com/drive/folders/${REPORT_FOLDER_ID}`} target="_blank" rel="noopener noreferrer" className="text-blue-800 underline">日報の保存先</a>の中の「アプリのデータの写し」フォルダです。</p>
  </div>;
}
