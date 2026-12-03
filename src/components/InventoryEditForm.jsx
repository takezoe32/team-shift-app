import { useEffect, useState } from 'react';
import { Edit2, Camera, Trash2, AlertCircle } from 'lucide-react';
import LabelOcrCapture from './LabelOcrCapture';
import InventoryDiscontinuedFields from './InventoryDiscontinuedFields';
import { inventoryProductLabel } from '../inventoryProduct.mjs';
import { inventoryEditValues, inventoryEditDirty } from '../inventoryEdit.mjs';

const field = 'mt-1 w-full min-h-11 rounded-lg border border-gray-300 bg-white px-3 text-base font-normal text-gray-900 disabled:bg-gray-100';
const Field = ({ label, ...props }) => <label className="block text-xs font-bold text-gray-600">{label}<input {...props} className={field}/></label>;
const Section = ({ title, children }) => <section className="space-y-2"><h4 className="border-b border-gray-200 pb-1 text-xs font-black text-gray-500">{title}</h4>{children}</section>;

// 編集 of a product in 在庫一覧: it takes the whole width of the product's card, in sections, and its 取消 / 保存する
// stay at the bottom of the screen while the form is scrolled. The bar sticks inside the page's scroll area, whose
// bottom padding (84px, kept free for the main menu) counts as its edge: 15px lower it sits right on the menu
// (68px + border), above the phone's home-indicator inset that the menu adds.
// onSave(values, { photo, imageRemoved }) saves and closes the form (throws with the message to show when it cannot);
// onCancel(dirty) closes it; onRegister(product): see InventoryReplacementField.
export default function InventoryEditForm({ item, items, saving = false, onSave, onCancel, onRegister }) {
  const [values, setValues] = useState(() => inventoryEditValues(item));
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [imageRemoved, setImageRemoved] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const set = (key, value) => { setValues(current => ({ ...current, [key]: value })); setError(''); };
  const text = key => ({ value: values[key], disabled: saving, onChange: event => set(key, event.target.value) });
  const choosePhoto = file => { if (saving) return; setPhoto(file); setPreview(file ? URL.createObjectURL(file) : ''); setImageRemoved(false); setError(''); };
  const dirty = !!photo || imageRemoved || inventoryEditDirty(item, values);
  const shownImage = preview || (!imageRemoved && item.imageUrl) || '';
  const save = async () => {
    if (saving) return;
    setError('');
    try { await onSave(values, { photo, imageRemoved }); }
    catch (failure) { setError(failure.message || '商品情報を保存できませんでした。'); }
  };
  return <div className="space-y-4">
    <div className="flex items-center gap-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700"><Edit2 size={18} aria-hidden="true"/></span>
      <div className="min-w-0"><p className="text-xs font-bold text-blue-700">商品情報の編集</p><p className="break-words text-sm font-black text-gray-900">{inventoryProductLabel(item)}</p></div>
    </div>
    <Section title="基本情報">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="商品名" maxLength={120} {...text('name')}/>
        <Field label="種類" maxLength={80} placeholder="例：電球" {...text('kind')}/>
        <Field label="メーカー" maxLength={120} {...text('manufacturer')}/>
        <Field label="型番" maxLength={120} {...text('modelNumber')}/>
      </div>
      <p className="text-xs text-gray-500">商品名・種類・メーカー・型番のうち、どれか1つは必要です。</p>
    </Section>
    <Section title="置き場所・発注">
      <div className="grid grid-cols-2 gap-2">
        <Field label="棚番号" maxLength={80} placeholder="例：A-01" {...text('shelfNumber')}/>
        <Field label="発注基準数" type="number" min="0" step="1" inputMode="numeric" {...text('minStock')}/>
      </div>
      <Field label="使用箇所" maxLength={120} placeholder="例：客室の洗面" {...text('usageLocation')}/>
      <Field label="バーコード番号" maxLength={80} inputMode="numeric" {...text('barcode')}/>
    </Section>
    <Section title="商品画像・ラベル">
      {shownImage && <img src={shownImage} alt="編集中の商品画像" className="max-h-44 w-full rounded-lg border border-gray-200 bg-white object-contain"/>}
      {preview && <p className="text-xs font-bold text-blue-700">この写真を商品画像として保存します。</p>}
      {imageRemoved && <p className="text-xs font-bold text-red-600">商品画像を削除します。「保存する」を押すまでは反映されません。</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={saving} onClick={() => setOcrOpen(open => !open)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 text-sm font-bold text-indigo-800 active:bg-indigo-50 disabled:opacity-50"><Camera size={16} aria-hidden="true"/>{ocrOpen ? 'ラベル読み取りを閉じる' : 'ラベルを撮影・追加する'}</button>
        {shownImage && <button type="button" disabled={saving} onClick={() => { setPhoto(null); setPreview(''); setImageRemoved(!!item.imageUrl); setError(''); }} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm font-bold text-red-700 active:bg-red-50 disabled:opacity-50"><Trash2 size={16} aria-hidden="true"/>画像を削除</button>}
        {imageRemoved && <button type="button" disabled={saving} onClick={() => setImageRemoved(false)} className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm font-bold text-gray-700 disabled:opacity-50">削除を取り消す</button>}
      </div>
      {ocrOpen && <LabelOcrCapture key={item.id} onUseImage={choosePhoto} disabled={saving} onApply={(name, value) => { if (['name', 'manufacturer', 'modelNumber'].includes(name)) set(name, String(value ?? '').normalize('NFKC').trim().slice(0, 120)); }}/>}
    </Section>
    <Section title="生産終了・代替品">
      <InventoryDiscontinuedFields items={items} selfId={item.id} discontinued={values.discontinued} onDiscontinued={checked => set('discontinued', checked)} replacementId={values.replacementProductId} onReplacement={id => set('replacementProductId', id)} savedReplacementId={item.replacementProductId || ''} note={values.replacementNote} onNote={note => set('replacementNote', note)} saveLabel="保存する" disabled={saving} onRegister={onRegister}/>
    </Section>
    <div className="sticky z-10 -mx-3 -mb-3 space-y-2 rounded-b-xl border-t border-gray-200 bg-white/95 px-3 py-3 backdrop-blur sm:-mx-4 sm:-mb-4 sm:px-4" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) - 15px)' }}>
      {error && <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-red-300 bg-red-50 p-2 text-sm font-bold text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true"/><span>{error}</span></p>}
      {!error && <p role="status" className={`text-xs font-bold ${dirty ? 'text-amber-800' : 'text-gray-500'}`}>{dirty ? '未保存の変更があります。' : '変更はまだありません。'}</p>}
      <div className="grid grid-cols-[1fr_2fr] gap-2">
        <button type="button" disabled={saving} onClick={() => onCancel(dirty)} className="min-h-12 rounded-xl border border-gray-300 bg-white text-sm font-bold text-gray-700 disabled:opacity-50">取消</button>
        <button type="button" disabled={saving} onClick={() => void save()} className="min-h-12 rounded-xl bg-blue-600 text-base font-bold text-white shadow-sm active:bg-blue-700 disabled:opacity-50">{saving ? '保存中…' : '保存する'}</button>
      </div>
    </div>
  </div>;
}
