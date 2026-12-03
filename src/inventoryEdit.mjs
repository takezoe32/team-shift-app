import { hasInventoryProductDetails, inventoryProductLabel, validateInventoryReplacement } from './inventoryProduct.mjs';

const normalize = value => String(value ?? '').normalize('NFKC').trim();
const TEXT_FIELDS = ['kind', 'name', 'manufacturer', 'modelNumber', 'shelfNumber', 'usageLocation', 'barcode'];

// 生産終了 and 代替品 of a product, as the forms keep them: the 代替品 and its note belong to a 生産終了 product, so they
// are saved only while the box is checked (the form shows them only then).
export const replacementFields = ({ discontinued, replacementProductId, replacementNote }) => discontinued
  ? { discontinued: true, replacementProductId: replacementProductId || '', replacementNote: String(replacementNote || '').trim() }
  : { discontinued: false, replacementProductId: '', replacementNote: '' };

// The values the 編集 form of a product starts with. A product that has a 代替品 (or its note) without the 生産終了 mark —
// possible before the form hid them — opens with the box checked, so that what is set stays visible.
export function inventoryEditValues(item) {
  const values = Object.fromEntries(TEXT_FIELDS.map(field => [field, normalize(item?.[field])]));
  const replacementProductId = item?.replacementProductId || '', replacementNote = String(item?.replacementNote || '');
  return { ...values, minStock: String(Math.max(0, item?.minStock === undefined ? 2 : Number(item.minStock) || 0)), discontinued: !!(item?.discontinued || replacementProductId || replacementNote.trim()), replacementProductId, replacementNote };
}

export const inventoryEditDirty = (item, values) => Object.entries(inventoryEditValues(item)).some(([field, value]) => values[field] !== value);

// What 保存 of the 編集 form writes to the product itemId. Throws the message to show when it cannot be saved.
export function inventoryEditChanges(items, itemId, values) {
  const changes = Object.fromEntries(TEXT_FIELDS.map(field => [field, normalize(values?.[field])]));
  if (!hasInventoryProductDetails(changes)) throw new Error('種類・商品名・メーカー・型番のいずれかを入力してください。');
  const text = normalize(values?.minStock), minStock = Number(text);
  if (text === '' || !Number.isInteger(minStock) || minStock < 0) throw new Error('発注基準数は0以上の整数を入力してください。');
  const others = items.filter(item => item.id !== itemId);
  if (changes.barcode && others.some(item => normalize(item.barcode) === changes.barcode)) throw new Error('同じバーコードがすでに登録されています。');
  if (changes.name && others.some(item => normalize(item.name).toLowerCase() === changes.name.toLowerCase())) throw new Error('同じ商品名がすでに登録されています。');
  const replacement = replacementFields(values || {});
  validateInventoryReplacement(items, itemId, replacement.replacementProductId);
  return { ...changes, minStock, ...replacement };
}

// The line shown on the product after 保存: it says in words what became of the 代替品, because the form closes on 保存
// and nothing else tells that the 代替品 was stored. before: the product as it was; after: what was saved.
export function replacementSavedMessage(items, before, after) {
  const name = id => '「' + inventoryProductLabel(items.find(item => item.id === id)) + '」';
  const was = before?.replacementProductId || '', now = after?.replacementProductId || '';
  let detail = '';
  if (now && !was) detail = `代替品として${name(now)}を登録しました。`;
  else if (now && now !== was) detail = `代替品を${name(now)}に変更しました。`;
  else if (now) detail = `代替品は${name(now)}のままです。`;
  else if (was) detail = after?.discontinued ? `代替品${name(was)}の設定を外しました。` : `生産終了のチェックを外し、代替品${name(was)}の設定も外しました。`;
  else if (after?.discontinued && !before?.discontinued) detail = '生産終了の商品として登録しました（代替品は未設定）。';
  return '商品情報を保存しました。' + detail;
}
