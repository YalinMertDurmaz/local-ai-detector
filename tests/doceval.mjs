// Measures on real documents never used in training: the units come from the final extractor, the verdict from the engine that ships. Features come from Python.
// node tests/doceval.mjs data/docs4.json data/f_docs4.f32 data/model_py.json data/doceval.json
import fs from 'fs';
import { loadModel, analyze, verdict, sections, norm, bucket } from '../app/engine.js';
const [docs, feat, model, out] = process.argv.slice(2),
  M = loadModel(JSON.parse(fs.readFileSync(model))),
  D = JSON.parse(fs.readFileSync(docs)),
  AT = new Set(JSON.parse(fs.readFileSync('data/ortak.json')).sinav), // documents that share text with the training set are left out
  W = M.probe.w.length,
  fd = fs.openSync(feat, 'r'),
  row = (i) => {
    const b = new Float32Array(W);
    fs.readSync(fd, new Uint8Array(b.buffer), 0, W * 4, i * W * 4);
    return b;
  };
const by = new Map();
D.forEach((r, i) => {
  if (AT.has(r.doc)) return;
  const k = r.doc + '#' + r.unit;
  let u = by.get(k);
  if (!u)
    by.set(
      k,
      (u = {
        doc: r.doc,
        unit: r.unit,
        k: r.k,
        lang: r.lang,
        dl: r.dl,
        year: r.year,
        words: r.words,
        chunks: [],
        e: [],
      }),
    );
  if (r.full) u.text = r.full;
  u.chunks.push(r.text);
  u.e.push(i);
});
const G = {},
  docsBy = new Map();
for (const u of by.values()) {
  u.n = norm(u.text ?? u.chunks.join(' '));
  u.r = analyze(M, u, u.e.map(row));
  u.v = verdict(M, u, u.r);
  (G[u.k] ??= []).push(u);
  const d = docsBy.get(u.doc) || { doc: u.doc, k: u.k, dl: u.dl, n: 0, ai: 0, un: 0, e: 0 };
  d.n++;
  d.ai += u.v === 'ai';
  d.un += u.v === 'unsure';
  d.e += M.langs[u.lang].rate.fpr[bucket(u.words)];
  docsBy.set(u.doc, d);
}
// longest run of marks in the document, marked sections and the percentage shown on screen (share of words)
const U0 = new Map();
for (const u of by.values()) (U0.get(u.doc) || U0.set(u.doc, []).get(u.doc)).push(u);
for (const [d, U] of U0) {
  let c = 0,
    m = 0;
  for (const u of U.sort((a, b) => a.unit - b.unit)) {
    c = u.v === 'ai' ? c + 1 : 0;
    m = Math.max(m, c);
  }
  docsBy.get(d).run = m;
  docsBy.get(d).sec = sections(
    M.bolum,
    U.map((u) => ({ e: u.r.s - M.langs[u.lang].thr.ai[bucket(u.words)], lang: u.lang })),
  ).map((x) => [x.a, x.z]);
  const d_ = docsBy.get(d);
  let t = 0,
    a = 0;
  U.forEach((u, i) => {
    t += u.words;
    if (u.v === 'ai' || d_.sec.some(([x, z]) => i >= x && i <= z)) a += u.words;
  });
  d_.oran = a / t;
}
const q = (a, p) => {
    a = [...a].sort((x, y) => x - y);
    return a.length ? a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)] : 0;
  },
  R = {};
for (const g of Object.keys(G).sort()) {
  const U = G[g],
    S = [...docsBy.values()].filter((d) => d.k === g),
    sh = S.filter((d) => d.n >= 5).map((d) => d.ai / d.n),
    so = S.filter((d) => d.n >= 5).map((d) => d.oran),
    bl = [0, 1, 2].map((b) => {
      const x = U.filter((u) => bucket(u.words) === b);
      return x.length ? +(x.filter((u) => u.v === 'ai').length / x.length).toFixed(4) : null;
    });
  R[g] = {
    docs: S.length,
    units: U.length,
    ai: U.filter((u) => u.v === 'ai').length / U.length,
    unsure: U.filter((u) => u.v === 'unsure').length / U.length,
    byLen: bl,
    zero: S.filter((d) => !d.ai).length / S.length,
    p50: q(sh, 0.5),
    p90: q(sh, 0.9),
    p95: q(sh, 0.95),
    max: Math.max(...sh),
    oran: [0.5, 0.9, 0.95, 1].map((p) => q(so, p)),
    run: Math.max(...S.map((d) => d.run)),
    sec: S.filter((d) => d.sec.length).length,
    secUnits: S.reduce((a, d) => a + d.sec.reduce((a, [x, z]) => a + z - x + 1, 0), 0),
    shares: S.map((d) => [d.doc, d.n, d.ai, d.un, +d.e.toFixed(2)]),
  };
  const { shares, ...x } = R[g];
  console.log(
    g.padEnd(16),
    JSON.stringify(x, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)),
  );
  console.log(
    '   en çok işaretlenen:',
    S.sort((a, b) => b.ai / b.n - a.ai / a.n)
      .slice(0, 5)
      .map((d) => `${d.doc} ${d.ai}/${d.n}`)
      .join('  '),
  );
}
fs.writeFileSync(out, JSON.stringify(R));
fs.writeFileSync(
  out.replace('.json', '_flag.json'),
  JSON.stringify(
    [...by.values()]
      .filter((u) => u.v === 'ai')
      .map((u) => ({ k: u.k, doc: u.doc, lang: u.lang, s: u.r.s, words: u.words, text: u.text })),
  ),
);
