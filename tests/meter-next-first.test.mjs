import test from 'node:test';
import assert from 'node:assert/strict';
import { METER_FIELDS, meterRow } from '../src/meterReadings.mjs';
import fs from 'node:fs';
import { nativeMeterSheets, meterSheets } from '../api/_lib/meter-sheets.js';
import { xlsxCells } from '../api/_lib/xlsx-cells.js';
import { xlsxRewrite } from '../api/_lib/xlsx-rewrite.js';
import { meterDailyPlan } from '../src/yearRollover.mjs';
import { createMeterHandler } from '../api/meter-readings.js';
import { seal } from '../api/_lib/report-auth.js';

// 毎朝検針の各月のシートは、31日の次の行が「翌月 1日」。月の最後の日の使用量の数式はこの行を使うので、
// 月の1日の検針値を保存したら、前の月のシートのこの行にも同じ値を書く（1月1日は前の年のファイルへ）。
const address = (letter, row) => letter + row;
// A book in the fake Sheets API: cells['title']['D9'] = { value, formula }.
function book(year, months, { label = '翌月 1日' } = {}) {
  const cells = {};
  for (const month of months) for (const section of ['main', 'h']) {
    const title = (section === 'h' ? 'H-' : '') + String(month).padStart(2, '0'), sheet = cells[title] = {};
    sheet[address('G', section === 'main' ? 5 : 7)] = { value: '（' + year + '年）' };
    for (let day = 1; day <= 31; day++) sheet[address('B', meterRow(section, day))] = { value: day };
    sheet[address('B', meterRow(section, 32))] = { value: label };
    for (const f of METER_FIELDS.filter(f => f.section === section)) {
      const header = section === 'main' ? (f.id === 'electric-demand' ? 'デマンド' : '検針値') : ['h-light', 'h-power', 'h-water'].includes(f.id) ? '検針値' : f.label;
      sheet[address(f.column, section === 'main' ? 8 : 10)] = { value: header };
    }
  }
  return cells;
}
// files: { fileId: cells }. failWrites: file ids whose writes are refused (403).
function fakeSheets(files, { failWrites = [], failReads = [], refuse = () => false } = {}) {
  const posts = [];
  const fetcher = async (url, options = {}) => {
    const parsed = new URL(url), id = parsed.pathname.split('/')[3].split(':')[0], cells = files[id];
    if (options.method === 'POST') {
      if (failWrites.includes(id)) return { ok: false, status: 403 };
      const body = JSON.parse(options.body);
      if (refuse(body.data)) return { ok: false, status: 503 };
      posts.push({ id, data: body.data });
      for (const { range, values } of body.data) { const [, title, cell] = range.match(/^'(.*)'!([A-Z]+\d+)$/); cells[title][cell] = { ...cells[title][cell], value: values[0][0] }; }
      return { ok: true, json: async () => ({}) };
    }
    if (failReads.includes(id)) return { ok: false, status: 503 };
    if (!parsed.searchParams.has('ranges')) return { ok: true, json: async () => ({ sheets: Object.keys(cells).map(title => ({ properties: { title } })) }) };
    const wanted = parsed.searchParams.getAll('ranges').map(range => range.match(/^'(.*)'!/)[1]);
    return { ok: true, json: async () => ({ sheets: wanted.map(title => ({ properties: { title }, data: [{ startRow: 0, startColumn: 1, rowData: Array.from({ length: 45 }, (_, r) => ({ values: Array.from({ length: 19 }, (_, c) => {
      const cell = cells[title][String.fromCharCode(66 + c) + (r + 1)];
      if (!cell) return {};
      const value = typeof cell.value === 'number' ? { numberValue: cell.value } : { stringValue: cell.value };
      return { effectiveValue: value, userEnteredValue: cell.formula ? { formulaValue: '=1' } : value };
    }) })) }] })) }) };
  };
  return { fetcher, posts, written: id => posts.filter(p => p.id === id).flatMap(p => p.data.map(d => d.range + '=' + d.values[0][0])) };
}
const one = (cells) => ({ fetcher: fakeSheets({ d26: cells }), files: { 2026: { daily: 'd26' } } });
const sheetsFor = (fake, files) => nativeMeterSheets('token', fake.fetcher, { files });

