import { taskCreatorName } from '../taskCreator.mjs';
// 「作成：山田 太郎」 beside 担当 wherever a task is shown. users: the members as a map by id or as a list.
// short: the family name only (the lists that show 担当 that way). A task from before creators were recorded,
// with nothing that tells who made it, says 記録なし.
export default function TaskCreator({ task, users, short = false, className = '' }) {
  const name = taskCreatorName(task, users, task?.ownerUid);
  return <span className={className}>作成：{name ? (short ? name.split(/[ \u3000]/)[0] : name) : '記録なし'}</span>;
}
