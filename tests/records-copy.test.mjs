import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordsCopySheets, recordsCopyName, COPY_CELL_LIMIT } from '../src/recordsCopy.mjs';

const users = { u1: { name: '山田 太郎' }, u2: { name: '佐藤 花子' } };
const source = {
  users,
  teamData: { tasks: {
    '2026-12-01': { u1: [
      { id: 't1', subject: '電球交換', text: '3階の廊下', completed: true, completedAt: '2026-12-02T01:00:00.000Z', completedByUid: 'u2', completionNote: '交換済み', assigneeIds: ['u1', 'u2'], visibility: 'public', important: true, createdAt: '2026-11-30T23:00:00.000Z', productName: 'LED電球', inventoryQuantity: 2, updates: [{ text: '3階の廊下', kind: 'initial', createdAt: '2026-11-30T23:00:00.000Z', authorUid: 'u1', authorName: '山田 太郎' }, { text: '部品待ち', createdAt: '2026-12-01T03:00:00.000Z', authorName: '佐藤 花子' }] },
      { id: 'memo', text: '自分だけのメモ', visibility: 'private', createdAt: '2026-12-01T00:00:00.000Z' }
    ] },
    '2026-12-10': { u2: [
      { id: 't2', subject: '点検', text: '点検', completed: false, periodStartDate: '2026-12-10', periodEndDate: '2026-12-20', visibility: 'public', createdAt: '2026-12-09T00:00:00.000Z', dailyWork: { '2026-12-11': { note: '半分終了', actorName: '佐藤 花子' } } },
      { id: 't3', subject: '毎週の掃除', text: '毎週の掃除', completed: false, periodStartDate: '2026-12-10', repeat: { type: 'weekly', weekdays: [4] }, visibility: 'public' }
    ] }
  } },
  partnerItems: [
    { id: 'p1', partnerName: '○○設備', subject: '空調点検', text: '年次点検', date: '2026-12-05', endTime: '13:00', assigneeUid: 'u1', completed: true, completedAt: '2026-12-05T05:00:00.000Z', completedByName: '山田 太郎', completionNote: '異常なし' },
    { id: 'p2', partnerName: '△△電気', subject: '見積', date: '2026-12-08', assigneeIds: ['u1', 'u2'], completed: false, createdByUid: 'u2', createdByName: '佐藤 花子' }
  ],
  inventoryMovements: [
    { id: 'm1', timestamp: '2026-12-01T00:00:00.000Z', typeLabel: '入庫', productName: 'LED電球', delta: 10, stockBefore: 0, stockAfter: 10, reason: '在庫管理画面から入出庫', actorName: '山田 太郎' },
    { id: 'm2', timestamp: '2026-12-02T00:00:00.000Z', typeLabel: 'タスク編集時の使用', productName: 'LED電球', delta: -2, stockBefore: 10, stockAfter: 8, reason: 'タスク：電球交換', actorName: '佐藤 花子' }
  ]
};
const sheet = (sheets, title) => sheets.find(s => s.title === title);
const column = (s, name) => s.rows[0].indexOf(name);
const cell = (s, row, name) => s.rows[row][column(s, name)];

test('the copy has an about sheet and one sheet each for member tasks, partner tasks and stock movements', () => {
  const sheets = recordsCopySheets(source, { savedAt: Date.parse('2026-12-13T15:00:00Z') });
  assert.deepEqual(sheets.map(s => s.title), ['この写しについて', '個人タスク', 'パートナータスク', '在庫変動履歴']);
  const about = sheet(sheets, 'この写しについて').rows.map(r => r.join(' ')).join('\n');
  assert.match(about, /2026\/12\/14 00:00:00/);
  assert.match(about, /個人タスク 3 件/); assert.match(about, /パートナータスク 2 件/); assert.match(about, /在庫変動履歴 2 件/);
  assert.match(about, /個人メモ/); assert.match(about, /毎晩/);
  for (const s of sheets) for (const row of s.rows) for (const value of row) assert.ok(typeof value === 'string' || typeof value === 'number');
});

