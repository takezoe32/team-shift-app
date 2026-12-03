import { inventoryScanResult } from './inventorySearch.mjs';
import { parseInventoryCode } from './inventoryQr.mjs';
import { hasInventoryProductDetails } from './inventoryProduct.mjs';

const normalize = value => String(value ?? '').normalize('NFKC').trim();

// 代替品 of a discontinued product, chosen with the camera (在庫の商品登録・編集).
// What a read means for the product selfId ('' while the product itself is still being registered):
//   { kind: 'unread' }                — a QR code the app cannot use
//   { kind: 'found', item, label }    — the one registered product it identifies: it becomes the 代替品
//   { kind: 'choose', items, label }  — several registered products have that model number
//   { kind: 'self', label }           — it is the product itself
//   { kind: 'new', label, draft }     — not registered yet: draft { manufacturer, modelNumber, barcode } starts the
//                                       quick registration (newReplacementProduct)
export function replacementScan(items, selfId, value) {
  const result = inventoryScanResult(items, value);
  if (result.query === null) return { kind: 'unread' };
  const others = result.matches.filter(item => item.id !== selfId);
  if (others.length === 1) return { kind: 'found', item: others[0], label: result.label };
  if (others.length > 1) return { kind: 'choose', items: others, label: result.label };
  if (result.matches.length) return { kind: 'self', label: result.label };
  const code = parseInventoryCode(value);
  return { kind: 'new', label: result.label, draft: code.type === 'model' ? { manufacturer: code.manufacturer, modelNumber: code.modelNumber, barcode: '' } : { manufacturer: '', modelNumber: '', barcode: result.query } };
}

// The product registered from the quick form so that it can be chosen as a 代替品 at once. It holds only what the form
// asks (商品名・メーカー・型番・在庫数, and the scanned barcode); the shelf, photo and the rest are added later from 編集.
// input: { name, manufacturer, modelNumber, barcode, stock }. Throws the message to show when it cannot be registered.
export function newReplacementProduct(items, input, id) {
  const name = normalize(input?.name), manufacturer = normalize(input?.manufacturer), modelNumber = normalize(input?.modelNumber), barcode = normalize(input?.barcode);
  if (!hasInventoryProductDetails({ name, manufacturer, modelNumber })) throw new Error('商品名・メーカー・型番のいずれかを入力してください。');
  const text = normalize(input?.stock), stock = text === '' ? 0 : Number(text);
  if (!Number.isInteger(stock) || stock < 0) throw new Error('在庫数は0以上の整数を入力してください。');
  if (name && items.some(item => normalize(item.name).toLowerCase() === name.toLowerCase())) throw new Error('同じ商品名がすでに登録されています。');
  if (barcode && items.some(item => normalize(item.barcode) === barcode)) throw new Error('同じバーコードがすでに登録されています。');
  return { id, kind: '', name, manufacturer, modelNumber, shelfNumber: '', usageLocation: '', barcode, discontinued: false, replacementProductId: '', replacementNote: '', minStock: 2, stock };
}
