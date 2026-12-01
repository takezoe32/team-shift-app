import { taskCompletionActor } from './taskCompletionActor.mjs';
// 終了時の状況: a few words on how things stand when a task is finished (「無事に工事終わりました。」「部品が足りず
// 作業完了していません。」). A task cannot be finished without it. It is saved on the task as completionNote and shown in
// 終了履歴 and on the calendar. 「本日の作業終了」 of a period task has its own note and is not part of this.
export const FINISH_NOTE_MAX = 200;
export const cleanFinishNote = value => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, FINISH_NOTE_MAX);
export function requireFinishNote(value) {
  const note = cleanFinishNote(value);
  if (!note) throw new Error('終了時の状況を入力してください。');
  return note;
}
// The fields of a task that change when it is finished (completed = true, the note is required) or put back to
// unfinished (the note is removed, so the next finish asks for a new one).
export const completionChange = (completed, completedAt, actor, note) => ({
  completed: !!completed, completedAt: completed ? completedAt : null, ...(actor ? taskCompletionActor(!!completed, actor) : {}),
  completionNote: completed ? requireFinishNote(note) : '',
});
