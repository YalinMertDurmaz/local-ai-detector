// Küçük PDF üretici: sayfa başına içerik akışı; Helvetica (WinAnsi). Yalnız testler için.
export const esc = s => s.replace(/[\\()]/g, '\\$&');
export function minipdf(pages) { // pages: [{w,h,rotate,ops}]
  const obj = [], add = s => { obj.push(s); return obj.length };
  const cat = add(''), tree = add(''), f1 = add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'), f2 = add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
  const kids = pages.map(p => { const s = p.ops || '', c = add(`<</Length ${Buffer.byteLength(s, 'latin1')}>>stream\n${s}\nendstream`); return add(`<</Type/Page/Parent ${tree} 0 R/MediaBox[${(p.box || [0, 0, p.w || 595, p.h || 842]).join(' ')}]${p.rotate ? `/Rotate ${p.rotate}` : ''}/Resources<</Font<</F1 ${f1} 0 R/F2 ${f2} 0 R>>>>/Contents ${c} 0 R>>`) });
  obj[cat - 1] = `<</Type/Catalog/Pages ${tree} 0 R>>`; obj[tree - 1] = `<</Type/Pages/Kids[${kids.map(k => k + ' 0 R').join(' ')}]/Count ${kids.length}>>`;
  let out = '%PDF-1.4\n'; const off = obj.map((s, i) => { const o = out.length; out += `${i + 1} 0 obj\n${s}\nendobj\n`; return o }), x = out.length;
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${obj.length + 1}/Root ${cat} 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new Uint8Array(Buffer.from(out, 'latin1')) }
// satırlar: metni w karakterde kır, tm: 6'lı dönüşüm
export const wrap = (t, n) => { const o = []; let l = ''; for (const w of t.split(' ')) { if (l && l.length + 1 + w.length > n) { o.push(l); l = w } else l = l ? l + ' ' + w : w } o.push(l); return o };
export const text = (lines, { x = 70, y = 770, fs = 11, ld = 14, m = [1, 0, 0, 1], font = 'F1' } = {}) => lines.map((l, k) => `BT /${font} ${fs} Tf ${m[0]} ${m[1]} ${m[2]} ${m[3]} ${(x + m[2] * -ld * k).toFixed(2)} ${(y - m[3] * ld * k).toFixed(2)} Tm (${esc(l)}) Tj ET`).join('\n');
