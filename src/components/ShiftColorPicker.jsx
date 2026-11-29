import { SHIFT_COLOR_GROUPS } from '../shiftColors.mjs';
// The colour choice for a shift name: うすい色 and 強い色, each swatch showing its own letter colour.
export default function ShiftColorPicker({ value, onChange, disabled = false }) {
  return <div className="space-y-2">
    {SHIFT_COLOR_GROUPS.map(group => <div key={group.name}>
      <p className="mb-1 text-xs font-bold text-gray-600">{group.name}</p>
      <div className="flex flex-wrap gap-2">
        {group.colors.map(([name, color]) => <button type="button" key={color} disabled={disabled} aria-label={name} aria-pressed={value === color} title={name} onClick={() => onChange(color)} className={`h-10 w-10 rounded-full border-2 text-xs font-bold ${color} ${value === color ? 'ring-2 ring-blue-600 ring-offset-2' : ''}`}>あ</button>)}
      </div>
    </div>)}
  </div>;
}
