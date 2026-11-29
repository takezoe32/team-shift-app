import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIFT_COLOR_GROUPS, SHIFT_COLORS } from '../src/shiftColors.mjs';
// The eight colours the app had before: shift names already saved with them must still be found in the list.
const before = ['bg-orange-100 text-orange-700 border-orange-200', 'bg-blue-100 text-blue-700 border-blue-200', 'bg-purple-100 text-purple-700 border-purple-200', 'bg-indigo-100 text-indigo-700 border-indigo-200', 'bg-green-100 text-green-700 border-green-200', 'bg-pink-100 text-pink-700 border-pink-200', 'bg-teal-100 text-teal-700 border-teal-200', 'bg-red-50 text-red-600 border-red-100'];
test('シフトの色：今までの8色は残し、うすい色と強い色の2グループで増やす', () => {
  assert.deepEqual(SHIFT_COLOR_GROUPS.map(group => group.name), ['うすい色', '強い色']);
  for (const color of before) assert.ok(SHIFT_COLORS.includes(color), color);
  assert.equal(SHIFT_COLORS[0], before[0]); // the colour a new shift name starts with
  assert.ok(SHIFT_COLORS.length >= 30, String(SHIFT_COLORS.length));
  assert.ok(SHIFT_COLOR_GROUPS[1].colors.length >= 15);
});
test('どの色も 背景・文字・枠 の3つを持ち、名前と色は重複しない', () => {
  const all = SHIFT_COLOR_GROUPS.flatMap(group => group.colors);
  for (const [name, color] of all) {
    assert.ok(name, color);
    assert.match(color, /^bg-[a-z]+-\d{2,3} text-(white|[a-z]+-\d{2,3}) border-[a-z]+-\d{2,3}$/, color);
  }
  assert.equal(new Set(all.map(([, color]) => color)).size, all.length);
  assert.equal(new Set(all.map(([name]) => name)).size, all.length);
  assert.deepEqual(SHIFT_COLORS, all.map(([, color]) => color));
});
test('強い色は、濃い背景に白い文字か、明るい背景に黒い文字', () => {
  for (const [, color] of SHIFT_COLOR_GROUPS[1].colors) {
    const shade = Number(color.match(/^bg-[a-z]+-(\d+)/)[1]);
    assert.ok(shade >= 400, color);
    assert.match(color, shade >= 600 ? / text-white / : / text-gray-900 /, color);
  }
});
