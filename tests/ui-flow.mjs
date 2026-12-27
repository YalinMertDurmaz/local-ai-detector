// Flow: overlapping jobs, giving up halfway, download and worker errors, browser storage switched off.
import {
  serve,
  build,
  browser,
  open,
  file,
  settled,
  err,
  state,
  test,
  is,
  ok,
  end,
  makePdf,
  ps,
  TX,
  long,
} from './ui-lib.mjs';
const s = await serve(),
  uzun = await makePdf(
    Array.from(
      { length: 60 },
      (_, i) =>
        `<h2>${i + 1}. Bölüm</h2>${ps(
          long(4)
            .split('\n\n')
            .map((t) => t + ' ' + (i + 1)),
        )}`,
    ).join(''),
  ),
  kisa = await makePdf(ps(TX.en));
const go = async (p, t) => {
    await p.fill('#txt', t);
    await p.click('#run');
  },
  done = (p, n) =>
    p.waitForFunction((n) => window.__d()?.done && (!n || window.__d().name === n), n, { timeout: 30000 }),
  wait = (p, ms) => p.waitForTimeout(ms),
  hidden = (p) => p.evaluate(() => document.getElementById('prog').hidden);
const run = (ad, o, f) =>
  test(ad, async () => {
    const p = await open(s.url, o);
    try {
      await f(p);
      is(p.errors, [], 'page errors');
    } finally {
      await p.context().close();
    }
  });

await run('a second file opened while a PDF is read: only the second one stays', {}, async (p) => {
  await file(p, 'uzun.pdf', uzun);
  await p.waitForFunction(() => /^Sayfa \d+/.test(document.getElementById('pt').textContent));
  await file(p, 'kisa.pdf', kisa);
  await done(p, 'kisa.pdf');
  is((await state(p)).n, 2);
  await wait(p, 1500);
  is([(await state(p)).name, await hidden(p), await err(p)], ['kisa.pdf', true, null], 'eski iş araya girdi');
});
await run('text pasted while a PDF is read', {}, async (p) => {
  await file(p, 'uzun.pdf', uzun);
  await p.waitForFunction(() => /^Sayfa \d+/.test(document.getElementById('pt').textContent));
  await go(p, TX.tr.join('\n\n'));
  await done(p);
  for (let i = 0; i < 8; i++) {
    is([await hidden(p), (await state(p)).name], [true, 'Yapıştırılan metin'], 'eski iş araya girdi');
    await wait(p, 200);
  }
});
await run('pasting and checking very long text does not freeze the page', { fake: { ms: 0 } }, async (p) => {
  await p.fill('#txt', 'Önce. Sonra.');
  const ms = await p.evaluate(
    (t) => {
      const x = document.getElementById('txt'),
        d = new DataTransfer(),
        a = performance.now();
      x.focus();
      x.setSelectionRange(6, 6);
      d.setData('text/plain', t);
      x.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
      x.scrollHeight;
      return performance.now() - a;
    },
    '\n\n' + long(1000) + '\n\n',
  );
  ok(ms < 1500, 'yapıştırma ' + Math.round(ms) + ' ms');
  const v = await p.inputValue('#txt');
  ok(v.startsWith('Önce. \n\n') && v.endsWith('\n\nSonra.'), 'imlecin olduğu yere girmeli');
  const t = Date.now();
  await p.click('#run');
  await done(p);
  const S = await state(p);
  ok(S.n >= 1000, 'paragraf ' + S.n);
  console.log('         yapıştırma', Math.round(ms), 'ms, 1000 paragraf', Date.now() - t, 'ms (sahte model)');
});
await run('"New text" during scoring, then another text', { fake: { ms: 40 } }, async (p) => {
  await go(p, long(60));
  await p.waitForFunction(() => window.__d()?.U.some((u) => u.r));
  await p.click('#new');
  is([await p.isVisible('#start'), await p.isVisible('#res'), await hidden(p)], [true, false, true]);
  await go(p, TX.en.join('\n\n'));
  await done(p);
  const S = await state(p);
  is([S.l, S.fail, S.v.includes('wait')], [['en', 'en'], false, false]);
  is(await p.evaluate(() => window.__fake.loads), 1, 'model bir kez açılmalı');
});
await run('a new file dropped during scoring', { fake: { ms: 40 } }, async (p) => {
  await go(p, long(60));
  await p.waitForFunction(() => window.__d()?.U.some((u) => u.r));
  await p.evaluate((t) => {
    const d = new DataTransfer();
    d.items.add(new File([t], 'birakilan.txt', { type: 'text/plain' }));
    d.items.add(new File(['x'], 'ikinci.txt', { type: 'text/plain' }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }));
  }, TX.de[0]);
  await done(p, 'birakilan.txt');
  const S = await state(p);
  is([S.l, S.fail], [['de'], false]);
  ok(/Yalnız birakilan\.txt açıldı/.test(S.warn), S.warn);
});
await run('"New text" while the model downloads, then a new check', { fake: { loadMs: 900 } }, async (p) => {
  await go(p, TX.tr.join('\n\n'));
  await wait(p, 200);
  await p.click('#new');
  await go(p, TX.en.join('\n\n'));
  await done(p);
  const S = await state(p);
  is([S.l, S.fail, S.prog], [['en', 'en'], false, false]);
  is(await p.evaluate(() => window.__fake.loads), 1);
});
await run(
  'clicking a paragraph without a score, the box is updated once the result arrives',
  { fake: { ms: 120 } },
  async (p) => {
    await go(p, long(12));
    await p.waitForSelector('#doc p.wait');
    await p.click('#doc p[data-u="8"]');
    is(await p.innerText('#doc aside h3'), 'Sırada');
    await p.waitForFunction(() => window.__d().U[8].r);
    ok((await p.innerText('#doc aside h3')) !== 'Sırada', 'kutu eski kaldı');
    is(await p.$$eval('#doc aside', (a) => a.length), 1);
    await p.click('#doc p[data-u="8"]');
    is(await p.$$eval('#doc aside', (a) => a.length), 0, 'ikinci tık kapatmalı');
  },
);

