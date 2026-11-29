import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assigneeSummary, filledLabels } from '../src/assigneeSummary.mjs';
const users = [{ id: 'a', name: '戸田 寿典' }, { id: 'b', name: '竹添 三剛' }, { id: 'c', name: '高橋 信次' }];
test('担当者の1行表示：一覧の並び順で名前を並べ、自分には（自分）を付ける', () => {
  assert.equal(assigneeSummary(['b'], users, 'b'), '竹添 三剛（自分）');
  assert.equal(assigneeSummary(['c', 'b', 'a'], users, 'b'), '戸田 寿典・竹添 三剛（自分）・高橋 信次');
  assert.equal(assigneeSummary(['c'], users, 'b'), '高橋 信次');
  // Nobody chosen, unknown ids and broken input give an empty text (the form then asks for a choice).
  assert.equal(assigneeSummary([], users, 'b'), '');
  assert.equal(assigneeSummary(['zz'], users, 'b'), '');
  assert.equal(assigneeSummary(null, null, 'b'), '');
});
test('畳んだ項目の「入力あり」：値が入っている項目の名前だけを並べる', () => {
  assert.deepEqual(filledLabels([['重要', true], ['詳しい内容', ''], ['添付', 2], ['繰り返し', null], ['終了予定', '10:00'], ['使用する商品', undefined]]), ['重要', '添付', '終了予定']);
  assert.deepEqual(filledLabels([]), []);
});
