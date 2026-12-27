import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';
import { extractPdf } from '../app/extract.js';
import { units, detectLang } from '../app/engine.js';
const [out, ...F] = process.argv.slice(2);
const o = [];
const files =
  F.length === 1 && fs.statSync(F[0]).isDirectory()
    ? fs
        .readdirSync(F[0])
        .filter((x) => x.endsWith('.pdf'))
        .map((x) => F[0] + '/' + x)
    : F;
let bad = 0,
  t0 = Date.now();
for (const f of files) {
  try {
    const d = new Uint8Array(fs.readFileSync(f));
    const doc = await pdfjs.getDocument({ data: d.slice(), verbosity: 0 }).promise;
    const md = await doc.getMetadata().catch(() => ({ info: {} }));
    const r = await Promise.race([
      extractPdf(pdfjs, d, {
        doc: {
          verbosity: 0,
          cMapUrl: 'node_modules/pdfjs-dist/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/',
        },
      }),
      new Promise((_, j) => setTimeout(() => j(new Error('zaman')), 20000)),
    ]);
    const body = r.paras
      .filter((p) => p.kind === 'body')
      .map((p) => p.text)
      .join(' ');
    const lang = detectLang(body);
    const u = units(r.paras, lang);
    o.push({
      f: f.split('/').pop(),
      made: md.info?.CreationDate || '',
      pages: r.pages,
      scanned: r.scanned,
      lang,
      paras: r.paras,
      units: u,
    });
  } catch (e) {
    bad++;
    console.log('hata', f.split('/').pop(), String(e.message).slice(0, 90));
  }
}
fs.writeFileSync(out, JSON.stringify(o));
const c = {};
for (const x of o) {
  const k = x.lang + (x.scanned ? '-taranmış' : '');
  c[k] = (c[k] || 0) + 1;
}
console.log(
  o.length,
  'belge',
  bad,
  'hata',
  c,
  'birim',
  o.reduce((a, x) => a + x.units.length, 0),
  (Date.now() - t0) / 1000,
  'sn',
);
