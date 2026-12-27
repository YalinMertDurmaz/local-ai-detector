// Shared parts of the interface tests: a separate build, a local server, Chrome, a stand-in model, sample files.
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const MODEL = [path.join(ROOT, 'app', 'model'), path.join(ROOT, 'docs', 'model')].find((d) => fs.existsSync(d));
export const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'aidet-ui-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

// Builds in its own copy and leaves docs/ alone.
let DIST = null;
export function build() {
  if (DIST) return DIST;
  const d = path.join(TMP, 'proje');
  fs.mkdirSync(d);
  fs.cpSync(process.env.APP || path.join(ROOT, 'app'), path.join(d, 'app'), {
    recursive: true,
    filter: (x) => !/[\\/]model$/.test(x),
  }); // the model parts (218 MB) are not copied, the server reads them where they are
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(d, 'node_modules'));
  for (const f of ['build.sh', 'version.mjs', 'LICENSE', 'THIRD_PARTY.md']) fs.copyFileSync(path.join(ROOT, f), path.join(d, f));
  execFileSync('bash', ['build.sh', 'site'], { cwd: d, stdio: ['ignore', 'ignore', 'inherit'] });
  return (DIST = path.join(d, 'site'));
}

const T = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  wasm: 'application/wasm',
  woff2: 'font/woff2',
};
// base: sub-path of the site. iso: should the server send the two headers (GitHub Pages: no). If hook(path,request,response) returns true, it has answered by itself.
export async function serve({ base = '/', iso = true, hook } = {}) {
  const dist = build(),
    log = [];
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    log.push({ m: q.method, u: q.url, range: q.headers.range });
    if (hook?.(p, q, r)) return;
    let f = null;
    if (p.startsWith(base + 'model/')) f = path.join(MODEL, p.slice((base + 'model/').length));
    else if (p.startsWith(base)) f = path.join(dist, p.slice(base.length) || 'index.html');
    if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      r.writeHead(404);
      return r.end();
    }
    const h = {
      'content-type': T[path.extname(f).slice(1)] || 'application/octet-stream',
      'content-length': fs.statSync(f).size,
      'access-control-allow-origin': '*',
    };
    if (iso)
      Object.assign(h, {
        'cross-origin-embedder-policy': 'require-corp',
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-resource-policy': 'same-origin',
      });
    const n = +/^bytes=(\d+)-$/.exec(q.headers.range || '')?.[1] || 0;
    if (n) {
      h['content-range'] = `bytes ${n}-${h['content-length'] - 1}/${h['content-length']}`;
      h['content-length'] -= n;
    }
    r.writeHead(n ? 206 : 200, h);
    fs.createReadStream(f, { start: n }).pipe(r);
  });
  await new Promise((k) => s.listen(0, k));
  return {
    url: `http://localhost:${s.address().port}${base}`,
    log,
    close: () => {
      s.closeAllConnections();
      s.close();
    },
  };
}

const launch = (...a) =>
  chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--no-proxy-server', ...a],
  });
export { launch };
export const profil = () =>
  chromium.launchPersistentContext(fs.mkdtempSync(path.join(TMP, 'profil-')), {
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--no-proxy-server'],
    viewport: { width: 1200, height: 900 },
    locale: 'tr-TR',
  }); // not a private window: browser storage has its normal quota
