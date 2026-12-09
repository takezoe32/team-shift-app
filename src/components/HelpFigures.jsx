// The figures of the 使い方 page. Each is a simplified drawing of a screen: the names and numbers in
// them are made up, the labels are the ones the real screen shows.
import { Figure, Screen, Btn, Field, Flow, Mark, Marked } from './HelpParts';

const NAV = ['カレンダー', 'シフト', 'タスク', '在庫管理', 'その他'];
const vertical = { writingMode: 'vertical-rl', textOrientation: 'upright' };

function NavBar({ active, marks = {} }) {
  return <div className="flex border-t-2 border-gray-200 bg-white">{NAV.map(label => <div key={label} className={`relative flex-1 pt-3 pb-2 text-center text-[10px] font-bold ${label === active ? 'text-blue-600 bg-blue-50' : 'text-gray-500'}`}>{label === 'その他' ? '•••' : '■'}<br/>{label}{marks[label] && <Mark n={marks[label]} className="absolute -top-2.5 left-1/2 -translate-x-1/2"/>}</div>)}</div>;
}

export function FlowFigure() {
  return <Figure title="このアプリの使い方の流れ">
    <Flow items={[
      { title: '① 予定を見る', text: '「カレンダー」で出勤・休みと、その日のタスクを確認' },
      { title: '② 作業を登録する', text: '「タスク」で個人タスク・パートナータスクを登録' },
      { title: '③ 終わったら「タスクを終了」', text: '「終了時の状況」を一言入れて終了', tone: 'green' },
      { title: '④ 記録が残る', text: '「終了履歴」と日報に自動で入る', tone: 'amber' }
    ]}/>
  </Figure>;
}

// The bottom menu and what is behind each button. The list under the drawing is real: pressing a line opens its topic.
export function MenuFigure({ go }) {
  const branches = [
    { n: 1, label: 'カレンダー', text: '出勤・休みと、その日のタスクを見る', topic: 'help-calendar' },
    { n: 2, label: 'シフト', text: 'シフトを変更できる人と「閲覧のみ」の人だけに出ます', topic: 'help-shift' },
    { n: 3, label: 'タスク', text: '個人タスク・パートナータスク・個人メモの登録と終了', topic: 'help-daily' },
    { n: 4, label: '在庫管理', text: '押すと「登録」「在庫一覧」「在庫変動履歴」が出ます', topic: 'help-stock-find' },
    { n: 5, label: 'その他', text: '押すと下の6つが出ます', children: [
      { label: '終了履歴', topic: 'help-history' },
      { label: '本日の日報（途中経過）', topic: 'help-report-today' },
      { label: 'レシート取込（テスト中）', topic: 'help-receipt' },
      { label: '検針（会社のアカウントの人だけ）', topic: 'help-meter' },
      { label: '更新一覧', topic: 'help-updates' },
      { label: '設定（管理者・エリアMだけ）', topic: 'help-settings' }
    ] }
  ];
  return <figure className="rounded-2xl border border-slate-300 bg-slate-100 p-2 sm:p-4 space-y-3">
    <figcaption className="text-sm font-bold text-slate-600">図：画面のいちばん下のメニュー（下の一覧を押すと、その説明が開きます）</figcaption>
    <div aria-hidden="true" className="select-none mx-auto max-w-md rounded-2xl border-4 border-slate-700 overflow-hidden"><div className="bg-white px-3 py-4 text-center text-xs text-gray-400">（各画面の内容）</div><NavBar active="カレンダー" marks={{ カレンダー: 1, シフト: 2, タスク: 3, 在庫管理: 4, その他: 5 }}/></div>
    <ul className="rounded-xl bg-white p-2 space-y-1">
      {branches.map(branch => <li key={branch.label}>
        {branch.topic
          ? <button type="button" onClick={() => go(branch.topic)} className="w-full min-h-12 flex items-center gap-2 rounded-lg px-2 py-1.5 text-left active:bg-blue-50"><Mark n={branch.n}/><span className="min-w-0"><span className="font-bold text-blue-800 underline underline-offset-2">{branch.label}</span><span className="block text-sm text-gray-600">{branch.text}</span></span></button>
          : <div className="flex items-center gap-2 px-2 py-1.5"><Mark n={branch.n}/><span className="min-w-0"><span className="font-bold text-gray-900">{branch.label}</span><span className="block text-sm text-gray-600">{branch.text}</span></span></div>}
        {branch.children && <ul className="ml-4 border-l-2 border-blue-200">{branch.children.map(child => <li key={child.label} className="flex items-center"><span className="w-3 border-t-2 border-blue-200" aria-hidden="true"/><button type="button" onClick={() => go(child.topic)} className="flex-1 min-h-11 rounded-lg px-2 text-left font-bold text-blue-800 underline underline-offset-2 active:bg-blue-50">{child.label}</button></li>)}</ul>}
      </li>)}
    </ul>
  </figure>;
}

