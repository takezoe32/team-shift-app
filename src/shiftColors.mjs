// The colours a shift name can have (設定 → シフト名称のカスタマイズ). A colour is saved on the shift type as its class text,
// so the texts already in use must stay in this list unchanged. The classes are written out in full so that the
// stylesheet contains them.
// うすい色: a pale background with coloured letters (the eight the app started with come first).
// 強い色: a solid background, white letters on the dark ones and black letters on the bright ones.
export const SHIFT_COLOR_GROUPS = [
  { name: 'うすい色', colors: [
    ['うすいオレンジ', 'bg-orange-100 text-orange-700 border-orange-200'],
    ['うすい青', 'bg-blue-100 text-blue-700 border-blue-200'],
    ['うすい紫', 'bg-purple-100 text-purple-700 border-purple-200'],
    ['うすい藍', 'bg-indigo-100 text-indigo-700 border-indigo-200'],
    ['うすい緑', 'bg-green-100 text-green-700 border-green-200'],
    ['うすいピンク', 'bg-pink-100 text-pink-700 border-pink-200'],
    ['うすい青緑', 'bg-teal-100 text-teal-700 border-teal-200'],
    ['うすい赤', 'bg-red-50 text-red-600 border-red-100'],
    ['うすい黄', 'bg-yellow-100 text-yellow-800 border-yellow-200'],
    ['うすい黄緑', 'bg-lime-100 text-lime-800 border-lime-200'],
    ['うすい水色', 'bg-sky-100 text-sky-700 border-sky-200'],
    ['うすいシアン', 'bg-cyan-100 text-cyan-800 border-cyan-200'],
    ['うすいバラ色', 'bg-rose-100 text-rose-700 border-rose-200'],
    ['うすい山吹', 'bg-amber-100 text-amber-800 border-amber-200'],
    ['うすい灰', 'bg-gray-200 text-gray-700 border-gray-300'],
  ] },
  { name: '強い色', colors: [
    ['赤', 'bg-red-600 text-white border-red-700'],
    ['バラ色', 'bg-rose-600 text-white border-rose-700'],
    ['ピンク', 'bg-pink-600 text-white border-pink-700'],
    ['赤紫', 'bg-fuchsia-600 text-white border-fuchsia-700'],
    ['紫', 'bg-purple-600 text-white border-purple-700'],
    ['すみれ', 'bg-violet-600 text-white border-violet-700'],
    ['藍', 'bg-indigo-600 text-white border-indigo-700'],
    ['青', 'bg-blue-600 text-white border-blue-700'],
    ['水色', 'bg-sky-600 text-white border-sky-700'],
    ['シアン', 'bg-cyan-600 text-white border-cyan-700'],
    ['青緑', 'bg-teal-600 text-white border-teal-700'],
    ['エメラルド', 'bg-emerald-600 text-white border-emerald-700'],
    ['緑', 'bg-green-600 text-white border-green-700'],
    ['黄緑', 'bg-lime-400 text-gray-900 border-lime-500'],
    ['黄', 'bg-yellow-400 text-gray-900 border-yellow-500'],
    ['山吹', 'bg-amber-400 text-gray-900 border-amber-500'],
    ['オレンジ', 'bg-orange-600 text-white border-orange-700'],
    ['茶', 'bg-amber-800 text-white border-amber-900'],
    ['灰', 'bg-slate-600 text-white border-slate-700'],
    ['黒', 'bg-gray-900 text-white border-gray-900'],
  ] },
];
export const SHIFT_COLORS = SHIFT_COLOR_GROUPS.flatMap(group => group.colors.map(([, color]) => color));
