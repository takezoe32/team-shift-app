import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { saveRecordsCopy, runRecordsCopy, RECORDS_COPY_PATH, RECORDS_COPY_FOLDER, BLOCK_ROWS, REQUEST_BYTES } from '../api/_lib/records-copy.js';
import { REPORT_FOLDER_ID } from '../src/dailyReport.mjs';
import { createCronHandler } from '../api/daily-report-cron.js';

const FOLDER = 'application/vnd.google-apps.folder', SHEET = 'application/vnd.google-apps.spreadsheet';
const TITLES = ['この写しについて', '個人タスク', 'パートナータスク', '在庫変動履歴'];
const source = {
  users: { u1: { name: '山田 太郎' } },
  teamData: { tasks: { '2026-12-01': { u1: [{ id: 't1', subject: '電球交換', text: '3階', visibility: 'public' }, { id: 'memo', text: '自分だけのメモ', visibility: 'private' }] } } },
  partnerItems: [{ id: 'p1', partnerName: '○○設備', subject: '点検', date: '2026-12-05' }],
  inventoryMovements: [{ id: 'm1', timestamp: '2026-12-01T00:00:00.000Z', typeLabel: '入庫', productName: 'LED電球', delta: 10, stockBefore: 0, stockAfter: 10 }]
};
const now = () => Date.parse('2026-12-13T15:00:30Z');