/* ---------- カレンダー ---------- */

function Heading({ children, right }) {
  return <div className="flex items-center justify-between text-xs font-bold"><span>{children}</span>{right && <span className="font-normal text-gray-500">{right}</span>}</div>;
}
function FoldLine({ tone = 'gray', children }) {
  return <div className={`rounded-lg px-2 py-1.5 text-xs font-bold ${tone === 'orange' ? 'bg-orange-50 text-orange-800 border border-orange-200' : 'bg-gray-50 text-gray-700 border border-gray-200'}`}>{children}</div>;
}

export function CalendarFigure() {
  const days = ['6', '7', '8', '9', '10', '11', '12'];
  return <Figure title="カレンダーの画面（上から順に）" legend={[
    '「みんなの連絡メモ」です。書いて「保存」を押すと、全員に共有されます。',
    'メモの下に、その日に検針を保存した人と時刻が出ます（日付が変わると消えます）。',
    'カレンダーです。マスには自分のシフトが出ます。日付を押すと、その日の出勤者とタスクが開きます。',
    '「パートナータスク」の一覧です。',
    '「本日のタスク（全員）」の一覧です。カードを押すと、詳しい内容が開きます。'
  ]}>
    <Screen title="カレンダー">
      <div className="flex items-center justify-between font-bold"><span>‹</span><span>2026年 12月</span><span>›</span></div>
      <Marked n={[1, 2]} className="rounded-lg border border-yellow-300 bg-yellow-50 p-2 space-y-1"><Heading right="全員に共有">みんなの連絡メモ</Heading><div className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs text-gray-500">明日10時から消防訓練です</div><div className="rounded-md bg-green-100 px-2 py-1 text-[11px] font-bold text-green-800">毎朝検針 保存完了 山田 08:12</div></Marked>
      <Marked n={3} className="rounded-lg border border-gray-300 text-center text-[11px]">
        <div className="grid grid-cols-7 bg-gray-100 font-bold rounded-t-lg">{['日', '月', '火', '水', '木', '金', '土'].map(week => <div key={week} className="py-0.5">{week}</div>)}</div>
        <div className="grid grid-cols-7">{days.map(day => <div key={day} className="border-t border-gray-200 py-1 leading-tight"><span className={day === '8' ? 'inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white font-bold' : ''}>{day}</span><br/><span className="text-[9px] text-blue-700">{day === '6' || day === '12' ? '休み' : '出勤'}</span></div>)}</div>
      </Marked>
      <Marked n={4} className="space-y-1"><Heading right="2件">パートナータスク</Heading><div className="rounded-lg border border-purple-200 bg-purple-50 px-2 py-1 text-[11px]"><b>今日</b> 10:00 〜 12:00<br/>〇〇設備 ／ 1階ロビーでエアコン点検</div></Marked>
      <Marked n={5} className="space-y-1"><Heading right="3件">本日のタスク（全員）</Heading><div className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px]"><b>今日</b> 終了予定 15:00<br/>1階ロビーの電球交換<br/><span className="text-gray-600">担当：山田 ／ 詳細を開く ›</span></div></Marked>
    </Screen>
  </Figure>;
}

export function CalendarDayFigure() {
  return <Figure title="日付を押すと開く画面" legend={[
    '「‹」「›」で前の日・次の日に移ります。「×」で閉じます。',
    'その日に出勤する人です。',
    'その日の個人タスクとパートナータスクです。右上に「終了済み」「今日・期間中」「未終了」「予定」のどれかが出ます。',
    '「詳細・申し送りを開く ›」で、くわしい内容が開きます。'
  ]}>
    <Screen>
      <Marked n={1} className="flex items-center justify-between font-bold"><span>‹</span><span>2026/12/08（火）</span><span>› ×</span></Marked>
      <Marked n={2} className="rounded-lg bg-gray-50 p-2 text-xs"><b>出勤者</b><br/>山田・鈴木</Marked>
      <Marked n={[3, 4]} className="space-y-1"><div className="text-xs font-bold">個人タスク（1件）</div><div className="rounded-lg border border-gray-200 p-2 text-[11px] space-y-0.5"><div className="flex justify-between gap-1"><b>1階ロビーの電球交換</b><span className="shrink-0 rounded bg-blue-100 px-1 font-bold text-blue-800">今日・期間中</span></div><div className="text-gray-600">担当：山田</div><div className="font-bold text-blue-700">詳細・申し送りを開く ›</div></div></Marked>
      <div className="text-xs font-bold">パートナータスク（1件）</div>
    </Screen>
  </Figure>;
}

