import InventoryReplacementField from './InventoryReplacementField';
import { inventoryProductLabel } from '../inventoryProduct.mjs';

// 生産終了 of a product, in 在庫の商品登録 and its 編集 form. The 代替品 and its note belong to a 生産終了 product, so the
// yellow panel with them opens only while the box is checked; unchecking tells that they will be removed on save
// (inventoryEdit.mjs replacementFields).
// savedReplacementId / saveLabel: see InventoryReplacementField.
export default function InventoryDiscontinuedFields({ items, selfId = '', discontinued, onDiscontinued, replacementId, onReplacement, savedReplacementId = '', note, onNote, saveLabel = '保存する', disabled = false, onRegister }) {
  const replacement = items.find(item => item.id === replacementId);
  const dropped = !discontinued && (replacementId || String(note || '').trim());
  return <div className={`rounded-xl border ${discontinued ? 'border-amber-300 bg-amber-50' : 'border-gray-200 bg-white'}`}>
    <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2">
      <input type="checkbox" checked={discontinued} disabled={disabled} onChange={event => onDiscontinued(event.target.checked)} className="h-5 w-5 shrink-0 accent-amber-600"/>
      <span className="min-w-0"><span className="block text-sm font-bold text-gray-800">生産終了の商品</span>{!discontinued && <span className="block text-xs text-gray-500">チェックすると、代替品を選べます</span>}</span>
    </label>
    {discontinued && <div className="space-y-3 border-t border-amber-200 p-3">
      <InventoryReplacementField items={items} selfId={selfId} value={replacementId} savedValue={savedReplacementId} saveLabel={saveLabel} onChange={onReplacement} disabled={disabled} onRegister={onRegister}/>
      <label className="block text-xs font-bold text-gray-700">代替時の注意事項（任意）<textarea value={note} disabled={disabled} onChange={event => onNote(event.target.value)} maxLength={500} rows={2} placeholder="口金・寸法・明るさなど" className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-base font-normal text-gray-900"/></label>
      <p className="text-xs text-gray-600">代替品は一覧から選ぶか、カメラでバーコード・QRコードを読み取って選びます。旧商品の残り在庫は、これまでどおり入出庫できます。</p>
    </div>}
    {dropped && <p role="status" className="border-t border-gray-200 p-3 text-xs font-bold text-amber-900">生産終了のチェックを外したので、{replacement ? `代替品「${inventoryProductLabel(replacement)}」` : '代替品'}と注意事項の設定は、「{saveLabel}」を押すと外れます。</p>}
  </div>;
}
