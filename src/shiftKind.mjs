// How a shift type is counted (設定 → シフト名称のカスタマイズ → 数え方):
//   'work'  : a work day. The member is one of the 出勤者 on the calendar's day view and in the daily report.
//   'paid' | 'off' | 'winter' | 'summer' : a column of 休みの集計 (有給・休み・冬休み・夏休み). 休み holds 公休 and 希望休.
//   'none'  : neither (未定, 欠勤 ...).
// The choice is saved on the shift type as `kind`. A type without one (made before the choice existed, or by the
// shift import) is judged by its name, so what was counted before stays counted the same way.
export const SHIFT_KINDS = [
  { key: 'work', label: '出勤', note: '出勤者に入れる' },
  { key: 'paid', label: '有給', note: '休みの集計' },
  { key: 'off', label: '休み', note: '休みの集計' },
  { key: 'winter', label: '冬休み', note: '休みの集計' },
  { key: 'summer', label: '夏休み', note: '休みの集計' },
  { key: 'none', label: 'どれにも数えない', note: '' },
];
const KEYS = new Set(SHIFT_KINDS.map(kind => kind.key));
const LEAVE_BY_NAME = [
  ['paid', label => /有給|有休/.test(label) || label === '有'],
  ['off', label => /希望|公休/.test(label) || /^(休|休み|休日)$/.test(label)],
  ['winter', label => /冬休|冬季/.test(label)],
  ['summer', label => /夏休|夏季/.test(label)],
];
// The first leave types (by id) stay out of the 出勤者 whatever they were renamed to; 講習 and 研修 are work days.
const LEAVE_IDS = new Set(['off', 'summer', 'paid', 'winter']);
export function shiftKindOf(type) {
  if (!type || typeof type !== 'object') return 'none';
  if (KEYS.has(type.kind)) return type.kind;
  if (type.id === 'none') return 'none';
  const label = String(type.label || '').trim();
  const leave = LEAVE_BY_NAME.find(([, test]) => test(label));
  if (leave) return leave[0];
  return LEAVE_IDS.has(type.id) || /休|有給|有休|欠勤|未定|^[/／]$/.test(label) ? 'none' : 'work';
}
// shiftId: what a day of the shift table holds. A type that was deleted is not counted; 'work' is the first 出勤 type.
export function shiftKindById(shiftId, shiftTypes) {
  const type = shiftId ? (Array.isArray(shiftTypes) ? shiftTypes : []).find(item => item?.id === shiftId) : null;
  return type ? shiftKindOf(type) : shiftId === 'work' ? 'work' : 'none';
}
export const isWorkShift = (shiftId, shiftTypes) => shiftKindById(shiftId, shiftTypes) === 'work';
// Renaming a type keeps how it is counted: the kind it had under the old name is saved with the new name.
export const withShiftLabel = (type, label) => ({ ...type, label, kind: shiftKindOf(type) });