test('月の1日の検針値は、前の月のシートの「翌月 1日」の行にも書く（1日以外の日は書かない）', async () => {
  const cells = book(2026, [10, 11]), { fetcher: fake, files } = one(cells), sheets = sheetsFor(fake, files);
  const first = await sheets.read('2026-11-01');
  const result = await sheets.write(first, { 'electric-reading': 575.5, 'tank-1': 61 });
  assert.deepEqual(fake.written('d26'), ["'11'!D9=575.5", "'H-11'!J11=61", "'10'!D40=575.5", "'H-10'!J42=61"]);
  assert.equal(result?.carryFailed, undefined);
  const second = await sheets.read('2026-11-02');
  await sheets.write(second, { 'electric-reading': 600 });
  assert.deepEqual(fake.written('d26').slice(4), ["'11'!D10=600"]);
});

test('「翌月 1日」の行は、空か、1日の値と同じときだけ書き換える。手で別の値を入れた欄・数式の欄・行の名前が違うシートは変えない', async () => {
  const cells = book(2026, [10, 11]);
  cells['11'].D9 = { value: 575.5 }; cells['10'].D40 = { value: 100575.5 };  // メーター一周：手で 100575.5 と入れてある
  cells['11'].F9 = { value: 2.06 }; cells['10'].F40 = { value: 2.06 };       // 1日と同じ値：直したら追いかける
  cells['10'].H40 = { value: 7, formula: true };                             // 数式
  cells['H-10'].B42 = { value: '合計' };                                      // 行の名前が違う
  const { fetcher: fake, files } = one(cells), sheets = sheetsFor(fake, files), first = await sheets.read('2026-11-01');
  const demand = METER_FIELDS.find(f => f.section === 'main' && f.column === 'F').id, gas = METER_FIELDS.find(f => f.section === 'main' && f.column === 'H').id;
  await sheets.write(first, { 'electric-reading': 580, [demand]: 2.1, [gas]: 30, 'tank-1': 61 });
  assert.deepEqual(fake.written('d26'), ["'11'!D9=580", "'11'!F9=2.1", "'11'!H9=30", "'H-11'!J11=61", "'10'!F40=2.1"]);
  assert.equal(cells['10'].D40.value, 100575.5);
});

test('1月1日の検針値は、前の年のファイルの12月のシートの「翌月 1日」の行に書く', async () => {
  const d26 = book(2026, [12]), d27 = book(2027, [1]), fake = fakeSheets({ d26, d27 });
  const sheets = sheetsFor(fake, { 2026: { daily: 'd26' }, 2027: { daily: 'd27' } }), first = await sheets.read('2027-01-01');
  const result = await sheets.write(first, { 'electric-reading': 1234.5, 'tank-1': 61 });
  assert.deepEqual(fake.written('d27'), ["'01'!D9=1234.5", "'H-01'!J11=61"]);
  assert.deepEqual(fake.written('d26'), ["'12'!D40=1234.5", "'H-12'!J42=61"]);
  assert.equal(result?.carryFailed, undefined);
  // 1月2日は前の年のファイルに書かない。
  await sheets.write(await sheets.read('2027-01-02'), { 'electric-reading': 1300 });
  assert.equal(fake.written('d26').length, 2);
});

