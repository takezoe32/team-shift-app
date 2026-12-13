// The nightly copy of 個人タスク・パートナータスク・在庫変動履歴 to Google Drive (a copy only: nothing is removed
// from the app). One Google spreadsheet per month, 「2026-12 アプリのデータの写し」, in the folder
// 「アプリのデータの写し」 inside the daily-report folder; every night the month's file is written again with the
// records as they are then, so last month's file stays as it was at the end of that month. The rows come from
// src/recordsCopy.mjs. The folder and file IDs are kept in Firestore (RECORDS_COPY_PATH), so the folder can be moved
// or renamed in Drive; a folder or file that was deleted is made again.
import { Buffer } from 'node:buffer';
import { REPORT_FOLDER_ID } from '../../src/dailyReport.mjs';
import { recordsCopySheets, recordsCopyName } from '../../src/recordsCopy.mjs';

export const RECORDS_COPY_PATH = '_server_integrations/records_copy';
export const RECORDS_COPY_FOLDER = 'アプリのデータの写し';
const FOLDER = 'application/vnd.google-apps.folder', SHEET = 'application/vnd.google-apps.spreadsheet';
const DRIVE = 'https://www.googleapis.com/drive/v3/files', SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/';
export const BLOCK_ROWS = 200, REQUEST_BYTES = 1000000;
const literal = s => String(s).replaceAll('\\', '\\\\').replaceAll("'", "\\'");
const a1 = (title, cells = '') => "'" + String(title).replaceAll("'", "''") + "'" + (cells ? '!' + cells : '');

