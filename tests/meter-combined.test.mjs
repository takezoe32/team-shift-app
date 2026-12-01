import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMBINED_FIELDS, combinedMapFields, combinedPoints, combinedBook, splitValues, previewMonthly, sameMonthlyBook, saveBoth } from '../src/meterCombined.mjs';
import { METER_FIELDS } from '../src/meterReadings.mjs';
import { MONTHLY_INPUT_FIELDS } from '../src/meterMonthly.mjs';

const dailySnap = (current = {}) => ({ date: '2026-12-01', previousDate: '2026-11-30', current: { 'electric-reading': null, 'gas-main': null, ...current }, previous: { 'electric-reading': 500, 'gas-main': 10 }, formulas: {}, revision: 'D1' });
const monthlySnap = (over = {}) => ({ month: '2026-12', previousMonth: '2026-11', sheet: 'S', current: { 'm-training': null, 'm-electric': null, 'm-gas-main': null }, previous: { 'm-training': 100, 'm-electric': 100500, 'm-gas-main': 9 }, formulas: {}, sources: { 'm-electric': null, 'm-gas-main': null }, revision: 'M1', ...over });

test('一緒に表示する項目は、毎朝の全項目と毎月の入力項目（idは重ならない）', () => {
  assert.equal(COMBINED_FIELDS.length, METER_FIELDS.length + MONTHLY_INPUT_FIELDS.length);
  assert.equal(new Set(COMBINED_FIELDS.map(f => f.id)).size, COMBINED_FIELDS.length);
});
test('マップ用の項目：毎朝は系統名つき、毎月は「毎月」つきで前月の値と比べる', () => {
  const fields = combinedMapFields('12月度の前月（11月度）');
  const daily = fields.find(f => f.id === 'h-water'), monthly = fields.find(f => f.id === 'm-training');
  assert.deepEqual(daily, { id: 'h-water', group: 'H系統・水道', label: '検針値', unit: '' });
  assert.equal(fields.find(f => f.id === 'electric-reading').group, '本館系統・電気');
  assert.deepEqual(monthly, { id: 'm-training', group: '毎月・電気', label: '② 研修棟', unit: '', previousLabel: '前月', previousText: '12月度の前月（11月度）' });
  assert.equal(fields.length, COMBINED_FIELDS.length);
});
test('番号：毎月の番号は同じ数字が毎朝にあってもぶつからず、表示は元の数字のまま', () => {
  const daily = [{ n: 13, name: 'ガスボイラー', x: .8, y: .35, fields: ['gas-boiler'] }], monthly = [{ n: 13, name: 'ガスバンケット主厨房', x: .18, y: .65, fields: ['m-gas-banquet-kitchen'] }, { n: 2, name: '高圧研修棟', x: .87, y: .39, fields: ['m-training'] }];
  const points = combinedPoints(daily, monthly);
  assert.deepEqual(points.map(p => [p.n, p.label, p.book, p.name]), [[13, '13', 'daily', 'ガスボイラー'], [1013, '13', 'monthly', 'ガスバンケット主厨房'], [1002, '2', 'monthly', '高圧研修棟']]);
  assert.equal(new Set(points.map(p => p.n)).size, 3);
  assert.deepEqual(combinedPoints(undefined, null), []);
  // The originals are not changed.
  assert.deepEqual(monthly[0], { n: 13, name: 'ガスバンケット主厨房', x: .18, y: .65, fields: ['m-gas-banquet-kitchen'] });
});
test('2つの原本の値を1つにまとめ、入力は原本ごとに振り分ける', () => {
  const book = combinedBook(dailySnap({ 'gas-main': 12 }), monthlySnap({ formulas: { 'm-training': true } }));
  assert.equal(book.current['gas-main'], 12); assert.equal(book.current['m-training'], null);
  assert.equal(book.previous['electric-reading'], 500); assert.equal(book.previous['m-training'], 100);
  assert.equal(book.formulas['m-training'], true);
  assert.deepEqual(splitValues({ 'gas-main': '13', 'm-training': '120', 'm-electric': '5', unknown: '1' }), { daily: { 'gas-main': '13' }, monthly: { 'm-training': '120' } });
});
test('1日は、今入力した毎朝の値を毎月への転記の見込みに使う（全日電力は一周分を足す）', () => {
  const preview = previewMonthly(monthlySnap(), { 'electric-reading': '700.5', 'gas-main': '11', 'gas-banquet': '' }, '2026-12-01');
  assert.equal(preview.sources['m-electric'], 100700.5); assert.equal(preview.sources['m-gas-main'], 11);
  // Not the 1st of that month: the transfer does not use today's values.
  assert.deepEqual(previewMonthly(monthlySnap(), { 'gas-main': '11' }, '2026-12-02').sources, monthlySnap().sources);
  assert.deepEqual(previewMonthly(monthlySnap(), { 'gas-main': '11' }, '2026-11-01').sources, monthlySnap().sources);
  // A value that is not a number leaves the source as it was.
  assert.equal(previewMonthly(monthlySnap({ sources: { 'm-gas-main': 8 } }), { 'gas-main': 'abc' }, '2026-12-01').sources['m-gas-main'], 8);
});
test('毎月の原本が読込時から変わったかは、転記元（毎朝の値）を除いて比べる', () => {
  assert.equal(sameMonthlyBook(monthlySnap(), monthlySnap({ sources: { 'm-gas-main': 11 }, revision: 'M2' })), true);
  assert.equal(sameMonthlyBook(monthlySnap(), monthlySnap({ current: { 'm-training': 5, 'm-electric': null, 'm-gas-main': null } })), false);
});
const recorder = (monthlyAfter, fail = {}) => { const calls = []; return { calls,
  post: async body => { calls.push(['post', body.kind || 'daily', body]); if (fail[body.kind || 'daily']) throw new Error(fail[body.kind || 'daily']); return body.kind === 'monthly' ? { ...monthlyAfter, revision: 'M3', saved: true } : { ...dailySnap({ 'gas-main': 11 }), revision: 'D2' }; },
  readMonthly: async () => { calls.push(['read']); if (fail.read) throw new Error(fail.read); return monthlyAfter; } }; };