export function CalendarListFigure() {
  return <Figure title="カレンダーの下の一覧の並び方" legend={[
    'いちばん上は「未終了のまま」です。期限を過ぎて、まだ終わっていないものです。重要なタスクがあると「うち重要 ○件」と出ます。',
    'その下に、今日の分が開いた状態で並びます。',
    '最後は「これからの予定」です。先の日付のタスクが入ります。',
    '「＋」の付いた見出しは、押すと開きます。開くと「－」に変わります。'
  ]}>
    <Screen>
      <Heading right="6件">本日のタスク（全員）</Heading>
      <Marked n={1}><FoldLine tone="orange">＋ 未終了のまま（2件） うち重要 1件</FoldLine></Marked>
      <Marked n={2} className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[11px]"><b>今日</b> 終了予定 15:00<br/>1階ロビーの電球交換<br/><span className="text-gray-600">申し送り（12/8 山田）：電球は倉庫にあります</span></Marked>
      <Marked n={[3, 4]} className="py-2"><FoldLine>＋ これからの予定（3件）</FoldLine></Marked>
    </Screen>
  </Figure>;
}

/* ---------- タスク ---------- */

function Required({ done }) {
  return <span className={`ml-1 rounded px-1 text-[10px] font-bold ${done ? 'bg-green-100 text-green-800' : 'bg-yellow-200 text-yellow-900'}`}>{done ? '必須・入力済み' : '必須・未入力'}</span>;
}

export function TaskFormFigure() {
  return <Figure title="個人タスクの登録の画面" legend={[
    '登録する種類を選びます。',
    '「＋ 新しく登録」が登録、「✓ タスクを終了」が終了の画面です。',
    '作業の内容を書きます。黄色の「必須・未入力」は、入力すると緑の「必須・入力済み」に変わります。',
    '担当者は、最初は自分です。変えるときは「変更」を押します。',
    '日付は、最初は今日です。',
    '重要・写真・繰り返し・期間・使用する商品などは、ここを押すと入力できます。',
    '最後に「登録する」を押します。'
  ]}>
    <Screen title="タスク">
      <Marked n={1} className="grid grid-cols-3 gap-1"><Btn tone="blue">個人タスク</Btn><Btn tone="white">パートナータスク</Btn><Btn tone="white">個人メモ</Btn></Marked>
      <Marked n={2} className="grid grid-cols-2 gap-1"><Btn tone="blue">＋ 新しく登録</Btn><Btn tone="white">✓ タスクを終了</Btn></Marked>
      <Marked n={3}><div className="text-[11px] font-bold">どこで？どんな内容？<Required/></div><div className="rounded-md border-2 border-yellow-400 bg-white px-2 py-1.5 text-xs text-gray-400">例：1階ロビーの電球交換</div></Marked>
      <Marked n={4}><div className="text-[11px] font-bold">担当者<Required done/></div><div className="flex items-center justify-between rounded-md border border-gray-300 px-2 py-1 text-xs"><span>山田（自分）</span><Btn tone="gray">変更</Btn></div></Marked>
      <Marked n={5}><div className="text-[11px] font-bold">日付<Required done/></div><div className="rounded-md border border-gray-300 px-2 py-1.5 text-xs">2026/12/08</div></Marked>
      <Marked n={6} className="rounded-lg border border-dashed border-blue-400 px-2 py-1.5 text-center text-xs font-bold text-blue-700">＋ ほかの項目も入力する</Marked>
      <Marked n={7}><Btn tone="blue" className="w-full py-2">登録する</Btn></Marked>
    </Screen>
  </Figure>;
}

