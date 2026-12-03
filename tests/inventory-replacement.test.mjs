import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replacementScan, newReplacementProduct } from '../src/inventoryReplacement.mjs';

const carton = '34940577TCF5121   #SC1    0001 20261005 326X05AA3600538';
const items = [
  { id: 'old', name: '旧ウォシュレット', manufacturer: 'TOTO', modelNumber: 'TCF4000', barcode: '4901111111111' },
  { id: 'new', name: 'ウォシュレットHX2', manufacturer: 'TOTO', modelNumber: 'TCF5121#SC1' },
  { id: 'bulb', name: 'LED電球', barcode: '4902222222222' },
];

test('代替品をカメラで選ぶ：登録済みの商品が1つ見つかれば、それを選ぶ（QRの型番でもバーコードでも）', () => {
  const byQr = replacementScan(items, 'old', carton);
  assert.equal(byQr.kind, 'found');
  assert.equal(byQr.item.id, 'new');
  assert.equal(byQr.label, '型番 TCF5121 #SC1');
  const byBarcode = replacementScan(items, 'old', ' ４９０２２２２２２２２２２ ');
  assert.deepEqual([byBarcode.kind, byBarcode.item.id], ['found', 'bulb']);
  // While a new product is being registered there is no product of its own yet.
  assert.equal(replacementScan(items, '', '4902222222222').item.id, 'bulb');
});

test('代替品をカメラで選ぶ：読み取ったのがその商品自身なら選ばない', () => {
  const result = replacementScan(items, 'old', '4901111111111');
  assert.equal(result.kind, 'self');
  assert.equal(result.label, 'バーコード 4901111111111');
});

test('代替品をカメラで選ぶ：同じ型番の商品が複数あれば、その中から選んでもらう（自身は候補に入れない）', () => {
  const many = [{ id: 'a', modelNumber: 'TCF5121 #SC1' }, { id: 'b', modelNumber: 'TCF5121#SC1', manufacturer: 'TOTO' }, { id: 'me', modelNumber: 'tcf5121 #sc1' }];
  const result = replacementScan(many, 'me', carton);
  assert.equal(result.kind, 'choose');
  assert.deepEqual(result.items.map(item => item.id), ['a', 'b']);
});

test('代替品をカメラで選ぶ：未登録の商品は、読み取った内容を入れた登録の下書きを返す', () => {
  const byQr = replacementScan([items[0]], 'old', carton);
  assert.deepEqual(byQr, { kind: 'new', label: '型番 TCF5121 #SC1', draft: { manufacturer: 'TOTO', modelNumber: 'TCF5121 #SC1', barcode: '' } });
  const byBarcode = replacementScan(items, 'old', '4909999999999');
  assert.deepEqual(byBarcode, { kind: 'new', label: 'バーコード 4909999999999', draft: { manufacturer: '', modelNumber: '', barcode: '4909999999999' } });
});

test('代替品をカメラで選ぶ：使えないQRコードは「読めなかった」として返す', () => {
  assert.deepEqual(replacementScan(items, 'old', 'https://example.com/?a=1'), { kind: 'unread' });
});

test('未登録の商品を代替品として登録する：入力をそろえた商品を作る（代替品の設定は持たせない）', () => {
  const product = newReplacementProduct(items, { name: ' ウォシュレットＨＸ３ ', manufacturer: 'TOTO', modelNumber: ' TCF6000 #NW1 ', barcode: '', stock: '2' }, 'inventory_1');
  assert.deepEqual(product, { id: 'inventory_1', kind: '', name: 'ウォシュレットHX3', manufacturer: 'TOTO', modelNumber: 'TCF6000 #NW1', shelfNumber: '', usageLocation: '', barcode: '', discontinued: false, replacementProductId: '', replacementNote: '', minStock: 2, stock: 2 });
  // The name may be left empty when the maker or the model number is given; the stock defaults to 0.
  const byModel = newReplacementProduct(items, { name: '', manufacturer: 'TOTO', modelNumber: 'TCF7000', barcode: '4903333333333', stock: '' }, 'inventory_2');
  assert.deepEqual([byModel.name, byModel.barcode, byModel.stock], ['', '4903333333333', 0]);
});

test('未登録の商品を代替品として登録する：情報なし・在庫数の誤り・同じ商品名やバーコードは断る', () => {
  assert.throws(() => newReplacementProduct(items, { name: ' ', manufacturer: '', modelNumber: '', barcode: '4903333333333', stock: '0' }, 'x'), /商品名・メーカー・型番のいずれか/);
  for (const stock of ['-1', '1.5', 'abc']) assert.throws(() => newReplacementProduct(items, { name: '新商品', stock }, 'x'), /在庫数は0以上の整数/);
  assert.throws(() => newReplacementProduct(items, { name: 'ｌｅｄ電球', stock: '0' }, 'x'), /同じ商品名がすでに登録/);
  assert.throws(() => newReplacementProduct(items, { name: '別の電球', barcode: '４９０２２２２２２２２２２', stock: '0' }, 'x'), /同じバーコードがすでに登録/);
});
