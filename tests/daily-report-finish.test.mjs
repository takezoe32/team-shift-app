import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectDailyReport, reportValueRanges } from '../src/dailyReport.mjs';
import { reportWorkText, reportWorkLayoutRequests, reportPeople, REPORT_NOTE_MAX } from '../src/dailyReportWork.mjs';

// 日報の1行は「題名　終了時の状況　担当者（終了：終了を押した人）」。来館業者の欄も同じ考え方。
const users = { u: { name: '竹添 三剛' }, v: { name: '高橋 信次' }, w: { name: '江藤 公二' } };
const day = '2026-12-02', at = '2026-12-02T14:38:00+09:00';
const cells = report => Object.fromEntries(reportValueRanges(report, {}, '2').map(item => [item.range.split('!')[1], item.values[0][0]]));

test('業務の行：題名・終了時の状況・担当者全員（終了：押した人）の順に書く', () => {
  const task = { id: 't', subject: '電球交換', assigneeIds: ['u', 'v', 'w'], completed: true, completedAt: at, completedByUid: 'u', completedByName: '竹添 三剛', completionNote: '無事に終わりました。' };
  const report = collectDailyReport({ users, teamData: { tasks: { [day]: { u: [task] } } } }, day);
  assert.equal(report.entries[0].note, '無事に終わりました。'); assert.equal(report.entries[0].finisher, '竹添');
  assert.equal(report.entries[0].names, '竹添・高橋・江藤');
  assert.equal(cells(report).E14, '電球交換　無事に終わりました。　竹添・高橋・江藤（終了：竹添）');
  const written = reportWorkLayoutRequests(1, report.entries).find(item => item.updateCells).updateCells;
  assert.equal(written.rows[0].values[2].userEnteredValue.stringValue, cells(report).E14);
});
test('担当者以外が終了したときも、担当者と終了した人の両方が分かる。型番は題名のすぐ後ろ', () => {
  const task = { id: 't', subject: '電球交換', assigneeIds: ['v'], completed: true, completedAt: at, completedByUid: 'w', completedByName: '江藤 公二', completionNote: '交換済み', productModelNumber: 'ABC-123' };
  const report = collectDailyReport({ users, teamData: { tasks: { [day]: { u: [task] } } } }, day);
  assert.equal(cells(report).E14, '電球交換　（ABC-123）　交換済み　高橋（終了：江藤）');
});
test('担当者が1人で本人が終了したときは、名前を2回書かない。終了した人の記録がない古いタスクは今までどおり', () => {
  const own = { id: 'a', subject: '点検', completed: true, completedAt: at, completedByUid: 'u', completedByName: '竹添 三剛', completionNote: '異常なし' };
  const old = { id: 'b', subject: '清掃', assigneeIds: ['u', 'v'], completed: true, completedAt: '2026-12-02T15:00:00+09:00' };
  const report = collectDailyReport({ users, teamData: { tasks: { [day]: { u: [own, old] } } } }, day);
  assert.equal(cells(report).E14, '点検　異常なし　竹添');
  assert.equal(cells(report).E15, '清掃　竹添・高橋');
  assert.equal(reportPeople({ names: '竹添・高橋', finisher: '' }), '竹添・高橋');
  assert.equal(reportPeople({ names: '', finisher: '竹添' }), '竹添');
  assert.equal(reportWorkText({ text: '点検', names: '竹添・平川' }), '点検　竹添・平川');
});
test('退職などで一覧にいない人が終了していても、記録された名前から書く', () => {
  const task = { id: 't', subject: '点検', assigneeIds: ['u'], completed: true, completedAt: at, completedByUid: 'gone', completedByName: '山田 太郎', completionNote: '完了' };
  const report = collectDailyReport({ users, teamData: { tasks: { [day]: { u: [task] } } } }, day);
  assert.equal(cells(report).E14, '点検　完了　竹添（終了：山田）');
});
test('本日の作業終了の行：その日の申し送りと、作業終了を押した人を書く（長い申し送りは1行にまとめて切る）', () => {
  const long = 'あ'.repeat(REPORT_NOTE_MAX + 30);
  const task = { id: 't', subject: '植栽剪定', assigneeIds: ['u', 'v'], periodStartDate: '2026-12-01', periodEndDate: '2026-12-05',
    dailyWork: { [day]: { date: day, completedAt: at, actorUid: 'v', actorName: '高橋 信次', subject: '植栽剪定', assigneeIds: ['u', 'v'], note: '1/3くらい\n刈りました。' }, '2026-12-01': { date: '2026-12-01', completedAt: '2026-12-01T17:00:00+09:00', actorUid: 'u', actorName: '竹添 三剛', subject: '植栽剪定', assigneeIds: ['u', 'v'], note: long } } };
  const source = { users, teamData: { tasks: { '2026-12-01': { u: [task] } } } };
  assert.equal(cells(collectDailyReport(source, day)).E14, '植栽剪定　12月2日 作業終了　1/3くらい 刈りました。　竹添・高橋（終了：高橋）');
  const first = collectDailyReport(source, '2026-12-01').entries[0];
  assert.equal(first.note, 'あ'.repeat(REPORT_NOTE_MAX) + '…'); assert.equal(first.finisher, '竹添');
  // No note for the day: the line has no empty gap.
  const plain = { ...task, dailyWork: { [day]: { ...task.dailyWork[day], note: '' } } };
  assert.equal(cells(collectDailyReport({ users, teamData: { tasks: { '2026-12-01': { u: [plain] } } } }, day)).E14, '植栽剪定　12月2日 作業終了　竹添・高橋（終了：高橋）');
});
test('期間タスクを終了した日は、終了時の状況と終了した人を書く（その日の作業終了の記録があっても）', () => {
  const task = { id: 't', subject: '植栽剪定', assigneeIds: ['u', 'v'], periodStartDate: '2026-12-01', periodEndDate: '2026-12-05', completed: true, completedAt: '2026-12-02T16:00:00+09:00', completedByUid: 'u', completedByName: '竹添 三剛', completionNote: 'すべて刈り終えました。',
    dailyWork: { [day]: { date: day, completedAt: at, actorUid: 'v', actorName: '高橋 信次', subject: '植栽剪定', assigneeIds: ['u', 'v'], note: '午前の分' } } };
  const entry = collectDailyReport({ users, teamData: { tasks: { '2026-12-01': { u: [task] } } } }, day).entries[0];
  assert.equal(entry.note, 'すべて刈り終えました。'); assert.equal(entry.finisher, '竹添');
});
test('来館業者の欄：【会社名】件名　終了時の状況（担当者／終了：押した人）', () => {
  const base = { partnerName: '設備会社', subject: '空調点検', assigneeUid: 'u', assigneeIds: ['u', 'v'], date: day, completed: true, completedAt: at, completionNote: '部品交換して完了。' };
  const report = collectDailyReport({ users, partnerItems: [
    { ...base, id: 'p1', completedByUid: 'w', completedByName: '江藤 公二' },
    { ...base, id: 'p2', assigneeIds: ['u'], completedByUid: 'u', completedByName: '竹添 三剛', completedAt: '2026-12-02T15:00:00+09:00' },
    { ...base, id: 'p3', completionNote: '', completedAt: '2026-12-02T16:00:00+09:00' },
  ] }, day);
  assert.equal(cells(report).C36, '【設備会社】空調点検　部品交換して完了。（竹添・高橋／終了：江藤）');
  assert.equal(cells(report).C37, '【設備会社】空調点検　部品交換して完了。（竹添）');
  assert.equal(cells(report).C38, '【設備会社】空調点検（竹添・高橋）');
});
test('終了していないタスクの一覧と添付の一覧は、今までどおり担当者だけ', () => {
  const task = { id: 't', subject: '植栽剪定', assigneeIds: ['u', 'v'], periodStartDate: '2026-12-01', periodEndDate: '2026-12-05', images: [{ imageUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg' }],
    dailyWork: { [day]: { date: day, completedAt: at, actorUid: 'v', actorName: '高橋 信次', subject: '植栽剪定', assigneeIds: ['u', 'v'], note: '途中' } } };
  const report = collectDailyReport({ users, teamData: { tasks: { '2026-12-01': { u: [task] } } } }, day);
  assert.equal(report.handoff[0].text, '植栽剪定'); assert.equal(report.handoff[0].names, '竹添・高橋');
  assert.equal(report.media[0].names, '竹添・高橋');
});
