import {test} from 'node:test';import assert from 'node:assert/strict';import {inventorySearchCandidates,inventoryScanResult} from '../src/inventorySearch.mjs';
const items=[{id:'a',modelNumber:'abc-12345',barcode:'4901234567890'},{id:'b',modelNumber:'ABD-2'},{id:'c',modelNumber:'XABC-1'},{id:'d',barcode:'4909999999999'},{id:'empty'}];
test('model numbers match anywhere, ignoring case and fullwidth differences; the ones that start with the text come first',()=>{assert.deepEqual(inventorySearchCandidates(items,'a').map(i=>i.id),['a','b','c']);assert.deepEqual(inventorySearchCandidates(items,' ＡｂＣ－１ ').map(i=>i.id),['a','c']);assert.deepEqual(inventorySearchCandidates(items,'12345').map(i=>i.id),['a']);assert.equal(items.length,5);});
test('barcode prefixes and exact barcodes remain searchable, empty and literal punctuation are safe',()=>{assert.equal(inventorySearchCandidates(items,'490').length,2);assert.deepEqual(inventorySearchCandidates(items,'4901234567890').map(i=>i.id),['a']);assert.deepEqual(inventorySearchCandidates(items,' '),[]);assert.deepEqual(inventorySearchCandidates(items,'a.*'),[]);});
test('camera reads: a barcode fills the box and finds the product with that exact barcode',()=>{const r=inventoryScanResult(items,' ４９０１２３４５６７８９０ ');assert.equal(r.query,'4901234567890');assert.deepEqual(r.matches.map(i=>i.id),['a']);assert.deepEqual(inventoryScanResult(items,'4900000000000').matches,[]);assert.deepEqual(inventoryScanResult(items,'490').matches,[]);});
test('camera reads: a TOTO QR gives its model number; other QR data is not searched',()=>{const toto=[{id:'t',modelNumber:'TCF8GM23',manufacturer:'TOTO'},{id:'x',modelNumber:'TCF8GM23',manufacturer:'LIXIL'}];const r=inventoryScanResult(toto,'https://touroku.toto.jp/t.htm?gs=tcf8gm23');assert.equal(r.query,'TCF8GM23');assert.deepEqual(r.matches.map(i=>i.id),['t']);const u=inventoryScanResult(toto,'https://example.com/?a=1');assert.equal(u.query,null);assert.deepEqual(u.matches,[]);assert.match(u.message,/型番を取得できません/);});

// --- Search by text (2026-12-03): the product's name, maker, kind, shelf and place of use, anywhere in the text ---
const named=[
 {id:'w1',name:'ウォシュレットHX2',manufacturer:'TOTO',modelNumber:'TCF5121 #SC1',kind:'便座',shelfNumber:'A-01',usageLocation:'客室トイレ'},
 {id:'w2',name:'旧ウォシュレット',manufacturer:'TOTO',modelNumber:'TCF4000',kind:'便座',barcode:'4901111111111'},
 {id:'l1',name:'LED電球 60形',manufacturer:'パナソニック',kind:'電球',shelfNumber:'B-12',usageLocation:'廊下',barcode:'4902222222222'},
 {id:'n1',name:'結束バンド'},
];
const ids=query=>inventorySearchCandidates(named,query).map(i=>i.id);
test('文字で検索：商品名・メーカー・種類・棚番号・使用箇所の途中の文字でも見つかる',()=>{
 assert.deepEqual(ids('電球'),['l1']);
 assert.deepEqual(ids('ウォシュ'),['w1','w2']);
 assert.deepEqual(ids('toto'),['w1','w2']);
 assert.deepEqual(ids('便座'),['w1','w2']);
 assert.deepEqual(ids('b-12'),['l1']);
 assert.deepEqual(ids('廊下'),['l1']);
 assert.deepEqual(ids('バンド'),['n1']);
 assert.deepEqual(ids('ない商品'),[]);
});
test('文字で検索：ひらがな・カタカナ・半角カタカナ・全角英数の違いは問わない',()=>{
 assert.deepEqual(ids('うぉしゅれっと'),['w1','w2']);
 assert.deepEqual(ids('ｳｫｼｭﾚｯﾄ'),['w1','w2']);
 assert.deepEqual(ids('ぱなそにっく'),['l1']);
 assert.deepEqual(ids('ｌｅｄ'),['l1']);
});
test('文字で検索：空白で区切った言葉は、すべて含む商品だけにしぼる',()=>{
 assert.deepEqual(ids('toto 旧'),['w2']);
 assert.deepEqual(ids('便座　客室'),['w1']);
 assert.deepEqual(ids('toto 電球'),[]);
});
test('文字で検索：型番は途中の文字や空白なしでも見つかり、先頭から一致する商品が先に並ぶ。バーコードは先頭からだけ',()=>{
 assert.deepEqual(ids('5121'),['w1']);
 assert.deepEqual(ids('tcf5121#sc1'),['w1']);
 assert.deepEqual(ids('TCF5121 #SC1'),['w1']);
 assert.deepEqual(ids('tcf'),['w2','w1']);
 assert.deepEqual(ids('4902'),['l1']);
 assert.deepEqual(ids('2222'),[]);
 // A model number that starts with the text comes before a product that only has it somewhere in its name.
 assert.deepEqual(inventorySearchCandidates([{id:'x',name:'HX2用フィルター'},{id:'y',modelNumber:'HX2-9'}],'hx2').map(i=>i.id),['y','x']);
});
