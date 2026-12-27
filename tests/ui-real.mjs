// With the real model (about 1 GB of memory per tab, so pages open one at a time): interrupted download, damaged part, stored model, memory limit, multi-core on a sub-path with the service worker. Takes a few minutes.
import { serve, open, launch, profil, settled, state, test, is, ok, end, MODEL } from './ui-lib.mjs';
import fs from 'fs';
const P = '/model/p03.bin',
  F = MODEL + '/p03.bin',
  SZ = fs.statSync(F).size,
  MB = Math.round(fs.readdirSync(MODEL).reduce((a, f) => a + fs.statSync(MODEL + '/' + f).size, 0) / 1e6);
let kes = 0,
  boz = 0,
  parca = true;
const akit = (r, o, f) => {
  const s = fs.createReadStream(F);
  let n = 0;
  s.on('data', (d) => {
    n += d.length;
    if (o(d, n)) {
      s.destroy();
      r.destroy();
    } else if (!r.write(d)) {
      s.pause();
      r.once('drain', () => s.resume());
    }
  });
  s.on('end', () => r.end());
};
const s = await serve({
  hook: (u, q, r) => {
    if (u !== P) return;
    if (!parca && q.headers.range) {
      r.destroy();
      return true;
    }
    if (boz-- > 0) {
      r.writeHead(200, { 'content-length': SZ });
      akit(r, (d, n) => {
        if (n === d.length) d[5000] ^= 1;
      });
      return true;
    }
    if (kes-- > 0) {
      r.writeHead(200, { 'content-length': SZ });
      akit(r, (d, n) => n > SZ * 0.4);
      return true;
    }
  },
});
const demo = async (p, t = 240000) => {
    await p.click('#demo');
    await settled(p, t);
    return state(p);
  },
  istek = () => s.log.filter((x) => x.u.startsWith(P)).map((x) => x.range || 'tümü'),
  M = 'ai-dedektor-model-v2';
await test('the download resumes after a lost connection, the model is stored', async () => {
  kes = 1;
  const c = await profil(),
    p = await open(s.url, { fake: null, ctx: c }),
    T = [];
  await p.evaluate(async () => {
    await (await caches.open('ai-dedektor-model-v1')).put('/m/eski.onnx', new Response('x'));
    await (await caches.open('ai-dedektor-model-v2')).put('/model/p00.bin?eski', new Response('x'));
  });
  await p.exposeFunction('__t', (t) => T.push(t));
  await p.evaluate(() =>
    new MutationObserver(() => window.__t(document.getElementById('pt').textContent)).observe(
      document.getElementById('pt'),
      { childList: true },
    ),
  );
  const S = await demo(p);
  is([S?.fail, S?.v], [false, ['human', 'ai']], JSON.stringify(S));
  const R = istek();
  is(R.length, 2);
  ok(/^bytes=\d{6,}-$/.test(R[1]), 'resume request: ' + R);
  ok(
    T.some((t) => new RegExp(`Bağlantı koptu, yeniden deneniyor: \\d+ / ${MB} MB`).test(t)),
    'no message about the lost connection',
  );
  ok(
    T.some((t) => new RegExp(`^Model iniyor: \\d+ / ${MB} MB`).test(t)),
    T.slice(0, 3).join('|'),
  );
  is(
    await p.evaluate(
      async (M) => [
        await caches.keys(),
        (await (await caches.open(M)).keys())
          .map((x) =>
            x.url
              .split('/')
              .pop()
              .replace(/\?[0-9a-f]{8}$/, ''),
          )
          .sort(),
      ],
      M,
    ),
    [[M], fs.readdirSync(MODEL).sort()],
    'old version must be deleted',
  );
  await p.close();
  s.log.length = 0;
  const p2 = await open(s.url, { fake: null, ctx: c });
  await p2.waitForFunction(() => /kayıtlı, yeniden inmez/.test(document.getElementById('mstat').textContent));
  is((await demo(p2)).fail, false);
  is(
    s.log.filter((x) => x.u.startsWith('/model/')),
    [],
    'model downloaded again',
  );
  await c.close();
});
await test('if the server cannot send parts of a file, it is downloaded again', async () => {
  s.log.length = 0;
  kes = 1;
  parca = false;
  const p = await open(s.url, { fake: null }),
    S = await demo(p);
  parca = true;
  is([S.fail, S.v], [false, ['human', 'ai']], S.p);
  const R = istek();
  ok(/^t(?:p){4,12}t$/.test(R.map((x) => (x === 'tümü' ? 't' : 'p')).join('')), 'request order ' + R);
  /* Chrome may repeat a dropped request once by itself, hence 4-12 */ await p.context().close();
});
await test('a damaged part is neither used nor stored', async () => {
  s.log.length = 0;
  boz = 1;
  const p = await open(s.url, { fake: null }),
    S = await demo(p);
  is([S.fail, S.v], [true, ['none', 'none']]);
  ok(/Model indirilemedi/.test(S.p), S.p);
  is(
    await p.evaluate(async (M) => (await (await caches.open(M)).keys()).some((x) => /p03/.test(x.url)), M),
    false,
    'damaged part was stored',
  );
  await p.click('#retry');
  await p.waitForFunction(() => window.__d()?.done && !window.__d().fail, null, { timeout: 240000 });
  is((await state(p)).v, ['human', 'ai']);
  is(s.log.filter((x) => x.u.startsWith('/model/p00')).length, 1, 'intact parts must not download again');
  await p.context().close();
});
await test('without enough memory there is no verdict, and the page says why', async () => {
  const b = await launch('--js-flags=--wasm-max-mem-pages=3000'),
    p = await open(s.url, { fake: null, on: b }),
    S = await demo(p);
  is([S.fail, S.done, S.v], [true, true, ['none', 'none']]);
  ok(/bellek yetmemiş olabilir/.test(S.p), S.p);
  ok(await p.isVisible('#retry'));
  await b.close();
});
await test('multi-core on a sub-path of a server without headers; no request leaves the site', async () => {
  const g = await serve({ base: '/ai-dedektor/', iso: false }),
    R = [],
    p = await open(g.url, {
      fake: null,
      query: '',
      init: () => {
        const W = window.Worker;
        window.Worker = class extends W {
          constructor(...a) {
            super(...a);
            this.addEventListener('message', (e) => {
              if (e.data.type === 'ready') window.__threads = e.data.threads;
            });
          }
        };
        Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 3 });
      },
    });
  p.context().on('request', (q) => R.push(q.url()));
  await p.waitForFunction(() => crossOriginIsolated, null, { timeout: 15000 });
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  const S = await demo(p);
  is([S.fail, S.v, await p.evaluate(() => window.__threads)], [false, ['human', 'ai'], 2]);
  is(
    R.filter((u) => !u.startsWith(g.url)),
    [],
    'request leaving the site',
  );
  await p.context().close();
  g.close();
});
s.close();
await end();
