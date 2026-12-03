import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseInventoryCode, findModelProducts} from '../src/inventoryQr.mjs';
const sample='34940577HH06005SR            0001 20231107 323Y07V19110233        http://touroku.toto.jp/t.htm?gs=HH06005SR&rk=20834_231107_323Y07V19110233            0000';
test('actual photographed QR extracts stable model rather than serial or JAN',()=>{
 assert.deepEqual(parseInventoryCode(sample),{type:'model',modelNumber:'HH06005SR',manufacturer:'TOTO'});
 assert.deepEqual(parseInventoryCode(sample.replaceAll('231107','241201')),parseInventoryCode(sample));
});
test('unknown URLs and invalid product fields are not inferred',()=>{
 for(const s of ['https://example.com/?gs=HH06005SR','https://touroku.toto.jp.evil.test/t.htm?gs=HH06005SR','https://touroku.toto.jp/t.htm?gs=','https://touroku.toto.jp/t.htm?gs=hello%20world','some arbitrary payload'])assert.equal(parseInventoryCode(s).type,'unsupported');
 assert.deepEqual(parseInventoryCode('４９０１２３４５６７８９０'),{type:'barcode',barcode:'4901234567890'});
});
test('match model and known manufacturer, preserve ambiguous matches for selection',()=>{
 const items=[{id:'a',modelNumber:' hh06005sr ',manufacturer:'TOTO'},{id:'b',modelNumber:'ＨＨ０６００５ＳＲ'},{id:'c',modelNumber:'HH06005SR',manufacturer:'OTHER'},{id:'d',modelNumber:'HH06005S'}];
 assert.deepEqual(findModelProducts(items,parseInventoryCode(sample)).map(i=>i.id),['a','b']);
});

// --- A code the app cannot use: what the screen shows about it ---
import { scannedCodePreview } from '../src/inventoryQr.mjs';
test('読み取れなかったQRコードの中身を画面に出す：1つのhttps/httpのURLだけ開けるリンクにする',()=>{
 assert.deepEqual(scannedCodePreview(' https://www.example.co.jp/products/abc?id=1 '),{text:'https://www.example.co.jp/products/abc?id=1',url:'https://www.example.co.jp/products/abc?id=1'});
 assert.deepEqual(scannedCodePreview('http://example.com/a'),{text:'http://example.com/a',url:'http://example.com/a'});
 // Text, several values, or another kind of link: shown as text only.
 assert.deepEqual(scannedCodePreview('型番 ABC-123 ロット 45'),{text:'型番 ABC-123 ロット 45',url:''});
 assert.equal(scannedCodePreview('javascript:alert(1)').url,'');
 assert.equal(scannedCodePreview('https://example.com/a https://example.com/b').url,'');
 assert.equal(scannedCodePreview('tel:0120000000').url,'');
});
test('読み取れなかったQRコードの中身：長いものは途中で切り、空なら何も出さない',()=>{
 const long=scannedCodePreview('A'.repeat(500));
 assert.equal(long.text.length,201);
 assert.ok(long.text.endsWith('…'));
 assert.equal(scannedCodePreview('https://example.com/'+'a'.repeat(400)).url.length,420,'リンクは切らない');
 assert.deepEqual(scannedCodePreview(''),{text:'',url:''});
 assert.deepEqual(scannedCodePreview(null),{text:'',url:''});
});
