import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inventoryEditValues, inventoryEditChanges, inventoryEditDirty, replacementFields, replacementSavedMessage } from '../src/inventoryEdit.mjs';

const items = [
  { id: 'old', kind: '便座', name: '旧ウォシュレット', manufacturer: 'TOTO', modelNumber: 'TCF4000', shelfNumber: 'A-01', usageLocation: '客室', barcode: '4901111111111', minStock: 3, stock: 1 },
  { id: 'new', name: 'ウォシュレットHX2', manufacturer: 'TOTO', modelNumber: 'TCF5121 #SC1' },
  { id: 'bulb', name: 'LED電球', barcode: '4902222222222', discontinued: true, replacementProductId: 'new', replacementNote: '口金E26' },
];

test('編集を開いたときの入力欄：商品の内容をそのまま入れる（発注基準数が未設定なら一覧の表示と同じ2）', () => {
  assert.deepEqual(inventoryEditValues(items[0]), { kind: '便座', name: '旧ウォシュレット', manufacturer: 'TOTO', modelNumber: 'TCF4000', shelfNumber: 'A-01', usageLocation: '客室', barcode: '4901111111111', minStock: '3', discontinued: false, replacementProductId: '', replacementNote: '' });
  assert.equal(inventoryEditValues(items[1]).minStock, '2');
  assert.equal(inventoryEditValues({ id: 'x', minStock: 0 }).minStock, '0');
  assert.deepEqual([inventoryEditValues(items[2]).discontinued, inventoryEditValues(items[2]).replacementProductId, inventoryEditValues(items[2]).replacementNote], [true, 'new', '口金E26']);
});

test('編集を開いたときの入力欄：代替品だけ設定されている商品は、生産終了にチェックが入った状態で開く（設定を隠さない）', () => {
  assert.equal(inventoryEditValues({ id: 'x', name: 'A', replacementProductId: 'new' }).discontinued, true);
  assert.equal(inventoryEditValues({ id: 'x', name: 'A', replacementNote: ' 寸法注意 ' }).discontinued, true);
  assert.equal(inventoryEditValues({ id: 'x', name: 'A', replacementNote: '  ' }).discontinued, false);
});

test('生産終了のチェックがあるときだけ、代替品と注意事項を保存する', () => {
  assert.deepEqual(replacementFields({ discontinued: true, replacementProductId: 'new', replacementNote: ' 口金E26 ' }), { discontinued: true, replacementProductId: 'new', replacementNote: '口金E26' });
  assert.deepEqual(replacementFields({ discontinued: true, replacementProductId: '', replacementNote: '' }), { discontinued: true, replacementProductId: '', replacementNote: '' });
  assert.deepEqual(replacementFields({ discontinued: false, replacementProductId: 'new', replacementNote: '口金E26' }), { discontinued: false, replacementProductId: '', replacementNote: '' });
});

test('編集の保存内容：入力をそろえて返す', () => {
  const values = { ...inventoryEditValues(items[0]), name: ' 旧ウォシュレット（生産終了） ', shelfNumber: 'Ｂ-０２', minStock: '1', discontinued: true, replacementProductId: 'new', replacementNote: ' 取付穴の位置が違う ' };
  assert.deepEqual(inventoryEditChanges(items, 'old', values), { kind: '便座', name: '旧ウォシュレット(生産終了)', manufacturer: 'TOTO', modelNumber: 'TCF4000', shelfNumber: 'B-02', usageLocation: '客室', barcode: '4901111111111', minStock: 1, discontinued: true, replacementProductId: 'new', replacementNote: '取付穴の位置が違う' });
});

test('編集の保存内容：保存できない入力は、理由を伝えて断る', () => {
  const base = inventoryEditValues(items[0]);
  assert.throws(() => inventoryEditChanges(items, 'old', { ...base, kind: '', name: ' ', manufacturer: '', modelNumber: '' }), /種類・商品名・メーカー・型番のいずれか/);
  for (const minStock of ['', '-1', '1.5', 'abc']) assert.throws(() => inventoryEditChanges(items, 'old', { ...base, minStock }), /発注基準数は0以上の整数/);
  assert.throws(() => inventoryEditChanges(items, 'old', { ...base, barcode: '４９０２２２２２２２２２２' }), /同じバーコードがすでに登録/);
  assert.throws(() => inventoryEditChanges(items, 'old', { ...base, name: 'ｌｅｄ電球' }), /同じ商品名がすでに登録/);
  // Its own name and barcode are not a duplicate.
  assert.equal(inventoryEditChanges(items, 'old', base).name, '旧ウォシュレット');
});

test('編集の保存内容：自分自身や、循環する代替品は断る', () => {
  const base = inventoryEditValues(items[1]);
  assert.throws(() => inventoryEditChanges(items, 'new', { ...base, discontinued: true, replacementProductId: 'new' }), /自分自身を代替品には設定できません/);
  assert.throws(() => inventoryEditChanges(items, 'new', { ...base, discontinued: true, replacementProductId: 'bulb' }), /循環/);
  // Not checked: the replacement is not saved, so it is not a problem either.
  assert.equal(inventoryEditChanges(items, 'new', { ...base, discontinued: false, replacementProductId: 'bulb' }).replacementProductId, '');
});

test('変更があるかどうか：入力欄を1つでも変えたら「変更あり」', () => {
  const base = inventoryEditValues(items[0]);
  assert.equal(inventoryEditDirty(items[0], base), false);
  assert.equal(inventoryEditDirty(items[0], { ...base, shelfNumber: 'A-02' }), true);
  assert.equal(inventoryEditDirty(items[0], { ...base, discontinued: true }), true);
  assert.equal(inventoryEditDirty(items[2], { ...inventoryEditValues(items[2]), replacementProductId: '' }), true);
});

test('保存完了の知らせ：代替品をどうしたかを言葉で伝える', () => {
  const none = { discontinued: false, replacementProductId: '', replacementNote: '' };
  assert.equal(replacementSavedMessage(items, items[0], { ...none }), '商品情報を保存しました。');
  assert.equal(replacementSavedMessage(items, items[0], { discontinued: true, replacementProductId: '', replacementNote: '' }), '商品情報を保存しました。生産終了の商品として登録しました（代替品は未設定）。');
  assert.equal(replacementSavedMessage(items, items[0], { discontinued: true, replacementProductId: 'new', replacementNote: '' }), '商品情報を保存しました。代替品として「ウォシュレットHX2」を登録しました。');
  assert.equal(replacementSavedMessage(items, items[2], { discontinued: true, replacementProductId: 'new', replacementNote: '口金E26' }), '商品情報を保存しました。代替品は「ウォシュレットHX2」のままです。');
  assert.equal(replacementSavedMessage(items, items[2], { discontinued: true, replacementProductId: 'old', replacementNote: '' }), '商品情報を保存しました。代替品を「旧ウォシュレット」に変更しました。');
  assert.equal(replacementSavedMessage(items, items[2], { ...none }), '商品情報を保存しました。生産終了のチェックを外し、代替品「ウォシュレットHX2」の設定も外しました。');
  assert.equal(replacementSavedMessage(items, items[2], { discontinued: true, replacementProductId: '', replacementNote: '' }), '商品情報を保存しました。代替品「ウォシュレットHX2」の設定を外しました。');
});