let B = null;
export const browser = async () => (B ??= await launch());
// Stand-in model: makes features that the real coefficients turn into the wanted score, so the result goes through the real decision path: ai, human, mid; part (paragraph human, sentences 2-4 AI), karma (paragraph AI, first two sentences human), azi (paragraph AI, only the first two sentences AI), hep (paragraph human, all sentences AI).
// kart: how the graphics card worker behaves {ms, kayma: offset, bozuk: inconsistent, acilmaz: does not start, cok: crashes at this text}; if given, a stand-in card is visible too.
// ms: time per chunk; loadFail, initFail, badTest, crash, silent, scoreError: how many times; kind: text -> result.
export const FAKE = (o) => {
  const F = (window.__fake = Object.assign(
      {
        ms: 2,
        loadMs: 30,
        loadFail: 0,
        initFail: 0,
        badTest: 0,
        crash: 0,
        silent: 0,
        scoreError: 0,
        saved: true,
        loads: 0,
        jobs: 0,
        threads: [],
      },
      o,
    )),
    W = window.Worker;
  const f32 = (s) => new Float32Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
  let M = null;
  const model = async () => {
    const j = await (await fetch('model.json')).json(),
      w = f32(j.probe.w);
    M = {
      w,
      sd: f32(j.probe.sd),
      b: j.probe.b,
      k: w.reduce((a, x) => a + x * x, 0),
      L: {},
      test: j.nn.test,
      testler: j.nn.testler,
      cw: f32(j.cumle.w),
      cb: j.cumle.b,
      spans: (await import(new URL('engine.js', location.href).href)).spans,
    };
    M.ck = M.cw.reduce((a, x) => a + x * x, 0);
    for (const l in j.langs) M.L[l] = { mu: f32(j.langs[l].mu), thr: j.langs[l].thr };
  };
  const vec = (l, p) => {
    const z = (p - M.b) / M.k;
    return M.L[l].mu.map((x, i) => x + M.sd[i] * M.w[i] * z);
  }; // features whose score is exactly p
  const cum = (l, t, puan) => {
    const C = M.spans(t),
      S = new Float32Array(C.length * 1536),
      K = new Int32Array(C.length);
    C.forEach(([a, z], i) => {
      const q = (puan(i) - M.cb) / M.ck;
      K[i] = Math.round(t.slice(a, z).split(' ').length * 1.9);
      for (let j = 0; j < 1536; j++) S[i * 1536 + j] = M.L[l].mu[j] + M.sd[j] * M.cw[j] * q;
    });
    return { S, K };
  }; // sentences with exactly the wanted score
  F.kind ??= (t) => {
    const r = Math.abs([...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) % 1000);
    return r < 100 ? 'ai' : r < 200 ? 'mid' : 'human';
  };
  if (typeof F.kind === 'string') F.kind = eval(F.kind);
  const emb = (t) => {
    const l = / (?:the|and|was) /.test(t) ? 'en' : / (?:der|die|und) /.test(t) ? 'de' : 'tr',
      T = M.L[l].thr,
      n = t.split(/\s+/).filter((x) => /\p{L}/u.test(x)).length,
      b = n < 100 ? 0 : n < 160 ? 1 : 2;
    const k = F.kind(t);
    return {
      ...cum(
        l,
        t,
        (i) =>
          (F.kayma || 0) +
          {
            ai: 4,
            human: -4,
            mid: 0,
            part: i > 0 && i < 4 ? 5 : -4,
            karma: i < 2 ? -6 : 4,
            azi: i < 2 ? 4 : -6,
            hep: 5,
          }[k],
      ),
      x: vec(
        l,
        (F.kayma || 0) +
          {
            ai: T.ai[b] + 4,
            karma: T.ai[b] + 4,
            azi: T.ai[b] + 4,
            human: T.hu[b] - 4,
            part: T.hu[b] - 4,
            hep: T.hu[b] - 4,
            mid: (T.ai[b] + T.hu[b]) / 2,
          }[k] +
          Math.abs([...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 3) % 997) / 2e4,
      ),
    };
  }; // every text gets a slightly different score, as in reality
  if (F.kart) {
    F.kart = { ms: 30, kayma: -0.2, ...F.kart };
    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      value: { requestAdapter: async () => ({ info: { vendor: 'sahte', architecture: 'deneme' } }) },
    });
    WebAssembly.Suspending ??= class {};
  }
  F.acilan = [];
  window.Worker = class extends EventTarget {
    constructor(u, k) {
      super();
      const kart = String(u).includes('lib/worker-gpu.js');
      if (!kart && !String(u).includes('lib/worker.js')) return new W(u, k);
      this.job = 0;
      this.kart = kart;
      F.acilan.push(kart ? 'kart' : 'işlemci');
    }
    say(x) {
      const e = new MessageEvent('message', { data: x });
      this.dispatchEvent(e);
      this.onmessage?.(e);
    }
    terminate() {
      this.dead = true;
    }
    postMessage(d) {
      if (d.type === 'stop') {
        this.job++;
        return;
      }
      if (d.type === 'load') {
        F.loads++;
        F.threads.push(d.threads);
        setTimeout(async () => {
          if (!M) await model();
          if (this.dead) return;
          if (F.loadFail-- > 0) return this.say({ type: 'error', on: 'load', msg: 'network error', ...F.loadErr });
          this.say({ type: 'load', stage: 'model', done: 3e6, total: 9e6 });
          this.say({ type: 'load', stage: 'init' });
          if (F.initFail-- > 0) return this.say({ type: 'error', on: 'load', msg: 'Aborted()' });
          F.kayma = this.kart ? F.kart.kayma : 0;
          if (this.kart && F.kart.acilmaz)
            return F.kart.acilmaz === 'susar' || this.say({ type: 'error', on: 'load', msg: 'GPU device lost' });
          const bad = F.badTest-- > 0 ? 3 : 0;
          this.say({
            type: 'ready',
            threads: 1,
            gpu: this.kart,
            saved: F.saved,
            ms: this.kart ? F.kart.ms : 0,
            test: (this.kart ? M.testler : [M.test])
              .filter(Boolean)
              .map((t, i) => ({
                x: vec(t.lang, t.s + bad + F.kayma + (this.kart && F.kart.bozuk ? i : 0)),
                ...cum(t.lang, t.text, (k) => (t.c?.[k] ?? 0) + F.kayma),
              })),
          });
        }, F.loadMs);
        return;
      }
      if (d.type !== 'score') return;
      const j = ++this.job;
      F.jobs++;
      let i = 0;
      const step = () => {
        if (this.dead) return;
        if (j !== this.job) return this.say({ type: 'stopped', id: d.id });
        if (i === 2 && F.crash-- > 0) {
          const e = new ErrorEvent('error', { message: 'Uncaught RuntimeError: memory access out of bounds' });
          this.dispatchEvent(e);
          this.onerror?.(e);
          this.dead = true;
          return;
        }
        if (i === 2 && F.silent-- > 0) {
          this.dead = true;
          return;
        }
        if (i === 2 && F.scoreError-- > 0)
          return this.say({ type: 'error', on: 'score', id: d.id, msg: 'RangeError: Array buffer allocation failed' });
        if (this.kart && i === F.kart.cok)
          return this.say({ type: 'error', on: 'score', id: d.id, msg: 'GPUDevice lost' });
        if (i >= d.texts.length) return this.say({ type: 'done', id: d.id });
        this.say({ type: 'one', id: d.id, i, ...emb(d.texts[i]), n: 200, ms: 1 });
        i++;
        setTimeout(step, F.ms);
      };
      setTimeout(step, F.ms);
    }
  };
};
export async function open(
  url,
  { fake = {}, w = 1200, h = 900, scheme = 'light', init, query = '?swsiz&lang=tr', ctx, on } = {},
) {
  const b = on || (await browser()),
    c =
      ctx ||
      (await b.newContext({
        viewport: { width: w, height: h },
        colorScheme: scheme,
        acceptDownloads: true,
        locale: 'tr-TR',
      })),
    p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  if (fake) await p.addInitScript(FAKE, fake);
  if (init) await p.addInitScript(init);
  await p.goto(url + query);
  await p.waitForFunction(() => document.querySelector('#v-olcum h2') || !document.getElementById('err').hidden);
  return p;
}
export const settled = (p, t = 60000) =>
  p.waitForFunction(() => window.__d()?.done || !document.getElementById('err').hidden, null, { timeout: t });
