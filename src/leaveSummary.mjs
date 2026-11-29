// 休みの集計 on the shift screen: the days of 有給・休み・冬休み・夏休み per month and their total over a year that
// runs from October to the next September.
// A shift type is judged by its name on screen (the types can be renamed and added in the app), not by its id.
// 休み is the ordinary day off (公休) together with 希望休: both are counted in the one column.
export const LEAVE_KINDS = [
  { key: 'paid', label: '有給', test: label => /有給|有休/.test(label) || label === '有' },
  { key: 'off', label: '休み', test: label => /希望|公休/.test(label) || /^(休|休み|休日)$/.test(label) },
  { key: 'winter', label: '冬休み', test: label => /冬休|冬季/.test(label) },
  { key: 'summer', label: '夏休み', test: label => /夏休|夏季/.test(label) },
];
const labelOf = (shiftId, shiftTypes) => String((Array.isArray(shiftTypes) ? shiftTypes : []).find(type => type?.id === shiftId)?.label || '').trim();
// The kind ('paid' | 'off' | 'winter' | 'summer') a shift counts as, or null (出勤, 講習, 未定 ...).
export function leaveKindOf(shiftId, shiftTypes) {
  const label = shiftId ? labelOf(shiftId, shiftTypes) : '';
  return label ? LEAVE_KINDS.find(kind => kind.test(label))?.key || null : null;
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
export const leaveKindSources = shiftTypes => Object.fromEntries(LEAVE_KINDS.map(kind => [kind.key, (Array.isArray(shiftTypes) ? shiftTypes : []).map(type => String(type?.label || '').trim()).filter(label => label && LEAVE_KINDS.find(k => k.test(label))?.key === kind.key)]));
