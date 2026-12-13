// シフト変更ログ (shared_state.shiftLogs = { 'YYYY_MM': [entry] }, the month being the month of the shift) was never removed
// and had become the second largest part of the shared document (139 KB on 2026-12-13). The user: 「シフト変更の記録はもっと
// 少なくていいです。」 So only the newest SHIFT_LOG_KEEP entries of a month are kept, and only for this month, the two months
// before it and the months to come. A month is cut when it passes SHIFT_LOG_TRIM_AT, so the list is not rewritten on
// every change. The numbers are the developer's choice; the daily backups keep what is removed for 30 days.
export const SHIFT_LOG_KEEP = 30;
export const SHIFT_LOG_TRIM_AT = 40;
const MONTHS_BEFORE = 2;
const isMonthKey = key => /^\d{4}_\d{2}$/.test(key);
// today: 'YYYY-MM-DD'. The oldest month whose log is kept, as a key ('2026_10'); '' without a valid day.
export function shiftLogOldestMonth(today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || '')) return '';
  const months = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 - MONTHS_BEFORE;
  return Math.floor(months / 12) + '_' + String(months % 12 + 1).padStart(2, '0');
}
export function needsShiftLogTrim(shiftLogs, today) {
  if (!shiftLogs || typeof shiftLogs !== 'object') return false;
  const oldest = shiftLogOldestMonth(today);
  return Object.entries(shiftLogs).some(([key, entries]) => (!!oldest && isMonthKey(key) && key < oldest) || (Array.isArray(entries) && entries.length > SHIFT_LOG_TRIM_AT));
}
// The log after the work (a new object; `shiftLogs` is not changed). Each kept month: its newest `keep` entries by their
// time, oldest first.
export function trimShiftLogs(shiftLogs, today, keep = SHIFT_LOG_KEEP) {
  if (!shiftLogs || typeof shiftLogs !== 'object') return {};
  const oldest = shiftLogOldestMonth(today);
  const result = {};
  for (const [key, entries] of Object.entries(shiftLogs)) {
    if (oldest && isMonthKey(key) && key < oldest) continue;
    if (!Array.isArray(entries) || entries.length <= keep) { result[key] = entries; continue; }
    result[key] = entries.filter(entry => entry && typeof entry === 'object').map((entry, index) => ({ entry, index }))
      .sort((a, b) => String(a.entry.timestamp || '').localeCompare(String(b.entry.timestamp || '')) || a.index - b.index)
      .slice(-keep).map(item => item.entry);
  }
  return result;
}