export function TaskCardFigure() {
  return <Figure title="「✓ タスクを終了」の一覧に出るカード" legend={[
    '件名と、日付・担当・終了予定です。期限を過ぎたものにはオレンジの「未終了」が付きます。',
    '申し送りがあれば最新の申し送り、なければ登録した内容が出ます。',
    '作業が終わったら、緑の「タスクを終了」を押します。',
    '「＋ くわしく」を押すと、内容・申し送りの履歴・担当者の変更・添付が開き、鉛筆（編集）とごみ箱（削除）のマークが出ます。'
  ]}>
    <Screen>
      <div className="text-xs font-bold">終わったタスクを選ぶ</div>
      <div className="rounded-xl border border-gray-300 p-2 space-y-1.5">
        <Marked n={1} className="-mr-2 pr-2"><div className="font-bold">1階ロビーの電球交換</div><div className="text-[11px] text-gray-600">今日 ・ 担当 山田 ・ 終了予定 15:00</div></Marked>
        <Marked n={2} className="-mr-2 pr-2 text-[11px] text-gray-700">申し送り（12/8 山田）：電球は倉庫にあります</Marked>
        <Marked n={[3, 4]} className="-mr-2 pr-2 flex items-center justify-between gap-2 py-2"><Btn tone="green">タスクを終了</Btn><span className="rounded-lg border border-dashed border-blue-400 px-2 py-1 text-xs font-bold text-blue-700">＋ くわしく</span></Marked>
      </div>
    </Screen>
  </Figure>;
}

export function FinishFigure() {
  return <Figure title="「タスクを終了」を押すと開く画面" legend={[
    '終了するタスクの件名です。まちがいがないか確認します。',
    '「終了時の状況」を一言で入れます。入れるまで、緑のボタンは押せません。',
    '緑の「タスクを終了」を押すと、終了します。やめるときは「キャンセル」を押します。'
  ]}>
    <Screen>
      <div className="font-bold">タスクを終了</div>
      <Marked n={1} className="rounded-md bg-gray-100 px-2 py-1.5 text-xs">1階ロビーの電球交換</Marked>
      <Marked n={2}><div className="text-[11px] font-bold">終了時の状況<Required/></div><div className="rounded-md border-2 border-yellow-400 bg-white px-2 py-1.5 text-xs text-gray-400">例：無事に工事終わりました。</div></Marked>
      <Marked n={3} className="grid grid-cols-2 gap-1.5"><Btn tone="white">キャンセル</Btn><Btn tone="green">タスクを終了</Btn></Marked>
    </Screen>
  </Figure>;
}

function PeriodDay({ label, button, tone }) {
  return <div className="flex-1 min-w-0 text-center"><div className="text-[11px] font-bold text-gray-600">{label}</div><div className={`mt-1 rounded-lg px-1 py-2 text-[11px] font-bold leading-tight ${tone}`}>{button}</div></div>;
}

export function PeriodFigure() {
  return <Figure title="何日かにわたる作業（例：12月1日〜3日）">
    <div className="rounded-xl bg-white p-2 space-y-2">
      <div className="rounded-full bg-blue-600 px-3 py-1 text-center text-xs font-bold text-white">作業期間：12/1 〜 12/3（1つのタスクが続きます）</div>
      <div className="flex gap-1.5">
        <PeriodDay label="12/1（1日目）" button="本日の作業終了" tone="bg-green-100 text-green-900 border border-green-400"/>
        <PeriodDay label="12/2（2日目）" button="本日の作業終了" tone="bg-green-100 text-green-900 border border-green-400"/>
        <PeriodDay label="12/3（最終日）" button="期間全体を終了" tone="bg-green-600 text-white"/>
      </div>
      <p className="text-xs text-gray-700 leading-relaxed">毎日の終わりに「本日の作業終了」を押します（タスクは続きます）。すべて終わったら「期間全体を終了」を押します。自動では終了しません。</p>
    </div>
  </Figure>;
}

export function HandoffFigure() {
  return <Figure title="申し送りは、古いものが上・新しいものが下に並びます" legend={['これまでの申し送りです。書いた人と日付が付きます。', '新しく伝えたいことは「今回の申し送り・追記」に書きます。前の内容は消さずに残します。']}>
    <Screen>
      <Marked n={1} className="space-y-1"><div className="text-xs font-bold">申し送り（古い順）</div><div className="rounded-md bg-gray-50 px-2 py-1 text-[11px]">12/7 佐藤：部品を発注しました</div><div className="rounded-md bg-gray-50 px-2 py-1 text-[11px]">12/8 山田：部品が届きました。明日取り付けます</div></Marked>
      <Marked n={2}><Field label="今回の申し送り・追記（任意）" value="ここに書きます"/></Marked>
      <Btn tone="blue" className="w-full">変更を保存</Btn>
    </Screen>
  </Figure>;
}

