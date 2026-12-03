import { inventoryProductLabel } from '../inventoryProduct.mjs';

// On a product of 在庫一覧 that is counted together with its 代替品 (or, for a 代替品, with the old products it replaces):
// the sum it is judged by for 補充商品. status: the product's entry of inventoryStockStatus (inventoryStockGroup.mjs).
// Nothing is shown for a product that stands on its own.
export default function InventorySharedStock({ status }) {
  if (!status || (!status.head && !status.members.length)) return null;
  const names = items => items.map(item => '「' + inventoryProductLabel(item) + '」').join('・');
  return <div className={`mt-1.5 rounded-lg border p-2 text-xs ${status.groupLow ? 'border-red-200 bg-white text-red-700' : 'border-blue-200 bg-blue-50 text-blue-900'}`}>
    <div className="font-bold">{status.head ? `代替品${names([status.head])}と合わせた在庫` : `旧商品${names(status.members)}と合わせた在庫`}：合計{status.total}個</div>
    <div className="mt-0.5">{status.head
      ? (status.groupLow ? '合計が発注基準以下です。補充は代替品で行うため、補充商品には代替品を表示しています。' : '在庫の不足は、代替品と合計して判定します（この商品だけでは補充商品に出ません）。')
      : '補充が必要かどうかは、この合計で判定します。'}</div>
  </div>;
}
