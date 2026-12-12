import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEBUG_LOG_KEEP, DEBUG_LOG_TRIM_AT, needsDebugLogTrim, trimDebugLogs, compactDebugLog } from '../src/debugLogTrim.mjs';
const log = (n, extra = {}) => ({ id: 'log_' + n, timestamp: new Date(Date.UTC(2026, 9, 1, 0, n)).toISOString(), level: 'INFO', event: 'e', details: {}, ...extra });
test('調査ログ：増えすぎたときだけ整理する', () => {
  assert.ok(DEBUG_LOG_KEEP < DEBUG_LOG_TRIM_AT);
  assert.equal(needsDebugLogTrim(Array.from({ length: DEBUG_LOG_TRIM_AT }, (_, n) => log(n))), false);
  assert.equal(needsDebugLogTrim(Array.from({ length: DEBUG_LOG_TRIM_AT + 1 }, (_, n) => log(n))), true);
  assert.equal(needsDebugLogTrim(null), false);
  assert.equal(needsDebugLogTrim([]), false);
});
test('調査ログ：新しいものだけを残す（並びは古い順のまま）', () => {
  // Stored out of order: the newest are chosen by their time, not by their place.
  const logs = [log(5), log(1), log(4), log(2), log(3)];
  assert.deepEqual(trimDebugLogs(logs, 3).map(entry => entry.id), ['log_3', 'log_4', 'log_5']);
  assert.deepEqual(trimDebugLogs(logs, 10).map(entry => entry.id), ['log_1', 'log_2', 'log_3', 'log_4', 'log_5']);
  const many = Array.from({ length: 1000 }, (_, n) => log(n));
  const kept = trimDebugLogs(many);
  assert.equal(kept.length, DEBUG_LOG_KEEP);
  assert.equal(kept.at(-1).id, 'log_999');
  assert.equal(kept[0].id, 'log_' + (1000 - DEBUG_LOG_KEEP));
  assert.equal(many.length, 1000);
  // Broken entries do not stop the work, and they are not kept.
  assert.deepEqual(trimDebugLogs([null, log(1), 'x', log(2)], 5).map(entry => entry.id), ['log_1', 'log_2']);
  assert.deepEqual(trimDebugLogs(undefined), []);
});
test('調査ログ：長い文字（エラーの詳細など）は短くして残す', () => {
  const long = compactDebugLog(log(1, { userAgent: 'Mozilla', details: { stack: 'x'.repeat(5000), message: 'short', line: 12, nested: { text: 'y'.repeat(900) } } }));
  assert.equal(long.details.stack.length, 501);
  assert.ok(long.details.stack.endsWith('…'));
  assert.equal(long.details.message, 'short');
  assert.equal(long.details.line, 12);
  assert.equal(long.details.nested.text.length, 501);
  assert.equal(long.userAgent, 'Mozilla');
  assert.equal(long.id, 'log_1');
  // trimDebugLogs shortens the entries it keeps.
  assert.equal(trimDebugLogs([log(1, { details: { stack: 'x'.repeat(5000) } })], 5)[0].details.stack.length, 501);
  const same = log(2, { details: { message: 'ok' } });
  assert.deepEqual(compactDebugLog(same), same);
});