/* ---------- シフト ---------- */

const SHIFT_DAYS = [['8', '火'], ['9', '水'], ['10', '木'], ['11', '金']];
const CHIP = { 出勤: 'bg-blue-100 text-blue-800', 休み: 'bg-gray-200 text-gray-700', 有給: 'bg-green-100 text-green-800', 講習: 'bg-purple-100 text-purple-800' };
const SHIFT_ROWS = [['山田', ['出勤', '出勤', '休み', '出勤']], ['佐藤', ['休み', '出勤', '出勤', '有給']], ['鈴木', ['出勤', '講習', '出勤', '休み']]];
const SHIFT_PLANS = ['', '消防訓練', '', 'イベント設営'];

export function ShiftFigure() {
  return <Figure title="シフトの画面" legend={[
    '「‹」「›」で、前の月・次の月に切り替えます。',
    '「休みの集計を見る」で、有給・休みなどの日数を確認できます。',
    'シフトを変えるときは、その人のその日のマス（図の赤い枠）を押します。変更できる人だけが押せます。',
    'いちばん下の行が「全体の予定」です。日を押すと、その日の予定を書けます。',
    '表の下に「シフト変更ログ」があり、だれが・いつ・何を変えたかが残ります。'
  ]}>
    <Screen title="シフト" wide>
      <Marked n={1} className="flex items-center justify-between rounded-lg bg-purple-50 px-2 py-1.5 font-bold text-purple-800"><span>‹</span><span>シフト管理 (2026年12月)</span><span>›</span></Marked>
      <Marked n={2}><Btn tone="white" className="w-full border-purple-300 text-purple-800">休みの集計を見る（有給・休み・冬休み・夏休み）</Btn></Marked>
      <div className="rounded-lg border border-gray-300 text-[11px]">
        <div className="grid grid-cols-[4.2rem_repeat(4,minmax(0,1fr))] bg-gray-100 font-bold text-center rounded-t-lg"><div className="p-1 text-left">メンバー</div>{SHIFT_DAYS.map(([day, week]) => <div key={day} className="p-1 leading-tight">{day}<br/><span className="text-[9px] text-gray-500">{week}</span></div>)}</div>
        <Marked n={3}>{SHIFT_ROWS.map(([name, shifts], row) => <div key={name} className="grid grid-cols-[4.2rem_repeat(4,minmax(0,1fr))] border-t border-gray-200 items-center text-center"><div className="p-1 text-left font-bold">{name}</div>{shifts.map((shift, index) => <div key={index} className="p-0.5"><span className={`block rounded py-1 font-bold ${CHIP[shift]} ${row === 0 && index === 1 ? 'ring-2 ring-rose-600' : ''}`}>{shift}</span></div>)}</div>)}</Marked>
        <Marked n={4} className="grid grid-cols-[4.2rem_repeat(4,minmax(0,1fr))] border-t-2 border-amber-400 bg-amber-50 text-center rounded-b-lg"><div className="p-1 text-left font-bold text-amber-900 leading-tight">全体の予定</div>{SHIFT_PLANS.map((plan, index) => <div key={index} className="flex justify-center p-1 min-h-[6.5em]">{plan ? <span className="font-bold leading-none" style={vertical}>{plan}</span> : <span className="self-center text-gray-400 font-bold">＋</span>}</div>)}</Marked>
      </div>
      <Marked n={5} className="rounded-lg border border-gray-200 bg-gray-50 p-2 text-[11px]"><div className="font-bold">シフト変更ログ（12月分）</div><div className="text-gray-600">2026/12/08 14:05:09 山田が2026/12/10の佐藤のシフトを出勤→休みに変更</div></Marked>
    </Screen>
  </Figure>;
}

function PlanBox({ typed, columns, note }) {
  return <div className="flex-1 min-w-0 rounded-xl bg-white p-2 space-y-2 text-center">
    <div className="text-[11px] font-bold text-gray-600">入力した内容</div>
    <div className="rounded-md border border-gray-300 px-2 py-1 text-xs text-left whitespace-pre-line min-h-10">{typed}</div>
    <div className="text-lg font-black text-blue-600 leading-none">↓</div>
    <div className="text-[11px] font-bold text-gray-600">表での見え方</div>
    <div className="mx-auto flex flex-row-reverse items-start justify-center gap-1 rounded-md border-2 border-amber-400 bg-amber-50 p-1.5 w-fit min-h-[7em]">{columns.map((column, index) => <span key={index} className="text-xs font-bold leading-none" style={vertical}>{column}</span>)}</div>
    <div className="text-[11px] text-gray-600 leading-snug">{note}</div>
  </div>;
}

