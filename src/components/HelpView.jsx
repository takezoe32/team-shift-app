import { useEffect, useState } from 'react';
import { BookOpen, Calendar, CheckSquare, Table, Package, Menu, MessageCircle, Plus, Minus } from 'lucide-react';
import { HELP_TREE, openTopic, toggleId, allOpen, topicFromLocation } from '../helpTree.mjs';
import { TOPICS } from './HelpTopics';

const ICONS = { 'cat-start': BookOpen, 'cat-calendar': Calendar, 'cat-task': CheckSquare, 'cat-shift': Table, 'cat-inventory': Package, 'cat-more': Menu, 'cat-line': MessageCircle };
const SKIP_KEY = 'teamshift_skip_help_on_login';
const REPORT_OWNER = 'mitsutake.takezoe@plandosee.co.jp';

const show = id => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));

function Sign({ open }) {
  const Icon = open ? Minus : Plus;
  return <span className={`shrink-0 w-7 h-7 rounded-md border-2 flex items-center justify-center ${open ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-600 bg-white text-blue-600'}`}><Icon size={18} strokeWidth={3} aria-hidden="true"/></span>;
}

export default function HelpView({ currentUser }) {
  const [skip, setSkip] = useState(() => localStorage.getItem(SKIP_KEY) === 'true');
  const isReportOwner = String(currentUser?.email || '').trim().toLowerCase() === REPORT_OWNER;
  const [start] = useState(() => topicFromLocation(window.location.hash, window.location.search));
  const [open, setOpen] = useState(() => start ? openTopic(new Set(), start) : new Set(['cat-start', 'help-flow', 'help-menu']));
  useEffect(() => { if (start) show(start); }, [start]);
  const go = id => { setOpen(current => openTopic(current, id)); show(id); };
  const tree = HELP_TREE.map(category => ({ ...category, topics: category.topics.filter(topic => !topic.only || (topic.only === 'reportOwner' && isReportOwner)) }));

  return <div className="flex-1 overflow-y-auto bg-slate-50 pb-24 text-gray-800">
    <div className="max-w-3xl mx-auto p-3 sm:p-6 space-y-5">
      <header className="rounded-2xl bg-blue-600 text-white p-6 space-y-4">
        <h1 className="text-2xl sm:text-3xl font-bold">管理課アプリの使い方</h1>
        <p className="text-lg leading-relaxed">予定を確認する。作業を登録する。終わったら「タスクを終了」を押す。この流れで使います。</p>
        <label className="flex items-start gap-3 bg-white/15 rounded-xl p-4"><input type="checkbox" checked={skip} onChange={event => { setSkip(event.target.checked); localStorage.setItem(SKIP_KEY, event.target.checked ? 'true' : 'false'); }} className="mt-1"/><span>次回ログイン時に、この使い方を最初に表示しない</span></label>
      </header>

      <div className="rounded-2xl border border-blue-200 bg-white p-4 space-y-3">
        <p className="text-base leading-relaxed">知りたい項目の<span className="mx-1 inline-flex align-middle"><Sign open={false}/></span>を押すと、説明が開きます。もう一度押すと閉じます。</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setOpen(allOpen())} className="min-h-12 rounded-xl border border-blue-200 bg-blue-50 px-3 font-bold text-blue-800 active:bg-blue-100">すべて開く</button>
          <button type="button" onClick={() => setOpen(new Set())} className="min-h-12 rounded-xl border border-gray-200 bg-gray-50 px-3 font-bold text-gray-700 active:bg-gray-100">すべて閉じる</button>
        </div>
      </div>

      <div className="space-y-3">
        {tree.map(category => {
          const Icon = ICONS[category.id];
          const categoryOpen = open.has(category.id);
          return <section key={category.id} id={category.id} className="scroll-mt-4 rounded-2xl border border-gray-200 bg-white">
            <h2><button type="button" aria-expanded={categoryOpen} onClick={() => setOpen(current => toggleId(current, category.id))} className="w-full min-h-16 flex items-center gap-3 px-4 py-3 text-left active:bg-blue-50 rounded-2xl">
              <Sign open={categoryOpen}/>
              <Icon size={24} className="shrink-0 text-blue-700" aria-hidden="true"/>
              <span className="flex-1 min-w-0 text-xl font-bold text-blue-900">{category.title}</span>
              <span className="shrink-0 text-sm text-gray-500">{category.topics.length}項目</span>
            </button></h2>
            {categoryOpen && <ul className="ml-3 mr-1 sm:ml-7 sm:mr-2 mb-3 border-l-2 border-blue-200">
              {category.topics.map(topic => {
                const topicOpen = open.has(topic.id);
                const Body = TOPICS[topic.id];
                return <li key={topic.id} id={topic.id} className="scroll-mt-4">
                  <h3 className="flex items-center"><span className="shrink-0 w-2 sm:w-4 border-t-2 border-blue-200" aria-hidden="true"/><button type="button" aria-expanded={topicOpen} onClick={() => setOpen(current => toggleId(current, topic.id))} className="flex-1 min-w-0 min-h-14 flex items-center gap-3 px-2 py-2 text-left rounded-xl active:bg-blue-50">
                    <Sign open={topicOpen}/>
                    <span className={`flex-1 min-w-0 text-lg font-bold ${topicOpen ? 'text-blue-800' : 'text-gray-800'}`}>{topic.title}</span>
                  </button></h3>
                  {topicOpen && Body && <div className="ml-2 sm:ml-4 mb-4 mt-1 space-y-4 rounded-2xl border border-blue-100 bg-white p-2 sm:p-5"><Body go={go} currentUser={currentUser}/></div>}
                </li>;
              })}
            </ul>}
          </section>;
        })}
      </div>
      <p className="text-center text-sm text-gray-500">使い方は、画面の上の「使い方」ボタンからいつでも開けます。</p>
    </div>
  </div>;
}
