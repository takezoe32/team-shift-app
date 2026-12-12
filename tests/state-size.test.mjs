import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATE_LIMIT_BYTES, valueBytes, stateSizes, capacityLevel, sizeText } from '../src/stateSize.mjs';
test('容量の数え方：Firestoreの決まりどおり（文字はUTF-8＋1、数は8、真偽・空は1）', () => {
  assert.equal(valueBytes('abc'), 4);
  assert.equal(valueBytes('あい'), 7);
  assert.equal(valueBytes(''), 1);
  assert.equal(valueBytes(12.5), 8);
  assert.equal(valueBytes(true), 1);
  assert.equal(valueBytes(null), 1);
  assert.equal(valueBytes(undefined), 0);
  assert.equal(valueBytes(['abc', 1]), 12);
  // A map: each field name (UTF-8 + 1) and its value.
  assert.equal(valueBytes({ a: 'b', 名前: 1 }), 2 + 2 + 7 + 8);
  // A Firestore timestamp is 8 bytes whatever it holds.
  assert.equal(valueBytes({ seconds: 1, nanoseconds: 2, toMillis() { return 1000; } }), 8);
  assert.equal(valueBytes({ list: [{ x: null }] }), 5 + 2 + 1);
});
test('容量の内訳：大きい順、個人タスクとシフトは分ける、合計は上限に対する割合つき', () => {
  const data = {
    debugLogs: [{ id: 'log_1', message: 'x'.repeat(1000) }],
    teamData: { tasks: { '2026-12-01': { u1: [{ id: 't1', text: 'あ'.repeat(100) }] } }, shifts: { '2026-12-01': { u1: 'work' } } },
    partnerItems: [{ id: 'p1' }],
    somethingNew: 'abc'
  };
  const result = stateSizes(data);
  assert.equal(result.limit, STATE_LIMIT_BYTES);
  assert.equal(result.parts[0].key, 'debugLogs');
  assert.equal(result.parts[0].label, '調査ログ');
  assert.deepEqual(result.parts.map(part => part.key).sort(), ['debugLogs', 'partnerItems', 'somethingNew', 'teamData.shifts', 'teamData.tasks'].sort());
  assert.equal(result.parts.find(part => part.key === 'teamData.tasks').label, '個人タスク');
  assert.equal(result.parts.find(part => part.key === 'somethingNew').label, 'その他（somethingNew）');
  for (let index = 1; index < result.parts.length; index++) assert.ok(result.parts[index - 1].bytes >= result.parts[index].bytes);
  // The parts and the fixed cost of the document add up to the total.
  assert.equal(result.total, result.parts.reduce((sum, part) => sum + part.bytes, 0) + result.overhead);
  assert.equal(result.percent, Math.round(result.total / STATE_LIMIT_BYTES * 1000) / 10);
  assert.deepEqual(stateSizes(null), { total: 0, limit: STATE_LIMIT_BYTES, percent: 0, overhead: 0, parts: [] });
});
test('容量の段階と表示', () => {
  assert.equal(capacityLevel(50), 'ok');
  assert.equal(capacityLevel(84.9), 'ok');
  assert.equal(capacityLevel(85), 'warn');
  assert.equal(capacityLevel(97.9), 'warn');
  assert.equal(capacityLevel(98), 'full');
  assert.equal(capacityLevel(100.1), 'full');
  assert.equal(sizeText(0), '0 KB');
  assert.equal(sizeText(512), '0.5 KB');
  assert.equal(sizeText(10240), '10 KB');
  assert.equal(sizeText(1048576), '1,024 KB');
});
test('容量の数え方：絵文字（4バイト）と記号も正しく数える', () => {
  assert.equal(valueBytes('📷'), 5);
  assert.equal(valueBytes('é'), 3);
  assert.equal(valueBytes('a📷あ'), 1 + 4 + 3 + 1);
  for (const text of ['管理課App', '〜・（）', '😀😀', 'ｱｲｳ', '']) assert.equal(valueBytes(text), new TextEncoder().encode(text).length + 1, text);
});
