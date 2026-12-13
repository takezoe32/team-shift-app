import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIFT_LOG_KEEP, SHIFT_LOG_TRIM_AT, shiftLogOldestMonth, needsShiftLogTrim, trimShiftLogs } from '../src/shiftLogTrim.mjs';
const log = (n, extra = {}) => ({ id: 'shiftlog_' + n, timestamp: new Date(Date.UTC(2026, 11, 1, 0, n)).toISOString(), type: 'single', ...extra });
const list = count => Array.from({ length: count }, (_, n) => log(n));
test('シフト変更の記録：残すのは今月と前の2か月、それより先の月', () => {
  assert.equal(shiftLogOldestMonth('2026-12-13'), '2026_10');
  assert.equal(shiftLogOldestMonth('2027-01-05'), '2026_11');
  assert.equal(shiftLogOldestMonth('2027-02-28'), '2026_12');
  assert.equal(shiftLogOldestMonth('2027-03-01'), '2027_01');
});
test('シフト変更の記録：増えすぎた月か、古い月があるときだけ整理する', () => {
  assert.ok(SHIFT_LOG_KEEP < SHIFT_LOG_TRIM_AT);
  assert.equal(needsShiftLogTrim({ '2026_12': list(SHIFT_LOG_TRIM_AT) }, '2026-12-13'), false);
  assert.equal(needsShiftLogTrim({ '2026_12': list(SHIFT_LOG_TRIM_AT + 1) }, '2026-12-13'), true);
  assert.equal(needsShiftLogTrim({ '2026_09': list(1) }, '2026-12-13'), true);
  assert.equal(needsShiftLogTrim({ '2026_10': list(1), '2027_03': list(2) }, '2026-12-13'), false);
  assert.equal(needsShiftLogTrim({}, '2026-12-13'), false);
  assert.equal(needsShiftLogTrim(null, '2026-12-13'), false);
  // Without today's date nothing is judged old.
  assert.equal(needsShiftLogTrim({ '2020_01': list(1) }, ''), false);
});
test('シフト変更の記録：月ごとに新しいものだけを残し、古い月は消す', () => {
  const logs = { '2026_08': list(3), '2026_09': list(5), '2026_10': list(4), '2026_12': list(100), '2027_01': list(2) };
  const result = trimShiftLogs(logs, '2026-12-13');
  assert.deepEqual(Object.keys(result).sort(), ['2026_10', '2026_12', '2027_01']);
  assert.equal(result['2026_10'].length, 4);
  assert.equal(result['2026_12'].length, SHIFT_LOG_KEEP);
  assert.equal(result['2026_12'].at(-1).id, 'shiftlog_99');
  assert.equal(result['2026_12'][0].id, 'shiftlog_' + (100 - SHIFT_LOG_KEEP));
  assert.equal(logs['2026_12'].length, 100);
  // Chosen by time, not by place; broken entries are dropped.
  const mixed = trimShiftLogs({ '2026_12': [log(5), null, log(1), log(9), 'x', log(3)] }, '2026-12-13', 2);
  assert.deepEqual(mixed['2026_12'].map(entry => entry.id), ['shiftlog_5', 'shiftlog_9']);
  // A key that is not a month and a value that is not a list are left as they are.
  assert.deepEqual(trimShiftLogs({ memo: 'x', other: list(2) }, '2026-12-13'), { memo: 'x', other: list(2) });
  assert.deepEqual(trimShiftLogs(null, '2026-12-13'), {});
  // After the work nothing more needs doing.
  assert.equal(needsShiftLogTrim(result, '2026-12-13'), false);
});