test('member tasks: newest day first, names instead of ids, and nobody\'s 個人メモ', () => {
  const tasks = sheet(recordsCopySheets(source, { savedAt: 0 }), '個人タスク');
  assert.equal(tasks.rows.length, 4);
  assert.deepEqual(tasks.rows.slice(1).map(r => r[column(tasks, '件名')]), ['点検', '毎週の掃除', '電球交換']);
  assert.ok(!JSON.stringify(tasks.rows).includes('自分だけのメモ'));
  const row = 3;
  assert.equal(cell(tasks, row, '日付'), '2026-12-01');
  assert.equal(cell(tasks, row, '担当者'), '山田 太郎・佐藤 花子');
  assert.equal(cell(tasks, row, '内容'), '3階の廊下');
  assert.equal(cell(tasks, row, '状態'), '終了');
  assert.equal(cell(tasks, row, '終了日時'), '2026/12/02 10:00:00');
  assert.equal(cell(tasks, row, '終了した人'), '佐藤 花子');
  assert.equal(cell(tasks, row, '終了時の状況'), '交換済み');
  assert.equal(cell(tasks, row, '重要'), '重要');
  assert.equal(cell(tasks, row, '使用した商品'), 'LED電球');
  assert.equal(cell(tasks, row, '数量'), 2);
  // The first entry of 追記 repeats the task's own text, so only what was added later is listed.
  assert.equal(cell(tasks, row, '追記'), '2026/12/01 12:00:00 佐藤 花子：部品待ち');
  assert.equal(cell(tasks, row, '登録日時'), '2026/12/01 08:00:00');
  // Who made it: here the author of the task's first entry; nothing when no record tells.
  assert.equal(cell(tasks, row, '作成者'), '山田 太郎'); assert.equal(cell(tasks, 1, '作成者'), '');
  assert.equal(cell(tasks, 1, '状態'), '未終了');
  assert.equal(cell(tasks, 1, '期間'), '2026-12-10〜2026-12-20');
  assert.equal(cell(tasks, 1, '作業終了の記録'), '2026-12-11 佐藤 花子：半分終了');
  assert.match(cell(tasks, 2, '繰り返し'), /毎週/);
  assert.deepEqual(JSON.parse(tasks.rows[row].slice(column(tasks, '元データ（復元用）')).join('')), { date: '2026-12-01', ownerUid: 'u1', ...source.teamData.tasks['2026-12-01'].u1[0] });
});

test('partner tasks and stock movements are listed newest first with their own columns', () => {
  const sheets = recordsCopySheets(source, { savedAt: 0 });
  const partner = sheet(sheets, 'パートナータスク'), stock = sheet(sheets, '在庫変動履歴');
  assert.deepEqual(partner.rows.slice(1).map(r => r[column(partner, 'パートナー')]), ['△△電気', '○○設備']);
  assert.equal(cell(partner, 1, '担当者'), '山田 太郎・佐藤 花子');
  assert.equal(cell(partner, 2, '日付'), '2026-12-05'); assert.equal(cell(partner, 2, '時刻'), '13:00');
  assert.equal(cell(partner, 2, '件名'), '空調点検'); assert.equal(cell(partner, 2, '状態'), '終了');
  assert.equal(cell(partner, 2, '終了した人'), '山田 太郎'); assert.equal(cell(partner, 2, '終了時の状況'), '異常なし');
  assert.equal(cell(partner, 1, '作成者'), '佐藤 花子'); assert.equal(cell(partner, 2, '作成者'), '');
  assert.deepEqual(stock.rows.slice(1).map(r => r[column(stock, '増減')]), [-2, 10]);
  assert.equal(cell(stock, 1, '日時'), '2026/12/02 09:00:00'); assert.equal(cell(stock, 1, '種類'), 'タスク編集時の使用');
  assert.equal(cell(stock, 1, '商品'), 'LED電球'); assert.equal(cell(stock, 1, '変更前'), 10); assert.equal(cell(stock, 1, '変更後'), 8);
  assert.equal(cell(stock, 1, '理由'), 'タスク：電球交換'); assert.equal(cell(stock, 1, '操作した人'), '佐藤 花子');
});

test('nothing recorded, and text too long for one cell', () => {
  const empty = recordsCopySheets({}, { savedAt: 0 });
  assert.deepEqual(empty.slice(1).map(s => s.rows.length), [1, 1, 1]);
  const long = 'あ'.repeat(COPY_CELL_LIMIT * 2 + 10);
  const tasks = sheet(recordsCopySheets({ teamData: { tasks: { '2026-12-01': { u1: [{ id: 'x', subject: '長い', text: long }] } } } }, { savedAt: 0 }), '個人タスク');
  for (const value of tasks.rows[1]) assert.ok(typeof value !== 'string' || value.length <= COPY_CELL_LIMIT);
  assert.match(cell(tasks, 1, '内容'), /…（長いため途中まで。全文は右端の元データ）$/);
  // The full record survives, cut into as many cells as it needs.
  assert.equal(JSON.parse(tasks.rows[1].slice(column(tasks, '元データ（復元用）')).join('')).text, long);
  assert.ok(tasks.rows[1].length > tasks.rows[0].length);
  // An emoji is two code units: a cut never falls in the middle of one.
  const emoji = sheet(recordsCopySheets({ teamData: { tasks: { '2026-12-01': { u1: [{ id: 'y', subject: 'え', text: 'あ' + '😀'.repeat(COPY_CELL_LIMIT) }] } } } }, { savedAt: 0 }), '個人タスク');
  for (const value of emoji.rows[1]) if (typeof value === 'string') assert.equal(value, value.toWellFormed());
  assert.equal(JSON.parse(emoji.rows[1].slice(column(emoji, '元データ（復元用）')).join('')).text.length, 1 + COPY_CELL_LIMIT * 2);
});

test('the file of a month', () => {
  assert.equal(recordsCopyName('2026-12'), '2026-12 アプリのデータの写し');
});