test('前の年のファイルに書けなくても、当日の保存は成功し、書けなかったことを返す', async () => {
  const refused = fakeSheets({ d26: book(2026, [12]), d27: book(2027, [1]) }, { failWrites: ['d26'] });
  let sheets = sheetsFor(refused, { 2026: { daily: 'd26' }, 2027: { daily: 'd27' } });
  assert.deepEqual(await sheets.write(await sheets.read('2027-01-01'), { 'electric-reading': 1234.5 }), { carryFailed: true });
  assert.deepEqual(refused.written('d27'), ["'01'!D9=1234.5"]);
  // 前の年のファイルを読めなかったとき、登録がないとき。
  const unread = fakeSheets({ d26: book(2026, [12]), d27: book(2027, [1]) }, { failReads: ['d26'] });
  sheets = sheetsFor(unread, { 2026: { daily: 'd26' }, 2027: { daily: 'd27' } });
  assert.deepEqual(await sheets.write(await sheets.read('2027-01-01'), { 'electric-reading': 1 }), { carryFailed: true });
  const missing = fakeSheets({ d27: book(2027, [1]) });
  sheets = sheetsFor(missing, { 2027: { daily: 'd27' } });
  assert.deepEqual(await sheets.write(await sheets.read('2027-01-01'), { 'electric-reading': 1 }), { carryFailed: true });
  assert.deepEqual(missing.written('d27'), ["'01'!D9=1"]);
});

test('同じファイルで前の月の行を含む保存が断られたら、当日の行だけ保存し、書けなかったことを返す', async () => {
  const fake = fakeSheets({ d26: book(2026, [10, 11]) }, { refuse: data => data.some(d => d.range === "'10'!D40") });
  const sheets = sheetsFor(fake, { 2026: { daily: 'd26' } });
  assert.deepEqual(await sheets.write(await sheets.read('2026-11-01'), { 'electric-reading': 575.5 }), { carryFailed: true });
  assert.deepEqual(fake.written('d26'), ["'11'!D9=575.5"]);
});

test('保存の返事：前の月の行に書けなかったときだけ carryFailed を付ける', async () => {
  const secret = Buffer.alloc(32, 8).toString('base64'), now = () => 1800000000000, uid = 'u1', email = 'member@plandosee.co.jp';
  const baseline = { date: '2027-01-01', previousDate: '2026-12-31', current: { 'gas-main': 10 }, previous: { 'gas-main': 8 }, formulas: { 'gas-main': false }, sheets: { main: '01', h: 'H-01' } };
  const handler = written => { let reads = 0; const records = {}; return createMeterHandler({ now, configure: () => ({ ready: true, secret }),
    makeStore: () => ({ source: async () => ({ users: { [uid]: { email, role: 'member', name: '担当者' } } }), get: async () => ({ refreshToken: 't' }) }),
    makeClient: () => ({ setCredentials() {}, getAccessToken: async () => ({ token: 'a' }) }),
    makeSheets: () => ({ read: async () => (++reads > 1 ? { ...baseline, current: { 'gas-main': 11 } } : baseline), write: async () => written }),
    makeLocks: () => ({ read: async path => (path.endsWith('year_files') ? { years: { 2027: { daily: 'd27', monthly: 'm27' } } } : null), transact: async (paths, plan) => { const out = plan(records); for (const w of out.writes || []) records[w.path] = w.value; return out.result; } }) }); };
  const request = () => ({ method: 'POST', url: '/api/meter-readings', headers: { origin: 'https://team-shift-app.vercel.app', 'content-type': 'application/json', cookie: '__Host-teamshift_line_member=' + seal({ purpose: 'line-member', uid, email, expires: now() + 60000 }, secret) },
    body: { action: 'save', appUid: uid, date: '2027-01-01', values: { 'gas-main': '11' }, revision: seal({ purpose: 'meter-snapshot', uid, date: '2027-01-01', expires: now() + 60000, snapshot: baseline }, secret) } });
  const invoke = async h => { const res = { setHeader() {}, status(n) { this.code = n; return this; }, json(data) { this.data = data; return this; } }; await h(request(), res); return res; };
  const failed = await invoke(handler({ carryFailed: true }));
  assert.equal(failed.code, 200); assert.equal(failed.data.carryFailed, true);
  const fine = await invoke(handler(undefined));
  assert.equal(fine.code, 200); assert.equal('carryFailed' in fine.data, false);
});

