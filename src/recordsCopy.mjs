// The nightly copy of 個人タスク・パートナータスク・在庫変動履歴 to Google Drive, as a spreadsheet people can read
// (the user, 2026-12-13: 「別の所にバックアップを保存することはできますか？たとえば、Googleドライブの中などに」 →
// 「コピーだけ保存」: a copy only, nothing is removed from the app). This file makes the rows; api/_lib/records-copy.js
// writes them. 個人メモ (visibility 'private') are only for their owner, so they are left out.
import { taskRepeatText } from './taskCard.mjs';
import { partnerAssigneeIds } from './partnerAssignees.mjs';
import { getTaskImages } from './taskImages.mjs';
import { taskCreatorName } from './taskCreator.mjs';

// A cell of a Google spreadsheet holds at most 50,000 characters.
export const COPY_CELL_LIMIT = 40000;
const CUT_NOTE = '…（長いため途中まで。全文は右端の元データ）';
const RAW_HEADER = '元データ（復元用）';
export const recordsCopyName = month => month + ' アプリのデータの写し';

// Where to cut so that a character made of two code units (an emoji) is not split.
const cutAt = (s, end) => end < s.length && end > 0 && s.charCodeAt(end - 1) >= 0xd800 && s.charCodeAt(end - 1) <= 0xdbff ? end - 1 : end;
const text = value => {
  const s = value === null || value === undefined ? '' : String(value);
  return s.length > COPY_CELL_LIMIT ? s.slice(0, cutAt(s, COPY_CELL_LIMIT - CUT_NOTE.length)) + CUT_NOTE : s;
};
const number = value => Number.isFinite(Number(value)) && value !== '' && value !== null && value !== undefined ? Number(value) : '';
// Japanese time as 2026/12/14 00:00:00 (Japan has no summer time, so nine hours are simply added; this is much
// faster than formatting each of thousands of times with Intl). A value that is not a time is shown as it is.
const when = value => {
  if (value === null || value === undefined || value === '') return '';
  const ms = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) && Math.abs(ms) < 8e15 ? new Date(ms + 32400000).toISOString().slice(0, 19).replace('T', ' ').replaceAll('-', '/') : text(value);
};
// The whole record as JSON, cut into as many cells as it needs: joining them gives the record back.
const raw = record => {
  const json = JSON.stringify(record), cells = [];
  for (let start = 0; start < json.length;) { const end = cutAt(json, Math.min(json.length, start + COPY_CELL_LIMIT)); cells.push(json.slice(start, end)); start = end; }
  return cells.length ? cells : [''];
};

function common(task, users) {
  const name = (uid, fallback) => users[uid]?.name || String(fallback || '').trim() || '';
  const updates = (Array.isArray(task.updates) ? task.updates : []).filter(update => update && update.kind !== 'initial');
  return {
    name,
    subject: text(task.subject || ''),
    body: text(task.text || task.content || ''),
    state: task.completed ? '終了' : '未終了',
    completedAt: task.completed ? when(task.completedAt) : '',
    completedBy: task.completed ? name(task.completedByUid, task.completedByName) : '',
    completionNote: text(task.completionNote || ''),
    period: !taskRepeatText(task) && task.periodStartDate && task.periodEndDate ? task.periodStartDate + '〜' + task.periodEndDate : '',
    repeat: taskRepeatText(task) ? taskRepeatText(task) + '（' + task.periodStartDate + 'から' + (task.periodEndDate ? task.periodEndDate + 'まで' : '') + '）' : '',
    updates: text(updates.map(update => [when(update.createdAt), name(update.authorUid, update.authorName)].filter(Boolean).join(' ') + '：' + String(update.text || '').trim()).join('\n')),
    dailyWork: text(Object.entries(task.dailyWork || {}).sort(([a], [b]) => a.localeCompare(b)).map(([day, record]) => day + ' ' + name(record?.actorUid, record?.actorName) + '：' + String(record?.note || '').trim()).join('\n')),
    files: [...getTaskImages(task), ...(Array.isArray(task.updates) ? task.updates : []).flatMap(getTaskImages)].length || '',
    createdAt: when(task.createdAt)
  };
}

