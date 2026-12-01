// 毎月検針の画面で、毎朝検針（今日の分）の番号も同じマップに出して回るための処理。
// The two books stay separate (their own files, their own save): this only puts their items and map points side by side,
// sends each typed value to its own book, and saves the daily book first because the monthly book copies from it.
import { METER_FIELDS, meterChanges, meterNumber } from './meterReadings.mjs';
import { MONTHLY_INPUT_FIELDS, MONTHLY_SHARED_FIELDS, monthlyChanges, monthlyOffset } from './meterMonthly.mjs';

export const COMBINED_FIELDS = [...METER_FIELDS, ...MONTHLY_INPUT_FIELDS];
const isDaily = id => METER_FIELDS.some(f => f.id === id), isMonthly = id => MONTHLY_INPUT_FIELDS.some(f => f.id === id);
// The items for the map page. Daily items compare with the previous day (the page's default wording); monthly items
// carry their own wording (前月).
export const combinedMapFields = previousMonthText => [
  ...METER_FIELDS.map(f => ({ id: f.id, group: (f.section === 'h' ? 'H系統' : '本館系統') + '・' + f.group, label: f.label, unit: f.unit })),
  ...MONTHLY_INPUT_FIELDS.map(f => ({ id: f.id, group: '毎月・' + f.group, label: f.label, unit: f.unit, previousLabel: '前月', previousText: previousMonthText })),
];
// One list of map points. A monthly point keeps the number it shows (label) but gets its own internal number, so a
// number used on both maps does not clash.
export const combinedPoints = (dailyPoints, monthlyPoints) => [
  ...(dailyPoints || []).map(p => ({ ...p, label: String(p.n), book: 'daily' })),
  ...(monthlyPoints || []).map(p => ({ ...p, n: 1000 + p.n, label: String(p.n), book: 'monthly' })),
];
export const combinedBook = (daily, monthly) => ({
  current: { ...daily?.current, ...monthly?.current }, previous: { ...daily?.previous, ...monthly?.previous }, formulas: { ...daily?.formulas, ...monthly?.formulas },
});
export function splitValues(values) {
  const daily = {}, monthly = {};
  for (const [id, value] of Object.entries(values || {})) { if (isDaily(id)) daily[id] = value; else if (isMonthly(id)) monthly[id] = value; }
  return { daily, monthly };
}
// On the 1st of the month the monthly book copies today's daily values: what is typed now is shown as the value that
// will be copied (the confirmation screen), before the daily book is saved.
export function previewMonthly(monthly, dailyValues, dailyDate) {
  if (!monthly || dailyDate !== monthly.month + '-01') return monthly;
  const sources = { ...monthly.sources };
  for (const f of MONTHLY_SHARED_FIELDS) {
    if (f.from === 'demand') continue;
    const n = meterNumber(dailyValues?.[f.from]);
    if (n !== null) sources[f.id] = Number((n + monthlyOffset(f.id, monthly.month)).toFixed(8));
  }
  return { ...monthly, sources };
}
// Whether the monthly book is still what was loaded, apart from the values copied from the daily book.
const bookOf = s => JSON.stringify([s?.month, s?.sheet, s?.current, s?.previous, s?.formulas]);
export const sameMonthlyBook = (a, b) => bookOf(a) === bookOf(b);
// Saves what changed: the daily book, then the monthly book. post(body) sends one save and returns the saved snapshot;
// readMonthly() reads the monthly book again (needed on the 1st: the daily save changes what the monthly book copies).
// Returns { daily, monthly, fresh }: the saved snapshots (null where nothing was sent) and the re-read monthly book.
export async function saveBoth({ values, daily, monthly, dailyDate, partial, post, readMonthly }) {
  const split = splitValues(values), result = { daily: null, monthly: null, fresh: null };
  if (Object.keys(meterChanges(split.daily, daily.current)).length) result.daily = await post({ date: dailyDate, values: split.daily, final: !partial, revision: daily.revision });
  try {
    let book = monthly;
    if (result.daily && dailyDate === monthly.month + '-01') {
      const fresh = await readMonthly();
      if (!sameMonthlyBook(fresh, monthly)) throw new Error('毎月検針の原本が他の人によって変更されました。入力は残しています。「再試行」で最新値と照合してから保存してください。');
      book = result.fresh = fresh;
    }
    if (Object.keys(monthlyChanges(split.monthly, book)).length) result.monthly = await post({ kind: 'monthly', month: monthly.month, values: split.monthly, final: !partial, revision: book.revision });
  } catch (error) {
    if (!result.daily) throw error;
    throw Object.assign(new Error('毎朝検針は保存しました。毎月検針は保存できませんでした：' + error.message), { saved: result });
  }
  if (!result.daily && !result.monthly) throw new Error(partial ? '原本と同じ値のため、途中保存する変更はありません。' : '変更した検針値がありません。');
  return result;
}
