// 調査ログ (shared_state.debugLogs) is written for investigating trouble and was never removed, so it kept growing inside
// the one shared document until that document reached Firestore's 1 MiB limit and no one could save anything.
// The app now keeps only the newest entries: when the list passes DEBUG_LOG_TRIM_AT it is cut back to DEBUG_LOG_KEEP
// (the settings screen shows the newest 50; the daily backups keep the older ones for 30 days).
export const DEBUG_LOG_KEEP = 100;
export const DEBUG_LOG_TRIM_AT = 150;
const MAX_TEXT = 500;
const compact = value => typeof value === 'string' ? (value.length > MAX_TEXT ? value.slice(0, MAX_TEXT) + '…' : value)
  : Array.isArray(value) ? value.map(compact)
  : value && typeof value === 'object' && typeof value.toMillis !== 'function' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, compact(item)]))
  : value;
// An entry with its long texts (an error's stack above all) cut to 500 characters.
export const compactDebugLog = entry => entry && typeof entry === 'object' ? { ...entry, details: compact(entry.details) } : entry;
export const needsDebugLogTrim = logs => Array.isArray(logs) && logs.length > DEBUG_LOG_TRIM_AT;
// The newest `keep` entries by their time, in the order oldest to newest, each shortened. Does not change `logs`.
export function trimDebugLogs(logs, keep = DEBUG_LOG_KEEP) {
  const entries = (Array.isArray(logs) ? logs : []).filter(entry => entry && typeof entry === 'object');
  return entries.map((entry, index) => ({ entry, index }))
    .sort((a, b) => String(a.entry.timestamp || '').localeCompare(String(b.entry.timestamp || '')) || a.index - b.index)
    .slice(-keep).map(item => compactDebugLog(item.entry));
}
