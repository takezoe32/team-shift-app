import { useState } from 'react';
import { RequiredBadge } from './RequiredField';
import { requiredBox } from '../requiredFields.mjs';
import AssigneeSelectAll from './AssigneeSelectAll';
import { assigneeSummary } from '../assigneeSummary.mjs';
// 担当者 for the short entry form: one line with the chosen names and a 「変更」 button that opens the list.
// The list stays open while nobody is chosen (at least one person is required).
export default function AssigneeFold({ users = [], roles = {}, value, onChange, selfId, disabled = false }) {
  const [open, setOpen] = useState(() => !value.length);
  const shown = open || !value.length;
  return <fieldset disabled={disabled} className={'rounded-xl border p-3 ' + requiredBox(value.length > 0)}>
    <legend className="px-1 font-bold">担当者<RequiredBadge filled={value.length > 0}/></legend>
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 break-words font-bold">{assigneeSummary(value, users, selfId) || '担当する人を選んでください'}</p>
      {value.length > 0 && <button type="button" aria-expanded={shown} onClick={() => setOpen(!open)} className="shrink-0 min-h-11 rounded-lg border border-gray-300 bg-white px-4 font-bold">{open ? '閉じる' : '変更'}</button>}
    </div>
    {shown && <div className="mt-3 space-y-2"><p className="text-sm text-gray-600">担当する人の名前をすべて選んでください（複数選べます）。</p><AssigneeSelectAll users={users} roles={roles} value={value} onChange={onChange} disabled={disabled}/><div className="flex flex-wrap gap-2">{users.map(user => <label key={user.id} className={`flex items-center gap-2 min-h-12 rounded-xl border-2 px-3 py-2 ${value.includes(user.id) ? 'bg-blue-50 border-blue-500 text-blue-800' : 'bg-white border-gray-200'}`}><input type="checkbox" checked={value.includes(user.id)} onChange={e => onChange(e.target.checked ? [...value, user.id] : value.filter(id => id !== user.id))}/><span>{user.name}</span></label>)}</div></div>}
  </fieldset>;
}
