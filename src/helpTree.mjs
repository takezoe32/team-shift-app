// The 使い方 page is a tree: categories, and under each the topics that open when pressed.
// `only` names who sees a topic: 'reportOwner' is the one account that makes the daily report.
export const HELP_TREE = [
  { id: 'cat-start', title: 'はじめに', topics: [
    { id: 'help-flow', title: '全体の流れ' },
    { id: 'help-menu', title: '下のメニューの見方' },
    { id: 'help-viewer', title: '「閲覧のみ」の人ができること' },
    { id: 'help-support', title: '保存できない・迷ったとき' }
  ] },
  { id: 'cat-calendar', title: 'カレンダー', topics: [
    { id: 'help-calendar', title: '予定を見る' },
    { id: 'help-calendar-list', title: '下の一覧の並び方' },
    { id: 'help-memo', title: 'みんなの連絡メモ' }
  ] },
  { id: 'cat-task', title: 'タスク', topics: [
    { id: 'help-daily', title: '個人タスクを登録する' },
    { id: 'help-partner', title: 'パートナータスクを登録する' },
    { id: 'help-finish', title: '終わったら「タスクを終了」を押す' },
    { id: 'help-period', title: '何日かにわたる作業・繰り返し' },
    { id: 'help-schedule', title: 'パートナーの日程を変更する' },
    { id: 'help-handoff', title: '申し送りを確認・追加する' },
    { id: 'help-product', title: '使った商品を記録する' },
    { id: 'help-private', title: '自分だけの個人メモ' },
    { id: 'help-task-who', title: 'だれが何をできるか' }
  ] },
  { id: 'cat-shift', title: 'シフト', topics: [
    { id: 'help-shift', title: 'シフトを見る・変更する' },
    { id: 'help-dayplan', title: '全体の予定を書く' },
    { id: 'help-leave', title: '休みの集計を見る' }
  ] },
  { id: 'cat-inventory', title: '在庫管理', topics: [
    { id: 'help-stock-find', title: '商品を探す' },
    { id: 'help-stock-count', title: '在庫数を変える' },
    { id: 'help-stock-register', title: '商品を登録・編集する' },
    { id: 'help-stock-replace', title: '生産終了・代替品・補充商品' },
    { id: 'help-stock-history', title: '在庫変動履歴を見る' }
  ] },
  { id: 'cat-more', title: 'その他のメニュー', topics: [
    { id: 'help-history', title: '終了履歴を見る' },
    { id: 'help-report-today', title: '本日の日報（途中経過）' },
    { id: 'help-receipt', title: 'レシート取込' },
    { id: 'help-meter', title: '検針' },
    { id: 'help-updates', title: '更新一覧を見る' },
    { id: 'help-settings', title: '設定' },
    { id: 'help-report', title: '管理者用：日報を作成する', only: 'reportOwner' }
  ] },
  { id: 'cat-line', title: 'LINE', topics: [
    { id: 'help-line', title: 'LINEから登録・追記する' }
  ] }
];

export const helpTopics = () => HELP_TREE.flatMap(category => category.topics);

export function categoryOf(topicId) {
  return HELP_TREE.find(category => category.topics.some(topic => topic.id === topicId))?.id || null;
}

// Opening a topic also opens the category it is in; an unknown topic opens nothing.
export function openTopic(open, topicId) {
  const category = categoryOf(topicId);
  return category ? new Set([...open, category, topicId]) : new Set(open);
}

export function toggleId(open, id) {
  const next = new Set(open);
  if (next.has(id)) next.delete(id); else next.add(id);
  return next;
}

export const allOpen = () => new Set([...HELP_TREE.map(category => category.id), ...helpTopics().map(topic => topic.id)]);

// The topic the page should start on: the one named after # in the address, or the LINE topic
// when the user has just come back from LINE連携 (/?line_link=…#help-line).
export function topicFromLocation(hash, search) {
  const id = String(hash || '').replace(/^#/, '');
  if (categoryOf(id)) return id;
  return new URLSearchParams(String(search || '')).has('line_link') ? 'help-line' : null;
}
