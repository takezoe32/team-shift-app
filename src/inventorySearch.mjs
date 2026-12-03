import { normalizeModelNumber,parseInventoryCode,findModelProducts } from './inventoryQr.mjs';
import { inventoryProductLabel } from './inventoryProduct.mjs';
// Text as the search compares it: full-width / half-width and upper / lower case do not matter (normalizeModelNumber),
// nor does ひらがな / カタカナ.
const fold=value=>normalizeModelNumber(value).replace(/[ァ-ヶ]/g,letter=>String.fromCharCode(letter.charCodeAt(0)-0x60));
const TEXT_FIELDS=['name','manufacturer','kind','shelfNumber','usageLocation'];
// The registered products the typed text finds (在庫一覧, and wherever a product is picked). Words separated by spaces
// must all be found: anywhere in the 型番 (with or without its spaces), 商品名, メーカー, 種類, 棚番号 or 使用箇所, or
// at the start of the バーコード番号 (digits from the middle of a barcode say nothing). Products whose 型番 or
// バーコード番号 starts with the text come first, as before the search took names; the rest follow by name.
export function inventorySearchCandidates(items, query) {
  const whole=fold(query),words=whole.split(/\s+/).filter(Boolean);
  if(!words.length)return [];
  const found=[];
  for(const item of items){
    const model=fold(item.modelNumber),barcode=fold(item.barcode);
    const texts=[model,model.replace(/\s+/g,''),...TEXT_FIELDS.map(field=>fold(item[field]))];
    if(!words.every(word=>barcode.startsWith(word)||texts.some(text=>text.includes(word))))continue;
    found.push({item,first:model.startsWith(whole)||barcode.startsWith(whole),code:model||barcode,label:inventoryProductLabel(item)});
  }
  return found.sort((a,b)=>Number(b.first)-Number(a.first)||(a.first?a.code.localeCompare(b.code):0)||a.label.localeCompare(b.label,'ja')||a.code.localeCompare(b.code)).map(entry=>entry.item);
}
// What a camera read means for the product search (the same rules as 在庫一覧): a barcode or a TOTO QR model number
// goes into the search box; matches are the registered products it identifies (query null = leave the box as it is).
export function inventoryScanResult(items, value) {
  const code=parseInventoryCode(value);
  if(code.type==='unsupported')return {query:null,matches:[],message:'このQRコードからは型番を取得できません。型番またはバーコード番号を入力してください。'};
  if(code.type==='model')return {query:code.modelNumber,matches:findModelProducts(items,code),label:'型番 '+code.modelNumber};
  const barcode=normalizeModelNumber(code.barcode);
  return {query:String(code.barcode).normalize('NFKC').trim(),matches:items.filter(item=>normalizeModelNumber(item.barcode)===barcode),label:'バーコード '+code.barcode};
}
