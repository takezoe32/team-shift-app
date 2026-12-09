import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UPDATE_LOG, updateMonths, updateDayLabel } from '../src/updateLog.mjs';
const validDay = day => /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(day + 'T12:00:00Z').toISOString().slice(0, 10) === day;
test('更新一覧：日付は正しく、新しい順で、重複がない', () => {
  assert.ok(UPDATE_LOG.length > 0);
  UPDATE_LOG.forEach((entry, index) => {
    assert.ok(validDay(entry.date), entry.date);
    if (index) assert.ok(UPDATE_LOG[index - 1].date > entry.date, `${UPDATE_LOG[index - 1].date} の次に ${entry.date}`);
  });
});
test('更新一覧：どの日にも内容があり、1件は短い1文', () => {
  const seen = new Set();
  for (const entry of UPDATE_LOG) {
    assert.ok(Array.isArray(entry.items) && entry.items.length > 0, entry.date);
    for (const item of entry.items) {
      assert.equal(typeof item, 'string');
      assert.equal(item, item.trim(), entry.date);
      assert.ok(item.length >= 5 && item.length <= 70, `${entry.date}：${item}（${item.length}文字）`);
      assert.ok(!seen.has(item), `重複：${item}`);
      seen.add(item);
    }
  }
});
test('更新一覧：月ごとにまとめる（新しい月が先、件数つき）', () => {
  const months = updateMonths([
    { date: '2026-12-09', items: ['あいうえお', 'かきくけこ'] },
    { date: '2026-12-01', items: ['さしすせそ'] },
    { date: '2026-11-29', items: ['たちつてと'] }
  ]);
  assert.deepEqual(months.map(month => [month.month, month.label, month.count, month.days.length]), [['2026-12', '2026年12月', 3, 2], ['2026-11', '2026年11月', 1, 1]]);
  assert.equal(months[0].days[0].date, '2026-12-09');
  assert.deepEqual(updateMonths([]), []);
  // The real list: every day is in exactly one month.
  assert.equal(updateMonths().reduce((sum, month) => sum + month.days.length, 0), UPDATE_LOG.length);
});
test('更新一覧：日付の見出しは「12月9日（水）」', () => {
  assert.equal(updateDayLabel('2026-12-09'), '12月9日（水）');
  assert.equal(updateDayLabel('2026-10-04'), '10月4日（日）');
  assert.equal(updateDayLabel(''), '');
});