// A pretend Google Drive and Google Sheets: files with parents, and spreadsheets with sheets of cells.
function google() {
  const files = new Map([[REPORT_FOLDER_ID, { id: REPORT_FOLDER_ID, name: '日報', mimeType: FOLDER, parents: [] }]]), books = new Map(), calls = [], sizes = [];
  let serial = 0;
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const titleOf = range => range.split('!')[0].replace(/^'|'$/g, '').replaceAll("''", "'");
  const fetcher = async (url, options = {}) => {
    const u = new URL(url), method = options.method || 'GET', body = options.body ? JSON.parse(options.body) : null;
    calls.push(method + ' ' + u.pathname);
    assert.equal(options.headers.Authorization, 'Bearer access');
    if (u.hostname === 'www.googleapis.com') {
      assert.equal(u.searchParams.get('supportsAllDrives'), 'true');
      if (method === 'GET' && u.pathname === '/drive/v3/files') {
        const q = u.searchParams.get('q'), parent = q.match(/^'([^']+)' in parents/)[1], name = q.match(/name = '([^']+)'/)[1], mime = q.match(/mimeType = '([^']+)'/)[1];
        return json({ files: [...files.values()].filter(f => f.parents.includes(parent) && f.name === name && f.mimeType === mime && !f.trashed).map(({ id }) => ({ id })) });
      }
      if (method === 'GET') { const file = files.get(decodeURIComponent(u.pathname.split('/').pop())); return file ? json({ id: file.id, mimeType: file.mimeType, trashed: !!file.trashed }) : json({ error: {} }, 404); }
      if (method === 'POST' && u.pathname === '/drive/v3/files') {
        const id = 'file' + (++serial); files.set(id, { id, ...body });
        if (body.mimeType === SHEET) books.set(id, [{ sheetId: 0, title: 'シート1', rows: 1000, columns: 26, values: [] }]);
        return json({ id });
      }
    }
    if (u.hostname === 'sheets.googleapis.com') {
      const [, id, action] = u.pathname.match(/^\/v4\/spreadsheets\/([^/:]+)(.*)$/), book = books.get(id);
      if (!book) return json({ error: {} }, 404);
      if (method === 'GET' && !action) return json({ spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/' + id, sheets: book.map(s => ({ properties: { sheetId: s.sheetId, title: s.title, gridProperties: { rowCount: s.rows, columnCount: s.columns } } })) });
      if (action === ':batchUpdate') {
        for (const request of body.requests) {
          if (request.addSheet) { const p = request.addSheet.properties; assert.ok(!book.some(s => s.title === p.title)); book.push({ sheetId: ++serial, title: p.title, rows: p.gridProperties.rowCount, columns: p.gridProperties.columnCount, frozen: p.gridProperties.frozenRowCount, values: [] }); }
          else if (request.updateSheetProperties) { const p = request.updateSheetProperties.properties, s = book.find(x => x.sheetId === p.sheetId); assert.ok(p.gridProperties.rowCount >= s.rows && p.gridProperties.columnCount >= s.columns); s.rows = p.gridProperties.rowCount; s.columns = p.gridProperties.columnCount; }
          else if (request.deleteSheet) { const index = book.findIndex(s => s.sheetId === request.deleteSheet.sheetId); assert.ok(index >= 0 && book.length > 1); book.splice(index, 1); }
          else assert.fail('unexpected request');
        }
        return json({});
      }
      if (action === '/values:batchClear') { for (const range of body.ranges) book.find(s => s.title === titleOf(range)).values = []; return json({}); }
      if (action === '/values:batchUpdate') {
        assert.equal(body.valueInputOption, 'RAW');
        sizes.push(Buffer.byteLength(options.body));
        for (const item of body.data) {
          const s = book.find(x => x.title === titleOf(item.range)), first = Number(item.range.match(/!A(\d+)$/)[1]) - 1;
          // Like the real API: writing outside the sheet's grid is refused.
          if (first + item.values.length > s.rows || Math.max(...item.values.map(r => r.length)) > s.columns) return json({ error: { message: 'exceeds grid limits' } }, 400);
          assert.equal(first, s.values.length); s.values.push(...item.values);
        }
        return json({});
      }
      if (method === 'GET' && action.startsWith('/values/')) { const range = decodeURIComponent(action.slice(8)), s = book.find(x => x.title === titleOf(range)); return json({ values: s?.values[1]?.[1] === undefined ? [] : [[s.values[1][1]]] }); }
    }
    return assert.fail('unexpected call: ' + method + ' ' + url);
  };
  return { files, books, calls, sizes, fetcher };
}
function registry(initial = null) {
  const docs = { [RECORDS_COPY_PATH]: initial };
  return { docs, async read(path) { return docs[path] ?? null; }, async transact(paths, plan) { for (const write of plan(Object.fromEntries(paths.map(p => [p, docs[p] ?? null]))).writes || []) docs[write.path] = write.value; } };
}

test('first night: the folder and the month\'s spreadsheet are made, and the four sheets are written', async () => {
  const g = google(), store = registry();
  const saved = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2026-12', now });
  const folder = [...g.files.values()].find(f => f.name === RECORDS_COPY_FOLDER), file = [...g.files.values()].find(f => f.mimeType === SHEET);
  assert.deepEqual(folder.parents, [REPORT_FOLDER_ID]); assert.equal(folder.mimeType, FOLDER);
  assert.deepEqual(file.parents, [folder.id]); assert.equal(file.name, '2026-12 アプリのデータの写し');
  const book = g.books.get(file.id);
  // The empty sheet a new spreadsheet starts with is removed.
  assert.deepEqual(book.map(s => s.title), TITLES);
  assert.equal(book[1].values[0][0], '日付'); assert.equal(book[1].values.length, 2); assert.equal(book[1].frozen, 1);
  assert.equal(book[2].values[1][2], '○○設備'); assert.equal(book[3].values[1][3], 10);
  assert.ok(!JSON.stringify(book).includes('自分だけのメモ'));
  assert.deepEqual(store.docs[RECORDS_COPY_PATH].files, { '2026-12': file.id }); assert.equal(store.docs[RECORDS_COPY_PATH].folder, folder.id);
  assert.deepEqual({ id: saved.id, month: saved.month, name: saved.name, counts: saved.counts, created: saved.created }, { id: file.id, month: '2026-12', name: '2026-12 アプリのデータの写し', counts: { memberTasks: 1, partnerTasks: 1, stockMovements: 1 }, created: [RECORDS_COPY_FOLDER, '2026-12 アプリのデータの写し'] });
  assert.equal(saved.url, 'https://docs.google.com/spreadsheets/d/' + file.id);
});

test('next night: the same file is written again, larger than before, and nothing new is made', async () => {
  const g = google(), store = registry();
  await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2026-12', now });
  const id = store.docs[RECORDS_COPY_PATH].files['2026-12'], book = g.books.get(id);
  // Somebody wrote into the copy, and added a sheet of their own.
  book[1].values.push(['手書き']); book.push({ sheetId: 999, title: '自分のメモ', rows: 10, columns: 2, values: [['残す']] });
  for (const s of book) if (TITLES.includes(s.title)) { s.rows = 2; s.columns = 2; }
  const more = { ...source, partnerItems: [...source.partnerItems, { id: 'p2', partnerName: '△△電気', subject: '見積', date: '2026-12-08' }] };
  const saved = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source: more, month: '2026-12', now: () => now() + 86400000 });
  assert.deepEqual(saved.created, []); assert.equal(saved.id, id);
  assert.equal([...g.files.values()].filter(f => f.mimeType === SHEET).length, 1);
  assert.equal(book.find(s => s.title === '個人タスク').values.length, 2);
  assert.equal(book.find(s => s.title === 'パートナータスク').values.length, 3);
  assert.deepEqual(book.find(s => s.title === '自分のメモ').values, [['残す']]);
  assert.equal(book.find(s => s.title === 'この写しについて').values[1][1], '2026/12/15 00:00:30');
});

