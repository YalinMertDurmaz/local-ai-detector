// Language detection, features and verdicts. Must give exactly the same results as train/feat.py, train/final.py and train/kural.py.
const CIT = /\[[0-9][0-9,;\s\-]*\]|\((?:[^()]{0,120}?\b(?:19|20)[0-9]{2}[a-z]?[^()]{0,40}?)\)/gu;
const URLR = /(?:https?:\/\/|www\.)\S+|doi:\S+/giu,
  posta = (x) => {
    const i = x.indexOf('@', 1);
    return i > 0 && x.lastIndexOf('.', x.length - 2) > i + 1 ? ' ' : x;
  }; // e-mail: a word containing "a@b.c" is dropped as a whole
export function norm(t) {
  t = t
    .normalize('NFKC')
    .replace(/[\u00ad\ufeff\u200b]/g, '')
    .replace(/[\u2018\u2019\u201a\u201b\u2032\u00b4`]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u00ab\u00bb\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\ue000-\uf8ff\u2022\u25aa\u25cf\u25e6]/g, ' ')
    .replace(/\S+/g, (x) => (x.includes('@') ? posta(x) : x))
    .replace(URLR, ' ')
    .replace(CIT, ' ')
    .replace(/[*#_~^|<>{}\\$=+]/g, ' ');
  return t
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ ([.,;:!?)])/g, '$1')
    .replace(/\( /g, '(');
}
const low = (t, lang) => {
  if (lang === 'tr') t = t.replace(/I/g, 'ı').replace(/İ/g, 'i');
  return t.toLowerCase().replace(/i\u0307/g, 'i');
};
const TOK = /[\p{L}\p{M}]+|\d+(?:[.,]\d+)*|[.,;:!?()"'\-%/]/gu;
export const toks = (n, lang) => (low(n, lang).match(TOK) || []).map((x) => (/^\d/.test(x) ? '0' : x));
export const mask = (tk, vocab) =>
  tk.map((w) => ([...w].length === 1 || vocab.has(w) ? w : '~' + [...w].slice(-3).join('')));
export function grams(m) {
  const o = [];
  for (let i = 0; i < m.length; i++) {
    o.push(m[i]);
    if (i + 1 < m.length) o.push(m[i] + ' ' + m[i + 1]);
    if (i + 2 < m.length) o.push(m[i] + ' ' + m[i + 1] + ' ' + m[i + 2]);
  }
  return o;
}
const ABB =
  /(?:^|[^\p{L}\d_])(?:vb|vd|bkz|Dr|Prof|bzw|usw|ca|vgl|Abb|Tab|Nr|Fig|Eq|et al|al|e\.g|i\.e|z\.B|d\.h|No|Şek|Bd|S|Hrsg)\.$/u;
export function sents(n) {
  const p = n.split(/(?<=[.!?])["')]*\s+(?=[\p{Lu}\p{Lt}\p{Lo}]|["'(]|\d)/u).filter((s) => s.trim()),
    o = [];
  for (const s of p) {
    if (o.length && (o[o.length - 1].split(/\s+/).filter(Boolean).length < 4 || ABB.test(o[o.length - 1])))
      o[o.length - 1] += ' ' + s;
    else o.push(s);
  }
  return o;
}
// position of each sentence in the text: [start, end]
export function spans(n) {
  let p = 0;
  return sents(n).map((s) => {
    let i = n.indexOf(s.slice(0, 40), p);
    if (i < 0) i = p;
    p = i + s.length;
    return [i, p];
  });
}
export const STY = [
  'slen',
  'scv',
  'ttr',
  'wlen',
  'comma',
  'semi',
  'colon',
  'paren',
  'dash',
  'quote',
  'digit',
  'longw',
  'smin',
  'smax',
];
const isW = (x) => /^\p{L}/u.test(x),
  len = (x) => [...x].length;
export function style(n, lang) {
  const tk = toks(n, lang),
    w = tk.filter(isW),
    W = Math.max(1, w.length);
  let sl = sents(n).map((s) => Math.max(1, toks(s, lang).filter(isW).length));
  if (!sl.length) sl = [W];
  const mu = sl.reduce((a, b) => a + b, 0) / sl.length,
    sd = Math.sqrt(sl.reduce((a, x) => a + (x - mu) ** 2, 0) / sl.length),
    f = w.slice(0, 100),
    c = (ch) => (100 * tk.filter((x) => x === ch).length) / W;
  return [
    mu,
    sd / mu,
    new Set(f).size / Math.max(1, f.length),
    w.reduce((a, x) => a + len(x), 0) / W,
    c(','),
    c(';'),
    c(':'),
    c('('),
    c('-'),
    c('"'),
    c('0'),
    (100 * w.filter((x) => len(x) > 9).length) / W,
    Math.min(...sl) / mu,
    Math.max(...sl) / mu,
  ];
}
const enc = new TextEncoder();
export function murmur(str) {
  const k = enc.encode(str),
    n = k.length,
    nb = n >> 2;
  let h = 0;
  const c1 = 0xcc9e2d51,
    c2 = 0x1b873593;
  for (let i = 0; i < nb; i++) {
    let x = k[i * 4] | (k[i * 4 + 1] << 8) | (k[i * 4 + 2] << 16) | (k[i * 4 + 3] << 24);
    x = Math.imul(x, c1);
    x = (x << 15) | (x >>> 17);
    x = Math.imul(x, c2);
    h ^= x;
    h = (h << 13) | (h >>> 19);
    h = (Math.imul(h, 5) + 0xe6546b64) | 0;
  }
  let x = 0;
  const t = nb * 4;
  switch (n & 3) {
    case 3:
      x ^= k[t + 2] << 16;
    case 2:
      x ^= k[t + 1] << 8;
    case 1:
      x ^= k[t];
      x = Math.imul(x, c1);
      x = (x << 15) | (x >>> 17);
      x = Math.imul(x, c2);
      h ^= x;
  }
  h ^= n;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h | 0;
}
const LW = {
  tr: 've bir bu için ile olarak olan daha çok gibi da de ise en kadar olduğu göre sonra ancak ya her ne değil arasında tarafından üzerinde'.split(
    ' ',
  ),
  en: 'the of and to in is that for with as are this by from on be was which an it at or were has have not'.split(' '),
  de: 'der die und in den von zu das mit sich des auf für ist im dem nicht ein eine als auch es an werden aus er hat dass wird bei'.split(
    ' ',
  ),
};
export function detectLang(t) {
  const w = (t.toLowerCase().match(/\p{L}+/gu) || []).slice(0, 4000),
    c = {};
  for (const x of w) c[x] = (c[x] || 0) + 1;
  let b = null,
    bs = 0;
  const s = {};
  for (const l in LW) {
    s[l] = LW[l].reduce((a, x) => a + (c[x] || 0), 0) / Math.max(1, w.length);
    if (s[l] > bs) {
      bs = s[l];
      b = l;
    }
  }
  const o = Object.values(s).sort((a, b) => b - a);
  return bs >= 0.06 && bs > o[1] * 1.35 ? b : bs >= 0.1 ? b : null;
}
const b64 = (s) => {
    const b = atob(s),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  },
  f32 = (s) => (typeof s === 'string' ? new Float32Array(b64(s).buffer) : s);
export function loadModel(j) {
  if (j.cumle) j.cumle.w = f32(j.cumle.w);
  j.probe.w = f32(j.probe.w);
  j.probe.sd = f32(j.probe.sd);
  for (const l in j.langs) {
    const m = j.langs[l];
    m.mu = f32(m.mu);
    if (!(m.vocab instanceof Set)) m.vocab = new Set(m.vocab.split(' '));
    if (typeof m.w === 'string') m.w = new Int8Array(b64(m.w).buffer);
  }
  return j;
}
// Which patterns are more frequent in AI texts? Shown as a hint only, never used for the verdict.
export function ngram(m, tk) {
  const g = grams(mask(tk, m.vocab)),
    c = new Map();
  for (const x of g) c.set(x, (c.get(x) || 0) + 1);
  const N = m.w.length,
    idx = new Map();
  for (const [x, v] of c) {
    const h = murmur(x),
      i = (h === -2147483648 ? 2147483647 - (N - 1) : Math.abs(h)) % N;
    const e = idx.get(i);
    if (e) {
      e.v += v;
    } else idx.set(i, { v, x });
  }
  let nn = 0;
  for (const e of idx.values()) {
    e.f = 1 + Math.log(e.v);
    nn += e.f * e.f;
  }
  nn = Math.sqrt(nn) || 1;
  let s = m.b;
  const top = [];
  for (const [i, e] of idx) {
    const k = (m.w[i] * m.ws * e.f) / nn;
    s += k;
    if (
      k > 0 &&
      !e.x.includes('~') &&
      /^[\p{L} '-]+$/u.test(e.x) &&
      (e.x.includes(' ') ? e.x.length > 7 : e.x.length > 7)
    )
      top.push([e.x, k]);
  }
  top.sort((a, b) => b[1] - a[1]);
  return { s, top: top.slice(0, 12) };
}
const nw = (t) => t.split(/\s+/).filter((x) => /\p{L}/u.test(x)).length;
export const MINW = 60;
// Turns paragraphs into units that can be scored: those under 60 words join their neighbour in the same section, long ones are split into chunks and averaged.
export function units(paras, docLang) {
  const U = [];
  let sec = 0,
    cur = null;
  const push = () => {
    if (cur) {
      U.push(cur);
      cur = null;
    }
  };
  paras.forEach((p, i) => {
    if (p.kind === 'heading') {
      push();
      sec++;
      return;
    }
    if (p.kind !== 'body' && p.kind !== 'list') return;
    const w = nw(p.text),
      lang = (w >= 25 && detectLang(p.text)) || docLang;
    if (cur && cur.lang !== lang) push();
    if (cur) {
      cur.idx.push(i);
      cur.text += ' ' + p.text;
      cur.words += w;
      cur.endPage = p.endPage;
    } else cur = { idx: [i], text: p.text, words: w, lang, sec, page: p.page, endPage: p.endPage };
    if (cur.words >= MINW) push();
  });
  push();
  const O = [];
  for (const u of U) {
    const q = O[O.length - 1];
    if (
      u.words < MINW &&
      q &&
      q.sec === u.sec &&
      q.lang === u.lang &&
      q.words < 220 &&
      u.idx[0] - q.idx[q.idx.length - 1] <= 3
    ) {
      q.idx.push(...u.idx);
      q.text += ' ' + u.text;
      q.words += u.words;
      q.endPage = u.endPage;
    } else O.push(u);
  }
  for (const u of O) {
    u.n = norm(u.text);
    u.short = u.words < MINW;
    if (u.words <= 230) u.chunks = [u.n];
    else {
      const S = sents(u.n),
        k = Math.ceil(u.words / 190),
        tgt = u.words / k;
      u.chunks = [];
      let c = '',
        n = 0;
      for (const s of S) {
        c += (c ? ' ' : '') + s;
        n += nw(s);
        if (n >= tgt * 0.97 && u.chunks.length < k - 1) {
          u.chunks.push(c);
          c = '';
          n = 0;
        }
      }
      if (c) {
        if (n < 50 && u.chunks.length) u.chunks[u.chunks.length - 1] += ' ' + c;
        else u.chunks.push(c);
      }
    }
  }
  return O;
}
export const BUCK = [100, 160, 1e9];
export const bucket = (w) => BUCK.findIndex((b) => w < b);
// Extra layer: the features of the neural network (x) are scaled around the mean of human academic writing in that language, then one linear layer turns them into a score. Same as train/final.py.
export function probe(M, lang, x) {
  const { w, sd, b } = M.probe,
    mu = M.langs[lang].mu;
  if (x.length !== w.length) return NaN;
  let s = b;
  for (let j = 0; j < w.length; j++) {
    const z = (x[j] - mu[j]) / sd[j];
    s += w[j] * (z > 6 ? 6 : z < -6 ? -6 : z);
  }
  return s;
}
// X: one feature array per chunk. In a long paragraph the chunk scores are averaged by word count.
export function analyze(M, u, X) {
  const m = M.langs[u.lang];
  if (!m) return null;
  const T = new Map();
  let W = 0,
    tot = 0;
  u.chunks.forEach((c, i) => {
    const w = nw(c);
    tot += (probe(M, u.lang, X[i].x ?? X[i]) - (X[i].kay || 0)) * w;
    W += w;
    for (const [t, k] of ngram(m, toks(c, u.lang)).top) T.set(t, Math.max(T.get(t) || 0, k));
  });
  const s = tot / W;
  if (!Number.isFinite(s)) throw new Error('puan hesaplanamadı');
  return {
    s,
    c: cumlePuan(M, u, X),
    st: style(u.n, u.lang),
    top: [...T]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map((x) => x[0]),
  };
}
export function verdict(M, u, r, shift = 0) {
  if (!r) return 'none';
  const t = M.langs[u.lang].thr,
    b = bucket(u.words);
  if (r.s >= t.ai[b] + shift) return 'ai';
  return r.s < t.hu[b] ? 'human' : 'unsure';
}

// Sentence marks. The token mean of a sentence is scored by a second linear layer that was also trained on mixed paragraphs (train/cumle.py). The score of a single sentence is unreliable, so only the sum over consecutive sentences is used.
const cprobe = (M, lang, S, k) => {
  const { w, b } = M.cumle,
    sd = M.probe.sd,
    mu = M.langs[lang].mu,
    W = w.length;
  let s = b;
  for (let j = 0, q = k * W; j < W; j++, q++) {
    const z = (S[q] - mu[j]) / sd[j];
    s += w[j] * (z > 6 ? 6 : z < -6 ? -6 : z);
  }
  return s;
};
// Sentences in order: t text, w words, n tokens, s score. Empty if a chunk could not be aligned; the paragraph is then marked as a whole.
export function cumlePuan(M, u, X) {
  if (!M.cumle || X.some((x) => !x.S)) return null;
  const o = [];
  u.chunks.forEach((c, i) =>
    spans(c).forEach(([a, z], k) => {
      const t = c.slice(a, z);
      o.push({ t, w: nw(t), n: X[i].K[k], s: cprobe(M, u.lang, X[i].S, k) - (X[i].kayC || 0) });
    }),
  );
  return o.every((x) => Number.isFinite(x.s)) ? o : null;
}
// The run with the highest sum, then the same search on both sides of it. A run starts and ends with a positive value and has at least `en` sentences.
function araliklar(x, en, esik) {
  const O = [],
    ara = (p, q) => {
      let b = null,
        m = esik;
      for (let i = p; i <= q - en; i++) {
        if (x[i] <= 0) continue;
        let t = 0;
        for (let j = i; j < q; j++) {
          t += x[j];
          if (t <= 0) break;
          if (x[j] > 0 && j - i + 1 >= en && t > m) {
            m = t;
            b = [i, j];
          }
        }
      }
      if (!b) return;
      O.push(b);
      ara(p, b[0]);
      ara(b[1] + 1, q);
    };
  ara(0, x.length);
  return O;
}
// ai: 0 paragraph not marked, 1 paragraph marked, 2 not marked on its own but inside a marked section. For 1 and 2 every sentence counts as AI except runs that clearly look human (the limit is higher for 2, because the neighbours point to AI as well). For 0 it is the other way round: only a run that clearly looks AI-written is marked.
// Returns true/false per sentence. Same as isaretler() in train/kural.py.
export function isaretler(M, u, c, ai, shift = 0) {
  const B = M.cumle,
    L = B.dil[u.lang],
    k = (y) => Math.min(y.n, B.doy) / 30,
    kis = (v) => Math.max(-B.tavan, Math.min(B.tavan, v));
  const x = c.map((y) => kis(y.s - shift) * k(y)),
    m = Array(c.length).fill(!!ai);
  if (ai)
    for (const [a, z] of araliklar(
      x.map((v, i) => -v - B.dA * k(c[i])),
      B.en,
      ai === 2 ? B.bol : L.hu,
    ))
      m.fill(false, a, z + 1);
  else
    for (const [a, z] of araliklar(
      x.map((v, i) => v - B.dH * k(c[i])),
      B.en,
      L.ai,
    ))
      m.fill(true, a, z + 1);
  return m;
}
// Position of the sentences in the original text. Scoring uses a cleaned text (citations and links removed), so the two are aligned letter by letter. Returns where each sentence starts; it lasts until the next one starts.
// Citations and links in the original are covered with spaces of the same length: they are missing from the scored text, and their letters must not shift the alignment.
const ort = (t) => t.replace(URLR, (x) => ' '.repeat(x.length)).replace(CIT, (x) => ' '.repeat(x.length));
const harfler = (t) => {
  const o = [];
  let i = 0;
  for (const c of t) {
    for (const x of c.normalize('NFKD').toLowerCase()) if (/[\p{L}\p{N}]/u.test(x)) o.push([x, i]);
    i += c.length;
  }
  return o;
};
export function yerler(ham, C) {
  const H = harfler(ort(ham)),
    O = [];
  let h = 0;
  for (const s of C) {
    let ilk = -1;
    const Q = harfler(s),
      n = Math.min(8, Q.length);
    if (Q.some((x, i) => H[h + i]?.[0] !== x[0]))
      for (let k = h; k < Math.min(H.length - n, h + 600); k++) {
        let t = 0;
        while (t < n && H[k + t][0] === Q[t][0]) t++;
        if (t === n) {
          h = k;
          break;
        }
      }
    for (const [x] of Q) {
      let k = h;
      const z = Math.min(H.length, h + 600);
      while (k < z && H[k][0] !== x) k++;
      if (k < z) {
        if (ilk < 0) ilk = H[k][1];
        h = k + 1;
      }
    }
    if (ilk < 0) ilk = O.length ? O[O.length - 1] : 0;
    while (ilk > 0 && !/\s/.test(ham[ilk - 1])) ilk--;
    O.push(O.length ? Math.max(ilk, O[O.length - 1]) : 0);
  }
  return O;
}

// Section marks: AI text usually enters a document in one block. The amount by which consecutive paragraphs exceed the threshold is added up; if the sum passes a limit that is rare in human-written documents, the run is marked.
// The rest of the document gives the usual level of the author (u): the limit is stricter for a style that scores high anyway. It also rises with the length of the document, because chance runs become more likely. Tuned and measured in train/bolum.py.
// A section has at least B.en paragraphs and starts and ends with one that adds to the sum. If the sum drops by B.kopma inside, it is cut there, so human text between two AI sections mostly stays outside.
// E: in document order [{e: score minus threshold, lang}] -> [{a,z,s}] (a and z included)
export function sections(B, E) {
  const n = E.length,
    O = [];
  if (!B || n < B.en || E.some((x) => !(x.lang in B.taban) || !Number.isFinite(x.e))) return O;
  const r = E.map((x) => x.e - B.taban[x.lang])
      .sort((a, b) => a - b)
      .slice(0, Math.max(1, n >> 1)),
    u = Math.max(-B.sinir, Math.min(B.sinir, ((n / (n + B.n0)) * r.reduce((a, b) => a + b, 0)) / r.length)),
    X = E.map((x) => Math.min(x.e, B.tavan) + B.d - B.g * u),
    c = {};
  for (const x of E) c[x.lang] = (c[x.lang] || 0) + 1;
  const l = Object.keys(c).sort((a, b) => c[b] - c[a])[0],
    esik = B.esik[l][0] + B.esik[l][1] * Math.log(Math.max(n, B.nmin) / B.nmin);
  const ara = (p, q) => {
    let best = esik,
      b = null;
    for (let i = p; i <= q - B.en; i++) {
      if (X[i] <= 0) continue;
      let t = 0,
        mx = 0;
      for (let j = i; j < q; j++) {
        t += X[j];
        if (t <= 0 || mx - t > B.kopma) break;
        if (t > mx) mx = t;
        if (X[j] > 0 && j - i + 1 >= B.en && t > best) {
          best = t;
          b = [i, j];
        }
      }
    }
    if (!b) return;
    O.push({ a: b[0], z: b[1], s: best });
    ara(p, b[0]);
    ara(b[1] + 1, q);
  };
  ara(0, n);
  return O.sort((a, b) => a.a - b.a);
}
