// 全体の予定: one short text per day for the whole team, written 縦書き in a row under the members' shifts.
// Kept in shared_state.shiftDayPlans as { 'YYYY-MM-DD': text }; a day without a plan has no key.
// Only the members who may change shifts (checkCanManageShift) add, change and delete it.

export const DAY_PLAN_MAX = 40;

const length = text => [...text].length;

// Trims each line and drops the empty ones (a line becomes one 縦書き column).
export function cleanDayPlan(text) {
  return String(text ?? '').split(/\r\n?|\n/).map(line => line.replace(/^[\s　]+|[\s　]+$/g, '')).filter(Boolean).join('\n');
}

const validDate = dateStr => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
};

// What saving `text` for `dateStr` changes. current: the stored map as it is now; baseText: what the editor showed
// when it was opened (someone else's newer change is never overwritten). actor: { id, name, canManageShift, readOnly }.
// Returns { changed, text, next, monthKey, log } — text '' means the day's plan is deleted; log is the shift-log entry.
export function planDayPlan(current, dateStr, text, baseText, actor, now = new Date().toISOString()) {
  if (!actor?.id) throw new Error('ログインしてから保存してください。');
  if (!actor.canManageShift || actor.readOnly) throw new Error('全体の予定は、シフトを変更できるメンバーだけが変更できます。');
  if (!validDate(dateStr)) throw new Error('日付が正しくありません。');
  const plans = current && typeof current === 'object' ? current : {};
  const before = cleanDayPlan(plans[dateStr]);
  if (before !== cleanDayPlan(baseText)) throw new Error('ほかの人がこの日の予定を変更しました。最新の内容を確認してから、もう一度入力してください。');
  const next = cleanDayPlan(text);
  if (length(next.replace(/\n/g, '')) > DAY_PLAN_MAX) throw new Error(`全体の予定は${DAY_PLAN_MAX}文字以内で入力してください。`);
  const monthKey = dateStr.slice(0, 7).replace('-', '_');
  if (next === before) return { changed: false, text: before, next: plans, monthKey, log: null };
  const map = { ...plans };
  if (next) map[dateStr] = next; else delete map[dateStr];
  const log = { id: `shiftlog_${Date.parse(now) || Date.now()}_${Math.random().toString(36).slice(2, 8)}`, timestamp: now, type: 'plan', actorUid: actor.id, actorName: actor.name || '不明なユーザー', targetDate: dateStr, oldText: before, newText: next };
  return { changed: true, text: next, next: map, monthKey, log };
}

// The words of a 'plan' entry in the shift log (after 「〇〇が2026/12/08の」).
export function dayPlanLogText(log) {
  const quote = text => '「' + String(text || '').replace(/\n/g, ' ') + '」';
  if (!log?.oldText) return `全体の予定に${quote(log?.newText)}を追加`;
  if (!log.newText) return `全体の予定${quote(log.oldText)}を削除`;
  return `全体の予定を${quote(log.oldText)}→${quote(log.newText)}に変更`;
}

// How many 縦書き columns a text takes when a column holds `rowChars` characters (each line starts a new column).
export function dayPlanColumns(text, rowChars) {
  return cleanDayPlan(text).split('\n').filter(Boolean).reduce((sum, line) => sum + Math.ceil(length(line) / rowChars), 0);
}

// The height of the row, in characters: the longest line of the month's plans, so that a line is written in one column
// and only the line breaks the writer typed start a new one (「イベント設営」 is never split). Between min and max:
// a line longer than max wraps every max characters.
export function dayPlanRowChars(texts, min = 4, max = 12) {
  const longest = Math.max(0, ...texts.flatMap(text => cleanDayPlan(text).split('\n').map(length)));
  return Math.min(max, Math.max(min, longest));
}