test('many long records are sent in several requests, none much larger than 1 MB, and all arrive in order', async () => {
  const g = google(), store = registry(), count = BLOCK_ROWS * 3 + 7;
  const big = { partnerItems: Array.from({ length: count }, (_, i) => ({ id: 'p' + i, partnerName: '設備', subject: '件名' + i, text: 'あ'.repeat(1500), date: '2026-12-01', createdAt: new Date(Date.UTC(2026, 10, 1) + i * 1000).toISOString() })) };
  const saved = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source: big, month: '2026-12', now });
  const rows = g.books.get(saved.id).find(s => s.title === 'パートナータスク').values;
  assert.equal(rows.length, count + 1); assert.equal(saved.counts.partnerTasks, count);
  assert.deepEqual(rows.slice(1).map(r => r[4]), Array.from({ length: count }, (_, i) => '件名' + (count - 1 - i)));
  assert.ok(g.sizes.length > 1);
  // One block of rows may be added after the limit is checked.
  for (const size of g.sizes) assert.ok(size < REQUEST_BYTES * 2);
});

test('a new month gets its own file in the same folder; a file moved to the trash is replaced', async () => {
  const g = google(), store = registry();
  await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2026-12', now });
  const january = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2027-01', now });
  assert.deepEqual(january.created, ['2027-01 アプリのデータの写し']);
  assert.equal([...g.files.values()].filter(f => f.mimeType === FOLDER && f.name === RECORDS_COPY_FOLDER).length, 1);
  assert.deepEqual(Object.keys(store.docs[RECORDS_COPY_PATH].files), ['2026-12', '2027-01']);
  g.files.get(january.id).trashed = true;
  const again = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2027-01', now });
  assert.notEqual(again.id, january.id); assert.equal(store.docs[RECORDS_COPY_PATH].files['2027-01'], again.id);
});

test('a folder or file that exists under the same name is used instead of making a second one', async () => {
  const g = google(), store = registry();
  g.files.set('f0', { id: 'f0', name: RECORDS_COPY_FOLDER, mimeType: FOLDER, parents: [REPORT_FOLDER_ID] });
  const saved = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2026-12', now });
  assert.deepEqual(saved.created, ['2026-12 アプリのデータの写し']); assert.equal(store.docs[RECORDS_COPY_PATH].folder, 'f0');
  // The registry is lost: the file is found again by its name.
  store.docs[RECORDS_COPY_PATH] = null;
  const second = await saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2026-12', now });
  assert.equal(second.id, saved.id); assert.deepEqual(second.created, []);
});

test('a save that cannot be read back, a refused request and a bad month are failures', async () => {
  const g = google(), store = registry();
  const broken = async (url, options = {}) => String(url).includes('/values/') ? new Response(JSON.stringify({ values: [['違う']] })) : g.fetcher(url, options);
  await assert.rejects(saveRecordsCopy({ token: 'access', fetcher: broken, store, source, month: '2026-12', now }), /確認できませんでした/);
  const refused = async () => new Response(JSON.stringify({ error: { message: 'private-upstream-detail' } }), { status: 403 });
  await assert.rejects(saveRecordsCopy({ token: 'access', fetcher: refused, store: registry(), source, month: '2026-12', now }), error => /許可されませんでした/.test(error.message) && !/private-upstream-detail/.test(error.message));
  await assert.rejects(saveRecordsCopy({ token: 'access', fetcher: g.fetcher, store, source, month: '2026-13', now }), /月/);
});

