import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HELP_TREE, helpTopics, categoryOf, openTopic, toggleId, allOpen, topicFromLocation } from '../src/helpTree.mjs';

const source = name => readFileSync(new URL(`../src/components/${name}`, import.meta.url), 'utf8');

test('every category and topic has its own id and a title', () => {
  const ids = [...HELP_TREE.map(category => category.id), ...helpTopics().map(topic => topic.id)];
  assert.equal(new Set(ids).size, ids.length);
  for (const category of HELP_TREE) { assert.ok(category.title); assert.ok(category.topics.length > 0); }
  for (const topic of helpTopics()) { assert.match(topic.id, /^help-[a-z-]+$/); assert.ok(topic.title); }
});

test('a topic knows its category, and opening a topic opens the category too', () => {
  assert.equal(categoryOf('help-line'), 'cat-line');
  assert.equal(categoryOf('help-nothing'), null);
  const open = openTopic(new Set(['cat-task']), 'help-line');
  assert.deepEqual([...open].sort(), ['cat-line', 'cat-task', 'help-line']);
  assert.deepEqual([...openTopic(new Set(), 'help-nothing')], []);
});

test('pressing a heading opens it, pressing again closes it', () => {
  const once = toggleId(new Set(), 'cat-task');
  assert.ok(once.has('cat-task'));
  assert.ok(!toggleId(once, 'cat-task').has('cat-task'));
});

test('すべて開く opens every category and topic', () => {
  const open = allOpen();
  assert.equal(open.size, HELP_TREE.length + helpTopics().length);
});

test('returning from LINE連携 opens the LINE topic', () => {
  // api/line-login.js sends the user back to /?line_link=success#help-line
  assert.equal(topicFromLocation('#help-line', '?line_link=success'), 'help-line');
  assert.equal(topicFromLocation('', '?line_link=failed'), 'help-line');
  assert.equal(topicFromLocation('#help-meter', ''), 'help-meter');
  assert.equal(topicFromLocation('#somewhere', ''), null);
  assert.equal(topicFromLocation('', ''), null);
});

test('every topic of the tree has its text, and every text belongs to the tree', () => {
  const written = [...source('HelpTopics.jsx').matchAll(/^ {2}'(help-[a-z-]+)':/gm)].map(match => match[1]);
  assert.deepEqual([...written].sort(), helpTopics().map(topic => topic.id).sort());
});

test('every jump inside the page leads to a topic that exists', () => {
  const ids = new Set(helpTopics().map(topic => topic.id));
  for (const name of ['HelpTopics.jsx', 'HelpView.jsx', 'HelpFigures.jsx']) {
    for (const match of source(name).matchAll(/(?:to|topic)=["'](help-[a-z-]+)["']/g)) assert.ok(ids.has(match[1]), `${name}: ${match[1]}`);
  }
});