// How typed lines become columns of vertical writing: the first line is the column on the right.
export function DayPlanFigure() {
  return <Figure title="「全体の予定」の書き方と、表での見え方">
    <div className="flex gap-2">
      <PlanBox typed="イベント設営" columns={['イベント設営']} note="改行しなければ、縦書きの1列になります。"/>
      <PlanBox typed={'消防訓練\n10時から'} columns={['消防訓練', '10時から']} note="改行したところで、次の列（左どなり）になります。"/>
    </div>
  </Figure>;
}

export function ShiftChangeFigure() {
  return <Figure title="シフトを変えるときに開く画面" legend={['変えないで閉じるときは「✕」を押します。', '変えたいシフトの名前を押します。押すとすぐに保存され、画面が閉じます。']}>
    <Screen>
      <Marked n={1} className="flex items-center justify-between font-bold"><span>山田 のシフト</span><span className="text-gray-500">✕</span></Marked>
      <div className="text-xs text-gray-600">2026/12/09 の予定を変更</div>
      <Marked n={2} className="grid grid-cols-3 gap-1.5">{['出勤', '休み', '夏休', '有給', '冬休', '講習'].map(name => <Btn key={name} tone="soft">{name}</Btn>)}</Marked>
    </Screen>
  </Figure>;
}

/* ---------- 在庫管理 ---------- */

function Fold({ children }) {
  return <div className="flex items-center justify-between rounded-lg border border-gray-300 bg-gray-50 px-2 py-1.5 text-xs font-bold"><span>{children}</span><span className="text-blue-700">▼ 開く</span></div>;
}

export function StockListFigure() {
  return <Figure title="在庫一覧の画面（上から順に）" legend={[
    '商品名・型番・バーコード番号を入れて探します。1文字から候補が出ます。',
    '「カメラで読取」で、バーコードやTOTOのQRコードを読み取って探せます。',
    '一覧の並び順を選べます（種類・商品名順／棚番号順）。',
    '商品は3つの一覧に分かれています。最初は閉じているので、「▼ 開く」を押します。'
  ]}>
    <Screen title="在庫管理 ▶ 在庫一覧">
      <div className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs font-bold text-gray-600">共通QRコード・在庫操作リンク ▼</div>
      <Marked n={[1, 2]} className="rounded-lg border border-blue-200 bg-blue-50 p-2 space-y-1.5">
        <div className="text-xs font-bold">商品を探す（商品名・型番・バーコード）</div>
        <div className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-400">例：電球、TCF5121</div>
        <Btn tone="blue">カメラで読取</Btn>
      </Marked>
      <Marked n={3}><Field label="各一覧の並び順" value="種類・商品名順"/></Marked>
      <Marked n={4} className="space-y-1.5"><Fold>補充商品（3件）</Fold><Fold>登録商品（42件）</Fold><Fold>バーコード未登録の商品（5件）</Fold></Marked>
    </Screen>
  </Figure>;
}

export function StockCardFigure() {
  return <Figure title="商品1件の表示" legend={[
    '右上の3つのマークです。写真＝商品画像を保存、鉛筆＝商品情報の編集、ごみ箱＝商品の削除。',
    '在庫が発注基準以下になると、枠が赤くなり「在庫わずか・補充してください」と出ます。',
    '「−」「＋」は、押すたびに1個ずつ、すぐ保存されます（確認は出ません）。',
    '数字を書き換えたときは、「個数を保存」を押すと保存されます。'
  ]}>
    <Screen>
      <div className="rounded-xl border-2 border-red-300 bg-red-50 p-2 space-y-1.5">
        <Marked n={1} className="-mr-2 pr-2 flex justify-end gap-1"><Btn tone="gray">写真</Btn><Btn tone="gray">鉛筆</Btn><Btn tone="gray">ごみ箱</Btn></Marked>
        <div><div className="text-[10px] text-gray-500">電球</div><div className="font-bold">LED電球 60W</div><div className="text-[11px] text-gray-600">型番：LDA7 ／ 棚番号：A-3 ／ 発注基準：2個</div></div>
        <Marked n={2} className="-mr-2 pr-2 text-xs font-bold text-red-700">在庫わずか・補充してください</Marked>
        <Marked n={[3, 4]} className="-mr-2 pr-2 flex flex-wrap items-center gap-1.5 py-1"><Btn tone="white" className="w-8">−</Btn><span className="w-10 rounded-md border border-gray-300 bg-white py-1 text-center text-xs font-bold">2</span><span className="text-xs">個</span><Btn tone="white" className="w-8">＋</Btn><Btn tone="blue">個数を保存</Btn></Marked>
      </div>
    </Screen>
  </Figure>;
}