test('保存：1日は 毎朝→毎月を読み直し→毎月 の順。毎月には毎朝の値が転記される', async () => {
  const fresh = monthlySnap({ sources: { 'm-electric': null, 'm-gas-main': 11 }, revision: 'M2' }), io = recorder(fresh);
  const result = await saveBoth({ values: { 'gas-main': '11', 'm-training': '120' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-01', partial: false, ...io });
  assert.deepEqual(io.calls.map(c => c.slice(0, 2).join(':')), ['post:daily', 'read', 'post:monthly']);
  assert.deepEqual(io.calls[0][2], { date: '2026-12-01', values: { 'gas-main': '11' }, final: true, revision: 'D1' });
  assert.deepEqual(io.calls[2][2], { kind: 'monthly', month: '2026-12', values: { 'm-training': '120' }, final: true, revision: 'M2' });
  assert.equal(result.daily.revision, 'D2'); assert.equal(result.monthly.revision, 'M3');
});
test('保存：1日以外は毎月を読み直さない。変更のない原本には送らない', async () => {
  let io = recorder(monthlySnap());
  await saveBoth({ values: { 'gas-main': '11', 'm-training': '120' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-02', partial: true, ...io });
  assert.deepEqual(io.calls.map(c => c.slice(0, 2).join(':')), ['post:daily', 'post:monthly']);
  assert.equal(io.calls[0][2].final, false); assert.equal(io.calls[1][2].revision, 'M1');
  io = recorder(monthlySnap());
  const onlyMonthly = await saveBoth({ values: { 'm-training': '120' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-02', partial: true, ...io });
  assert.deepEqual(io.calls.map(c => c.slice(0, 2).join(':')), ['post:monthly']); assert.equal(onlyMonthly.daily, null);
  io = recorder(monthlySnap());
  const onlyDaily = await saveBoth({ values: { 'gas-main': '11' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-02', partial: true, ...io });
  assert.deepEqual(io.calls.map(c => c.slice(0, 2).join(':')), ['post:daily']); assert.equal(onlyDaily.monthly, null);
  await assert.rejects(saveBoth({ values: {}, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-02', partial: false, ...recorder(monthlySnap()) }), /変更した検針値がありません/);
});
test('保存：毎朝だけ保存できて毎月で失敗したら、その旨を伝え、保存できた毎朝の結果を返す', async () => {
  const io = recorder(monthlySnap(), { monthly: '同じ月の保存が進行中です。' });
  await assert.rejects(saveBoth({ values: { 'gas-main': '11', 'm-training': '120' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-02', partial: false, ...io }),
    error => { assert.match(error.message, /毎朝検針は保存しました/); assert.match(error.message, /同じ月の保存が進行中です/); assert.equal(error.saved.daily.revision, 'D2'); return true; });
  // The monthly book was changed by someone else while the round was going on: it is not overwritten.
  const changed = recorder(monthlySnap({ current: { 'm-training': 99, 'm-electric': null, 'm-gas-main': null } }));
  await assert.rejects(saveBoth({ values: { 'gas-main': '11', 'm-training': '120' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-01', partial: false, ...changed }),
    error => { assert.match(error.message, /毎月検針の原本が他の人によって変更されました/); assert.equal(error.saved.daily.revision, 'D2'); return true; });
  assert.deepEqual(changed.calls.map(c => c.slice(0, 2).join(':')), ['post:daily', 'read']);
  // A failure of the daily save is passed on as it is (nothing was saved).
  await assert.rejects(saveBoth({ values: { 'gas-main': '11' }, daily: dailySnap(), monthly: monthlySnap(), dailyDate: '2026-12-02', partial: false, ...recorder(monthlySnap(), { daily: '原本が他の人によって変更されました。' }) }),
    error => { assert.equal(error.message, '原本が他の人によって変更されました。'); assert.equal(error.saved, undefined); return true; });
});
