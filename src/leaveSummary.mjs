// 休みの集計 on the shift screen: the days of 有給・休み・冬休み・夏休み per month and their total over a year that
// runs from October to the next September.
// Which column a shift type is counted in is the 数え方 chosen in the settings, or its name when none was chosen
// (shiftKind.mjs). 休み is the ordinary day off (公休) together with 希望休: both are counted in the one column.
import { SHIFT_KINDS, shiftKindById, shiftKindOf } from './shiftKind.mjs';
const LEAVE_KEYS = ['paid', 'off', 'winter', 'summer'];
export const LEAVE_KINDS = LEAVE_KEYS.map(key => ({ key, label: SHIFT_KINDS.find(kind => kind.key === key).label }));
// The kind ('paid' | 'off' | 'winter' | 'summer') a shift counts as, or null (出勤, 講習, 未定 ...).
export function leaveKindOf(shiftId, shiftTypes) {
  const kind = shiftKindById(shiftId, shiftTypes);
  return LEAVE_KEYS.includes(kind) ? kind : null;
}
// The year a day belongs to, named by the year of its October: 2026-10-01 .. 2027-09-30 -> 2026.
export const leaveYearOf = day => Number(String(day).slice(0, 4)) - (Number(String(day).slice(5, 7)) >= 10 ? 0 : 1);
export const leaveYearMonths = startYear => Array.from({ length: 12 }, (_, index) => { const month = (9 + index) % 12 + 1; return `${startYear + (month >= 10 ? 0 : 1)}-${String(month).padStart(2, '0')}`; });
const emptyCount = () => ({ paid: 0, off: 0, winter: 0, summer: 0, total: 0 });
// shifts: { 'YYYY-MM-DD': { [uid]: shiftId } }. Returns { [uid]: { months: { 'YYYY-MM': counts }, total: counts } } for every
// given member, with zeros where there is nothing.
export function summarizeLeave(shifts, shiftTypes, userIds, startYear) {
  const months = leaveYearMonths(startYear);
  const result = Object.fromEntries((userIds || []).map(uid => [uid, { months: Object.fromEntries(months.map(month => [month, emptyCount()])), total: emptyCount() }]));
  for (const [day, byUser] of Object.entries(shifts || {})) {
    const month = day.slice(0, 7);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !months.includes(month)) continue;
    for (const [uid, shiftId] of Object.entries(byUser || {})) {
      const kind = result[uid] && leaveKindOf(shiftId, shiftTypes);
      if (!kind) continue;
      result[uid].months[month][kind]++; result[uid].months[month].total++;
      result[uid].total[kind]++; result[uid].total.total++;
    }
  }
  return result;
}
// The shift names counted for each kind, to say on screen what is being counted.
export const leaveKindSources = shiftTypes => Object.fromEntries(LEAVE_KINDS.map(kind => [kind.key, (Array.isArray(shiftTypes) ? shiftTypes : []).filter(type => shiftKindOf(type) === kind.key).map(type => String(type?.label || '').trim()).filter(Boolean)]));