export function StockFoundFigure() {
  return <Figure title="商品を探したあとに出る緑の枠" legend={[
    '「在庫数を指定」は、数え直した数をそのまま入れるときに使います。「入庫（増やす）」「出庫（減らす）」は、増えた数・減った数を入れるときに使います。',
    '数を入れて、保存のボタンを押します。'
  ]}>
    <Screen>
      <div className="rounded-xl border-2 border-green-400 bg-green-50 p-2 space-y-1.5">
        <div className="text-xs font-bold text-green-900">登録済み商品の在庫変更：LED電球 60W</div>
        <div className="text-xs">現在の在庫：2個</div>
        <Marked n={1} className="-mr-2 pr-2 flex flex-wrap gap-1"><Btn tone="green">在庫数を指定</Btn><Btn tone="white">入庫（増やす）</Btn><Btn tone="white">出庫（減らす）</Btn></Marked>
        <Marked n={2} className="-mr-2 pr-2 flex items-center gap-1.5"><span className="w-14 rounded-md border border-gray-300 bg-white py-1 text-center text-xs font-bold">10</span><Btn tone="blue">在庫数を保存</Btn></Marked>
      </div>
    </Screen>
  </Figure>;
}

export function ReplaceFigure() {
  return <Figure title="生産終了の商品と代替品は、在庫を合計して判定します">
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 text-center">
      <div className="flex-1 rounded-xl border-2 border-gray-400 bg-white p-2"><div className="text-[11px] font-bold text-amber-700">生産終了</div><div className="text-sm font-bold">旧商品</div><div className="text-xs text-gray-600">在庫 1個</div></div>
      <div className="text-xl font-black text-blue-600 leading-none">＋</div>
      <div className="flex-1 rounded-xl border-2 border-blue-400 bg-white p-2"><div className="text-[11px] font-bold text-blue-700">代替品</div><div className="text-sm font-bold">新しい商品</div><div className="text-xs text-gray-600">在庫 1個 ／ 発注基準 2個</div></div>
      <div className="text-xl font-black text-blue-600 leading-none">＝</div>
      <div className="flex-1 rounded-xl border-2 border-red-400 bg-red-50 p-2"><div className="text-sm font-bold">合計 2個</div><div className="text-xs text-gray-700">発注基準（2個）以下なので、<b>代替品</b>が「補充商品」に出ます</div></div>
    </div>
  </Figure>;
}

export function StockRegisterFlow() {
  return <Figure title="商品を登録する流れ">
    <Flow items={[
      { title: 'バーコードを読む', text: '最初に「カメラで読取」。なければ飛ばします' },
      { title: '商品の内容を入れる', text: '種類・商品名・メーカー・型番のどれか1つは必要' },
      { title: '数を入れる', text: '「発注基準数」と「初期在庫数」' },
      { title: '「商品を追加」', text: '続けて別の商品も登録できます', tone: 'green' }
    ]}/>
  </Figure>;
}

/* ---------- 検針 ---------- */

const PINS = [
  { n: 1, x: '10%', y: '18%', tone: 'bg-green-600 text-white' },
  { n: 2, x: '36%', y: '55%', tone: 'bg-green-200 text-green-900' },
  { n: 3, x: '58%', y: '20%', tone: 'bg-orange-500 text-white' },
  { n: 4, x: '78%', y: '60%', tone: 'bg-blue-600 text-white' },
  { n: 5, x: '16%', y: '68%', tone: 'bg-blue-600 text-white' }
];