// Optional check against the real book: METER_TEST_XLSX (the 2026 daily book).
const real = process.env.METER_TEST_XLSX;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function drive(bytes) {
  const versions = Object.fromEntries(Object.keys(bytes).map(id => [id, 1])), puts = [];
  const meta = id => ({ id, mimeType: XLSX, fileSize: String(bytes[id].length), etag: '"' + id + '-' + versions[id] + '"', capabilities: { canEdit: true } });
  const fetcher = async (url, options = {}) => {
    const id = url.match(/files\/(\w+)/)[1];
    if (options.method === 'PUT') { if (options.headers['If-Match'] !== meta(id).etag) return { ok: false, status: 412 }; bytes[id] = Buffer.from(options.body); versions[id]++; puts.push(id); return { ok: true, json: async () => meta(id) }; }
    return url.includes('alt=media') ? { ok: true, arrayBuffer: async () => bytes[id] } : { ok: true, json: async () => meta(id) };
  };
  return { fetcher, puts, bytes };
}
const formulas = (buffer, title) => { const b = xlsxCells(buffer); return b.addresses(title).filter(a => b.get(title, a).formula).join(','); };
test('実際の毎朝検針：1月1日の20項目が、前の年のファイルの12月の「翌月 1日」の行に入る（数式はそのまま）', { skip: !real && 'METER_TEST_XLSX が未設定' }, async () => {
  const src = fs.readFileSync(real), d = drive({ d26: src, d27: xlsxRewrite(src, meterDailyPlan(xlsxCells(src), 2026)) });
  const sheets = meterSheets('t', d.fetcher, { files: { 2026: { daily: 'd26' }, 2027: { daily: 'd27' } } });
  const changes = Object.fromEntries(METER_FIELDS.map((f, i) => [f.id, 1000.5 + i]));
  assert.equal(await sheets.write(await sheets.read('2027-01-01'), changes), undefined);
  assert.deepEqual(d.puts, ['d27', 'd26']);
  const old = xlsxCells(d.bytes.d26), next = xlsxCells(d.bytes.d27), missing = [];
  for (const f of METER_FIELDS) {
    const title = [...old.titles].find(t => t.normalize('NFKC').toUpperCase() === (f.section === 'h' ? 'H-12' : '12'));
    if (old.get(title, f.column + meterRow(f.section, 32)).value !== changes[f.id]) missing.push(f.id);
    assert.equal(next.get(f.section === 'h' ? 'H-01' : '01', f.column + meterRow(f.section, 1)).value, changes[f.id]);
  }
  assert.deepEqual(missing, []);
  for (const title of old.titles.filter(t => /12$/.test(t))) assert.equal(formulas(d.bytes.d26, title), formulas(src, title));
});
test('実際の毎朝検針：11月1日を直すと10月の「翌月 1日」も直る。手で入れた全日電力（メーター一周分）は変えない', { skip: !real && 'METER_TEST_XLSX が未設定' }, async () => {
  const src = fs.readFileSync(real), d = drive({ d26: src }), before = xlsxCells(src);
  const sheets = meterSheets('t', d.fetcher, { files: { 2026: { daily: 'd26' } } }), snap = await sheets.read('2026-11-01');
  const gas = snap.current['gas-main'];
  assert.equal(before.get('10', 'H40').value, gas);
  assert.equal(await sheets.write(snap, { 'electric-reading': snap.current['electric-reading'] + 1, 'gas-main': gas + 1 }), undefined);
  const after = xlsxCells(d.bytes.d26);
  assert.equal(after.get('11', 'D9').value, snap.current['electric-reading'] + 1);
  assert.equal(after.get('10', 'D40').value, before.get('10', 'D40').value);
  assert.equal(after.get('11', 'H9').value, gas + 1);
  assert.equal(after.get('10', 'H40').value, gas + 1);
});