// if the model does not run: it says why, gives no new verdicts and no report; a retry finishes the job
const fail = async (p, re, h = /^İnceleme yapılamadı$/) => {
    await done(p);
    const S = await state(p);
    is([S.fail, S.prog, S.v.includes('wait'), S.v.includes('none')], [true, false, false, true]);
    ok(h.test(S.h), S.h);
    ok(re.test(S.p), S.p);
    ok(/hüküm (?:yok|verilmedi)/.test(S.p), S.p);
    is(await p.isDisabled('#save'), true, 'yarım sonuç rapora girmemeli');
    const once = S.v.map((x) => x !== 'none');
    await p.click('#retry');
    await p.waitForFunction(() => window.__d()?.done && !window.__d().fail, null, { timeout: 20000 });
    const N = await state(p);
    is(
      [N.warn, N.v.includes('wait'), N.v.includes('none'), await hidden(p), await p.isDisabled('#save')],
      ['', false, false, true, false],
      'yeniden deneme',
    );
    ok(
      once.every((x, i) => !x || N.v[i] === S.v[i]),
      'bitmiş hüküm değişmemeli',
    );
  },
  yarida = /^İnceleme yarıda kaldı$/;
await run('the model cannot be downloaded: no verdict, a reason and a retry', { fake: { loadFail: 1 } }, async (p) => {
  await go(p, long(6));
  await fail(p, /^Model indirilemedi\./);
});
await run('the model is not used if it computes wrongly on this device', { fake: { badTest: 1 } }, async (p) => {
  await go(p, long(6));
  await fail(p, /beklenen sonucu vermedi, bu yüzden kullanılmadı/);
});
await run(
  'no memory for the model: the reason says so',
  { fake: { loadFail: 1, loadErr: { msg: 'Array buffer allocation failed', mem: true } } },
  async (p) => {
    await go(p, long(6));
    await fail(p, /bellek yetmemiş olabilir/);
  },
);
await test('the server refuses the download (429): the real worker tries a few times and says why', async () => {
  const s2 = await serve({
      hook: (u, q, r) => {
        if (u.startsWith('/model/')) {
          r.writeHead(429);
          r.end();
          return true;
        }
      },
    }),
    p = await open(s2.url, { fake: null });
  await go(p, long(3));
  await done(p);
  const S = await state(p);
  is([S.fail, S.v.every((x) => x === 'none')], [true, true]);
  ok(/Sunucu model dosyasını vermedi/.test(S.p) && /Bir süre sonra yeniden dene/.test(S.p), S.p);
  is(s2.log.filter((x) => x.u.startsWith('/model/')).length, 3);
  await p.context().close();
  s2.close();
});
await run('the worker crashes while scoring', { fake: { crash: 1 } }, async (p) => {
  await go(p, long(6));
  await fail(p, /6 paragraftan 2’si incelendi/, yarida);
});
await run('memory runs out while scoring', { fake: { scoreError: 1 } }, async (p) => {
  await go(p, long(6));
  await fail(p, /bellek yetmemiş olabilir/, yarida);
});
await run(
  'multi-core start fails: the model starts on one core',
  { fake: { initFail: 1 }, init: () => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }) },
  async (p) => {
    await go(p, long(6));
    await done(p);
    is([(await state(p)).fail, await p.evaluate(() => window.__fake.threads)], [false, [7, 1]]);
  },
);
await run(
  'the model cannot start at all',
  { fake: { initFail: 2 }, init: () => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }) },
  async (p) => {
    await go(p, long(6));
    await fail(p, /bu tarayıcıda çalışmadı/);
  },
);
await test('a silent worker is dropped after 90 seconds; time asleep does not count', async () => {
  const b = await open(s.url, { fake: null }),
    c = b.context();
  await b.close();
  const p = await c.newPage();
  await p.clock.install();
  await p.addInitScript((await import('./ui-lib.mjs')).FAKE, { silent: 1 });
  await p.goto(s.url + '?swsiz&lang=tr');
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  await go(p, long(6));
  await p.waitForFunction(() => window.__d()?.U.filter((u) => u.r).length === 2);
  await p.clock.fastForward(3600e3);
  is((await state(p)).done, false, 'uyku çökme sayıldı');
  await p.clock.runFor(95e3);
  await fail(p, /bellek yetmemiş olabilir/, yarida);
  await c.close();
});
await run(
  'the model does not start by itself if the tab crashed last time',
  {
    init: () => {
      try {
        if (!sessionStorage.getItem('denendi')) {
          sessionStorage.setItem('denendi', '1');
          sessionStorage.setItem('aidet:risk', '1');
        }
      } catch {}
    },
  },
  async (p) => {
    ok(/sekme kapandı/.test(await err(p)));
    await go(p, long(6));
    await done(p);
    is(await p.evaluate(() => window.__fake.loads), 0);
    await fail(p, /sekme kapandığı için/);
    is(await p.evaluate(() => sessionStorage.getItem('aidet:risk')), null);
  },
);
await run('reloading the page during a check does not count as a crash', { fake: { ms: 60 } }, async (p) => {
  await go(p, long(20));
  await p.waitForFunction(() => window.__d()?.U.some((u) => u.r));
  is(await p.evaluate(() => sessionStorage.getItem('aidet:risk')), '1');
  await p.reload();
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  is([await err(p), await p.evaluate(() => sessionStorage.getItem('aidet:risk'))], [null, null]);
});
await run(
  'browser storage switched off completely',
  {
    init: () => {
      const no = () => {
        throw new DOMException('kapalı', 'SecurityError');
      };
      for (const k of ['localStorage', 'sessionStorage', 'caches']) Object.defineProperty(window, k, { get: no });
    },
  },
  async (p) => {
    ok(/yaklaşık \d{3} MB/.test(await p.innerText('#mstat')));
    await go(p, long(6));
    await done(p);
    is((await state(p)).fail, false);
    await p.click('nav [data-v=beyan]');
    await p.check('#u-dil');
    await p.fill('#b-tool', 'X');
    ok((await p.innerText('#bout')).includes(' X, '));
    await p.click('nav [data-v=kendi]');
    await p.setInputFiles('#kf', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(long(24)) });
    await p.waitForFunction(() => /24 paragraf/.test(document.getElementById('v-kendi').innerText));
    ok(/yalnız sekme açıkken geçerli/.test(await p.innerText('#v-kendi')));
  },
);
await run(
  'the page does not claim the model is saved if the browser could not store it',
  { fake: { saved: false } },
  async (p) => {
    await go(p, TX.tr[0]);
    await done(p);
    await p.click('#new');
    ok(/saklayamadı/.test(await p.innerText('#mstat')), await p.innerText('#mstat'));
  },
);
await run(
  'broken browser storage does not break the page',
  {
    init: () => {
      localStorage.setItem('aidet:kendi', '{"tr":{"s":"x"},"en":5,"de":{"v":"eski","s":[1,2]}}');
      localStorage.setItem('aidet:beyan', '{"uses":3,"lang":"xx"}');
    },
  },
  async (p) => {
    await p.click('nav [data-v=beyan]');
    ok((await p.innerText('#bout')).length > 50);
    await p.click('nav [data-v=kendi]');
    ok(/Model güncellendiği için/.test(await p.innerText('#v-kendi')));
    await p.click('nav [data-v=analiz]');
    await go(p, TX.tr[0]);
    await done(p);
  },
);
await test('a missing file of the tool: message and retry', async () => {
  let kapat = true;
  const s2 = await serve({
      hook: (u, q, r) => {
        if (kapat && u.endsWith('/model.json')) {
          r.writeHead(503);
          r.end();
          return true;
        }
      },
    }),
    p = await open(s2.url);
  ok(/yüklenemedi/.test(await err(p)));
  await p.fill('#txt', TX.tr[0]);
  await p.click('#run');
  await p.waitForFunction(() => !document.getElementById('err').hidden);
  is(await state(p), null);
  kapat = false;
  await p.click('#err button');
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  is(await err(p), null);
  await go(p, TX.tr[0]);
  await done(p);
  await p.context().close();
  s2.close();
});
await test('PDF reader not downloaded: message and retry', async () => {
  let kapat = true;
  const s2 = await serve({
      hook: (u, q, r) => {
        if (kapat && u.includes('pdf.min.mjs')) {
          r.writeHead(503);
          r.end();
          return true;
        }
      },
    }),
    p = await open(s2.url);
  await file(p, 'kisa.pdf', kisa);
  await settled(p);
  ok(/PDF okuyucu yüklenemedi/.test(await err(p)), await err(p));
  kapat = false;
  await file(p, 'kisa.pdf', kisa);
  await done(p, 'kisa.pdf');
  await p.context().close();
  s2.close();
});
await run('measuring "My writing" and a check do not disturb each other', { fake: { ms: 25 } }, async (p) => {
  await go(p, long(30));
  await p.waitForFunction(() => window.__d()?.U.some((u) => u.r));
  await p.click('nav [data-v=kendi]');
  await p.setInputFiles('#kf', { name: 'eski.txt', mimeType: 'text/plain', buffer: Buffer.from(long(22, 'de')) });
  await p.waitForFunction(() => /22 paragraf/.test(document.getElementById('v-kendi').innerText), null, {
    timeout: 30000,
  });
  await p.click('nav [data-v=analiz]');
  await done(p);
  const S = await state(p);
  is([S.fail, S.n, S.v.includes('wait'), await hidden(p)], [false, 30, false, true]);
});
await run('"New text" does not stop a running "My writing" measurement', { fake: { ms: 40 } }, async (p) => {
  await p.click('nav [data-v=kendi]');
  await p.setInputFiles('#kf', { name: 'eski.txt', mimeType: 'text/plain', buffer: Buffer.from(long(24)) });
  await wait(p, 250);
  await p.click('nav [data-v=analiz]');
  await go(p, TX.en.join('\n\n'));
  await wait(p, 100);
  await p.click('#new');
  await go(p, TX.en.join('\n\n'));
  await done(p);
  await p.click('nav [data-v=kendi]');
  ok(/Eklediğin 24 paragraf/.test(await p.innerText('#v-kendi')), await p.innerText('#v-kendi'));
});
await run(
  '"Marked only" does not hide the reasons and is switched off for a new document',
  { fake: { kind: 't=>/ 3\\. örnek/.test(t)?"ai":"human"' } },
  async (p) => {
    await go(p, long(6));
    await done(p);
    await p.click('#only');
    is(await p.$$eval('#doc>p', (a) => a.filter((x) => x.offsetParent).length), 1);
    await p.click('#next');
    ok(/yanlışlıkla böyle işaretlendi/.test(await p.innerText('#doc aside')), 'hata payı gizli');
    await p.click('#new');
    await go(p, long(6));
    await done(p);
    is(
      [
        await p.getAttribute('#only', 'aria-pressed'),
        await p.$$eval('#doc>p', (a) => a.filter((x) => x.offsetParent).length),
      ],
      ['false', 6],
    );
  },
);
await run('without marks, "Next mark" and "Marked only" are disabled', { fake: { kind: 't=>"human"' } }, async (p) => {
  await go(p, long(6));
  await done(p);
  is([await p.isDisabled('#next'), await p.isDisabled('#only'), await p.isDisabled('#save')], [true, true, false]);
  const S = await state(p);
  is(S.h, 'Bu metinde AI izi bulunmadı');
  ok(/AI kullanılmadığını kanıtlamaz/.test(S.p));
});
await test('says what to do if opened with a double click or if scripts do not run', async () => {
  const c = await (await browser()).newContext(),
    p = await c.newPage();
  await p.goto('file://' + build() + '/index.html');
  is(await p.isVisible('#boot'), false, 'hemen çıkmamalı');
  await p.waitForTimeout(6500);
  ok(await p.isVisible('#boot'));
  await c.close();
  const n = await open(s.url);
  is(await n.$$eval('#boot', (a) => a.length), 0);
  await n.context().close();
});
s.close();
await end();
