import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FINISH_NOTE_MAX, cleanFinishNote, requireFinishNote, completionChange } from '../src/finishNote.mjs';
import { planPartnerTaskAction } from '../src/partnerTaskActions.mjs';
import { planCompletedTaskReopen } from '../src/completedTaskReopen.mjs';
import { taskHistoryEntries } from '../src/taskHistory.mjs';
import { filterHistory } from '../src/completedTaskSearch.mjs';

test('終了時の状況：前後の空白を取り、改行は1つの空白にし、長すぎる分は切る', () => {
  assert.equal(cleanFinishNote('  無事に工事終わりました。 \n'), '無事に工事終わりました。');
  assert.equal(cleanFinishNote('部品が足りず\n作業完了していません'), '部品が足りず 作業完了していません');
  assert.equal(cleanFinishNote(null), ''); assert.equal(cleanFinishNote(undefined), ''); assert.equal(cleanFinishNote('　 \n'), '');
  assert.equal(cleanFinishNote('あ'.repeat(FINISH_NOTE_MAX + 50)).length, FINISH_NOTE_MAX);
});
test('終了時の状況が空のままでは終了できない', () => {
  for (const empty of ['', '   ', '　', '\n', null, undefined]) assert.throws(() => requireFinishNote(empty), /終了時の状況を入力/);
  assert.equal(requireFinishNote(' 完了 '), '完了');
});
test('終了の記録：終了するときは状況が必須。未終了に戻すときは状況を消す', () => {
  const actor = { id: 'u1', name: '竹添' };
  const done = completionChange(true, '2026-12-01T03:00:00Z', actor, ' 無事に終わりました ');
  assert.equal(done.completed, true); assert.equal(done.completedAt, '2026-12-01T03:00:00Z'); assert.equal(done.completionNote, '無事に終わりました');
  assert.equal(done.completedByUid, 'u1');
  assert.throws(() => completionChange(true, '2026-12-01T03:00:00Z', actor, ' '), /終了時の状況を入力/);
  const back = completionChange(false, null, actor, 'ignored');
  assert.equal(back.completed, false); assert.equal(back.completedAt, null); assert.equal(back.completionNote, '');
});
test('パートナータスクの終了にも状況が必須で、タスクに残る', () => {
  const items = [{ id: 'p', subject: '点検' }, { id: 'other' }];
  assert.throws(() => planPartnerTaskAction(items, 'p', 'complete', 'now'), /終了時の状況を入力/);
  assert.throws(() => planPartnerTaskAction(items, 'p', 'complete', 'now', null, '  '), /終了時の状況を入力/);
  const next = planPartnerTaskAction(items, 'p', 'complete', 'now', null, '部品が足りず作業完了していません');
  assert.deepEqual(next[0], { id: 'p', subject: '点検', completed: true, completedAt: 'now', completionNote: '部品が足りず作業完了していません' });
  // Deleting needs no note; a task finished by someone else in the meantime is left as it is.
  assert.deepEqual(planPartnerTaskAction(items, 'p', 'delete'), [items[1]]);
  assert.equal(planPartnerTaskAction([{ id: 'p', completed: true, completionNote: '先の人' }], 'p', 'complete', 'later', null, '後の人'), null);
});
test('未終了に戻すと、終了時の状況は消える', () => {
  const actor = { id: 'u1', name: '竹添' };
  const partner = planCompletedTaskReopen({ partnerItems: [{ id: 'p', completed: true, completedAt: 'x', completionNote: '完了' }] }, { type: 'partner', id: 'p' }, actor);
  assert.equal(partner.partnerItems[0].completed, false); assert.equal(partner.partnerItems[0].completionNote, '');
  const member = planCompletedTaskReopen({ teamData: { tasks: { '2026-12-01': { u1: [{ id: 't', completed: true, completedAt: 'x', completionNote: '完了' }] } } } }, { type: 'member', id: 't', date: '2026-12-01', ownerUid: 'u1' }, actor);
  assert.equal(member.teamData.tasks['2026-12-01'].u1[0].completionNote, '');
});
test('終了履歴：状況は「タスク終了」の記録に付き、キーワード検索でも探せる', () => {
  const base = { id: 't', date: '2026-12-01', title: '空調工事', completedAt: '2026-12-01T03:00:00Z', finishNote: '部品が足りず作業完了していません', assigneeNames: [] };
  const entries = taskHistoryEntries(base, { completed: true, dailyWork: { '2026-11-30': { completedAt: '2026-11-30T03:00:00Z', note: '配管まで' } } });
  assert.equal(entries[0].finishNote, '部品が足りず作業完了していません');
  assert.equal(entries[1].historyKind, 'daily'); assert.equal(entries[1].finishNote, '');
  assert.deepEqual(filterHistory(entries, '部品').map(entry => entry.historyKind), ['complete']);
});

// The dialog opens on top of whatever screen 「タスクを終了」 was pressed on. The 登録・終了 screen (QuickEntry) is itself a
// high layer: when the dialog was under it, the dialog could not be seen and its dark area covered the bottom menu.
test('終了時の状況の入力画面は、ほかのどの画面よりも手前に出る', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../src/', import.meta.url);
  const layers = fs.readdirSync(dir, { recursive: true }).map(name => String(name).split(/[\\/]/).join('/')).filter(name => /\.jsx?$/.test(name) && !/(^|\/)zz-/.test(name))
    .flatMap(name => [...fs.readFileSync(new URL(name, dir), 'utf8').matchAll(/\bz-(?:\[(\d+)\]|(\d+))(?![\w-])/g)].map(match => ({ name, z: Number(match[1] ?? match[2]) })));
  const dialog = layers.filter(layer => layer.name === 'components/FinishNoteDialog.jsx');
  assert.equal(dialog.length, 1);
  const highest = layers.filter(layer => layer.name !== 'components/FinishNoteDialog.jsx').sort((a, b) => b.z - a.z)[0];
  assert.ok(highest.z >= 100, 'the other layers were read');
  assert.ok(dialog[0].z > highest.z, `入力画面 z-${dialog[0].z} は ${highest.name} の z-${highest.z} より手前でなければならない`);
});
