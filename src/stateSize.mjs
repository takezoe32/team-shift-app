// How full the shared document (app_data/shared_state) is. Firestore refuses a document over 1 MiB: every save then
// fails for everyone, so the app measures it and warns before that. The count follows Firestore's storage rules:
// a string is its UTF-8 bytes + 1, a number or a timestamp 8, true/false/null 1, a list the sum of its items, a map
// the sum of each field name (as a string) and value.
export const STATE_LIMIT_BYTES = 1048576;
// Counted without building a copy: the document is measured on every update, and it holds thousands of strings.
function utf8Length(text) {
  let bytes = 0;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code < 0x80) bytes += 1; else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) { bytes += 4; index++; } else bytes += 3;
  }
  return bytes;
}
const textBytes = text => utf8Length(text) + 1;
export function valueBytes(value) {
  if (value === undefined || typeof value === 'function') return 0;
  if (value === null || typeof value === 'boolean') return 1;
  if (typeof value === 'number') return 8;
  if (typeof value === 'string') return textBytes(value);
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + valueBytes(item), 0);
  if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') return 8;
    return Object.entries(value).reduce((sum, [name, item]) => item === undefined ? sum : sum + textBytes(name) + valueBytes(item), 0);
  }
  return 0;
}
const LABELS = {
  'teamData.tasks': '個人タスク', 'teamData.shifts': 'シフト', partnerItems: 'パートナータスク', inventoryItems: '在庫の商品',
  inventoryMovements: '在庫変動履歴', debugLogs: '調査ログ', shiftLogs: 'シフト変更の記録', users: 'メンバー', shiftDayPlans: '全体の予定',
  calendarNote: '連絡メモ', meterSaves: '検針の保存完了の記録', partnerNames: 'パートナー名', shiftTypes: 'シフトの種類',
  roles: '権限', roleNames: '権限の名前', userOrder: 'メンバーの並び順', lineLinkedMembers: 'LINE連携の記録'
};
// The name of the document (two path parts + 16) and the 32 bytes every document costs.
const DOCUMENT_BYTES = textBytes('app_data') + textBytes('shared_state') + 16 + 32;
// data: the document as the app reads it. Returns { total, limit, percent (one decimal), overhead, parts } with
// parts = [{ key, label, bytes }], largest first. 個人タスク and シフト (both inside teamData) are listed apart.
export function stateSizes(data) {
  if (!data || typeof data !== 'object') return { total: 0, limit: STATE_LIMIT_BYTES, percent: 0, overhead: 0, parts: [] };
  const parts = [];
  let overhead = DOCUMENT_BYTES;
  const add = (key, name, value) => parts.push({ key, label: LABELS[key] || `その他（${key}）`, bytes: textBytes(name) + valueBytes(value) });
  for (const [name, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (name === 'teamData' && value && typeof value === 'object' && !Array.isArray(value)) {
      overhead += textBytes(name);
      for (const [child, childValue] of Object.entries(value)) if (childValue !== undefined) add('teamData.' + child, child, childValue);
    } else add(name, name, value);
  }
  parts.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key));
  const total = parts.reduce((sum, part) => sum + part.bytes, 0) + overhead;
  return { total, limit: STATE_LIMIT_BYTES, percent: Math.round(total / STATE_LIMIT_BYTES * 1000) / 10, overhead, parts };
}
// 'full': saves are failing or about to; 'warn': the administrator should look; 'ok'.
export const capacityLevel = percent => percent >= 98 ? 'full' : percent >= 85 ? 'warn' : 'ok';
// 10240 -> '10 KB'; under 10 KB with one decimal.
export function sizeText(bytes) {
  const kb = (Number(bytes) || 0) / 1024;
  return (kb > 0 && kb < 10 ? String(Math.round(kb * 10) / 10) : Math.round(kb).toLocaleString('en-US')) + ' KB';
}