test('the nightly step uses the daily-report connection and the month of the day it is given', async () => {
  const g = google(), store = registry();
  const args = { config: {}, env: {}, date: '2026-12-31', now, fetcher: g.fetcher, makeLocks: () => store,
    makeStore: () => ({ async get() { return { refreshToken: 'refresh' }; }, async source() { return source; } }),
    makeClient: () => ({ setCredentials(value) { assert.equal(value.refresh_token, 'refresh'); }, async getAccessToken() { return { token: 'access' }; } }) };
  const saved = await runRecordsCopy(args);
  assert.equal(saved.month, '2026-12'); assert.equal(saved.name, '2026-12 アプリのデータの写し');
  await assert.rejects(runRecordsCopy({ ...args, makeStore: () => ({ async get() { return { refreshToken: 'refresh', needsReconnect: true }; }, async source() { return source; } }) }), /連携/);
  await assert.rejects(runRecordsCopy({ ...args, makeStore: () => ({ async get() { return null; }, async source() { return source; } }) }), /連携/);
});

test('夜間処理：写しを毎晩保存し、新しく作ったときと失敗したときだけ管理者に知らせる（日報・バックアップの結果は変えない）', async () => {
  const env = { CRON_SECRET: 's', VERCEL_ENV: 'production' }, alerts = [], seen = [];
  const make = recordsCopy => createCronHandler({ env, configure: () => ({ ready: true }), now: () => Date.parse('2026-12-31T15:05:00Z'), log: () => {}, backup: async () => ({ id: 'b' }), run: async () => ({ skipped: true }),
    notify: async a => { alerts.push([a.code, a.detail]); return { sent: true }; }, makeStore: () => ({}), makeClient: () => ({}), yearFiles: async () => ({ skipped: true }), recordsCopy });
  const res = () => ({ setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
  const request = { method: 'GET', headers: { authorization: 'Bearer s' } };
  // 0:05 on January 1 in Japan: the day reported on is December 31, so the copy goes into December's file.
  let r = res(); await make(async a => { seen.push(a.date); return { month: '2026-12', created: ['アプリのデータの写し', '2026-12 アプリのデータの写し'], url: 'https://docs.google.com/spreadsheets/d/x', folder: 'f1', counts: { memberTasks: 3, partnerTasks: 2, stockMovements: 1 } }; })(request, r);
  assert.equal(r.code, 200); assert.deepEqual(seen, ['2026-12-31']);
  assert.deepEqual(r.body.recordsCopy, { ok: true, month: '2026-12', created: ['アプリのデータの写し', '2026-12 アプリのデータの写し'], counts: { memberTasks: 3, partnerTasks: 2, stockMovements: 1 } });
  assert.equal(alerts.length, 1); assert.equal(alerts[0][0], 'records_copy_created');
  assert.match(alerts[0][1], /作成：2026-12 アプリのデータの写し/); assert.match(alerts[0][1], /開く：https:\/\/docs\.google\.com\/spreadsheets\/d\/x/); assert.match(alerts[0][1], /フォルダ：https:\/\/drive\.google\.com\/drive\/folders\/f1/);
  // An ordinary night: written again, nothing new, no mail.
  r = res(); await make(async () => ({ month: '2026-12', created: [], counts: {} }))(request, r);
  assert.equal(r.code, 200); assert.equal(r.body.recordsCopy.ok, true); assert.equal(alerts.length, 1);
  r = res(); await make(async () => { throw new Error('日報のGoogle Drive連携が必要です。'); })(request, r);
  assert.equal(r.code, 200); assert.equal(r.body.recordsCopy.ok, false); assert.deepEqual(alerts.at(-1), ['records_copy_failed', '日報のGoogle Drive連携が必要です。']);
});
