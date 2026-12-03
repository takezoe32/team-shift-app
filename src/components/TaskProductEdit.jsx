import InventoryProductSearch from './InventoryProductSearch';
import { taskProductText, NO_PRODUCT_CHANGE } from '../taskProduct.mjs';

// 使用した商品 in a member task's edit form (the task list and the calendar detail). A task holds one product.
// value: { remove, productId, quantity } — what productOperationFor (taskProduct.mjs) turns into the operation to save.
// Nothing is saved here: the stock changes when the edit form is saved.
export default function TaskProductEdit({ task, items, value, onChange, disabled = false }) {
  const registered = taskProductText(task), count = Math.max(1, Number(task.inventoryQuantity) || 1);
  return <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
    <div className="text-sm font-bold text-gray-700">使用した商品</div>
    {registered && (value.remove
      ? <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-2"><p className="text-sm text-amber-900">「{registered}」を外します。{task.inventoryDeducted ? `保存すると、在庫が${count}個戻ります。` : '保存すると、このタスクから商品の記録が消えます。'}</p><button type="button" disabled={disabled} onClick={() => onChange(NO_PRODUCT_CHANGE)} className="min-h-11 rounded-lg border border-amber-400 bg-white px-3 text-sm font-bold text-amber-900 disabled:opacity-50">外すのをやめる</button></div>
      : <div className="flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 break-words text-sm font-bold text-emerald-800">{registered}</p><button type="button" disabled={disabled} onClick={() => onChange({ ...value, remove: true })} className="min-h-11 shrink-0 rounded-lg border border-gray-300 bg-white px-3 text-sm font-bold text-gray-700 disabled:opacity-50">商品を外す</button></div>)}
    {(!registered || value.remove) && <>
      {registered && <p className="text-xs font-bold text-gray-700">別の商品に替えるときは、下で選んでください（選ばなければ、外すだけです）。</p>}
      <InventoryProductSearch items={items} disabled={disabled} selectedId={value.productId} onSelect={item => onChange({ ...value, productId: item?.id || '' })} unavailable={item => Number(item.stock || 0) <= 0 ? '在庫なし' : ''}/>
      <label className="flex items-center gap-2 text-sm">使用数量<input type="number" min="1" step="1" aria-label="使用数量" value={value.quantity} onChange={event => onChange({ ...value, quantity: event.target.value })} disabled={disabled} className="min-h-11 w-24 rounded-lg border border-gray-300 bg-white px-2 text-center text-base"/></label>
      <p className="text-xs text-gray-600">{value.productId ? '保存すると、在庫が使用数量の分だけ減ります。' : '使った商品があれば選んでください。選ばなければ、商品は登録しません。'}</p>
    </>}
  </div>;
}
