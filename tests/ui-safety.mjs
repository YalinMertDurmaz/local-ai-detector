// Safety: file names and text may be hostile; no code gets into the page or the report. The text never leaves the browser.
import { serve, browser, open, file, settled, state, test, is, ok, end, TX, long, FAKE } from './ui-lib.mjs';
import fs from 'fs';
const AD = '"><img src=x onerror=window.__x=1><b>&amp;.txt',
  KOD =
    '<script>window.__x=1</script><img src=x onerror="window.__x=1"><svg onload=window.__x=1> javascript:alert(1) &lt;b&gt; ',
  BAS = '<img src=x onerror=window.__x=1> Baslik';
const s = await serve(),
  say = (p) =>
    p.evaluate(() => [
      window.__x ?? null,
      [...document.querySelectorAll('#res img,#res script,#res svg,#res b,#res iframe')].filter(
        (x) => !x.closest('.halka,.sech'),
      ).length,
    ]);
await test('hostile file names and text stay plain text on the page', async () => {
  const p = await open(s.url, { fake: { kind: 't=>"ai"' } });
  await file(p, AD, `${BAS}\n\n${KOD}${TX.tr[0]}\n\n${TX.tr[1]} ${KOD}`);
  await settled(p);
  await p.waitForTimeout(300);
  is(await say(p), [null, 0]);
  ok((await p.innerText('#fn')).startsWith(AD), await p.innerText('#fn'));
  const t = await p.innerText('#doc');
  ok(t.includes(KOD.trim().slice(0, 40)) && t.includes(BAS), t.slice(0, 200));
  await p.click('#next');
  is(await say(p), [null, 0]);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
  is(d.suggestedFilename(), 'ai-dedektor-raporu.html');
  const h = fs.readFileSync(await d.path(), 'utf8');
  fs.writeFileSync('/tmp/ui-safety-rapor.html', h);
  ok(!/<(?:script|img|svg|iframe)/i.test(h), 'raporda etiket');
  ok(/Content-Security-Policy" content="default-src 'none'/.test(h));
  ok(/Bu rapor kanıt değildir/.test(h));
  const r = await p.context().newPage();
  await r.goto('file:///tmp/ui-safety-rapor.html');
  await r.waitForTimeout(200);
  is(
    await r.evaluate(() => [
      window.__x ?? null,
      document.querySelectorAll('img,script,svg,iframe').length,
      document.querySelector('p').innerText.startsWith('"><img'),
    ]),
    [null, 0, true],
  );
  fs.rmSync('/tmp/ui-safety-rapor.html');
  await p.context().close();
});
await test('file names stay plain text in error messages and in the "My writing" list', async () => {
  const p = await open(s.url);
  await p.click('nav [data-v=kendi]');
  await p.setInputFiles('#kf', { name: AD, mimeType: 'text/plain', buffer: Buffer.from('kısa') });
  await p.waitForFunction(() => /bulunamadı/.test(document.getElementById('v-kendi').innerText));
  is(await p.evaluate(() => [window.__x ?? null, document.querySelectorAll('#v-kendi img,#v-kendi b').length]), [
    null,
    0,
  ]);
  ok((await p.innerText('#v-kendi')).includes(AD));
  await p.context().close();
});
await test('all requests during a check: only files of the page itself', async () => {
  const c = await (await browser()).newContext(),
    R = [];
  c.on('request', (r) => R.push({ m: r.method(), u: r.url(), b: r.postData(), ref: r.headers().referer || '' }));
  await c.route(/\/model\//, (r) => r.abort());
  const p = await c.newPage();
  await p.goto(s.url + '?swsiz&lang=tr');
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  const t = TX.tr[0].replace('göl', 'zürafagöl') + '\n\n' + TX.en[0];
  await p.fill('#txt', t);
  await p.click('#run');
  await settled(p, 60000);
  const S = await state(p);
  is([S.fail, S.n], [true, 2]);
  ok(/indirilemedi/.test(S.p), S.p);
  const dis = [...new Set(R.filter((x) => !x.u.startsWith(s.url)).map((x) => x.u))];
  console.log(
    '         kendi sunucusu:',
    [...new Set(R.filter((x) => x.u.startsWith(s.url)).map((x) => x.u.slice(s.url.length) || '(sayfa)'))].join(', '),
  );
  is(dis, [], 'request leaving the site');
  ok(
    R.some((x) => /\/model\/tok\.bin\?[0-9a-f]{8}$/.test(x.u)),
    'model isteği görülmedi',
  );
  is(
    R.filter((x) => x.m !== 'GET' || x.b),
    [],
    'gövdeli istek',
  );
  ok(!R.some((x) => /zürafa|z%C3%BCrafa|household/i.test(x.u)), 'metin adreste');
  await p.click('nav [data-v=beyan]');
  await p.fill('#b-tool', 'zürafa');
  await p.click('nav [data-v=alarm]');
  await p.fill('#a-title', 'zürafa');
  const n = R.length;
  await p.waitForTimeout(300);
  is(R.length, n, 'form isteği');
  is(await p.evaluate(() => JSON.stringify({ ...localStorage }).includes('household')), false, 'metin kayıtta');
  await c.close();
});
await test('the security policy blocks sending data elsewhere', async () => {
  const p = await open(s.url);
  const r = await p.evaluate(async () => {
    const V = [];
    document.addEventListener('securitypolicyviolation', (e) => V.push(e.violatedDirective));
    const o = [];
    for (const f of [
      () => fetch('https://example.com/?metin=1', { mode: 'no-cors' }),
      () =>
        new Promise((ok, no) => {
          const i = new Image();
          i.onload = ok;
          i.onerror = () => no(1);
          i.src = 'https://example.com/a.png?metin=1';
        }),
    ])
      try {
        await f();
        o.push('geçti');
      } catch {
        o.push('engellendi');
      }
    o.push(navigator.sendBeacon('https://example.com/', 'x'));
    await new Promise((r) => setTimeout(r, 100));
    return [o.slice(0, 2), V];
  });
  is(r[0], ['engellendi', 'engellendi']);
  ok(r[1].includes('connect-src') && r[1].includes('img-src'), r[1]);
  await p.context().close();
});
await test('the stored personal setting contains numbers only', async () => {
  const p = await open(s.url);
  await p.click('nav [data-v=kendi]');
  await p.setInputFiles('#kf', { name: 'eski.txt', mimeType: 'text/plain', buffer: Buffer.from(long(21)) });
  await p.waitForFunction(() => /21 paragraf/.test(document.getElementById('v-kendi').innerText));
  const k = await p.evaluate(() => JSON.parse(localStorage.getItem('aidet:kendi')));
  is(Object.keys(k), ['tr']);
  is(Object.keys(k.tr).sort(), ['s', 'v']);
  ok(k.tr.s.length === 21 && k.tr.s.every(Number.isFinite));
  await p.context().close();
});
s.close();
await end();
