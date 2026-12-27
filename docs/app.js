import { extractPdf, extractDocx, textToParas } from './extract.js?v=6b75caf7';
import {
  loadModel,
  units,
  detectLang,
  analyze,
  probe,
  verdict,
  sections,
  cumlePuan,
  isaretler,
  yerler,
  bucket,
  STY,
} from './engine.js?v=6b75caf7';
import { DILLER, L, dil, setDil, yuv } from './dil.js?v=6b75caf7';
import { olcum } from './olcum.js?v=6b75caf7';
document.getElementById('boot')?.remove();
const $ = (i) => document.getElementById(i),
  el = (t, a = {}, ...c) => {
    const e = document.createElement(t);
    for (const k in a) {
      if (k === 'on') for (const x in a.on) e.addEventListener(x, a.on[x]);
      else if (k in e && k !== 'list') e[k] = a[k];
      else e.setAttribute(k, a[k]);
    }
    e.append(...c.filter((x) => x != null));
    return e;
  };
const q = new URLSearchParams(location.search),
  nf = (x) => x.toLocaleString(L.loc, { maximumFractionDigits: 1 }),
  pc = (x) => L.pct(nf(yuv(x)));
let M = null,
  run = 0,
  D = null; // M: model.json, run: number of the current job (raising it stops the old one), D: the document on screen
class Say extends Error {} // an error whose message is shown to the user as it is; all others go to the console

// ---- browser storage: it may be blocked or full, then settings only live in this tab
const mem = {},
  store = {
    get(k, d) {
      if (k in mem) return mem[k];
      try {
        return JSON.parse(localStorage.getItem('aidet:' + k)) ?? d;
      } catch {
        return d;
      }
    },
    set(k, v) {
      mem[k] = v;
      try {
        localStorage.setItem('aidet:' + k, JSON.stringify(v));
        return true;
      } catch {
        return false;
      }
    },
  };
const flag = {
  get(k) {
    try {
      return sessionStorage.getItem('aidet:' + k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      v ? sessionStorage.setItem('aidet:' + k, v) : sessionStorage.removeItem('aidet:' + k);
      return true;
    } catch {
      return false;
    }
  },
};

// ---- language. English by default; ?lang=tr or ?lang=de opens another one, and a choice made on the page is remembered.
setDil(q.get('lang') || store.get('dil', null) || document.documentElement.dataset.dil || 'en');
const statik = () => {
  document.title = L.title;
  document.documentElement.lang = dil;
  for (const e of document.querySelectorAll('[data-t]'))
    for (const p of e.dataset.t.split(' ')) {
      const [k, a] = p.split(':'),
        v = k.split('.').reduce((o, x) => o[x], L);
      a ? e.setAttribute(a, v) : (e.textContent = v);
    }
  $('dil').value = dil;
};
$('dil').replaceChildren(...Object.keys(DILLER).map((k) => el('option', { value: k, lang: k }, DILLER[k].ad)));
statik();
$('dil').addEventListener('change', (e) => {
  setDil(e.target.value);
  store.set('dil', dil);
  statik();
  $('err').hidden = true;
  if (!M) return;
  mstat();
  vKendi();
  vBeyan();
  vAlarm();
  vOlcum();
  sayac();
  if (D) {
    closeDetail();
    draw();
    if (D.done) {
      bolumle();
      summary();
    }
  }
  say(L.ad);
});

// ---- a service worker adds the headers that multi-core computing needs. The page reloads once, but not if the user has already touched something.
// The record is "count:time": no second reload within 10 seconds, and no more than four in one session.
{
  const [kac, son] = (flag.get('yenilendi') || '0:0').split(':').map(Number),
    again = kac >= 4 || Date.now() - son < 10000;
  let busy = false;
  for (const t of ['pointerdown', 'keydown', 'dragenter', 'paste'])
    addEventListener(t, () => (busy = true), { once: true, capture: true });
  try {
    if (
      'serviceWorker' in navigator &&
      !self.crossOriginIsolated &&
      self.isSecureContext &&
      !q.has('swsiz') &&
      !window.claude
    )
      navigator.serviceWorker
        .register('sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => {
          if (!again && !busy && !D && !$('txt').value && flag.set('yenilendi', `${kac + 1}:${Date.now()}`))
            location.reload();
        })
        .catch(() => {});
  } catch {}
} // service workers may be forbidden when the page is embedded in another one

