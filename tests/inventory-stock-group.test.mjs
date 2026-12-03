import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inventoryStockStatus } from '../src/inventoryStockGroup.mjs';

const status = (items, id) => { const { low, total, groupLow, head, members } = inventoryStockStatus(items).get(id); return { low, total, groupLow, head: head?.id || '', members: members.map(item => item.id) }; };

test('代替品のない商品は、これまでどおり自分の在庫と発注基準で判定する（基準が未設定なら2）', () => {
  const items = [{ id: 'a', stock: 2 }, { id: 'b', stock: 3 }, { id: 'c', stock: 0, minStock: 0 }, { id: 'd', stock: 5, minStock: 5 }, { id: 'e' }];
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map(id => status(items, id).low), [true, false, true, true, true]);
  assert.deepEqual(status(items, 'b'), { low: false, total: 3, groupLow: false, head: '', members: [] });
});

test('代替品が登録されている旧商品：在庫を代替品と合計し、代替品の発注基準で判定する。足りていればどちらも補充商品に出ない', () => {
  const items = [{ id: 'old', stock: 1, minStock: 3, discontinued: true, replacementProductId: 'new' }, { id: 'new', stock: 5, minStock: 2 }];
  assert.deepEqual(status(items, 'old'), { low: false, total: 6, groupLow: false, head: 'new', members: [] });
  assert.deepEqual(status(items, 'new'), { low: false, total: 6, groupLow: false, head: '', members: ['old'] });
  // The replacement alone would be low; the old product's remaining stock covers it.
  const covered = [{ id: 'old', stock: 4, replacementProductId: 'new' }, { id: 'new', stock: 1, minStock: 2 }];
  assert.equal(status(covered, 'new').low, false);
  assert.equal(status(covered, 'new').total, 5);
});

test('合計が発注基準以下になったら、買い足す対象の代替品だけを補充商品に出す（旧商品は出さない）', () => {
  const items = [{ id: 'old', stock: 1, replacementProductId: 'new' }, { id: 'new', stock: 1, minStock: 2 }];
  assert.deepEqual(status(items, 'new'), { low: true, total: 2, groupLow: true, head: '', members: ['old'] });
  assert.deepEqual(status(items, 'old'), { low: false, total: 2, groupLow: true, head: 'new', members: [] });
  // An old product without stock does not make the replacement low by itself.
  const empty = [{ id: 'old', stock: 0, replacementProductId: 'new' }, { id: 'new', stock: 3, minStock: 2 }];
  assert.deepEqual([status(empty, 'old').low, status(empty, 'new').low], [false, false]);
});

test('代替品のさらに代替品がある場合や、複数の旧商品が同じ代替品を持つ場合は、最後の代替品にまとめる', () => {
  const chain = [{ id: 'a', stock: 1, replacementProductId: 'b' }, { id: 'b', stock: 1, replacementProductId: 'c' }, { id: 'c', stock: 1, minStock: 2 }, { id: 'x', stock: 2, replacementProductId: 'c' }];
  assert.deepEqual(status(chain, 'c'), { low: false, total: 5, groupLow: false, head: '', members: ['a', 'b', 'x'] });
  assert.deepEqual([status(chain, 'a').head, status(chain, 'b').head, status(chain, 'x').head], ['c', 'c', 'c']);
  assert.deepEqual(['a', 'b', 'x'].map(id => status(chain, id).low), [false, false, false]);
});

test('代替品の商品が見つからない・関係が循環している商品は、まとめずに自分の在庫で判定する', () => {
  const missing = [{ id: 'old', stock: 1, replacementProductId: 'gone' }];
  assert.deepEqual(status(missing, 'old'), { low: true, total: 1, groupLow: true, head: '', members: [] });
  const loop = [{ id: 'a', stock: 1, replacementProductId: 'b' }, { id: 'b', stock: 9, replacementProductId: 'a' }];
  assert.deepEqual([status(loop, 'a'), status(loop, 'b')], [{ low: true, total: 1, groupLow: true, head: '', members: [] }, { low: false, total: 9, groupLow: false, head: '', members: [] }]);
});
