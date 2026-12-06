import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renewMemberSession, memberFetcher, keepMemberSession } from '../src/memberSession.mjs';

const reply = (status, body = {}) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

test('本人確認の作り直し：アプリのログインの証明を付けてサーバーに頼む', async () => {
  const calls = [];
  const auth = { currentUser: { uid: 'u1', getIdToken: async () => 'token-1' } };
  assert.equal(await renewMemberSession(auth, 'u1', async (url, options) => { calls.push([url, options]); return reply(200); }), true);
  assert.equal(calls[0][0], '/api/line-login');
  assert.equal(calls[0][1].method, 'POST');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer token-1');
  assert.deepEqual(JSON.parse(calls[0][1].body), { action: 'renew', appUid: 'u1' });
});

test('本人確認の作り直し：ログインしていない・断られた・通信できないときは、できなかったと返す（例外にしない）', async () => {
  const auth = { currentUser: { uid: 'u1', getIdToken: async () => 'token-1' } };
  assert.equal(await renewMemberSession({ currentUser: null }, 'u1', async () => reply(200)), false);
  assert.equal(await renewMemberSession(auth, '', async () => reply(200)), false);
  assert.equal(await renewMemberSession(auth, 'u1', async () => reply(403)), false);
  assert.equal(await renewMemberSession(auth, 'u1', async () => { throw new Error('offline'); }), false);
  assert.equal(await renewMemberSession({ currentUser: { uid: 'u1', getIdToken: async () => { throw new Error('expired'); } } }, 'u1', async () => reply(200)), false);
});

test('本人確認が切れていたら（401）、作り直してから同じ操作を1回だけやり直す', async () => {
  const calls = []; let valid = false, renewed = 0;
  const fetcher = async (url, options) => { calls.push([url, options?.body]); return valid ? reply(200, { saved: true }) : reply(401, { error: '本人確認してください。' }); };
  const fetchAsMember = memberFetcher(async () => { renewed++; valid = true; return true; }, fetcher);
  const response = await fetchAsMember('/api/meter-readings', { method: 'POST', body: '{"a":1}' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { saved: true });
  assert.equal(renewed, 1);
  assert.deepEqual(calls, [['/api/meter-readings', '{"a":1}'], ['/api/meter-readings', '{"a":1}']]);
  // 切れていなければ、何も足さない
  await fetchAsMember('/api/meter-readings?date=2026-12-06');
  assert.equal(renewed, 1);
  assert.equal(calls.length, 3);
});

test('作り直せなかったときは、最初の401をそのまま返す（画面は今までどおり本人確認を案内する）。401以外はやり直さない', async () => {
  let count = 0;
  const denied = memberFetcher(async () => false, async () => { count++; return reply(401, { error: '本人確認してください。' }); });
  const response = await denied('/api/meter-readings');
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: '本人確認してください。' });
  assert.equal(count, 1);
  // 作り直しても401のままなら、それを返して終わる（くり返さない）
  let renewed = 0; count = 0;
  const still = memberFetcher(async () => { renewed++; return true; }, async () => { count++; return reply(401); });
  assert.equal((await still('/api/task-files')).status, 401);
  assert.deepEqual([renewed, count], [1, 2]);
  count = 0;
  const forbidden = memberFetcher(async () => { throw new Error('must not renew'); }, async () => { count++; return reply(403); });
  assert.equal((await forbidden('/api/meter-readings')).status, 403);
  assert.equal(count, 1);
});

test('同時にいくつも401になっても、作り直しは1回にまとめる', async () => {
  let valid = false, renewed = 0;
  const fetchAsMember = memberFetcher(async () => { renewed++; await new Promise(done => setTimeout(done, 5)); valid = true; return true; }, async () => valid ? reply(200) : reply(401));
  const results = await Promise.all([fetchAsMember('/a'), fetchAsMember('/b'), fetchAsMember('/c')]);
  assert.deepEqual(results.map(r => r.status), [200, 200, 200]);
  assert.equal(renewed, 1);
});

test('アプリを開いたときの先回りの作り直し：7日に1回だけ行い、できた時刻を端末に覚える', async () => {
  const data = new Map(), storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  let time = Date.parse('2026-12-06T00:00:00Z'), renewed = 0;
  const keep = uid => keepMemberSession({ uid, renew: async () => { renewed++; return true; }, storage, now: () => time });
  assert.equal(await keep('u1'), true);
  assert.equal(await keep('u1'), false);
  time += 6 * 86400000; assert.equal(await keep('u1'), false);
  time += 2 * 86400000; assert.equal(await keep('u1'), true);
  assert.equal(renewed, 2);
  // 別の人でログインした端末は、その人の分を別に数える
  assert.equal(await keep('u2'), true);
  assert.equal(await keep(''), false);
  assert.equal(renewed, 3);
});

test('先回りの作り直し：できなかったら覚えず次に開いたときにまた試す。端末に保存できなくても動く', async () => {
  const data = new Map(), storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  let ok = false, renewed = 0;
  const keep = options => keepMemberSession({ uid: 'u1', renew: async () => { renewed++; return ok; }, storage, now: () => 1000000, ...options });
  assert.equal(await keep(), false);
  ok = true;
  assert.equal(await keep(), true);
  assert.equal(renewed, 2);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(await keep({ storage: broken }), true);
  assert.equal(await keep({ storage: undefined }), true);
  // 時計がずれて「未来に作り直した」ことになっている記録は信用しない
  data.set('teamshift-member-session-u1', String(9999999999999));
  assert.equal(await keep(), true);
});
