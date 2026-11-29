import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitCalendarList } from '../src/calendarGroups.mjs';
const today = '2026-11-29';
test('カレンダー下の一覧を「今日・未終了・これから」に分け、並び順はそのまま保つ', () => {
  const items = [{ id: 'old2', day: '2026-10-16' }, { id: 'old1', day: '2026-10-06' }, { id: 'now1', day: today }, { id: 'now2', day: today }, { id: 'next', day: '2026-12-03' }, { id: 'far', day: '2027-01-19' }];
  const groups = splitCalendarList(items, item => item.day, today);
  assert.deepEqual(groups.today.map(i => i.id), ['now1', 'now2']);
  assert.deepEqual(groups.overdue.map(i => i.id), ['old2', 'old1']);
  assert.deepEqual(groups.upcoming.map(i => i.id), ['next', 'far']);
});
test('日付が分からないものは「これから」に入れて、見えなくならないようにする', () => {
  const groups = splitCalendarList([{ id: 'none', day: '' }, { id: 'undef' }], item => item.day, today);
  assert.deepEqual(groups.upcoming.map(i => i.id), ['none', 'undef']);
  assert.deepEqual(splitCalendarList(null, item => item.day, today), { today: [], overdue: [], upcoming: [] });
});
