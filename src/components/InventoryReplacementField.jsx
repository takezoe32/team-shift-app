import { useRef, useState } from 'react';
import { Camera, CheckCircle2, AlertCircle } from 'lucide-react';
import BarcodeScannerModal from './BarcodeScannerModal';
import ScanUnreadNotice from './ScanUnreadNotice';
import { inventoryProductLabel } from '../inventoryProduct.mjs';
import { replacementScan, newReplacementProduct } from '../inventoryReplacement.mjs';

const productText = item => inventoryProductLabel(item) + (item.modelNumber ? '／' + item.modelNumber : '');
const input = 'mt-1 w-full min-h-11 rounded-lg border border-gray-300 bg-white px-3 text-base';

// 代替品 of a product, in 在庫の商品登録 and its 編集 form: chosen from the list, or with the camera (the product's
// barcode / QR code). A product the camera read that is not registered yet can be registered here in a short form and
// becomes the 代替品 at once (inventoryReplacement.mjs).
// selfId: the product being edited ('' while it is being registered); value / onChange: the chosen product's id;
// savedValue: the 代替品 the product has in the saved data, and saveLabel: the button of the surrounding form that saves
// the choice — choosing here does not save by itself, so the field says whether the choice is saved yet;
// onRegister(product): saves a new product (throws with the message to show when it cannot).
export default function InventoryReplacementField({ items, selfId = '', value, savedValue = '', saveLabel = '保存する', onChange, disabled = false, onRegister }) {
  const [scanner, setScanner] = useState(false);
  const [unread, setUnread] = useState('');
  const [message, setMessage] = useState(null); // { ok, text }
  const [choices, setChoices] = useState([]);
  const [draft, setDraft] = useState(null); // the quick registration of an unregistered product
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const off = disabled || saving;
  const reset = () => { setUnread(''); setMessage(null); setChoices([]); setDraft(null); };
  const choose = item => { reset(); onChange(item.id); setMessage({ ok: true, text: `読み取った商品「${productText(item)}」を代替品に選びました。` }); };
  const scan = code => {
    setScanner(false);
    if (off) return;
    reset();
    const result = replacementScan(items, selfId, code);
    if (result.kind === 'unread') setUnread(String(code || ''));
    else if (result.kind === 'found') choose(result.item);
    else if (result.kind === 'choose') { setChoices(result.items); setMessage({ ok: false, text: `${result.label} に一致する商品が${result.items.length}件あります。代替品にする商品を選んでください。` }); }
    else if (result.kind === 'self') setMessage({ ok: false, text: `読み取った商品（${result.label}）は、この商品自身です。代替品には別の商品を選んでください。` });
    else setDraft({ label: result.label, name: '', ...result.draft, stock: '0', error: '' });
  };
  const change = (key, text) => setDraft(current => current && { ...current, [key]: text, error: '' });
  const register = async () => {
    if (lock.current || !draft) return;
    let product;
    try { product = newReplacementProduct(items, draft, 'inventory_' + Date.now()); }
    catch (failure) { setDraft(current => current && { ...current, error: failure.message }); return; }
    lock.current = true; setSaving(true);
    try {
      await onRegister(product);
      reset(); onChange(product.id);
      setMessage({ ok: true, text: `「${productText(product)}」を商品として登録し、代替品に選びました。棚番号・写真などは、あとで在庫一覧の「編集」から入れられます。` });
    } catch (failure) { setDraft(current => current && { ...current, error: failure.message || '商品を登録できませんでした。' }); }
    finally { lock.current = false; setSaving(false); }
  };
  // The field sits inside the product's own form: Enter in one of its inputs must not save that form.
  return <div className="space-y-2" onKeyDown={event => { if (event.key === 'Enter' && event.target.tagName === 'INPUT') event.preventDefault(); }}>
    <label className="block text-xs font-bold text-gray-700">代替品（任意）<select value={value} disabled={off} onChange={event => { reset(); onChange(event.target.value); }} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base font-normal text-gray-900"><option value="">代替品を指定しない</option>{items.filter(item => item.id !== selfId).map(item => <option key={item.id} value={item.id}>{productText(item)}</option>)}</select></label>
    <button type="button" disabled={off} onClick={() => setScanner(true)} className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 text-sm font-bold text-indigo-800 active:bg-indigo-50 disabled:opacity-50"><Camera size={16}/>カメラで代替品を読み取る</button>
    {unread && <ScanUnreadNotice value={unread} onClose={() => setUnread('')}>上の一覧から代替品を選んでください。</ScanUnreadNotice>}
    {message && <p role="status" className={`rounded-lg border p-2 text-sm font-bold ${message.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-white text-amber-900'}`}>{message.text}</p>}
    {choices.map(item => <button type="button" key={item.id} disabled={off} onClick={() => choose(item)} className="min-h-11 w-full rounded-lg border border-blue-300 bg-white p-2 text-left text-sm font-bold text-blue-800 disabled:opacity-50">{productText(item)} ・ 棚番号：{item.shelfNumber || '未設定'}</button>)}
    {draft && <div role="group" aria-label="代替品の商品登録" className="space-y-2 rounded-xl border-2 border-blue-300 bg-white p-3">
      <p className="text-sm font-bold text-blue-900">読み取った商品（{draft.label}）は、まだ登録されていません。</p>
      <p className="text-xs text-gray-700">ここで登録すると、そのまま代替品に選ばれます。棚番号・写真などは、あとで在庫一覧の「編集」から入れられます。</p>
      <label className="block text-xs font-bold text-gray-700">商品名<input value={draft.name} disabled={off} onChange={event => change('name', event.target.value)} maxLength={120} placeholder="例：ウォシュレットHX2" className={input}/></label>
      <label className="block text-xs font-bold text-gray-700">メーカー<input value={draft.manufacturer} disabled={off} onChange={event => change('manufacturer', event.target.value)} maxLength={120} className={input}/></label>
      <label className="block text-xs font-bold text-gray-700">型番<input value={draft.modelNumber} disabled={off} onChange={event => change('modelNumber', event.target.value)} maxLength={120} className={input}/></label>
      {draft.barcode && <p className="text-xs text-gray-700">バーコード番号：<span className="font-bold">{draft.barcode}</span></p>}
      <label className="block text-xs font-bold text-gray-700">在庫数<input type="number" min="0" step="1" inputMode="numeric" value={draft.stock} disabled={off} onChange={event => change('stock', event.target.value)} className={input}/></label>
      {draft.error && <p role="alert" className="text-sm font-bold text-red-700">{draft.error}</p>}
      <div className="grid grid-cols-[1fr_2fr] gap-2"><button type="button" disabled={off} onClick={() => setDraft(null)} className="min-h-11 rounded-lg border border-gray-300 bg-white text-sm font-bold text-gray-700 disabled:opacity-50">やめる</button><button type="button" disabled={off} onClick={() => void register()} className="min-h-11 rounded-lg bg-blue-600 px-2 text-sm font-bold text-white disabled:opacity-50">{saving ? '登録中…' : '登録して代替品にする'}</button></div>
    </div>}
    {!draft && value !== savedValue && <p role="status" className="flex items-start gap-1.5 rounded-lg bg-amber-100 p-2 text-xs font-bold text-amber-900"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true"/><span>{value ? `この代替品は、まだ保存されていません。下の「${saveLabel}」を押すと登録されます。` : `代替品を外しました。下の「${saveLabel}」を押すと反映されます。`}</span></p>}
    {!draft && value && value === savedValue && <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 size={15} className="shrink-0" aria-hidden="true"/>保存済みの代替品です。</p>}
    {scanner && <BarcodeScannerModal onDetected={scan} onClose={() => setScanner(false)}/>}
  </div>;
}
