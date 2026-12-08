// Building blocks of the 使い方 page: numbered steps, notes, and figures drawn with plain boxes.
// A figure is a picture of a screen, not the screen: nothing in it can be pressed, and screen readers
// get the caption and the numbered legend instead of the drawing.

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

export function Steps({ items }) {
  return <ol className="space-y-3">{items.map((item, index) => <li key={index} className="flex gap-3 items-start"><span className="shrink-0 w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">{index + 1}</span><span className="text-base leading-relaxed pt-0.5 min-w-0">{item}</span></li>)}</ol>;
}

export function Note({ children }) {
  return <p className="rounded-xl bg-blue-50 p-4 text-base leading-relaxed text-gray-700">{children}</p>;
}

export function Caution({ children }) {
  return <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-base leading-relaxed text-gray-800"><span className="font-bold text-amber-800">注意：</span>{children}</p>;
}

export function Who({ children }) {
  return <p className="inline-block rounded-full bg-gray-100 px-3 py-1 text-sm font-bold text-gray-700">使える人：{children}</p>;
}

// The numbered mark put on a part of a figure; the legend under the figure explains the same number.
export function Mark({ n, className = '' }) {
  return <span className={`inline-flex shrink-0 items-center justify-center w-5 h-5 rounded-full bg-rose-600 text-white text-xs font-bold leading-none shadow ${className}`}>{n}</span>;
}

export function Figure({ title, legend = [], children }) {
  return <figure className="rounded-2xl border border-slate-300 bg-slate-100 p-2 sm:p-4 space-y-3">
    <figcaption className="text-sm font-bold text-slate-600">図：{title}</figcaption>
    <div aria-hidden="true" className="select-none">{children}</div>
    {legend.length > 0 && <ol className="space-y-1.5 rounded-xl bg-white p-3">{legend.map((text, index) => <li key={index} className="flex items-start gap-2 text-base leading-relaxed"><span className="shrink-0 font-bold text-rose-600" aria-hidden="true">{CIRCLED[index]}</span><span className="sr-only">{index + 1}番：</span><span className="min-w-0">{text}</span></li>)}</ol>}
  </figure>;
}

// A part of a drawing with its number(s). The numbers stand in the margin on the right of the drawn screen,
// so they never cover the text of the part they point at.
export function Marked({ n, className = '', children }) {
  return <div className={`relative ${className}`}>{children}<span className="absolute -right-7 top-1/2 -translate-y-1/2 flex flex-col gap-0.5">{[].concat(n).map(mark => <Mark key={mark} n={mark}/>)}</span></div>;
}

// A phone-shaped frame for a drawing of one screen. The right margin is where the numbers stand.
export function Screen({ title, children, wide = false }) {
  return <div className={`mx-auto w-full ${wide ? 'max-w-md' : 'max-w-xs'} rounded-3xl border-4 border-slate-700 bg-white overflow-hidden text-sm text-gray-800`}>
    {title && <div className="bg-slate-700 px-3 py-1.5 text-center text-xs font-bold text-white">{title}</div>}
    <div className="p-2.5 pr-9 space-y-2">{children}</div>
  </div>;
}

const TONES = {
  blue: 'bg-blue-600 text-white',
  green: 'bg-green-600 text-white',
  red: 'bg-red-600 text-white',
  amber: 'bg-amber-500 text-white',
  white: 'bg-white text-gray-800 border border-gray-300',
  gray: 'bg-gray-100 text-gray-700 border border-gray-200',
  soft: 'bg-blue-50 text-blue-800 border border-blue-200'
};

// A drawn button (not a real one).
export function Btn({ tone = 'white', className = '', children }) {
  return <span className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold leading-tight ${TONES[tone]} ${className}`}>{children}</span>;
}

// A drawn input box.
export function Field({ label, value, required = false, className = '' }) {
  return <div className={`space-y-0.5 ${className}`}>
    {label && <div className="text-[11px] font-bold text-gray-600">{label}{required && <span className="ml-1 rounded bg-amber-100 px-1 text-amber-800">必須</span>}</div>}
    <div className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-500 min-h-7">{value}</div>
  </div>;
}

// Boxes joined by arrows: across on a wide screen, downward on a phone.
export function Flow({ items }) {
  return <div className="flex flex-col sm:flex-row items-stretch gap-1 sm:gap-0">
    {items.map((item, index) => <div key={index} className="flex flex-col sm:flex-row items-center sm:flex-1 min-w-0">
      {index > 0 && <span className="px-1 text-xl font-black text-blue-600 leading-none"><span className="sm:hidden">↓</span><span className="hidden sm:inline">→</span></span>}
      <div className={`w-full sm:flex-1 rounded-xl border-2 p-2.5 text-center ${item.tone === 'green' ? 'border-green-500 bg-green-50' : item.tone === 'amber' ? 'border-amber-400 bg-amber-50' : 'border-blue-400 bg-white'}`}>
        <div className="text-sm font-bold text-gray-900 leading-snug">{item.title}</div>
        {item.text && <div className="mt-0.5 text-xs text-gray-600 leading-snug">{item.text}</div>}
      </div>
    </div>)}
  </div>;
}

// Where to press to get to a screen: 下の「その他」 ▶ 「検針」.
export function Path({ items }) {
  return <p className="flex flex-wrap items-center gap-1.5 rounded-xl bg-gray-100 p-3 text-base"><span className="font-bold text-gray-600">開き方：</span>{items.map((item, index) => <span key={index} className="inline-flex items-center gap-1.5">{index > 0 && <span className="font-black text-blue-600" aria-hidden="true">▶</span>}<span className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 font-bold text-blue-800">{item}</span></span>)}</p>;
}

// A jump to another topic of the page, a small heading inside a topic, and a plain table.
export function Jump({ to, go, children }) {
  return <button type="button" onClick={() => go(to)} className="font-bold text-blue-700 underline underline-offset-2">{children}</button>;
}
export function Sub({ children }) {
  return <h4 className="pt-2 text-lg font-bold text-gray-900 border-b border-gray-200 pb-1">{children}</h4>;
}
export function Table({ head, rows }) {
  return <div className="overflow-x-auto rounded-xl border border-gray-200"><table className="w-full text-base"><thead><tr className="bg-gray-100 text-left">{head.map(text => <th key={text} className="p-2.5 font-bold">{text}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t border-gray-200 align-top">{row.map((text, cell) => <td key={cell} className={`p-2.5 leading-relaxed ${cell === 0 ? 'font-bold' : ''}`}>{text}</td>)}</tr>)}</tbody></table></div>;
}