export const err = (p) =>
  p.evaluate(() => {
    const e = document.getElementById('err');
    return e.hidden ? null : e.innerText;
  });
export const state = (p) =>
  p.evaluate(() => {
    const D = window.__d();
    return (
      D && {
        h: document.querySelector('#sum h2').innerText,
        p: [...document.querySelectorAll('#sum p')].map((x) => x.innerText).join(' '),
        warn: [...document.querySelectorAll('#warn .msg')].map((x) => x.innerText).join('\n'),
        fail: D.fail,
        done: D.done,
        name: D.name,
        lang: D.lang,
        n: D.U.length,
        v: D.U.map((u) => u.v),
        l: D.U.map((u) => u.lang),
        prog: !document.getElementById('prog').hidden,
      }
    );
  });
export async function file(p, name, data) {
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
  await p.setInputFiles('#file', {
    name,
    mimeType: name.endsWith('.pdf')
      ? 'application/pdf'
      : name.endsWith('.txt')
        ? 'text/plain'
        : 'application/octet-stream',
    buffer,
  });
}

// ---- small test runner. ONLY=word runs only the tests with that word in their name
const R = [];
export async function test(n, f) {
  if (process.env.ONLY && !n.includes(process.env.ONLY)) return;
  const t = Date.now();
  try {
    await f();
    R.push(1);
    console.log('  passed ', n, `(${Date.now() - t} ms)`);
  } catch (e) {
    R.push(0);
    console.log(
      '  FAILED ',
      n,
      '\n        ',
      String(e.message || e)
        .split('\n')
        .slice(0, 6)
        .join('\n         '),
    );
  }
}
export function is(a, b, m = '') {
  const x = JSON.stringify(a),
    y = JSON.stringify(b);
  if (x !== y) throw new Error(`${m} expected ${y}, got ${x}`);
}
export function ok(v, m = 'condition not met') {
  if (!v) throw new Error(m);
}
export async function end() {
  await B?.close();
  const k = R.filter((x) => !x).length;
  console.log(`${R.length - k} of ${R.length} tests passed`);
  process.exit(k ? 1 : 0);
}

