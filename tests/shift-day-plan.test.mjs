import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY_PLAN_MAX, cleanDayPlan, planDayPlan, dayPlanLogText, dayPlanColumns, dayPlanRowChars } from '../src/shiftDayPlan.mjs';

const manager = { id: 'm1', name: '竹添 三剛', canManageShift: true };
const at = '2026-12-08T01:00:00.000Z';

test('全体の予定：シフトを変更できる人が、その日の予定を追加・変更・削除できる', () => {
  const added = planDayPlan({}, '2026-12-08', '消防訓練', '', manager, at);
  assert.equal(added.changed, true);
  assert.equal(added.text, '消防訓練');
  assert.deepEqual(added.next, { '2026-12-08': '消防訓練' });
  assert.equal(added.monthKey, '2026_12');
  assert.equal(added.log.type, 'plan');
  assert.equal(added.log.actorUid, 'm1');
  assert.equal(added.log.actorName, '竹添 三剛');
  assert.equal(added.log.targetDate, '2026-12-08');
  assert.equal(added.log.oldText, '');
  assert.equal(added.log.newText, '消防訓練');
  assert.equal(added.log.timestamp, at);
  assert.match(added.log.id, /^shiftlog_/);

  const changed = planDayPlan(added.next, '2026-12-08', '消防訓練 10時', '消防訓練', manager, at);
  assert.deepEqual(changed.next, { '2026-12-08': '消防訓練 10時' });
  assert.equal(changed.log.oldText, '消防訓練');

  // ほかの日はそのまま。空にして保存すると、その日の予定が消える
  const other = { '2026-12-08': '消防訓練', '2026-12-24': '館内清掃' };
  const removed = planDayPlan(other, '2026-12-08', '', '消防訓練', manager, at);
  assert.equal(removed.text, '');
  assert.deepEqual(removed.next, { '2026-12-24': '館内清掃' });
  assert.equal(removed.log.newText, '');
  assert.deepEqual(other, { '2026-12-08': '消防訓練', '2026-12-24': '館内清掃' });
});

test('全体の予定：内容が同じなら何も保存しない（ログも増やさない）', () => {
  const same = planDayPlan({ '2026-12-08': '消防訓練' }, '2026-12-08', '  消防訓練\n\n', '消防訓練', manager, at);
  assert.equal(same.changed, false);
  assert.equal(same.log, null);
  assert.equal(planDayPlan(undefined, '2026-12-08', '   ', '', manager, at).changed, false);
});

test('全体の予定：権限のない人・ログインしていない人は変更できない', () => {
  assert.throws(() => planDayPlan({}, '2026-12-08', '消防訓練', '', { id: 'u2', name: '一般' }, at), /シフトを変更できる/);
  assert.throws(() => planDayPlan({}, '2026-12-08', '消防訓練', '', { id: 'v', canManageShift: true, readOnly: true }, at), /シフトを変更できる/);
  assert.throws(() => planDayPlan({}, '2026-12-08', '消防訓練', '', null, at), /ログイン/);
});

test('全体の予定：ほかの人が先に変えていたら上書きしない。日付や長さがおかしいものは断る', () => {
  const current = { '2026-12-08': '館内清掃' };
  assert.throws(() => planDayPlan(current, '2026-12-08', '消防訓練', '', manager, at), /ほかの人/);
  assert.throws(() => planDayPlan({}, '2026-12-08', '消防訓練', '館内清掃', manager, at), /ほかの人/);
  assert.deepEqual(current, { '2026-12-08': '館内清掃' });
  assert.throws(() => planDayPlan({}, '2026-12-32', '消防訓練', '', manager, at), /日付/);
  assert.throws(() => planDayPlan({}, '2026-2-8', '消防訓練', '', manager, at), /日付/);
  assert.throws(() => planDayPlan({}, '2026-12-08', 'あ'.repeat(DAY_PLAN_MAX + 1), '', manager, at), new RegExp(DAY_PLAN_MAX + '文字'));
  assert.equal(planDayPlan({}, '2026-12-08', 'あ'.repeat(DAY_PLAN_MAX), '', manager, at).changed, true);
});

test('全体の予定：前後の空白と空の行を取り除く', () => {
  assert.equal(cleanDayPlan('  消防訓練 \r\n\r\n 10時  \n'), '消防訓練\n10時');
  assert.equal(cleanDayPlan('　館内清掃　'), '館内清掃');
  assert.equal(cleanDayPlan(null), '');
});

test('変更ログの文章：追加・変更・削除で言い方を変える', () => {
  assert.equal(dayPlanLogText({ oldText: '', newText: '消防訓練' }), '全体の予定に「消防訓練」を追加');
  assert.equal(dayPlanLogText({ oldText: '消防訓練', newText: '消防訓練\n10時' }), '全体の予定を「消防訓練」→「消防訓練 10時」に変更');
  assert.equal(dayPlanLogText({ oldText: '消防訓練', newText: '' }), '全体の予定「消防訓練」を削除');
});

test('縦書きの行の高さ：その月でいちばん長い行が、途中で折れずに1列で入る高さにする', () => {
  // 予定がなくても、押して書き込める高さを残す
  assert.equal(dayPlanRowChars([]), 4);
  assert.equal(dayPlanRowChars(['清掃']), 4);
  // 「イベント設営」（6文字）は、イベント／設営 に分けず1列で書く
  assert.equal(dayPlanRowChars(['イベント設営', '5S']), 6);
  assert.equal(dayPlanColumns('イベント設営', 6), 1);
  // 入力した人が改行したところだけ、次の列になる
  assert.equal(dayPlanRowChars(['消防訓練\n十時から\n全員参加']), 4);
  assert.equal(dayPlanColumns('消防訓練\n十時から\n全員参加', 4), 3);
  // 半角の数字も1文字として数える（縦書きでは1文字ずつ立てて並べる）
  assert.equal(dayPlanRowChars(['消防訓練\n10時から\n全員参加']), 5);
  // 高さの上限（12文字）より長い行だけは、12文字ごとに次の列へ折り返す
  assert.equal(dayPlanRowChars(['あ'.repeat(12)]), 12);
  assert.equal(dayPlanRowChars(['あ'.repeat(13)]), 12);
  assert.equal(dayPlanColumns('あ'.repeat(13), 12), 2);
  // 3列を超える分は表では切れる（押すと全文が見える）
  assert.equal(dayPlanRowChars(['あ'.repeat(40)]), 12);
  assert.equal(dayPlanColumns('あ'.repeat(40), 12), 4);
  assert.equal(dayPlanColumns('', 12), 0);
});
