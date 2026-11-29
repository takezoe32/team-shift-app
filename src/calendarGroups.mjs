// The lists under the calendar show today's items first; the overdue ones (未終了のまま) and the coming ones
// (これからの予定) are folded with their count. The order of the given list is kept inside each group.
// dayOf: item => 'YYYY-MM-DD' (the day it is shown on). An item without a day goes to upcoming so it never disappears.
export function splitCalendarList(items, dayOf, today) {
  const groups = { today: [], overdue: [], upcoming: [] };
  for (const item of Array.isArray(items) ? items : []) {
    const day = dayOf(item) || '';
    groups[day === today ? 'today' : day && day < today ? 'overdue' : 'upcoming'].push(item);
  }
  return groups;
}