export async function saveRecordsCopy({ token, fetcher = fetch, store, source, month, now = Date.now }) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) throw new Error('写しを保存する月を確認してください。');
  // Upstream error texts are not passed on; `missing` lets a deleted file be told apart from a refusal.
  const call = async (url, options = {}, { missing = false } = {}) => {
    const response = await fetcher(url, { ...options, headers: { Authorization: 'Bearer ' + token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) }, signal: AbortSignal.timeout(60000) });
    if (response.status === 404 && missing) return null;
    if (response.status === 401) throw new Error('Googleの認証が切れています。日報のGoogle Drive連携を確認してください。');
    if (response.status === 403 || response.status === 404) throw new Error('Google Driveへの保存が許可されませんでした。日報のGoogle Drive連携アカウントが、日報の保存先フォルダを編集できるか確認してください。');
    if (!response.ok) throw new Error(`Google Driveへの保存に失敗しました（${response.status}）。`);
    return response.json();
  };
  const post = body => ({ method: 'POST', body: JSON.stringify(body) });
  const usable = async (id, mimeType) => {
    if (typeof id !== 'string' || !id) return false;
    const file = await call(`${DRIVE}/${encodeURIComponent(id)}?fields=id,mimeType,trashed&supportsAllDrives=true`, {}, { missing: true });
    return !!file && !file.trashed && file.mimeType === mimeType;
  };
  const find = async (parent, name, mimeType) => {
    const params = new URLSearchParams({ q: `'${literal(parent)}' in parents and name = '${literal(name)}' and mimeType = '${mimeType}' and trashed = false`, supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', fields: 'files(id)', pageSize: '10' });
    return (await call(DRIVE + '?' + params)).files?.[0]?.id || '';
  };
  const create = async (parent, name, mimeType) => (await call(DRIVE + '?supportsAllDrives=true&fields=id', post({ name, mimeType, parents: [parent] }))).id;
  const remember = patch => store.transact([RECORDS_COPY_PATH], values => {
    const current = values[RECORDS_COPY_PATH] || {};
    return { writes: [{ path: RECORDS_COPY_PATH, value: { ...current, ...patch, files: { ...(current.files || {}), ...(patch.files || {}) } } }] };
  });

  const sheets = recordsCopySheets(source, { savedAt: now() }), name = recordsCopyName(month), created = [];
  const registry = (await store.read(RECORDS_COPY_PATH)) || {};
  let folder = registry.folder;
  if (!await usable(folder, FOLDER)) {
    folder = await find(REPORT_FOLDER_ID, RECORDS_COPY_FOLDER, FOLDER);
    if (!folder) { folder = await create(REPORT_FOLDER_ID, RECORDS_COPY_FOLDER, FOLDER); created.push(RECORDS_COPY_FOLDER); }
    await remember({ folder });
  }
  let id = registry.files?.[month], fresh = false;
  if (!await usable(id, SHEET)) {
    id = await find(folder, name, SHEET);
    if (!id) { id = await create(folder, name, SHEET); created.push(name); fresh = true; }
    await remember({ files: { [month]: id } });
  }

  // Each sheet is made, or made large enough, before anything is written: a write outside a sheet's grid is refused.
  const book = await call(SHEETS + id + '?fields=spreadsheetUrl,sheets.properties');
  const existing = new Map((book.sheets || []).map(s => [s.properties.title, s.properties]));
  const requests = sheets.map((sheet, index) => {
    const rowCount = Math.max(sheet.rows.length + 1, 2), columnCount = Math.max(...sheet.rows.map(row => row.length), 1), frozenRowCount = index ? 1 : 0, old = existing.get(sheet.title);
    if (!old) return { addSheet: { properties: { title: sheet.title, index, gridProperties: { rowCount, columnCount, frozenRowCount } } } };
    return { updateSheetProperties: { properties: { sheetId: old.sheetId, gridProperties: { rowCount: Math.max(rowCount, old.gridProperties?.rowCount || 0), columnCount: Math.max(columnCount, old.gridProperties?.columnCount || 0), frozenRowCount } }, fields: 'gridProperties.rowCount,gridProperties.columnCount,gridProperties.frozenRowCount' } };
  });
  // The empty sheet a new spreadsheet starts with. Sheets somebody added to an existing copy are left alone.
  if (fresh) for (const [title, properties] of existing) if (!sheets.some(sheet => sheet.title === title)) requests.push({ deleteSheet: { sheetId: properties.sheetId } });
  await call(SHEETS + id + ':batchUpdate', post({ requests }));
  await call(SHEETS + id + '/values:batchClear', post({ ranges: sheets.map(sheet => a1(sheet.title)) }));
  // RAW: text is stored as it is, so a record that starts with "=" does not become a formula. Rows go in blocks,
  // and a request is sent before it grows past about 1 MB (Google recommends requests of at most 2 MB).
  let data = [], size = 0;
  const send = async () => { if (data.length) await call(SHEETS + id + '/values:batchUpdate', post({ valueInputOption: 'RAW', data })); data = []; size = 0; };
  for (const sheet of sheets) for (let start = 0; start < sheet.rows.length; start += BLOCK_ROWS) {
    const item = { range: a1(sheet.title, 'A' + (start + 1)), values: sheet.rows.slice(start, start + BLOCK_ROWS) }, bytes = Buffer.byteLength(JSON.stringify(item));
    if (size + bytes > REQUEST_BYTES) await send();
    data.push(item); size += bytes;
  }
  await send();
  // Read back the time of this save (この写しについて!B2), as the daily report reads back a cell of its own.
  const check = await call(SHEETS + id + '/values/' + encodeURIComponent(a1(sheets[0].title, 'B2')));
  if (String(check.values?.[0]?.[0]) !== String(sheets[0].rows[1][1])) throw new Error('写しの保存結果を確認できませんでした。');
  await remember({ files: { [month]: id }, savedAt: new Date(now()).toISOString() });
  return { id, url: book.spreadsheetUrl || '', folder, month, name, created, counts: { memberTasks: sheets[1].rows.length - 1, partnerTasks: sheets[2].rows.length - 1, stockMovements: sheets[3].rows.length - 1 } };
}

// The nightly job's step. date: the day the job reports on (yesterday in Japan), so the last night of a month still
// goes into that month's file. makeStore/makeClient are report-auth's privateStore/oauth (the daily-report
// connection and the shared state); makeLocks is the Firestore store (line-store) for the registry.
export async function runRecordsCopy({ config, env, date, now = Date.now, makeStore, makeClient, makeLocks, fetcher = fetch }) {
  const reports = makeStore(config), connection = await reports.get();
  if (!connection?.refreshToken || connection.needsReconnect) throw new Error('日報のGoogle Drive連携が必要です。');
  const client = makeClient(config); client.setCredentials({ refresh_token: connection.refreshToken });
  const token = (await client.getAccessToken()).token;
  if (!token) throw new Error('Google Driveの連携を確認してください。');
  return saveRecordsCopy({ token, fetcher, store: makeLocks(env), source: await reports.source(), month: String(date).slice(0, 7), now });
}