// ---- tabs and messages
const views = ['analiz', 'kendi', 'beyan', 'alarm', 'olcum'];
function show(v) {
  if (!views.includes(v)) v = 'analiz';
  for (const x of views) $('v-' + x).hidden = x !== v;
  document
    .querySelectorAll('nav button')
    .forEach((b) => (b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (location.hash.slice(1) !== v && !(v === 'analiz' && !location.hash)) history.replaceState(null, '', '#' + v);
}
document.querySelector('nav').addEventListener('click', (e) => {
  const v = e.target.dataset?.v;
  if (v) {
    show(v);
    scrollTo(0, 0);
  }
});
addEventListener('hashchange', () => show(location.hash.slice(1)));
const say = (t) => ($('say').textContent = t); // for screen readers
const fail = (m, ...x) => {
  const b = $('err');
  b.replaceChildren(el('p', {}, m), ...x);
  b.hidden = false;
  b.scrollIntoView({ block: 'nearest' });
};
const prog = (t, f) => {
  const b = $('prog'),
    ilk = b.hidden;
  b.hidden = t == null;
  if (t == null) return;
  if (ilk) b.scrollIntoView({ block: 'nearest' });
  const v = Math.round((f || 0) * 100);
  $('pt').textContent = t;
  $('pb').style.width = v + '%';
  $('pbar').setAttribute('aria-valuenow', v);
};

// ---- the neural network. Its files come from this site; their list and hashes are in model.json, and every downloaded part is verified.
const CACHE = 'ai-dedektor-model-v2',
  files = () =>
    M.nn.files.map((f) => ({ url: new URL(`model/${f.f}?${f.sha.slice(0, 8)}`, location).href, sha: f.sha, n: f.n })),
  boyut = () => Math.round(M.nn.files.reduce((a, f) => a + f.n, 0) / 1e6);
// Known texts are scored at start-up. If the expected score does not come out, the maths on this device cannot be trusted and no verdict is given.
// Rounding on the graphics card differs slightly from the processor: the offset is measured on twelve paragraphs and subtracted from that worker's scores (kay for paragraphs, kayC for sentences). If it is not consistent across texts, the graphics card is not used.
const sina = (X, gpu) => {
  const T = gpu ? M.nn.testler : [M.nn.test];
  if (!T?.[0]) return [0, 0];
  const d = T.map((t, i) => (X?.[i] ? probe(M, t.lang, X[i].x ?? X[i]) - t.s : NaN)),
    o = gpu ? d.reduce((a, b) => a + b, 0) / d.length : 0;
  const e = d.map((x) => Math.abs(x - o));
  if (
    !e.every((x) => x <= (gpu ? 1 : M.nn.test.tol)) ||
    (gpu && !(e.reduce((a, b) => a + b, 0) / e.length <= 0.3)) ||
    !(Math.abs(o) <= 0.8)
  )
    throw Object.assign(new Error('self-test failed ' + d.map((x) => x.toFixed(3))), { stage: 'sınama' });
  const f = gpu
    ? T.flatMap((t, i) =>
        (cumlePuan(M, { lang: t.lang, chunks: [t.text] }, [X[i]]) || []).map((c, k) => c.s - t.c?.[k]),
      ).filter(Number.isFinite)
    : [];
  return [o, f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0];
};
// With a graphics card (WebGPU) the maths runs there. An emulated card, or one slower than the processor, is not used. After one failure this build of the page stays on the processor, the next build tries the card again. ?islemci turns the card off, ?ekrankarti forces any card (for testing only).
const yapi = new URL(import.meta.url).search || 'dev', // ?v=..., added by version.mjs
  zorla = q.has('ekrankarti');
let gpuYok = q.has('islemci');
const gpuBirak = () => {
  gpuYok = true;
  if (!zorla) store.set('kartsiz', yapi);
};
async function gpuVar() {
  if (kartCoktu) {
    kartCoktu = false;
    gpuBirak();
  }
  if (
    gpuYok ||
    !navigator.gpu ||
    !WebAssembly.Suspending ||
    !M.nn.testler ||
    (!zorla && store.get('kartsiz') === yapi)
  )
    return false;
  try {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
      i = a?.info || {};
    return (
      !!a &&
      (zorla ||
        !(
          a.isFallbackAdapter ||
          i.isFallbackAdapter ||
          /swiftshader|llvmpipe|basic render/i.test([i.vendor, i.architecture, i.device, i.description].join(' '))
        ))
    );
  } catch {
    return false;
  }
}
let wk = null,
  ready = null,
  pend = null,
  idle = 0,
  wt = 0; // pend rejects the promise of the running start-up or scoring
// A worker that stays silent for too long counts as crashed. The timer moves in steps, so time spent asleep does not count.
const unwatch = () => clearInterval(wt),
  watch = (s) => {
    unwatch();
    idle = 0;
    wt = setInterval(() => {
      if ((idle += 5) >= s) drop(new Error('no answer from the worker'));
    }, 5000);
  };
const drop = (e) => {
  const p = pend;
  unwatch();
  flag.set('risk', '');
  wk?.terminate();
  wk = pend = null;
  if (p) p(e);
  else ready = null;
};
addEventListener('pagehide', () => flag.set('risk', ''));
let skip = flag.get('risk') === '1',
  kartCoktu = flag.get('risk') === 'gpu';
flag.set('risk', ''); // the tab crashed last time while the model was running: do not walk into the same crash
function neural(tell) {
  neural.tell = tell;
  if (ready) return ready;
  const hc = navigator.hardwareConcurrency || 4,
    N = hc < 3 ? hc : Math.min(8, hc - 1),
    mb = (x) => Math.round(x / 1e6);
  const start = (threads, gpu) =>
    new Promise((ok, no) => {
      let stage = 'indirme';
      pend = (e) => {
        e.stage ??= stage;
        no(e);
      };
      try {
        wk = new Worker(new URL(gpu ? 'lib/worker-gpu.js?v=6b75caf7' : 'lib/worker.js?v=6b75caf7', location), { type: 'module' });
      } catch (e) {
        return drop(e);
      }
      wk.gpu = !!gpu;
      watch(180);
      wk.onerror = (e) => {
        e.preventDefault?.();
        drop(new Error(e.message || 'worker stopped'));
      };
      wk.onmessage = ({ data: d }) => {
        idle = 0;
        if (d.type === 'load' && d.stage === 'model')
          neural.tell?.(
            d.wait ? L.dlRetry(mb(d.done), mb(d.total)) : d.cached ? L.dlSaved : L.dl(mb(d.done), mb(d.total)),
            d.done / d.total,
          );
        else if (d.type === 'load') {
          stage = 'açılış';
          flag.set('risk', gpu ? 'gpu' : '1');
          neural.tell?.(gpu ? L.gpu : L.cpu, 1);
          if (gpu) watch(zorla ? 3600 : 40);
        } else if (d.type === 'ready') {
          try {
            [wk.kay, wk.kayC] = sina(d.test, gpu);
            if (gpu && !zorla && !(d.ms <= (self.crossOriginIsolated && N > 1 ? 800 : 2500)))
              throw Object.assign(new Error('slow graphics card: ' + d.ms), { stage: 'sınama' });
          } catch (e) {
            return drop(e);
          }
          pend = null;
          unwatch();
          flag.set('risk', '');
          mstat(d.saved);
          ok(wk);
        } else if (d.type === 'error' && d.on !== 'score')
          drop(Object.assign(new Error(d.msg), d.mem ? { stage: 'bellek' } : d.http ? { stage: 'sunucu' } : {}));
      };
      wk.postMessage({
        type: 'load',
        files: files(),
        wasmBase: new URL('lib/', location).href,
        cache: CACHE,
        test: (gpu ? M.nn.testler : [M.nn.test]).filter(Boolean).map((t) => t.text),
        yama: M.nn.yama,
        threads,
      });
    });
  const p = (ready = (async () => {
    if (await gpuVar())
      try {
        return await start(1, true);
      } catch (e) {
        if (e.stage === 'indirme' || e.stage === 'sunucu') throw e;
        console.warn(e);
        gpuBirak();
      }
    return start(N).catch((e) => {
      if (e.stage !== 'açılış' || N < 2) throw e;
      console.warn(e);
      return start(1);
    });
  })());
  p.catch(() => {
    if (ready === p) ready = null;
  });
  return p;
}
const neden = (k) => L.neden[k] || L.neden.x; // why the model could not be used, and what the user can do
let line = Promise.resolve(),
  seq = 0;
const turn = (f) => {
  const p = line.then(f);
  line = p.catch(() => {});
  return p;
}; // the worker does one job at a time, the others wait in line
const scoreUnits0 = (U, onOne, alive, onStart) =>
  turn(async () => {
    if (!alive()) return false;
    const w = await neural(neural.tell);
    if (!alive()) return false;
    onStart?.();
    const T = [],
      own = [],
      R = U.map((u) => Array(u.chunks.length)),
      left = U.map((u) => u.chunks.length),
      id = ++seq;
    U.forEach((u, i) =>
      u.chunks.forEach((c, j) => {
        T.push(c);
        own.push([i, j]);
      }),
    );
    return new Promise((ok, no) => {
      const off = () => {
          w.removeEventListener('message', h);
          pend = null;
          unwatch();
          flag.set('risk', '');
        },
        h = ({ data: d }) => {
          if (d.type === 'error' && (d.id === id || d.on === 'crash')) return drop(new Error(d.msg));
          if (d.id !== id) return;
          if (!alive()) {
            w.postMessage({ type: 'stop' });
            off();
            return ok(false);
          }
          if (d.type === 'one') {
            const [i, j] = own[d.i];
            R[i][j] = { x: d.x, S: d.S, K: d.K, kay: w.kay, kayC: w.kayC };
            if (!--left[i]) onOne(i, R[i], (d.i + 1) / T.length);
          } else if (d.type === 'done' || d.type === 'stopped') {
            off();
            ok(d.type === 'done');
          }
        };
      pend = (e) => {
        off();
        ready = null;
        e.stage = 'puanlama';
        if (w.gpu) {
          e.gpu = true;
          gpuBirak();
        }
        no(e);
      };
      watch(w.gpu && zorla ? 3600 : 90);
      flag.set('risk', w.gpu ? 'gpu' : '1');
      w.addEventListener('message', h);
      w.postMessage({ type: 'score', id, texts: T });
    });
  });
// If the graphics card gives up halfway, the remaining paragraphs continue on the processor.
async function scoreUnits(U, onOne, alive, onStart) {
  const bitti = new Set();
  try {
    return await scoreUnits0(
      U,
      (i, X, f) => {
        bitti.add(i);
        onOne(i, X, f);
      },
      alive,
      onStart,
    );
  } catch (e) {
    if (!e.gpu || !alive()) throw e;
    console.warn(e);
    const k = U.map((_, i) => i).filter((i) => !bitti.has(i)),
      b = bitti.size / U.length;
    return scoreUnits0(
      k.map((i) => U[i]),
      (j, X, f) => onOne(k[j], X, b + f * (1 - b)),
      alive,
      onStart,
    );
  }
}
async function mstat(saved) {
  if (saved === false) {
    mstat.no = true;
    return ($('mstat').textContent = L.msNo);
  }
  if (saved) mstat.no = false;
  else if (mstat.no) return ($('mstat').textContent = L.msNo);
  if (!saved)
    try {
      saved = (await caches.has(CACHE)) && !!(await (await caches.open(CACHE)).match(files().pop().url));
    } catch {}
  $('mstat').textContent = saved ? L.msYes : L.msIlk(boyut());
}

// ---- reading files
let pdfjs = null,
  tries = 0;
async function pdf() {
  if (!pdfjs)
    try {
      pdfjs = await import('./lib/pdf.min.mjs' + (tries ? '?' + tries : ''));
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', location).href;
    } catch (e) {
      tries++;
      console.warn(e);
      throw new Say(L.ePdfLib);
    }
  return pdfjs;
}
let mam = null;
const mammothLib = () =>
  (mam ??= new Promise((ok, no) => {
    const s = el('script', { src: 'lib/mammoth.browser.min.js' });
    s.onload = () => ok(window.mammoth);
    s.onerror = () => {
      mam = null;
      s.remove();
      no(new Say(L.eWordLib));
    };
    document.head.append(s);
  }));
function decode(b) {
  const u = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : '';
  if (u) return new TextDecoder(u).decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1254').decode(b);
  }
}
async function readFile(f, { password, tell, alive = () => true } = {}) {
  const n = f.name.toLowerCase();
  let b;
  try {
    b = new Uint8Array(await f.arrayBuffer());
  } catch {
    throw new Say(L.eOpen);
  }
  if (!b.length) throw new Say(L.eEmpty);
  const sig = String.fromCharCode(...b.subarray(0, 8)),
    ole = sig.startsWith('\xd0\xcf\x11\xe0'),
    zip = sig.startsWith('PK');
  if (n.endsWith('.pdf') || sig.startsWith('%PDF-')) {
    const p = await pdf(),
      w = new p.PDFWorker();
    try {
      return await extractPdf(p, b, {
        password,
        alive,
        onPage: (i, t) => alive() && tell?.(L.page(i, t), i / t),
        doc: {
          worker: w,
          cMapUrl: new URL('lib/cmaps/', location).href,
          cMapPacked: true,
          standardFontDataUrl: new URL('lib/standard_fonts/', location).href,
        },
      });
    } catch (e) {
      if (e?.name === 'PasswordException') throw e;
      console.warn(e);
      throw new Say(/Exception$|^FormatError$/.test(e?.name) ? L.ePdfBad : L.ePdf);
    } finally {
      w.destroy();
    }
  } // without this the worker stayed open after a wrong password or a broken file
  if (ole && n.endsWith('.docx')) throw new Say(L.eDocxPw);
  if (n.endsWith('.docx') || (zip && n.endsWith('.doc'))) {
    const m = await mammothLib();
    try {
      return await extractDocx(m, b.buffer);
    } catch (e) {
      console.warn(e);
      throw new Say(L.eDocx);
    }
  }
  if (n.endsWith('.doc')) throw new Say(L.eDoc);
  if (n.endsWith('.tex')) throw new Say(L.eTex);
  if (/\.(txt|md)$/.test(n) || f.type === 'text/plain') return { pages: null, paras: textToParas(decode(b)) };
  throw new Say(L.eType);
}
// ---- language of the text. engine.js only counts frequent words of the three languages: because of "de", "en" and "ne" it can take French, Spanish, Dutch or Azerbaijani for Turkish, and it gives a paragraph it cannot place the language of the document.
// No verdict is given when frequent words of another language are common or the script is not Latin. Of the 19,703 paragraphs tested it stops seven, and six of those really are in another language.
const YAD = [
  'la le les du et est dans une un que qui pour sur par aux ont été avec plus pas ce cette sont il elle ses',
  'la el los las y que del se con por para una un lo como más su sus son fue entre sobre este esta no',
  'het een van op te dat voor met niet zijn aan om ook werden wordt door bij naar uit',
  'di che il la per una un con del della sono nel dei gli delle anche più alla questo è',
  'que uma não dos foi são pela mais também ao aos seu sua com para os em',
].map((x) => new Set(x.split(' ')));
export const yabanci = (t) => {
  const w = (t.toLowerCase().match(/\p{L}+/gu) || []).slice(0, 4000),
    cok = (f) => w.filter(f).length > w.length * 0.15;
  return (
    YAD.some((s) => cok((x) => s.has(x))) ||
    cok((x) => x.includes('ə')) ||
    w.filter((x) => !/^\p{Script=Latin}/u.test(x)).length > w.length * 0.4
  );
};
const split = (paras) => {
    const t = paras
        .filter((p) => p.kind === 'body')
        .map((p) => p.text)
        .join(' '),
      lang = yabanci(t) ? null : detectLang(t),
      U = units(paras, lang).filter((u) => u.text);
    for (const u of U) if (yabanci(u.text)) u.lang = null;
    return { lang, U };
  },
  can = (u) => !u.short && !!M.langs[u.lang];

// ---- checking a document
async function openFile(f, { password, rest = 0 } = {}) {
  reset();
  const my = ++run,
    alive = () => my === run;
  $('err').hidden = true;
  prog(L.reading, 0.02);
  say(L.reading);
  try {
    const r = await readFile(f, { password, tell: prog, alive });
    if (!alive() || !(await booted())) return;
    if (r.scanned) {
      prog(null);
      return fail(L.eScan);
    }
    await analyzeParas(r, () => f.name, my, rest ? () => L.tek(f.name) : null);
  } catch (e) {
    if (!alive()) return;
    prog(null);
    if (e?.name === 'PasswordException') {
      const i = el('input', { type: 'password', id: 'pw', 'aria-label': L.pw, placeholder: L.pw, autocomplete: 'off' }),
        go = () => openFile(f, { password: i.value, rest });
      i.addEventListener('keydown', (e) => e.key === 'Enter' && go());
      fail(
        password ? L.pwBad : L.pwNeed,
        el('div', { className: 'row' }, i, el('button', { type: 'button', on: { click: go } }, L.ac)),
      );
      i.focus();
    } else {
      if (!(e instanceof Say)) console.error(e);
      fail(e instanceof Say ? e.message : L.eFile);
    }
  }
}
async function openText(t, n = () => L.pasted) {
  reset();
  const my = ++run;
  $('err').hidden = true;
  prog(null);
  if (!(await booted()) || my !== run) return;
  try {
    await analyzeParas({ pages: null, paras: textToParas(t) }, n, my);
  } catch (e) {
    console.error(e);
    if (my === run) {
      reset();
      fail(L.eText);
    }
  }
}
async function analyzeParas(r, name, my, note) {
  const { lang, U } = split(r.paras),
    ok = U.filter(can);
  if (!ok.length) {
    prog(null);
    return fail(U.some((u) => !u.short) ? L.eLang(!!r.pages) : L.eShort);
  }
  D = {
    get name() {
      return name();
    },
    get note() {
      return note?.() || '';
    },
    pages: r.pages,
    paras: r.paras,
    U,
    lang: lang || ok[0].lang,
    emptyPages: r.emptyPages || 0,
    when: new Date(),
    S: [],
    fail: false,
    done: false,
  };
  for (const u of U) u.v = can(u) ? 'wait' : 'none';
  $('start').hidden = true;
  $('res').hidden = false;
  draw();
  top0();
  await scoreDoc(my);
}
const top0 = () => {
  if ($('v-analiz').hidden) return;
  scrollTo(0, 0);
  $('sum').focus({ preventScroll: true });
}; // do not move the user if they are in another tab
const shifts = (l) => own()[l]?.shift || 0;
// Without the model there is no verdict. An interrupted check continues where it stopped.
async function scoreDoc(my) {
  const alive = () => my === run,
    all = D.U.filter(can),
    U = all.filter((u) => !u.r),
    done = () => all.length - U.filter((u) => !u.r).length,
    tell = (t, f) => alive() && prog(t, f),
    say0 = () => L.done(done(), all.length);
  let t0 = 0,
    half = false;
  D.done = D.fail = false;
  say(L.start(U.length));
  prog(say0(), 0);
  try {
    if (skip) throw Object.assign(new Error('crashed last time'), { stage: 'atlandı' });
    await neural(tell);
    if (!alive()) return;
    tell(owning ? L.ownWait : say0(), 0);
    if (
      !(await scoreUnits(
        U,
        (i, X, f) => {
          const u = U[i];
          u.r = analyze(M, u, X);
          cumle(u);
          paint(u);
          const s = (performance.now() - t0) / 1000,
            l = s / f - s;
          tell(say0() + (s > 4 && l > 3 ? L.left(l) : ''), f);
          if (f >= 0.5 && !half) {
            half = true;
            say(L.half);
          }
        },
        alive,
        () => {
          t0 = performance.now();
          tell(say0(), 0);
        },
      )) ||
      !alive()
    )
      return;
  } catch (e) {
    if (!alive()) return;
    console.warn(e);
    D.fail = true;
    D.why = e.stage;
    for (const u of U)
      if (!u.r) {
        u.v = 'none';
        paint(u);
      }
  }
  prog(null);
  D.done = true;
  bolumle();
  summary();
  say($('sum').querySelector('h2').textContent);
}
function rescore() {
  skip = false;
  const my = ++run;
  only(false);
  for (const u of D.U)
    if (can(u) && !u.r) {
      u.v = 'wait';
      paint(u);
    }
  waiting();
  top0();
  scoreDoc(my);
}
function reset() {
  run++;
  D = null;
  closeDetail();
  $('res').hidden = true;
  $('start').hidden = false;
  prog(null);
}
// Verdict and sentence marks (u.m) of a paragraph. u.tek: marked on its own. In a marked paragraph, and in a section that looks AI-written, sentences that clearly look human are left out; an unmarked paragraph with a run that clearly looks AI-written becomes "part".
function cumle(u) {
  const r = u.r,
    s = shifts(u.lang);
  u.m = null;
  u.v = verdict(M, u, r, s);
  u.tek = u.v === 'ai';
  if (!r.c) return;
  const ai = u.tek ? 1 : u.sec ? 2 : 0,
    m = isaretler(M, u, r.c, ai, s);
  if (!ai && !m.some(Boolean)) return;
  u.m = u.tek && !m.some(Boolean) ? m.fill(true) : m;
  if (!ai || (u.tek && !u.sec && pay(u) < 0.6)) u.v = m.every(Boolean) ? 'ai' : 'part';
} // a paragraph whose sentences are all marked counts as a whole; one with less than 60% marked is called "part" as well
const pay = (u) => {
  if (!hit(u)) return 0;
  if (!u.m) return 1;
  let a = 0,
    t = 0;
  u.r.c.forEach((c, i) => {
    t += c.w;
    if (u.m[i]) a += c.w;
  });
  return t ? a / t : 1;
}; // marked share of the words in the paragraph
// The figure on screen: how many percent of the scored words are marked. The three shares always add up to 100; it is never 0 with a mark, nor 100 with an unmarked passage.
const hit = (u) => !!u.r && (u.v === 'ai' || u.v === 'part' || !!u.sec),
  tam = (x) => (x <= 0 ? 0 : x >= 1 ? 100 : Math.min(99, Math.max(1, Math.round(x * 100))));
const oran = () => {
  let a = 0,
    k = 0,
    t = 0;
  for (const u of D.U)
    if (u.r) {
      t += u.words;
      if (hit(u)) a += u.words * pay(u);
      else if (u.v === 'unsure') k += u.words;
    }
  const ai = t ? tam(a / t) : 0,
    un = t ? Math.min(100 - ai, Math.round((k / t) * 100)) : 0;
  return { ai, un, hu: 100 - ai - un };
};
// Headline: "AI appears to have been used" (kesin) is reserved for shares that about one in twenty human texts reaches at most, even in a style the tool does not know: docLim2 for articles, more than half of the text if there are fewer than five paragraphs (train/cumle.py, kisa).
const halka = (v) => {
  const g = el('div', { className: 'halka', role: 'img', 'aria-label': L.ring(v) });
  g.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51"/><circle class="d" cx="60" cy="60" r="51" pathLength="100" stroke-dasharray="${v} 100"/></svg>`;
  g.append(el('b', {}, L.pct(v)), el('span', {}, L.lAi));
  return g;
};
const cnt = () => {
  const c = { ai: 0, part: 0, unsure: 0, human: 0, n: 0 };
  for (const u of D.U)
    if (u.r) {
      c[u.v]++;
      c.n++;
    }
  return { ...c, share: c.n ? c.ai / c.n : 0 };
};
const join = (a, w) => (a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' ' + w + ' ' + a[a.length - 1]),
  langs = () => [...new Set(D.U.filter((u) => u.r).map((u) => u.lang))],
  raised = () => langs().filter((l) => shifts(l) > 0),
  adlar = () =>
    join(
      raised().map((l) => L.LN[l]),
      L.and,
    );
// Sections that look AI-written when read together. Only computed once every paragraph has a score; it does not change the verdicts of single paragraphs.
const fazla = (u) => u.r.s - M.langs[u.lang].thr.ai[bucket(u.words)] - shifts(u.lang);
function bolumle() {
  for (const u of D.U) u.sec = null;
  document.querySelectorAll('#doc .sech').forEach((x) => x.remove());
  document.querySelectorAll('#doc .sec').forEach((x) => x.classList.remove('sec'));
  const A = D.U.filter((u) => u.r);
  D.S = D.fail
    ? []
    : sections(
        M.bolum,
        A.map((u) => ({ e: fazla(u), lang: u.lang })),
      ).map(({ a, z }) => ({ U: A.slice(a, z + 1) }));
  D.S.forEach((S) => {
    S.n = S.U.length;
    S.ai = S.U.filter((u) => fazla(u) >= 0).length;
    S.a = D.pages ? S.U[0].page : 0;
    S.z = S.U[S.n - 1].endPage || S.a;
    for (const u of S.U) u.sec = S;
    const ilk = S.U[0].els[0],
      E = S.U[S.n - 1].els,
      son = E[E.length - 1];
    for (let e = ilk; e; e = e.nextElementSibling) {
      if (e.matches('p,h3')) e.classList.add('sec');
      if (e === son) break;
    }
    ilk.before((S.h = el('p', { className: 'sech', tabIndex: -1 }, el('b', {}, L.secH), L.secP(S))));
  });
  for (const u of A) cumle(u);
  D.U.forEach(paint);
}
function waiting() {
  $('sum').replaceChildren(el('div', {}, el('h2', {}, L.checking), el('p', {}, L.checkingP(D.U.filter(can).length))));
  $('warn').replaceChildren();
  $('fn').textContent = D.name + (D.pages ? ', ' + L.pages(D.pages) : '');
  for (const i of ['save', 'next', 'only']) $(i).disabled = true;
}
function summary() {
  const c = cnt();
  if (D.fail) {
    const [a, b] = neden(D.why);
    $('sum').replaceChildren(
      el(
        'div',
        {},
        el('h2', {}, c.n ? L.half1 : L.half0),
        el('p', {}, a + (c.n ? L.halfP(D.U.filter(can).length, c.n) : L.half0P)),
        el('p', {}, b),
        el(
          'div',
          { className: 'row', style: 'margin-top:16px' },
          el(
            'button',
            { type: 'button', className: 'go', id: 'retry', on: { click: rescore } },
            c.n ? L.resume : L.retry,
          ),
        ),
      ),
    );
    $('warn').replaceChildren();
    $('next').disabled = $('only').disabled = !(c.ai + c.part + c.unsure);
    $('save').disabled = true;
    return;
  }
  const { ai, un, hu } = oran(),
    S = D.S,
    lim = tam(Math.max(...langs().map((l) => M.langs[l].docLim))),
    lim2 = tam(Math.max(...langs().map((l) => M.langs[l].docLim2))),
    [h, p] = L.sum({
      ai,
      n: c.n,
      isa: D.U.filter(hit).length,
      part: c.part,
      unsure: c.unsure,
      S,
      lim,
      lim2,
      az: !S.length && ai > 0 && c.n > 4 && ai <= lim,
      kesin: ai > (c.n > 4 ? lim2 : 50),
      pages: D.pages,
    });
  $('sum').replaceChildren(
    halka(ai),
    el('div', { className: 'txt' }, el('h2', {}, h), el('p', {}, p)),
    el(
      'div',
      { className: 'pay' },
      el(
        'div',
        { className: 'serit', 'aria-hidden': 'true' },
        ...[
          ['ai', ai],
          ['unsure', un],
          ['human', hu],
        ].map(([k, v]) => {
          const i = el('i', { className: k });
          i.style.width = v + '%';
          return i;
        }),
      ),
      el(
        'dl',
        {},
        ...[
          ['ai', L.lAi, ai],
          ['unsure', L.lUn, un],
          ['human', L.lHu, hu],
        ].map(([k, t, v]) => el('div', {}, el('dt', {}, el('i', { className: k }), t), el('dd', {}, L.pct(v)))),
      ),
    ),
  );
  const add = (id, ...x) =>
    $(id).append(el('div', { className: 'msg' }, ...x.map((t) => (typeof t === 'string' ? el('p', {}, t) : t))));
  $('warn').replaceChildren();
  if (D.note) add('warn', D.note);
  if (D.emptyPages > 0 && D.pages) add('warn', L.wEmpty(D.emptyPages));
  const o = D.U.filter((u) => !u.short && !can(u)).length;
  if (o) add('warn', L.wLang(o));
  if (raised().length) add('warn', L.wEsik(adlar()));
  $('next').disabled = $('only').disabled = !(c.ai + c.part + c.unsure + S.length);
  $('save').disabled = false;
}
const name = (u) => `${L.par(u.k + 1, D.pages ? u.page : 0)}: ${ad(u)}`;
function draw() {
  only(false);
  cur = -1;
  waiting();
  const doc = $('doc'),
    by = new Map();
  doc.replaceChildren();
  D.U.forEach((u, k) => {
    u.k = k;
    u.els = [];
    u.tag = null;
    u.boyali = false;
    for (const i of u.idx) by.set(i, u);
  });
  let pg = 0,
    out = [];
  const flush = () => {
    if (!out.length) return;
    const c = {};
    out.forEach((k) => (c[k] = (c[k] || 0) + 1));
    doc.append(
      el(
        'p',
        { className: 'out' },
        L.skip +
          Object.entries(c)
            .map(([k, n]) => (L.K[k] || L.K.x)(n, k))
            .join(', '),
      ),
    );
    out = [];
  };
  D.paras.forEach((p, i) => {
    if (p.kind !== 'body' && p.kind !== 'heading' && p.kind !== 'list') {
      out.push(p.kind);
      return;
    }
    flush();
    if (p.kind === 'heading') {
      const h = el('h3', {}, p.text);
      if (D.lang !== dil) h.lang = D.lang;
      doc.append(h);
      return;
    }
    const u = by.get(i),
      e = el('p', {}, el('span', {}, p.text));
    if (D.pages && p.page !== pg) {
      pg = p.page;
      e.prepend(el('small', { className: 'pg', lang: dil }, L.pg(pg)));
    }
    if (u) {
      e.dataset.u = u.k;
      u.els.push(e);
      if (u.lang && u.lang !== dil)
        e.firstElementChild.className === 'pg'
          ? (e.lastElementChild.lang = u.lang)
          : (e.firstElementChild.lang = u.lang);
    }
    doc.append(e);
  });
  flush();
  const map = $('map');
  map.replaceChildren(
    ...D.U.map((u) => {
      const b = (u.mb = el('button', {
        type: 'button',
        tabIndex: u.k ? -1 : 0,
        title: (D.pages ? L.pg(u.page) + ', ' : '') + L.words(u.words),
      }));
      b.style.flexGrow = Math.max(20, u.words);
      return b;
    }),
  );
  const w = (map.clientWidth || innerWidth * 0.9) / D.U.length;
  map.style.gap = w > 7 ? '2px' : w > 3 ? '1px' : '0';
  D.U.forEach(paint);
}
// Writes a result. A marked paragraph ends with a small button that also works from the keyboard, so colour is never the only clue.
// Sentence marks: in a partly marked paragraph the marked sentences are wrapped in <mark>. parca splits the text of a paragraph into [text, marked?] pairs.
const bolunmus = (u) => hit(u) && !!u.m && !u.m.every(Boolean);
function parca(u, k) {
  const Y = (u.yer ??= yerler(
      u.text,
      u.r.c.map((x) => x.t),
    )),
    i = u.idx[k],
    t = D.paras[i].text;
  let o = 0;
  for (let j = 0; j < k; j++) o += D.paras[u.idx[j]].text.length + 1;
  const O = [];
  Y.forEach((y, j) => {
    const a = Math.max(0, y - o),
      z = Math.min(t.length, (Y[j + 1] ?? u.text.length) - o);
    if (z <= a) return;
    const s = O[O.length - 1];
    if (s && s[1] === u.m[j]) s[0] += t.slice(a, z);
    else O.push([t.slice(a, z), u.m[j]]);
  });
  return O.flatMap(([s, m]) => {
    const b = m && /\s+$/.exec(s);
    return b
      ? [
          [s.slice(0, b.index), true],
          [b[0], false],
        ]
      : [[s, m]];
  });
}
function boya(u) {
  const b = bolunmus(u);
  if (!b && !u.boyali) return;
  u.boyali = b;
  u.els.forEach((e, k) => {
    const s = e.querySelector(':scope>span');
    if (b) s.replaceChildren(...parca(u, k).map(([t, m]) => (m ? el('mark', {}, t) : t)));
    else s.textContent = D.paras[u.idx[k]].text;
  });
}
const ad = (u) => (u.sec && !u.tek ? L.V.sec : L.V[u.v]);
function paint(u) {
  const sc = u.sec ? ' sec' : '';
  boya(u);
  for (const e of u.els) e.className = u.v + sc + (u.boyali ? ' cm' : '');
  const hot = hit(u) || u.v === 'unsure';
  if (hot && !u.tag)
    u.els[u.els.length - 1].append(
      ' ',
      (u.tag = el('button', { type: 'button', className: 'tag', 'aria-expanded': 'false' })),
    );
  if (u.tag) {
    u.tag.hidden = !hot;
    u.tag.textContent = ad(u);
  }
  u.mb.className = u.v + sc;
  u.mb.setAttribute('aria-label', name(u));
  if (shown === u) detail(u, true);
}
const only = (v) => {
  $('doc').classList.toggle('flags', v);
  $('only').setAttribute('aria-pressed', v);
};
let cur = -1,
  shown = null;
const nextFlag = () => {
  const F = D.U.filter((u) => u.v === 'ai' || u.v === 'part' || u.sec?.U[0] === u),
    A = F.length ? F : D.U.filter((u) => u.v === 'unsure');
  if (A.length) go(A.find((u) => u.k > cur) || A[0]);
};
function go(u, focus) {
  if ($('doc').classList.contains('flags') && u.v !== 'unsure' && !hit(u)) only(false);
  const a = detail(u, true);
  const e = u.sec?.U[0] === u ? u.sec.h : u.els[0];
  e.scrollIntoView({
    block: 'start',
    behavior:
      matchMedia('(prefers-reduced-motion:reduce)').matches || Math.abs(e.getBoundingClientRect().top) > innerHeight * 3
        ? 'auto'
        : 'smooth',
  }); // jump straight to places far away
  if (focus) a.focus({ preventScroll: true });
  else say(name(u) + L.acildi);
}

// ---- reasons and suggestions
export function reasons(u) {
  const m = M.langs[u.lang],
    r = m.ref,
    st = u.r.st,
    i = (k) => STY.indexOf(k),
    A = [],
    S = [];
  const slen = st[i('slen')],
    cv = st[i('scv')],
    num = /\d/.test(u.text),
    cite = /\((?:[^()]*?(?:19|20)\d{2}[a-z]?[^()]*?)\)|\[\d+/.test(u.text),
    ns = (u.n.match(/[.!?](?:\s|$)/g) || []).length;
  if (ns >= 4 && cv < r.scv[0]) A.push(L.R.len(nf(slen), cv, r.scv[0]));
  const top = u.r.top.filter((t) => !/(?:^| )['-](?: |$)/.test(t)); // fragments cut at an apostrophe mean nothing to a reader
  if (top.length) A.push(L.R.top(top));
  if (!num && !cite && u.words >= 80) A.push(L.R.num);
  if (st[i('longw')] > r.longw[2]) A.push(L.R.long);
  if (st[i('comma')] > r.comma[2]) A.push(L.R.comma);
  if (!cite) S.push(L.Ö.src);
  if (!num) S.push(L.Ö.num);
  S.push(L.Ö.own);
  if (u.v !== 'human') S.push(L.Ö.ai);
  return { A, S };
}
function measured(u) {
  const m = M.langs[u.lang],
    rt = m.rate,
    b = bucket(u.words),
    x = {
      ln: L.LN[u.lang],
      l: u.lang,
      b,
      fpr: rt.fpr[b],
      tpr: rt.tpr[b],
      miss: rt.miss[b],
      yanlis10: m.yanlis10,
      kismi: m.kismi,
    };
  return !u.tek && !u.sec && hit(u)
    ? L.olc({
        ...x,
        v: 'kismi',
        n: u.m.filter(Boolean).length,
        m: u.m.length,
        y: u.m.filter((x, i) => x && !u.m[i - 1]).length,
      })
    : L.olc({ ...x, v: u.v });
}
const closeDetail = () => {
  shown?.tag?.setAttribute('aria-expanded', 'false');
  document.querySelectorAll('#doc aside').forEach((a) => a.remove());
  shown = null;
};
function detail(u, keep) {
  const was = shown === u;
  closeDetail();
  if (was && !keep) return;
  shown = u;
  cur = u.k;
  u.tag?.setAttribute('aria-expanded', 'true');
  const a = el('aside', { tabIndex: -1, 'aria-label': name(u) });
  if (!u.r)
    a.append(
      el('h3', {}, L.V[u.v]),
      el('p', {}, u.v === 'wait' ? L.dWait : u.short ? L.dShort(u.words) : can(u) ? L.dFail : L.dLang),
    );
  else {
    const { A, S } = reasons(u);
    a.append(el('h3', {}, ad(u)), el('p', {}, measured(u)));
    if ((u.v !== 'part' || u.tek) && bolunmus(u)) a.append(el('p', {}, L.dCum(u.m.filter(Boolean).length, u.m.length)));
    if (u.sec) a.append(el('p', {}, L.dSec(u.sec.n, u.tek ? 'tek' : u.v === 'unsure' ? 'unsure' : 'human')));
    if (u.v !== 'unsure' && shifts(u.lang) > 0) a.append(el('p', { className: 'soft' }, L.dEsik));
    if (u.v !== 'human')
      a.append(
        el('h4', {}, L.dNe),
        el('ul', {}, ...A.map((t) => el('li', {}, t)), el('li', { className: 'soft' }, L.dIpucu)),
        el('h4', {}, L.dGuc),
        el('ul', {}, ...S.map((t) => el('li', {}, t))),
      );
    if (u.idx.length > 1) a.append(el('p', { className: 'soft' }, L.dBirlikte));
  }
  u.els[u.els.length - 1].after(a);
  return a;
}

// ---- the report
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
function report() {
  const c = cnt(),
    { ai, un, hu } = oran(),
    x = esc,
    by = new Map();
  D.U.forEach((u) => u.idx.forEach((i) => by.set(i, u)));
  const S = $('sum'),
    dis = D.paras.filter((p) => !['heading', 'body', 'list'].includes(p.kind)).length;
  const b = D.paras
    .map((p, i) =>
      p.kind === 'heading'
        ? `<h3>${x(p.text)}</h3>`
        : p.kind === 'body' || p.kind === 'list'
          ? ((u) =>
              `${u?.sec?.U[0] === u && u.idx[0] === i ? `<p class="sh">${x(u.sec.h.textContent)}</p>` : ''}<p class="${u?.v || ''}${u?.sec ? ' sec' : ''}${u?.boyali ? ' cm' : ''}"><small>${x([D.pages ? L.pg(p.page) : '', u ? ad(u) : ''].filter(Boolean).join(', '))}</small><span>${
                u?.boyali
                  ? parca(u, u.idx.indexOf(i))
                      .map(([t, m]) => (m ? `<mark>${x(t)}</mark>` : x(t)))
                      .join('')
                  : x(p.text)
              }</span></p>`)(by.get(i))
          : '',
    )
    .join('\n');
  return `<!doctype html><html lang="${dil}"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x(L.rT)}</title><style>body{font:16px/1.6 Georgia,serif;max-width:46em;margin:40px auto;padding:0 16px;color:#17181c;background:#fff;overflow-wrap:anywhere}h1,h2,h3,small,.k{font-family:system-ui,sans-serif}small{display:block;color:#5b5d66;font-size:13px}.ai span{background:#ffb38f}.unsure span{background:#fff0a6}.sec:not(.ai) span{background:#ffe0d1}.cm span{background:none!important}mark{background:#ffb38f;color:inherit}.sec:not(.ai) mark{background:#ffe0d1}.sec{border-left:4px solid #c2410c;padding-left:12px}.sh{font:600 15px/1.4 system-ui,sans-serif;color:#c2410c}.k{background:#ffe14d;padding:18px 22px;border-radius:10px}.k p{margin:.4em 0}.o{font:700 44px/1.1 system-ui,sans-serif}.o small{display:inline;font-size:18px;color:inherit;font-weight:600}.s{display:flex;height:12px;border-radius:6px;overflow:hidden;margin:12px 0 6px}.s i{height:100%}@media print{span,mark,.k,.s i{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style><h1>${x(L.rT)}</h1><p>${x(D.name)}${D.pages ? ', ' + x(L.pages(D.pages)) : ''}. ${x(D.when.toLocaleString(L.loc))}</p><div class="k"><div class="o">${x(L.pct(ai))} <small>${x(L.lAi)}</small></div><p><b>${x(S.querySelector('h2').textContent)}</b></p><p>${x(S.querySelector('p').textContent)}</p><div class="s"><i style="width:${ai}%;background:#c2410c"></i><i style="width:${un}%;background:#fff7cf"></i><i style="width:${hu}%;background:#17181c"></i></div><p>${x(L.rLine({ ai, un, hu, n: c.n, isa: D.U.filter(hit).length, S: D.S.length, no: D.U.length - c.n }))}</p></div><p><b>${x(L.rNot)}</b>${x(L.rHata(langs().map((l) => [L.LN[l], pc(M.langs[l].rate.fprAll), pc(M.langs[l].rate.tprAll)])))}${x(L.rSur(M.version))}${raised().length ? x(L.rEsik(adlar())) : ''}${dis ? x(L.rDis(dis)) : ''}</p>${b}</html>`;
}
// Inside claude.ai the page hands the file to that site's save dialog; elsewhere the browser downloads it
const ev = window.claude?.use?.('downloads')?.catch?.(() => null);
const dl = async (n, t, type = 'text/html') => {
  const d = await ev;
  if (d) {
    try {
      await d.save({ filename: n, data: t });
    } catch (e) {
      if (e?.code !== 'declined') fail(L.eSave);
    }
    return;
  }
  const a = el('a', { href: URL.createObjectURL(new Blob([t], { type })), download: n });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const copyBtn = (get) => {
  const label = L.copy,
    b = el('button', { className: 'go', type: 'button' }, label);
  b.addEventListener('click', async () => {
    let t = L.copied;
    try {
      await navigator.clipboard.writeText(get());
    } catch {
      t = L.copyBad;
    }
    b.textContent = t;
    say(t);
    setTimeout(() => (b.textContent = label), 2200);
  });
  return b;
};

// ---- my writing. Only scores are stored: s = score minus the default threshold. The shift is not stored but computed each time, and it is never negative.
const NMIN = 20,
  damga = (l) => [M.version, M.probe.b, ...M.langs[l].thr.ai].map((x) => x.toFixed?.(4) ?? x).join('|'); // old scores are void once a threshold or the model changes
function own() {
  const K = store.get('kendi', {}),
    o = {};
  for (const l in L.LN) {
    const k = K?.[l],
      s = Array.isArray(k?.s) ? k.s.filter(Number.isFinite) : [];
    if (!s.length) continue;
    if (k.v !== damga(l)) {
      o[l] = { old: true, n: 0, shift: 0 };
      continue;
    }
    const a = [...s].sort((x, y) => x - y),
      q95 = a[Math.ceil(a.length * 0.95) - 1];
    o[l] = {
      s,
      n: s.length,
      bad: s.filter((x) => x >= 0).length,
      shift: s.length >= NMIN ? Math.max(0, +(q95 + 0.01).toFixed(3)) : 0,
    };
  }
  return o;
}
let owning = false;
function vKendi(notes = []) {
  if (owning) return;
  const v = $('v-kendi'),
    K = own(),
    f = el('input', { type: 'file', id: 'kf', multiple: true, accept: '.pdf,.docx,.txt,.md', hidden: true });
  f.addEventListener('change', () => {
    const F = [...f.files];
    f.value = '';
    addOwn(F);
  });
  v.replaceChildren(
    el('h2', { tabIndex: -1 }, L.kH),
    el('p', { style: 'margin-top:12px' }, L.kP1),
    el('p', {}, L.kP2(NMIN)),
    el(
      'div',
      { className: 'row', style: 'margin-top:18px' },
      el('button', { className: 'go', type: 'button', id: 'kadd', on: { click: () => f.click() } }, L.kAdd),
      f,
    ),
    el('p', { className: 'soft', id: 'kst', style: 'margin-top:10px' }),
    ...notes.map((t) => el('p', { className: 'msg' }, t)),
  );
  for (const l in K) {
    const k = K[l],
      ln = L.LN[l];
    v.append(
      el('h3', {}, ln),
      el(
        'p',
        {},
        k.old
          ? L.kOld
          : k.n < NMIN
            ? L.kFew(k.n, NMIN - k.n)
            : L.kBad(k.n, k.bad, k.bad / k.n) + (k.shift > 0 ? L.kUp : L.kOk) + (k.bad / k.n > 0.3 ? L.kSik : ''),
      ),
      el(
        'button',
        {
          type: 'button',
          'aria-label': L.kDel + ': ' + ln,
          on: {
            click() {
              const K = { ...store.get('kendi', {}) };
              delete K[l];
              store.set('kendi', K);
              vKendi([L.kDeleted(ln)]);
              reverdict();
              v.querySelector('h2').focus();
            },
          },
        },
        L.kDel,
      ),
    );
  }
}
const reverdict = () => {
  if (!D?.done || D.fail) return;
  for (const u of D.U) if (u.r) u.v = verdict(M, u, u.r, shifts(u.lang));
  bolumle();
  summary();
};
async function addOwn(F) {
  if (owning || !F.length || !(await booted())) return;
  owning = true;
  const st = $('kst'),
    bad = [];
  let added = 0;
  $('v-kendi')
    .querySelectorAll('button')
    .forEach((b) => (b.disabled = true));
  try {
    for (const f of F)
      try {
        st.textContent = L.kRead(f.name);
        say(st.textContent);
        const r = await readFile(f);
        if (r.scanned) throw new Say(L.kScan);
        const U = split(r.paras).U.filter(can);
        if (!U.length) throw new Say(L.kNone);
        if (D && !D.done) st.textContent = L.kWait;
        const got = {};
        await neural((t) => (st.textContent = t));
        await scoreUnits(
          U,
          (i, n, q) => {
            const u = U[i];
            (got[u.lang] ??= []).push(+(analyze(M, u, n).s - M.langs[u.lang].thr.ai[bucket(u.words)]).toFixed(3));
            st.textContent = `${f.name}: ${pc(q)}`;
          },
          () => true,
        );
        const K = { ...store.get('kendi', {}) };
        let same = 0;
        for (const l in got) {
          const old = K[l]?.v === damga(l) && Array.isArray(K[l].s) ? K[l].s : [],
            set = new Set(old);
          if (got[l].filter((x) => set.has(x)).length >= got[l].length * 0.8) {
            same++;
            continue;
          }
          K[l] = { v: damga(l), s: [...old, ...got[l]].slice(-600) };
          added += got[l].length;
        }
        if (same === Object.keys(got).length) throw new Say(L.kDup);
        if (!store.set('kendi', K) && !bad.includes(L.kStore)) bad.push(L.kStore);
      } catch (e) {
        if (e.stage) throw e;
        if (!(e instanceof Say) && e?.name !== 'PasswordException') console.warn(e);
        bad.push(`${f.name}: ${e instanceof Say ? e.message : e?.name === 'PasswordException' ? L.kPw : L.kUnread}`);
      }
  } catch (e) {
    console.warn(e);
    const [a, b] = neden(e.stage);
    bad.push(a + L.kFail + b);
  }
  owning = false;
  const N = [...(added ? [L.kAdded(added)] : []), ...bad],
    bos = !$('v-kendi').hidden && [document.body, $('kadd')].includes(document.activeElement);
  vKendi(N);
  if (bos) $('kadd').focus();
  say(N.join(' '));
  reverdict();
}

// ---- statement on AI use. The wording in all three languages, whatever language the page is in
const USES = {
  dil: { tr: 'dil düzeltmesi', en: 'language editing', de: 'die sprachliche Überarbeitung' },
  ceviri: { tr: 'çeviri', en: 'translation', de: 'Übersetzungen' },
  yapi: { tr: 'metnin yapısını düzenleme', en: 'structuring the text', de: 'die Gliederung des Textes' },
  taslak: { tr: 'taslak metin üretme', en: 'drafting text', de: 'das Entwerfen von Textpassagen' },
  ozet: { tr: 'kaynakları özetleme', en: 'summarising sources', de: 'das Zusammenfassen von Quellen' },
  lit: { tr: 'literatür tarama', en: 'literature searching', de: 'die Literaturrecherche' },
  kod: { tr: 'kod geliştirme', en: 'programming', de: 'die Programmierung' },
  veri: { tr: 'veri analizi', en: 'data analysis', de: 'die Datenanalyse' },
};
export function declare(s) {
  const l = s.lang,
    cok = s.n === 'cok',
    u = s.uses.map((k) => USES[k][l]),
    t = s.tool.trim() || { tr: '[araç adı]', en: '[tool name]', de: '[Name des Werkzeugs]' }[l],
    p = s.parts.trim().replace(/[\s.]+$/, ''),
    B =
      {
        tr: 'Üretken yapay zekâ kullanım beyanı',
        en: 'Statement on the use of generative AI',
        de: 'Erklärung zur Nutzung generativer KI',
      }[l] + '\n\n';
  if (!u.length)
    return s.tool.trim() || p
      ? ''
      : B +
          {
            tr: 'Bu çalışmanın hazırlanmasında üretken yapay zekâ araçları kullanılmamıştır.',
            en: 'No generative AI tools were used in preparing this work.',
            de: 'Bei der Erstellung dieser Arbeit wurden keine generativen KI-Werkzeuge eingesetzt.',
          }[l];
  if (l === 'tr') {
    const y = cok ? 'yazarlar' : 'yazar';
    return (
      B +
      [
        `Bu çalışmanın hazırlanmasında ${t}, ${join(u, 've')} amacıyla kullanılmıştır.`,
        p && `Bu kullanım şu bölümleri kapsar: ${p}.`,
        s.check &&
          `Üretilen içerik ${y} tarafından gözden geçirilmiş, doğruluğu denetlenmiş ve gerektiğinde değiştirilmiştir.`,
        `Çalışmanın içeriğinden ${y} sorumludur.`,
      ]
        .filter(Boolean)
        .join(' ')
    );
  }
  if (l === 'en') {
    const a = cok ? 'authors' : 'author';
    return (
      B +
      [
        `The ${a} used ${t} for ${join(u, 'and')} while preparing this work.`,
        p && `This concerns the following parts: ${p}.`,
        s.check && `The ${a} reviewed all output, checked it for accuracy and revised it where needed.`,
        `The ${a} ${cok ? 'take' : 'takes'} full responsibility for the content.`,
      ]
        .filter(Boolean)
        .join(' ')
    );
  }
  const w = cok ? 'den Autorinnen und Autoren' : 'mir';
  return (
    B +
    [
      `Bei der Erstellung dieser Arbeit ${cok ? 'haben die Autorinnen und Autoren' : 'habe ich'} ${t} für ${join(u, 'und')} eingesetzt.`,
      p && `Dies betrifft folgende Teile: ${p}.`,
      s.check && `Die Ausgaben wurden von ${w} durchgesehen, auf Richtigkeit geprüft und bei Bedarf überarbeitet.`,
      `Die Verantwortung für den Inhalt liegt bei ${w}.`,
    ]
      .filter(Boolean)
      .join(' ')
  );
}
const LANGS = () => ['en', 'tr', 'de'].map((l) => [l, L.LN[l]]),
  pick = (id, l, o, v) => {
    const s = el('select', { id }, ...o.map(([v, t]) => el('option', { value: v }, t)));
    if (o.some((x) => x[0] === v)) s.value = v;
    return el('label', {}, l, s);
  },
  box = (id, t, on) =>
    el('label', { className: 'c' }, el('input', { type: 'checkbox', id, checked: !!on }), el('span', {}, t)),
  form = (...c) => {
    const f = el('form', { className: 'f' }, ...c);
    f.addEventListener('submit', (e) => e.preventDefault());
    return f;
  };
function vBeyan() {
  const S = { lang: dil, tool: '', parts: '', n: 'cok', check: false, uses: [], ...store.get('beyan', {}) },
    on = (k) => Array.isArray(S.uses) && S.uses.includes(k),
    out = el('div', { className: 'out2', id: 'bout' }),
    note = el('p', { className: 'msg', id: 'bnote', role: 'status', hidden: true }),
    cp = copyBtn(() => out.textContent);
  const f = form(
    pick('b-lang', L.bLang, LANGS(), S.lang),
    el('label', {}, L.bTool, el('input', { id: 'b-tool', value: String(S.tool), placeholder: L.bToolPh })),
    el('fieldset', {}, el('legend', {}, L.bUses), ...Object.keys(USES).map((k) => box('u-' + k, L.U[k], on(k)))),
    el('label', {}, L.bParts, el('input', { id: 'b-parts', value: String(S.parts), placeholder: L.bPartsPh })),
    pick(
      'b-n',
      L.bN,
      [
        ['cok', L.bCok],
        ['tek', L.bTek],
      ],
      S.n,
    ),
    box('b-check', L.bCheck, S.check),
  );
  const up = (e) => {
    const s = {
        lang: $('b-lang').value,
        tool: $('b-tool').value,
        parts: $('b-parts').value,
        n: $('b-n').value,
        check: $('b-check').checked,
        uses: Object.keys(USES).filter((k) => $('u-' + k).checked),
      },
      t = declare(s);
    if (e) store.set('beyan', s);
    out.textContent = t;
    out.lang = s.lang;
    out.hidden = cp.disabled = !t;
    note.hidden = !!s.uses.length;
    note.textContent = t ? L.bNone : L.bMiss;
  };
  f.addEventListener('input', up);
  $('v-beyan').replaceChildren(
    el('h2', {}, L.bH),
    el('p', { style: 'margin-top:12px' }, L.bP),
    f,
    note,
    out,
    el('div', { className: 'row', style: 'margin-top:12px' }, cp),
    el('h3', {}, L.bWhere),
    el('p', {}, L.bWhereP),
  );
  up();
}

// ---- false alarm: what to do, and a letter in all three languages
const EV = {
  surum: {
    tr: 'Word veya Google Dokümanlar sürüm geçmişi',
    en: 'the version history from Word or Google Docs',
    de: 'den Versionsverlauf aus Word oder Google Docs',
  },
  taslak: { tr: 'tarihli ara taslaklar', en: 'dated drafts', de: 'datierte Zwischenfassungen' },
  not: { tr: 'okuma ve alan notları', en: 'reading and field notes', de: 'Lese- und Feldnotizen' },
  veri: {
    tr: 'ham veri, kod ve analiz dosyaları',
    en: 'raw data, code and analysis files',
    de: 'Rohdaten, Code und Auswertungsdateien',
  },
  mail: {
    tr: 'danışman geri bildirimleri ve yazışmalar',
    en: 'supervisor feedback and correspondence',
    de: 'Rückmeldungen der Betreuung und Schriftverkehr',
  },
};
export function letter({ lang: l, who, title, ev, dil: dd }) {
  const a = who.trim(),
    b = title.trim(),
    c = ev.map((k) => '- ' + EV[k][l]).join('\n'),
    P = {
      tr: [
        `Sayın ${a || '[danışman ya da editör]'},`,
        `“${b || '[çalışmanın adı]'}” başlıklı çalışmamın bir yapay zekâ dedektörü tarafından işaretlendiğini öğrendim. Bu metni kendim yazdım.${dd ? ' Yapay zekâyı yalnız dil düzeltmesi için kullandım, içerik ve yorumlar bana aittir.' : ''}${c ? ' Yazım sürecini gösterebilmek için şunları paylaşabilirim:' : ''}`,
        c,
        'Bu tür dedektörler olasılık tahmini yapar ve insan yazısı metinleri de yanlışlıkla işaretleyebilir. Metnin içeriğini ve nasıl yazıldığını yüz yüze ya da çevrimiçi bir görüşmede anlatmaya hazırım.',
        'Saygılarımla,\n[ad soyad]',
      ],
      en: [
        `Dear ${a || '[supervisor or editor]'},`,
        `I understand that my work “${b || '[title]'}” was flagged by an AI detector. I wrote this text myself.${dd ? ' I used an AI tool for language editing only; the content and the interpretation are my own.' : ''}${c ? ' To show how it was written, I can share the following:' : ''}`,
        c,
        'Detectors of this kind give a probability estimate and can flag human writing by mistake. I am happy to go through the content and the writing process with you, in person or online.',
        'Kind regards,\n[your name]',
      ],
      de: [
        a ? `Guten Tag ${a},` : 'Sehr geehrte Damen und Herren,',
        `ich habe erfahren, dass meine Arbeit „${b || '[Titel]'}“ von einem KI-Detektor markiert wurde. Den Text habe ich selbst verfasst.${dd ? ' Ein KI-Werkzeug habe ich nur für die sprachliche Überarbeitung verwendet, Inhalt und Deutung stammen von mir.' : ''}${c ? ' Um den Entstehungsprozess nachvollziehbar zu machen, kann ich Folgendes vorlegen:' : ''}`,
        c,
        'Solche Detektoren liefern nur eine Wahrscheinlichkeitsschätzung und können auch von Menschen geschriebene Texte irrtümlich markieren. Inhalt und Entstehung erläutere ich gern in einem Gespräch, persönlich oder online.',
        'Mit freundlichen Grüßen\n[Name]',
      ],
    };
  return P[l].filter(Boolean).join('\n\n');
}
function vAlarm() {
  const eski = $('a-lang') && {
    l: $('a-lang').value,
    w: $('a-who').value,
    t: $('a-title').value,
    d: $('a-dil').checked,
    e: Object.keys(EV).filter((k) => $('e-' + k).checked),
  }; // what was typed survives a change of language
  const out = el('div', { className: 'out2', id: 'aout' }),
    f = form(
      pick('a-lang', L.aLang, LANGS(), eski && (eski.w || eski.t || eski.e.length) ? eski.l : dil),
      el('label', {}, L.aWho, el('input', { id: 'a-who', value: eski?.w || '', placeholder: L.aWhoPh })),
      el('label', {}, L.aTitle, el('input', { id: 'a-title', value: eski?.t || '' })),
      el(
        'fieldset',
        {},
        el('legend', {}, L.aEv),
        ...Object.keys(EV).map((k) => box('e-' + k, L.E[k], eski?.e.includes(k))),
      ),
      box('a-dil', L.aDil, eski?.d),
    );
  const up = () => {
    const l = $('a-lang').value;
    out.lang = l;
    out.textContent = letter({
      lang: l,
      who: $('a-who').value,
      title: $('a-title').value,
      dil: $('a-dil').checked,
      ev: Object.keys(EV).filter((k) => $('e-' + k).checked),
    });
  };
  f.addEventListener('input', up);
  $('v-alarm').replaceChildren(
    el('h2', {}, L.aH),
    el('p', { style: 'margin-top:12px' }, L.aP),
    el('ol', { style: 'margin-top:12px' }, ...L.aL.map((t) => el('li', {}, t))),
    el('h3', {}, L.aH3),
    el('p', {}, L.aP3),
    f,
    out,
    el(
      'div',
      { className: 'row', style: 'margin-top:12px' },
      copyBtn(() => out.textContent),
    ),
  );
  up();
}

// ---- accuracy. The texts are in olcum.js, the numbers in model.json; a part without data is not shown.
function vOlcum() {
  const tbl = (ad, H, rows) => {
    const n = H.map((h, i) => (i && rows.every((r) => /^[%\d–-]/.test(r[i]) || r[i] === L.yok) ? 'n' : ''));
    return el(
      'div',
      { className: 'scroll', tabIndex: 0, role: 'region', 'aria-label': ad },
      el(
        'table',
        {},
        el('thead', {}, el('tr', {}, ...H.map((h, i) => el('th', { className: n[i], scope: 'col' }, h)))),
        el(
          'tbody',
          {},
          ...rows.map((r) =>
            el('tr', {}, ...r.map((x, i) => (i ? el('td', { className: n[i] }, x) : el('th', { scope: 'row' }, x)))),
          ),
        ),
      ),
    );
  };
  $('v-olcum').replaceChildren(
    ...olcum(M.report, M.version).flatMap((b) =>
      [
        b.h2 && el('h2', {}, b.h2),
        b.h3 && el('h3', {}, b.h3),
        ...(b.p || []).map((t) => el('p', { style: b.h2 ? 'margin-top:12px' : '' }, t)),
        b.tablo && tbl(...b.tablo),
        ...(b.son || []).map((t) => el('p', { style: 'margin-top:10px' }, t)),
        b.liste && el('ul', {}, ...b.liste.map((t) => el('li', {}, t))),
        b.soft && el('p', { className: 'soft', style: 'margin-top:10px' }, b.soft),
      ].filter(Boolean),
    ),
  );
}

// ---- wiring
$('pick').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) openFile(f);
});
const dz = $('drop'),
  dosya = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
for (const t of ['dragenter', 'dragover'])
  addEventListener(t, (e) => {
    if (!dosya(e)) return;
    e.preventDefault();
    dz.classList.add('over');
  });
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) dz.classList.remove('over');
});
addEventListener('drop', (e) => {
  if (!dosya(e)) return;
  e.preventDefault();
  dz.classList.remove('over');
  const F = [...e.dataTransfer.files];
  if (!F.length) return;
  if (!$('v-kendi').hidden) addOwn(F);
  else if (!$('v-analiz').hidden) openFile(F[0], { rest: F.length - 1 });
});
const sayac = () => {
  const n = $('txt').value.split(/\s+/).filter(Boolean).length;
  $('cnt').textContent = n ? L.cnt(n) : '';
};
$('run').addEventListener('click', () => {
  const t = $('txt').value.trim();
  t ? openText(t) : fail(L.eNo);
});
$('demo').addEventListener('click', () => {
  $('txt').value = L.demoT;
  sayac();
  openText(L.demoT, () => L.demoAd);
});
$('txt').addEventListener('input', sayac);
// The browser's own insertion freezes the page for seconds on a long paste (350 KB: 6 s). Writing the value directly is instant.
$('txt').addEventListener('paste', (e) => {
  const t = e.clipboardData?.getData('text/plain') || '',
    x = e.target;
  if (t.length < 5e4) return;
  e.preventDefault();
  x.setRangeText(t, x.selectionStart, x.selectionEnd, 'end');
  x.dispatchEvent(new Event('input'));
});
$('next').addEventListener('click', nextFlag);
$('only').addEventListener('click', () => only($('only').getAttribute('aria-pressed') !== 'true'));
$('save').addEventListener('click', () => dl(L.rFile, report()));
$('new').addEventListener('click', () => {
  reset();
  $('err').hidden = true;
  scrollTo(0, 0);
  $('start').querySelector('h2').focus({ preventScroll: true });
});
$('doc').addEventListener('click', (e) => {
  const p = e.target.closest('[data-u]');
  if (p && (e.target.closest('.tag') || !getSelection()?.toString())) detail(D.U[+p.dataset.u]);
});
$('doc').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && shown) {
    const u = shown;
    closeDetail();
    (u.tag && !u.tag.hidden ? u.tag : u.mb).focus();
  }
});
$('map').addEventListener('click', (e) => {
  const i = [...$('map').children].indexOf(e.target);
  if (i >= 0) go(D.U[i], e.detail === 0);
});
$('map').addEventListener('keydown', (e) => {
  const B = [...$('map').children],
    i = B.indexOf(e.target),
    j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: B.length - 1 }[e.key];
  if (!B[j]) return;
  e.preventDefault();
  B[i].tabIndex = -1;
  B[j].tabIndex = 0;
  B[j].focus();
});
let boot = null;
const booted = () =>
  (boot ??= (async () => {
    try {
      const r = await fetch('model.json?v=6b75caf7');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      M = loadModel(await r.json());
      mstat();
      vKendi();
      vBeyan();
      vAlarm();
      vOlcum();
      return true;
    } catch (e) {
      console.error(e);
      boot = null;
      prog(null);
      fail(
        L.eBoot,
        el(
          'div',
          { className: 'row' },
          el(
            'button',
            {
              type: 'button',
              on: {
                click() {
                  $('err').hidden = true;
                  booted();
                },
              },
            },
            L.retry,
          ),
        ),
      );
      return false;
    }
  })());
show(location.hash.slice(1) || 'analiz');
if (skip) fail(L.eCrash);
window.__d = () => D;
await booted();
