// One-line text of the chosen 担当者 for the short entry form: the names in the list's order, the signed-in person marked （自分）.
// '' = nobody chosen.
export function assigneeSummary(ids, users, selfId) {
  const chosen = new Set(Array.isArray(ids) ? ids : []);
  return (Array.isArray(users) ? users : []).filter(user => user?.id && chosen.has(user.id)).map(user => (user.name || '') + (user.id === selfId ? '（自分）' : '')).join('・');
}
// Names of the folded (optional) entries that hold a value, shown as 「入力あり」 while the fold is closed
// so that nothing is saved without being seen. entries: [label, value][].
export const filledLabels = entries => (Array.isArray(entries) ? entries : []).filter(([, value]) => !!value).map(([label]) => label);