function memberRows(source, users) {
  const rows = [];
  for (const [date, day] of Object.entries(source.teamData?.tasks || {})) for (const [ownerUid, tasks] of Object.entries(day || {})) for (const task of Array.isArray(tasks) ? tasks : []) {
    if (!task || task.visibility === 'private') continue;
    const c = common(task, users), ids = Array.isArray(task.assigneeIds) && task.assigneeIds.length ? task.assigneeIds : [ownerUid];
    rows.push({ sort: date + ' ' + String(task.createdAt || ''), cells: [date, text([...new Set(ids)].map(id => c.name(id, id)).join('・')), c.subject, c.body, c.state, c.completedAt, c.completedBy, c.completionNote, c.period, c.repeat,
      task.important ? '重要' : '', text(task.endTime || ''), text(task.productName || ''), task.productName ? number(task.inventoryQuantity || 1) : '', c.updates, c.dailyWork, c.files, text(taskCreatorName(task, users, ownerUid)), c.createdAt, text(task.id || ''),
      ...raw({ date, ownerUid, ...task })] });
  }
  return [['日付', '担当者', '件名', '内容', '状態', '終了日時', '終了した人', '終了時の状況', '期間', '繰り返し', '重要', '時刻', '使用した商品', '数量', '追記', '作業終了の記録', '写真・ファイルの数', '作成者', '登録日時', 'ID', RAW_HEADER], ...newestFirst(rows)];
}

function partnerRows(source, users) {
  const rows = (Array.isArray(source.partnerItems) ? source.partnerItems : []).filter(Boolean).map(task => {
    const c = common(task, users);
    return { sort: String(task.date || '') + ' ' + String(task.createdAt || ''), cells: [text(task.date || ''), text(task.endTime || ''), text(task.partnerName || ''), text(partnerAssigneeIds(task).map(id => c.name(id, id)).join('・')), c.subject, c.body, c.state, c.completedAt, c.completedBy, c.completionNote,
      c.period, c.repeat, c.updates, c.dailyWork, c.files, text(taskCreatorName(task, users)), c.createdAt, text(task.id || ''), ...raw(task)] };
  });
  return [['日付', '時刻', 'パートナー', '担当者', '件名', '内容', '状態', '終了日時', '終了した人', '終了時の状況', '期間', '繰り返し', '追記', '作業終了の記録', '写真・ファイルの数', '作成者', '登録日時', 'ID', RAW_HEADER], ...newestFirst(rows)];
}

function stockRows(source, users) {
  const rows = (Array.isArray(source.inventoryMovements) ? source.inventoryMovements : []).filter(Boolean).map(move => ({ sort: String(move.timestamp || ''), cells: [when(move.timestamp), text(move.typeLabel || move.type || ''), text(move.productName || ''), number(move.delta), number(move.stockBefore), number(move.stockAfter),
    text(move.reason || ''), text(users[move.actorUid]?.name || move.actorName || ''), text(move.id || ''), ...raw(move)] }));
  return [['日時', '種類', '商品', '増減', '変更前', '変更後', '理由', '操作した人', 'ID', RAW_HEADER], ...newestFirst(rows)];
}

// Newest first; records of the same moment keep the order they are stored in.
const newestFirst = rows => rows.map((row, index) => ({ ...row, index })).sort((a, b) => b.sort.localeCompare(a.sort) || a.index - b.index).map(row => row.cells);

// source: the shared state as the server reads it. Returns [{ title, rows }]; every cell is a string or a number.
export function recordsCopySheets(source, { savedAt = Date.now() } = {}) {
  const state = source || {}, users = state.users || {};
  const member = memberRows(state, users), partner = partnerRows(state, users), stock = stockRows(state, users);
  const about = [
    ['管理課アプリのデータの写し'],
    ['保存した日時', when(savedAt)],
    ['個人タスク', member.length - 1, '件'],
    ['パートナータスク', partner.length - 1, '件'],
    ['在庫変動履歴', stock.length - 1, '件'],
    [''],
    ['このファイルは、アプリが毎晩0時すぎに、そのときの内容で書き直します。'],
    ['ここに書き込んだものは、次の夜に消えます。書き込みたいときは、ファイルをコピーして使ってください。'],
    ['月が変わると新しいファイルになり、前の月のファイルは月末の内容のまま残ります。'],
    ['個人メモは、本人しか見られないものなので入れていません。'],
    ['各シートの右端の「元データ（復元用）」は、アプリが持っている内容そのものです。長いときは右のセルに続きます。']
  ];
  return [{ title: 'この写しについて', rows: about }, { title: '個人タスク', rows: member }, { title: 'パートナータスク', rows: partner }, { title: '在庫変動履歴', rows: stock }];
}
