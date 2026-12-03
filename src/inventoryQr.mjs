export const normalizeModelNumber = value => String(value || '').normalize('NFKC').trim().toUpperCase();

// Only interpret the verified TOTO registration format; do not guess fields in arbitrary QR data.
export function parseInventoryCode(value) {
  const text = String(value || '').normalize('NFKC').trim();
  const urls = text.match(/https?:\/\/[^\s]+/g) || [];
  for (const token of urls) {
    try {
      const url = new URL(token);
      if (url.hostname !== 'touroku.toto.jp' || url.pathname !== '/t.htm') continue;
      const modelNumber = normalizeModelNumber(url.searchParams.get('gs'));
      if (/^[A-Z0-9][A-Z0-9._/-]{0,79}$/.test(modelNumber)) return { type: 'model', modelNumber, manufacturer: 'TOTO' };
    } catch { /* Not a supported product URL. */ }
  }
  // TOTO's carton label without the registration address (a ウォシュレット carton, 2026-12): "34940577" (TOTO's company
  // number), the 品番, the colour (#SC1) when the product has one, a 4-digit count, the 8-digit date and the serial.
  // The colour is part of the product (TOTO writes "TCF5121 #SC1"); baseModelNumber finds one registered without it.
  const label = text.toUpperCase().match(/^34940577([A-Z0-9][A-Z0-9._/-]{0,39})(?:\s+(#[A-Z0-9]{1,8}))?\s+\d{4}\s+\d{8}\s+[A-Z0-9]{6,30}(?:\s[\s\S]*)?$/);
  if (label) return { type: 'model', modelNumber: label[2] ? label[1] + ' ' + label[2] : label[1], manufacturer: 'TOTO', ...(label[2] ? { baseModelNumber: label[1] } : {}) };
  if (/^[^\s:/?&=]{1,80}$/.test(text)) return { type: 'barcode', barcode: text };
  return { type: 'unsupported' };
}

// What the screen shows about a scanned code the app cannot use: its text (cut when long), and the link to open when the
// whole code is one http(s) address — the usual content of a maker's QR code. Nothing else is made a link.
export function scannedCodePreview(value) {
  const raw = String(value ?? '').trim();
  let url = '';
  if (/^https?:\/\/\S+$/i.test(raw) && raw.length <= 2000) {
    try { if (['https:', 'http:'].includes(new URL(raw).protocol)) url = raw; } catch { /* Not an address. */ }
  }
  return { text: raw.length > 200 ? raw.slice(0, 200) + '…' : raw, url };
}

// The registered products a scanned model number identifies. Spaces inside a model number are ignored ("TCF5121 #SC1" and
// "TCF5121#SC1"). When nothing has the full number, a product registered without the colour (baseModelNumber) is found;
// one of another colour is never chosen.
const compactModel = value => normalizeModelNumber(value).replace(/\s+/g, '');
export function findModelProducts(items, code) {
  const maker = item => !String(item.manufacturer || '').trim() || normalizeModelNumber(item.manufacturer) === code.manufacturer;
  const withModel = model => model ? items.filter(item => compactModel(item.modelNumber) === model && maker(item)) : [];
  const exact = withModel(compactModel(code.modelNumber));
  return exact.length ? exact : withModel(compactModel(code.baseModelNumber));
}
