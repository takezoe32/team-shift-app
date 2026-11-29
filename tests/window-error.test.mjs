import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isHarmlessWindowError } from '../src/windowError.mjs';

test('ResizeObserver の「測り直しを次の描画に回した」という知らせは、エラーとして扱わない', () => {
  assert.equal(isHarmlessWindowError('ResizeObserver loop completed with undelivered notifications.'), true);
  assert.equal(isHarmlessWindowError('ResizeObserver loop limit exceeded'), true);
  assert.equal(isHarmlessWindowError('Uncaught ResizeObserver loop limit exceeded'), true);
});
test('ほかのエラーは今までどおり記録・通知する', () => {
  for (const message of ['Uncaught ReferenceError: setSelectedDate is not defined', 'NotFoundError: The object can not be found here.', 'Uncaught ', 'ResizeObserver is not defined', 'Script error.', '', null, undefined, 42]) assert.equal(isHarmlessWindowError(message), false, String(message));
});