export function MeterFigure() {
  return <Figure title="検針の画面" legend={[
    '検針する日です。最初は今日になっています。「毎月検針」にチェックすると、毎月の番号（四角）も図面に出ます。',
    '図面の丸い番号を押します。色は、青＝未入力、うすい緑＝一部入力、緑＝入力済み、オレンジ＝いま選んでいる番号です。',
    '押した番号の入力欄が出ます。数字を入れると、前日との差（前日比）が出ます。',
    '「途中保存」は、入力した分だけを途中で保存します。「保存」は、全部の番号を入力すると押せるようになります。'
  ]}>
    <Screen title="その他 ▶ 検針" wide>
      <Marked n={1} className="flex flex-wrap items-center gap-1.5 text-xs"><span className="font-bold text-sm">検針</span><span className="rounded-md border border-gray-300 px-1.5 py-1">2026/12/08</span><Btn tone="white">今日</Btn><span>☐ 毎月検針</span></Marked>
      <Marked n={2} className="rounded-lg border border-gray-300 bg-slate-200 h-32">
        <div className="absolute inset-2 rounded border-2 border-dashed border-slate-400"/>
        {PINS.map(pin => <span key={pin.n} className={`absolute flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shadow ${pin.tone}`} style={{ left: pin.x, top: pin.y }}>{pin.n}</span>)}
      </Marked>
      <Marked n={3} className="rounded-lg border border-gray-300 p-2 space-y-1">
        <div className="font-bold">3 機械室</div>
        <div className="rounded-md bg-gray-50 p-1.5 text-xs space-y-1"><div className="font-bold">本館系統・電気／検針値</div><div className="text-gray-600">前日（2026/12/07）：12340</div><div className="rounded-md border border-gray-300 bg-white px-2 py-1 font-bold">12385</div><div className="text-gray-600">前日比：+45</div></div>
        <div className="text-[11px] text-gray-600">入力済み 2／5項目 未入力：4番、5番</div>
      </Marked>
      <Marked n={4} className="grid grid-cols-2 gap-1.5"><Btn tone="white">途中保存</Btn><Btn tone="blue">保存</Btn></Marked>
    </Screen>
  </Figure>;
}

export function MeterFlow() {
  return <Figure title="検針の流れ">
    <Flow items={[
      { title: '番号を押す', text: '図面の丸い番号' },
      { title: '数字を入れる', text: '次の番号も図面で押す' },
      { title: '確認画面', text: '全部そろうと自動で出ます' },
      { title: '「原本に保存する」', text: '「保存が完了しました」と出たら終わり', tone: 'green' }
    ]}/>
  </Figure>;
}

/* ---------- その他 ---------- */

export function ReceiptFlow() {
  return <Figure title="スマホで撮って、パソコンで入力する流れ（一時保存）">
    <Flow items={[
      { title: 'スマホで撮影', text: '「レシートを撮影」' },
      { title: '「一時保存」', text: '画像だけを保存します', tone: 'amber' },
      { title: 'パソコンで開く', text: '同じアカウントで「開いて入力」' },
      { title: '読み取ってコピー', text: '「仕入れ表用にコピー」', tone: 'green' }
    ]}/>
  </Figure>;
}

export function LineFlow() {
  return <Figure title="LINEからタスクを登録する流れ">
    <Flow items={[
      { title: '連携する', text: '最初の1回だけ「LINEと連携する」' },
      { title: '「タスク」と送る', text: '個別トークで送り、種類を選ぶ' },
      { title: 'フォーマットを送る', text: '件名・日付などを書いて送る' },
      { title: '「登録」を押す', text: '確認画面で押すと保存', tone: 'green' }
    ]}/>
  </Figure>;
}

export function HistoryFigure() {
  return <Figure title="終了履歴の画面" legend={[
    '言葉を入れると、月を開かなくても、その言葉を含む終了タスクだけが出ます。',
    '名前を押すと、その担当者の分だけに絞れます。',
    '見たい年月を押すと開きます。最初は閉じています。',
    'まちがえて終了したときは「未終了に戻す」を押します。'
  ]}>
    <Screen title="その他 ▶ 終了履歴">
      <div className="font-bold">終了したタスク</div>
      <Marked n={1}><Field label="キーワードで探す" value="例：電球 ロビー"/></Marked>
      <Marked n={2} className="flex gap-1"><Btn tone="blue">全員</Btn><Btn tone="white">山田</Btn><Btn tone="white">佐藤</Btn></Marked>
      <Marked n={3} className="rounded-lg border border-gray-300 bg-gray-50 px-2 py-1.5 text-xs font-bold">2026年12月</Marked>
      <Marked n={4} className="rounded-lg border border-gray-200 p-2 text-xs space-y-1"><div><span className="rounded bg-green-100 px-1 font-bold text-green-800">タスク終了</span> <b>1階ロビーの電球交換</b></div><div className="text-gray-600">12月8日 終了予定 ／ 終了時の状況：交換しました</div><Btn tone="white">未終了に戻す</Btn></Marked>
    </Screen>
  </Figure>;
}
