const stockOf = item => Math.max(0, Number(item?.stock) || 0);
const minStockOf = item => Math.max(0, item?.minStock === undefined ? 2 : Number(item.minStock) || 0);

// 補充商品 of 在庫一覧 (decided 2026-12-03): a product that has a 代替品 is held as the same stock as its 代替品.
// The stocks of the 代替品 and of the old products it replaces are added up and judged by the 代替品's 発注基準数; when
// the sum is not enough, only the 代替品 — the product that can be bought — is listed as 補充商品.
// Returns Map(product id → {
//   low:      listed in 補充商品 (never an old product that has a 代替品)
//   total:    the stock it is judged by (its own, or the sum of its group)
//   groupLow: total is at or under the 発注基準数
//   head:     the 代替品 it is counted with, at the end of the chain (null for a product without one)
//   members:  the old products counted with it (for a 代替品; otherwise empty)
// }). A 代替品 that is not registered any more, or a chain that loops, leaves the product on its own.
export function inventoryStockStatus(items) {
  const byId = new Map(items.map(item => [item.id, item]));
  const headOf = item => {
    const seen = new Set([item.id]);
    let current = item;
    while (current.replacementProductId) {
      const next = byId.get(current.replacementProductId);
      if (!next || seen.has(next.id)) return null;
      seen.add(next.id);
      current = next;
    }
    return current === item ? null : current;
  };
  const heads = new Map(items.map(item => [item.id, headOf(item)]));
  const members = new Map();
  for (const item of items) { const head = heads.get(item.id); if (head) members.set(head.id, [...(members.get(head.id) || []), item]); }
  const result = new Map();
  for (const item of items) {
    const head = heads.get(item.id), group = head ? [head, ...members.get(head.id)] : [item, ...(members.get(item.id) || [])];
    const total = group.reduce((sum, member) => sum + stockOf(member), 0), groupLow = total <= minStockOf(head || item);
    result.set(item.id, { low: !head && groupLow, total, groupLow, head, members: head ? [] : members.get(item.id) || [] });
  }
  return result;
}
