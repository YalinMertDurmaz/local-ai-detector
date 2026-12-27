// Service worker: on servers that do not let you set headers, such as GitHub Pages, the page reloads once, typed text is kept, and the page works even without the worker.
import { serve, browser, FAKE, state, test, is, ok, end, ROOT, TX } from './ui-lib.mjs';
import fs from 'fs';
const page = async (url, { init, once } = {}) => {
  const c = await (await browser()).newContext(),
    p = await c.newPage();
  p.n = 0;
  p.errors = [];
  p.on('framenavigated', () => p.n++);
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.addInitScript(FAKE, {});
  if (init) await p.addInitScript(init);
  await p.goto(url);
  if (once) await once(p);
  return p;
};
const iso = (p) => p.evaluate(() => crossOriginIsolated),
  ready = (p) => p.waitForFunction(() => document.querySelector('#v-olcum h2')),
  dur = (p, ms) => p.waitForTimeout(ms);
const calis = async (p) => {
  await p.fill('#txt', TX.tr.join('\n\n'));
  await p.click('#run');
  await p.waitForFunction(() => window.__d()?.done);
  is([(await state(p)).n, (await state(p)).fail], [2, false]);
};
for (const base of ['/', '/ai-dedektor/'])
  await test('one reload, then multi-core is on: ' + base, async () => {
    const s = await serve({ base, iso: false }),
      p = await page(s.url);
    await p.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 });
    await ready(p);
    await dur(p, 1500);
    is([p.n, await iso(p), p.errors], [2, true, []]);
    await calis(p);
    is(p.n, 2, 'analiz sırasında yenilendi');
    await p.reload();
    await ready(p);
    await dur(p, 800);
    is([p.n, await iso(p)], [3, true], 'elle yenileme');
    await p.context().close();
    s.close();
  });
const gec = (ms, ek = {}) =>
  serve({
    base: '/ai-dedektor/',
    iso: false,
    hook: (u, q, r) => {
      if (u.endsWith('/sw.js')) {
        setTimeout(() => {
          r.writeHead(ek.kod || 200, { 'content-type': 'text/javascript' });
          r.end(ek.kod ? '' : ek.metin || fs.readFileSync(ROOT + '/app/sw.js'));
        }, ms);
        return true;
      }
    },
  });
await test('typed text survives the reload', async () => {
  const s = await gec(900),
    p = await page(s.url);
  await ready(p);
  await p.click('#txt');
  await p.keyboard.type('Bu metin silinmemeli.');
  await dur(p, 2200);
  is([p.n, await p.inputValue('#txt')], [1, 'Bu metin silinmemeli.']);
  await calis(p);
  await p.context().close();
  s.close();
});
await test('no reload if a file is chosen before the service worker is ready', async () => {
  const s = await gec(900),
    p = await page(s.url);
  await ready(p);
  await p.setInputFiles('#file', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(TX.tr[0]) });
  await p.waitForFunction(() => window.__d()?.done);
  await dur(p, 1800);
  is([p.n, (await state(p))?.name], [1, 'a.txt']);
  await p.context().close();
  s.close();
});
await test('service worker file missing', async () => {
  const s = await gec(0, { kod: 404 }),
    p = await page(s.url);
  await ready(p);
  await dur(p, 1200);
  is([p.n, await iso(p), p.errors], [1, false, []]);
  await calis(p);
  await p.context().close();
  s.close();
});
await test('browser without service workers', async () => {
  const s = await serve({ iso: false }),
    p = await page(s.url, {
      init: () => {
        delete Navigator.prototype.serviceWorker;
      },
    });
  await ready(p);
  await dur(p, 800);
  is([p.n, p.errors], [1, []]);
  await calis(p);
  await p.context().close();
  s.close();
});
await test('no reload loop if the headers still do not arrive', async () => {
  const s = await gec(0, {
      metin:
        "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))",
    }),
    p = await page(s.url);
  await dur(p, 3000);
  is([p.n, await iso(p)], [2, false]);
  await ready(p);
  await calis(p);
  await p.context().close();
  s.close();
});
await test('no reload if session storage is off', async () => {
  const s = await serve({ iso: false }),
    p = await page(s.url, {
      init: () =>
        Object.defineProperty(window, 'sessionStorage', {
          get() {
            throw new DOMException('kapalı', 'SecurityError');
          },
        }),
    });
  await ready(p);
  await dur(p, 1500);
  is(p.n, 1);
  await calis(p);
  await p.context().close();
  s.close();
});
await test('works after a forced reload without cache', async () => {
  const s = await serve({ base: '/ai-dedektor/', iso: false }),
    p = await page(s.url);
  await p.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 });
  await ready(p);
  await dur(p, 10500);
  const k = await p.context().newCDPSession(p),
    n = p.n;
  await k.send('Page.reload', { ignoreCache: true });
  await dur(p, 2500);
  is([p.n - n, await iso(p)], [2, true]);
  await p.context().close();
  s.close();
});
await test('does not touch another site on the same host', async () => {
  const s = await serve({
      iso: false,
      hook: (u, q, r) => {
        if (u.startsWith('/baska/')) {
          r.writeHead(200, { 'content-type': 'text/html' });
          r.end('<title>b</title>');
          return true;
        }
      },
    }),
    p = await page(s.url);
  await p.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 });
  const h = (u) =>
    p.evaluate(async (u) => {
      const r = await fetch(u);
      return [r.headers.get('content-security-policy'), r.headers.get('cross-origin-embedder-policy')];
    }, u);
  is(await h('/baska/'), [null, null]);
  ok((await h('/app.js'))[0]);
  await p.context().close();
  s.close();
});
await test('same security policy in the page and in the service worker', () => {
  const a = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(
      fs.readFileSync(ROOT + '/app/index.html', 'utf8'),
    )[1],
    b = /const CSP\s*=\s*"([^"]+)"/.exec(fs.readFileSync(ROOT + '/app/sw.js', 'utf8'))[1];
  is(a, b);
  ok(/connect-src 'self';/.test(a), 'dışarıya bağlantı açık');
});
await end();