// ---- sample texts (written for the tests) and files
export const TX = {
  tr: [
    'Bu çalışmada, göl suyundaki azot derişiminin mevsimlere göre nasıl değiştiği on iki ay boyunca izlenmiştir. Örnekler her ayın ilk haftasında, kıyıya yakın üç noktadan ve göl ortasındaki bir noktadan alınmıştır. Alınan örnekler aynı gün laboratuvara taşınmış ve süzüldükten sonra ölçülmüştür. Yaz aylarında derişimin düştüğü, sonbahar yağışlarıyla birlikte yeniden yükseldiği görülmüştür. Kıyıdaki değerler, tarım alanlarına yakınlık nedeniyle ortadaki değerlerden daha yüksek çıkmıştır. Bu fark özellikle mart ve kasım aylarında belirgindir.',
    'Anket, iki okulda görev yapan öğretmenlere yüz yüze uygulanmıştır. Katılım gönüllüdür ve öğretmenlerin adı kaydedilmemiştir. Sorular üç bölümden oluşur: çalışma koşulları, meslektaş ilişkileri ve ders dışı işler. Yanıtlar beşli ölçekle toplanmış, boş bırakılan sorular çözümlemeye alınmamıştır. Kıdemi on yılın üzerinde olan öğretmenler, ders dışı işlerin daha çok zaman aldığını belirtmiştir. Genç öğretmenler ise en çok sınıf yönetiminde zorlandığını söylemiştir. İki okul arasında anlamlı bir fark bulunmamıştır.',
  ],
  en: [
    'The survey was carried out in two villages on the northern shore of the lake between May and October. We visited each household twice, and we asked the same person to answer both times when this was possible. The first visit covered fishing gear, boat size and the number of days spent on the water. The second visit was about prices and buyers. Some of the older fishers kept notebooks, and these were compared with the answers they gave us. The differences were small for the catch but larger for the prices.',
    'Soil samples were taken from the upper ten centimetres at every plot and dried in the shade for a week. After that they were sieved, weighed and stored in paper bags until the analysis. The plots that had been left without a crop for three years had more organic matter than the ones that were ploughed every spring. This was not true for the sandy plots near the river, where the values were low in both groups. We think that flooding in the winter removes the fine material there.',
  ],
  de: [
    'Die Befragung wurde an zwei Schulen in einer kleinen Stadt durchgeführt und dauerte jeweils etwa eine Stunde. Die Lehrkräfte wurden gebeten, eine gewöhnliche Woche zu beschreiben und dabei auch die Arbeit am Abend zu nennen. Viele von ihnen gaben an, dass die Vorbereitung des Unterrichts mehr Zeit braucht als der Unterricht selbst. Bei den jüngeren Lehrkräften war dieser Anteil noch höher. Die Schulleitungen sahen das anders und verwiesen auf die Planung im Team. Ein Teil der Antworten konnte nicht ausgewertet werden, weil die Bögen unvollständig waren.',
  ],
  fr: [
    'Cette étude porte sur la qualité de l’eau du lac pendant une année entière. Les échantillons ont été prélevés chaque mois à trois endroits proches de la rive et à un endroit situé au milieu du lac. Ils ont été transportés le même jour au laboratoire, puis filtrés avant la mesure. Les valeurs les plus faibles ont été observées en été, et elles ont augmenté de nouveau avec les pluies de l’automne. Près des champs cultivés, les concentrations étaient plus élevées que dans la partie centrale, surtout au mois de mars.',
  ],
  es: [
    'En este trabajo se estudia la calidad del agua del lago durante un año completo. Las muestras se tomaron cada mes en tres puntos cercanos a la orilla y en un punto situado en el centro. El mismo día se llevaron al laboratorio y se filtraron antes de la medida. Los valores más bajos aparecieron en verano y volvieron a subir con las lluvias del otoño. Cerca de los campos cultivados las concentraciones fueron más altas que en la parte central, sobre todo en el mes de marzo.',
  ],
  nl: [
    'In dit onderzoek is de kwaliteit van het water in het meer gedurende een heel jaar gevolgd. De monsters werden elke maand genomen op drie plaatsen dicht bij de oever en op een plaats in het midden van het meer. Ze werden nog dezelfde dag naar het laboratorium gebracht en vóór de meting gefilterd. De laagste waarden werden in de zomer gevonden, en met de regen in de herfst stegen ze weer. Dicht bij de akkers waren de waarden hoger dan in het midden, vooral in de maand maart.',
  ],
  az: [
    'Bu tədqiqatda göl suyunda azotun miqdarının fəsillərə görə necə dəyişdiyi on iki ay ərzində izlənilmişdir. Nümunələr hər ayın ilk həftəsində sahilə yaxın üç nöqtədən və gölün ortasındakı bir nöqtədən götürülmüşdür. Götürülən nümunələr həmin gün laboratoriyaya aparılmış və süzüldükdən sonra ölçülmüşdür. Yay aylarında miqdarın azaldığı, payız yağışları ilə birlikdə yenidən artdığı müşahidə edilmişdir. Sahildəki göstəricilər əkin sahələrinə yaxınlıq səbəbindən ortadakı göstəricilərdən daha yüksək olmuşdur. Bu fərq xüsusilə mart və noyabr aylarında aydın görünür.',
  ],
  it: [
    'In questo lavoro si studia la qualità dell’acqua del lago durante un anno intero. I campioni sono stati prelevati ogni mese in tre punti vicini alla riva e in un punto al centro del lago. Lo stesso giorno sono stati portati in laboratorio e filtrati prima della misura. I valori più bassi sono stati osservati in estate e sono saliti di nuovo con le piogge dell’autunno. Vicino ai campi coltivati le concentrazioni erano più alte che nella parte centrale, soprattutto nel mese di marzo.',
  ],
  pt: [
    'Neste trabalho estuda-se a qualidade da água do lago durante um ano inteiro. As amostras foram recolhidas todos os meses em três pontos próximos da margem e num ponto situado no centro. No mesmo dia foram levadas para o laboratório e filtradas antes da medição. Os valores mais baixos foram observados no verão e voltaram a subir com as chuvas do outono. Perto dos campos cultivados as concentrações eram mais altas do que na parte central, sobretudo no mês de março.',
  ],
  ar: [
    'تدرس هذه الورقة جودة مياه البحيرة خلال سنة كاملة. أخذت العينات كل شهر من ثلاثة مواقع قريبة من الشاطئ ومن موقع واحد في وسط البحيرة. نقلت العينات في اليوم نفسه إلى المختبر ورشحت قبل القياس. لوحظت أدنى القيم في الصيف ثم ارتفعت من جديد مع أمطار الخريف. كانت التراكيز قرب الحقول المزروعة أعلى منها في الجزء الأوسط ولا سيما في شهر آذار. نعتقد أن ذلك يرجع إلى الأسمدة التي تنثر في الربيع على الأراضي المجاورة وإلى مياه الثلوج الذائبة التي تجري نحو البحيرة في كل عام تقريبا.',
  ],
  ru: [
    'В этой работе изучается качество воды в озере в течение целого года. Пробы брали каждый месяц в трёх местах у берега и в одном месте в середине озера. В тот же день их отвозили в лабораторию и фильтровали перед измерением. Самые низкие значения наблюдались летом, а с осенними дождями они снова росли. Рядом с полями концентрации были выше, чем в средней части, особенно в марте. Мы думаем, что это связано с удобрениями, которые весной вносят на соседних участках, и с талой водой, которая стекает в озеро.',
  ],
};
// n different paragraphs: the same sentences in another order
export const long = (n, l = 'tr') => {
  const S = TX[l]
    .join(' ')
    .match(/[^.]+\./g)
    .map((x) => x.trim());
  return Array.from({ length: n }, (_, i) => {
    let r = i * 7919 + 13,
      w = 0;
    const o = [],
      P = [...S];
    while (w < 68 && P.length) {
      r = (Math.imul(r, 1103515245) + 12345) >>> 0;
      const x = P.splice((r >>> 8) % P.length, 1)[0];
      o.push(x);
      w += x.split(/\s+/).length;
    }
    return o.join(' ').replace(/\.$/, '') + `, ${i + 1}. örnek.`;
  }).join('\n\n');
};
export async function makePdf(html) {
  const b = await browser(),
    c = await b.newContext(),
    p = await c.newPage();
  await p.setContent(
    `<!doctype html><meta charset="utf-8"><style>body{font:12pt/1.6 serif;margin:0}p{margin:0 0 12pt;text-align:justify}</style>${html}`,
  );
  const d = await p.pdf({ format: 'A4', margin: { top: '25mm', bottom: '25mm', left: '25mm', right: '25mm' } });
  await c.close();
  return Buffer.from(d);
}
export const ps = (a) => a.map((t) => `<p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('');
export async function makeScan() {
  const b = await browser(),
    c = await b.newContext({ viewport: { width: 700, height: 900 } }),
    p = await c.newPage();
  await p.setContent(ps(TX.tr));
  const i = (await p.screenshot({ type: 'jpeg' })).toString('base64');
  await c.close();
  return makePdf(`<img style="width:100%" src="data:image/jpeg;base64,${i}">`.repeat(3));
}
export function lock(buf, pw) {
  const a = path.join(TMP, 'a.pdf'),
    b = path.join(TMP, 'b.pdf');
  fs.writeFileSync(a, buf);
  execFileSync('qpdf', ['--encrypt', pw, 'owner', '256', '--', a, b]);
  return fs.readFileSync(b);
}
export async function makeDocx(paras) {
  const Z = createRequire(import.meta.url)('jszip'),
    z = new Z(),
    x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  z.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  z.file(
    '_rels/.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  z.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras.map((t) => `<w:p><w:r><w:t xml:space="preserve">${x(t)}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`,
  );
  return z.generateAsync({ type: 'nodebuffer' });
}
const C1254 = { ğ: 0xf0, Ğ: 0xd0, ı: 0xfd, İ: 0xdd, ş: 0xfe, Ş: 0xde };
export const to1254 = (t) => Buffer.from([...t].map((c) => C1254[c] ?? c.charCodeAt(0)));
