import { scannedCodePreview } from '../inventoryQr.mjs';

// Shown after the camera read a QR code the app cannot use (inventoryQr.mjs reads only TOTO's registration QR for a
// 型番). The scanner closes itself, so without this box the screen looked as if nothing had happened.
// value: the scanned text; children: what to do instead on this screen; onClose hides the box.
export default function ScanUnreadNotice({ value, children, onClose }) {
  const { text, url } = scannedCodePreview(value);
  if (!text) return null;
  return <div role="alert" className="space-y-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-3">
    <p className="text-base font-bold text-amber-900">このQRコードからは、商品の情報を取り出せませんでした</p>
    <p className="text-sm text-amber-900">読み取りはできましたが、このアプリが型番を取り出せるQRコードは、TOTOの製品登録用のものだけです。バーコード（数字の付いた縞模様）は読み取れます。</p>
    {children && <p className="text-sm font-bold text-amber-900">{children}</p>}
    <p className="break-all rounded-lg bg-white p-2 text-xs text-gray-700"><span className="font-bold">読み取った内容：</span>{text}</p>
    {url && <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center rounded-lg border border-amber-400 bg-white px-3 text-sm font-bold text-amber-900">読み取ったページを開く ↗</a>}
    <button type="button" onClick={onClose} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-bold text-gray-700">閉じる</button>
  </div>;
}
