import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTaskProduct, productOperationFor, taskProductText } from '../src/taskProduct.mjs';
import { planTaskEdit } from '../src/taskEdit.mjs';
import { planTaskDelete } from '../src/taskDelete.mjs';

// タスクの編集から「使用した商品」を追加・外す。商品は1つのタスクに1種類。在庫は保存のときに増減する。
const items = () => [{ id: 'bulb', name: 'LED電球', modelNumber: 'ABC-123', stock: 5 }, { id: 'tape', name: 'テープ', modelNumber: 'T-1', stock: 1 }];
const base = { id: 'inv_1', timestamp: '2026-12-03T01:00:00.000Z', actorUid: 'u', actorName: '竹添三剛' };
const plain = { id: 't', subject: '電球交換', text: '電球交換' };
const withBulb = { ...plain, productId: 'bulb', productName: 'LED電球', productModelNumber: 'ABC-123', inventoryQuantity: 2, inventoryDeducted: true };

test('商品の追加：在庫を数量分へらし、入出庫の履歴を残し、タスクに商品を記録する', () => {
  const plan = planTaskProduct({ inventoryItems: items(), inventoryMovements: [{ id: 'old' }] }, plain, { action: 'set', productId: 'bulb', quantity: 2 }, base);
  assert.deepEqual(plan.changes, { productId: 'bulb', productName: 'LED電球', productModelNumber: 'ABC-123', inventoryQuantity: 2, inventoryDeducted: true });
  assert.equal(plan.inventoryItems.find(item => item.id === 'bulb').stock, 3); assert.equal(plan.inventoryItems.find(item => item.id === 'tape').stock, 1);
  assert.equal(plan.inventoryMovements.length, 2); assert.equal(plan.inventoryMovements[0].id, 'old');
  const move = plan.inventoryMovements[1];
  assert.equal(move.type, 'task_use'); assert.equal(move.delta, -2); assert.equal(move.stockBefore, 5); assert.equal(move.stockAfter, 3);
  assert.equal(move.productId, 'bulb'); assert.equal(move.actorName, '竹添三剛'); assert.match(move.reason, /電球交換/); assert.match(move.typeLabel, /編集/);
});
test('商品を外す：へらしていた在庫を戻し、タスクの商品の記録を消す', () => {
  const plan = planTaskProduct({ inventoryItems: items(), inventoryMovements: [] }, withBulb, { action: 'clear' }, base);
  assert.deepEqual(plan.changes, { productId: '', productName: '', productModelNumber: '', inventoryQuantity: 0, inventoryDeducted: false });
  assert.equal(plan.inventoryItems.find(item => item.id === 'bulb').stock, 7);
  assert.equal(plan.inventoryMovements[0].type, 'task_edit_restore'); assert.equal(plan.inventoryMovements[0].delta, 2); assert.equal(plan.inventoryMovements[0].stockAfter, 7);
  // 外したあとのタスクを削除しても、在庫は二重に戻らない。
  const edited = { ...withBulb, ...plan.changes };
  const removed = planTaskDelete({ teamData: { tasks: { d: { u: [edited] } } }, inventoryItems: plan.inventoryItems, inventoryMovements: plan.inventoryMovements }, 'd', 'u', 't', base);
  assert.equal(removed.restocked, false);
});
test('別の商品に替える：元の商品の在庫を戻してから、新しい商品の在庫をへらす（履歴は2件）', () => {
  const plan = planTaskProduct({ inventoryItems: items(), inventoryMovements: [] }, withBulb, { action: 'set', productId: 'tape', quantity: 1 }, base);
  assert.equal(plan.inventoryItems.find(item => item.id === 'bulb').stock, 7); assert.equal(plan.inventoryItems.find(item => item.id === 'tape').stock, 0);
  assert.deepEqual(plan.inventoryMovements.map(move => [move.type, move.productId, move.delta]), [['task_edit_restore', 'bulb', 2], ['task_use', 'tape', -1]]);
  assert.notEqual(plan.inventoryMovements[0].id, plan.inventoryMovements[1].id);
  assert.equal(plan.changes.productId, 'tape'); assert.equal(plan.changes.inventoryQuantity, 1);
  // 同じ商品の数量だけを直すときも、戻してからへらす（5 → 戻して7 → 4個使用で3）。
  const more = planTaskProduct({ inventoryItems: items(), inventoryMovements: [] }, withBulb, { action: 'set', productId: 'bulb', quantity: 4 }, base);
  assert.equal(more.inventoryItems.find(item => item.id === 'bulb').stock, 3); assert.equal(more.changes.inventoryQuantity, 4);
});
test('在庫が足りない・商品がない・数量がおかしいときは保存しない。在庫をへらしていない古い記録は在庫を戻さない', () => {
  const data = { inventoryItems: items(), inventoryMovements: [] };
  assert.throws(() => planTaskProduct(data, plain, { action: 'set', productId: 'tape', quantity: 2 }, base), /在庫が足りません/);
  assert.throws(() => planTaskProduct(data, plain, { action: 'set', productId: 'none', quantity: 1 }, base), /商品が見つかりません/);
  for (const quantity of [0, -1, 1.5, 'x', '']) assert.throws(() => planTaskProduct(data, plain, { action: 'set', productId: 'bulb', quantity }, base), /使用数量/);
  assert.throws(() => planTaskProduct(data, plain, { action: 'clear' }, base), /商品は登録されていません/);
  assert.throws(() => planTaskProduct(data, { ...plain, visibility: 'private' }, { action: 'set', productId: 'bulb', quantity: 1 }, base), /個人メモ/);
  assert.throws(() => planTaskProduct(data, plain, { action: 'other' }, base), /操作/);
  assert.throws(() => planTaskProduct(data, null, { action: 'clear' }, base), /タスク/);
  const legacy = planTaskProduct(data, { ...withBulb, inventoryDeducted: false }, { action: 'clear' }, base);
  assert.equal(legacy.inventoryItems.find(item => item.id === 'bulb').stock, 5); assert.deepEqual(legacy.inventoryMovements, []);
  // 在庫一覧から消えた商品を外すとき：戻す先がないので、タスクの記録だけ消す。
  const gone = planTaskProduct({ inventoryItems: [], inventoryMovements: [] }, withBulb, { action: 'clear' }, base);
  assert.equal(gone.changes.productId, ''); assert.deepEqual(gone.inventoryMovements, []);
  assert.deepEqual(data.inventoryItems, items());
});
test('編集の保存と一緒に使える：日付を変えても商品の記録はタスクに付いていく', () => {
  const stock = planTaskProduct({ inventoryItems: items(), inventoryMovements: [] }, plain, { action: 'set', productId: 'bulb', quantity: 1 }, base);
  const plan = planTaskEdit({ tasks: { '2026-12-03': { u: [plain] } } }, '2026-12-03', 'u', 't', { targetDate: '2026-12-04', subject: '電球交換（2階）', ...stock.changes }, { id: 'u', name: '竹添三剛', role: 'staff' });
  const moved = plan.teamData.tasks['2026-12-04'].u[0];
  assert.equal(moved.productId, 'bulb'); assert.equal(moved.inventoryDeducted, true); assert.equal(moved.subject, '電球交換（2階）');
});
test('編集画面の選択から、保存する操作を決める', () => {
  assert.equal(productOperationFor(plain, { remove: false, productId: '', quantity: '1' }), null);
  assert.equal(productOperationFor(withBulb, { remove: false, productId: '', quantity: '1' }), null);
  assert.deepEqual(productOperationFor(plain, { remove: false, productId: 'bulb', quantity: '3' }), { action: 'set', productId: 'bulb', quantity: 3 });
  assert.deepEqual(productOperationFor(withBulb, { remove: true, productId: '', quantity: '1' }), { action: 'clear' });
  assert.deepEqual(productOperationFor(withBulb, { remove: true, productId: 'tape', quantity: '1' }), { action: 'set', productId: 'tape', quantity: 1 });
  assert.throws(() => productOperationFor(plain, { remove: false, productId: 'bulb', quantity: '0' }), /使用数量/);
  assert.equal(productOperationFor(plain, undefined), null);
  assert.equal(taskProductText(withBulb), 'LED電球 × 2個'); assert.equal(taskProductText(plain), ''); assert.equal(taskProductText({ productName: '古い記録' }), '古い記録 × 1個');
});
