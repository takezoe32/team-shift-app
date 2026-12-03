import { inventoryProductLabel } from './inventoryProduct.mjs';

// 使用した商品 of a member task, changed from the task's edit form. A task holds one product (with a quantity), the same
// as when it is registered: productId / productName / productModelNumber / inventoryQuantity / inventoryDeducted.
// The stock is changed in the same save, so everything here runs on the transaction snapshot.
const EMPTY = { productId: '', productName: '', productModelNumber: '', inventoryQuantity: 0, inventoryDeducted: false };
const quantityOf = value => { const quantity = typeof value === 'string' && value.trim() !== '' ? Number(value) : value; return Number.isInteger(quantity) && quantity >= 1 ? quantity : 0; };
const title = task => task.subject || task.text || '';

// '' when the task has no product; otherwise 「LED電球 × 2個」.
export const taskProductText = task => task?.productName ? `${task.productName} × ${Math.max(1, Number(task.inventoryQuantity) || 1)}個` : '';

// The edit form's choice when it is opened: the product is left as it is.
export const NO_PRODUCT_CHANGE = { remove: false, productId: '', quantity: '1' };
// The edit form's choice → the operation to save (null = the product is left as it is).
// choice: { remove: the registered product is taken off, productId: the newly chosen product ('' = none), quantity }.
export function productOperationFor(task, choice) {
  if (!choice) return null;
  if (choice.productId && (!task?.productId || choice.remove)) {
    const quantity = quantityOf(choice.quantity);
    if (!quantity) throw new Error('使用数量は1以上の整数を入力してください。');
    return { action: 'set', productId: choice.productId, quantity };
  }
  return choice.remove && task?.productId ? { action: 'clear' } : null;
}

// operation: { action: 'set', productId, quantity } — adds the product, or replaces the registered one (its stock is put
// back first); { action: 'clear' } — takes the product off and puts its stock back.
// movementBase: { id, timestamp, actorUid, actorName } of the 入出庫 records.
// Returns { changes (the task's fields), inventoryItems, inventoryMovements }; nothing given is changed in place.
export function planTaskProduct(data, task, operation, movementBase) {
  if (!task) throw new Error('タスクが削除または移動されています。画面を更新してください。');
  if (task.visibility === 'private') throw new Error('個人メモには使用した商品を登録できません。');
  if (operation?.action !== 'set' && operation?.action !== 'clear') throw new Error('商品の操作が不正です。');
  let inventoryItems = data?.inventoryItems || [], inventoryMovements = data?.inventoryMovements || [];
  const record = (suffix, fields) => { inventoryMovements = [...inventoryMovements, { ...movementBase, id: movementBase.id + suffix, ...fields }]; };
  if (operation.action === 'clear' && !task.productId) throw new Error('このタスクに商品は登録されていません。');
  // The registered product goes back to the stock (only when registering it had reduced the stock, and it still exists).
  const old = task.productId && task.inventoryDeducted ? inventoryItems.find(item => item.id === task.productId) : null;
  if (old) {
    const quantity = Math.max(1, Number(task.inventoryQuantity) || 1), before = Number(old.stock) || 0;
    inventoryItems = inventoryItems.map(item => item.id === old.id ? { ...item, stock: before + quantity } : item);
    record('_back', { type: 'task_edit_restore', typeLabel: 'タスク編集による在庫戻し', productId: old.id, productName: inventoryProductLabel(old), delta: quantity, stockBefore: before, stockAfter: before + quantity, reason: '商品を外したタスク：' + title(task) });
  }
  if (operation.action === 'clear') return { changes: { ...EMPTY }, inventoryItems, inventoryMovements };
  const quantity = quantityOf(operation.quantity);
  if (!quantity) throw new Error('使用数量は1以上の整数を入力してください。');
  const product = inventoryItems.find(item => item.id === operation.productId);
  if (!product) throw new Error('選択した商品が見つかりません。在庫管理ページで確認してください。');
  const before = Number(product.stock) || 0;
  if (before < quantity) throw new Error(`選択した商品の在庫が足りません（在庫 ${before}個）。在庫管理ページで確認してください。`);
  inventoryItems = inventoryItems.map(item => item.id === product.id ? { ...item, stock: before - quantity } : item);
  record('', { type: 'task_use', typeLabel: 'タスク編集時の使用', productId: product.id, productName: inventoryProductLabel(product), delta: -quantity, stockBefore: before, stockAfter: before - quantity, reason: 'タスク：' + title(task) });
  return { changes: { productId: product.id, productName: inventoryProductLabel(product), productModelNumber: String(product.modelNumber || '').trim(), inventoryQuantity: quantity, inventoryDeducted: true }, inventoryItems, inventoryMovements };
}
