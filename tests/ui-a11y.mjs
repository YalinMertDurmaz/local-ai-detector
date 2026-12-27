// Accessibility and layout: keyboard only, focus, screen reader information, contrast (light and dark), 320-1440 pixels, long words.
import { serve, open, file, settled, err, state, test, is, ok, end, TX, long } from './ui-lib.mjs';
const s = await serve(),
  K = 't=>/ [258]\\. örnek/.test(t)?"ai":/ [36]\\. örnek/.test(t)?"mid":"human"',
  odak = (p) =>
    p.evaluate(() => {
      const e = document.activeElement;
      return e.id || e.className || e.tagName;
    }),
  tus = async (p, ...k) => {
    for (const x of k) await p.keyboard.press(x);
  };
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

await run('from start to finish with the keyboard only', { fake: { kind: K } }, async (p) => {
  const git = async (id, en = 40) => {
    for (let i = 0; i < en; i++) {
      await p.keyboard.press('Tab');
      if ((await odak(p)) === id) return i + 1;
    }
    throw new Error(id + ' öğesine Tab ile ulaşılamadı');
  };
  await git('txt');
  await p.keyboard.insertText(long(9));
  await git('run', 2);
  await tus(p, 'Enter');
  await settled(p);
  is(await odak(p), 'sum', 'analizden sonra odak');
  await p.keyboard.press('Tab');
  is(await p.evaluate(() => document.activeElement.parentElement.id), 'map');
  await tus(p, 'ArrowRight', 'ArrowRight');
  is(await p.evaluate(() => [...document.querySelectorAll('#map button')].indexOf(document.activeElement)), 2);
  is(await p.$$eval('#map button', (a) => a.filter((x) => x.tabIndex === 0).length), 1, 'haritada tek durak');
  await tus(p, 'End', 'ArrowRight', 'Home', 'ArrowLeft');
  is(await p.evaluate(() => [...document.querySelectorAll('#map button')].indexOf(document.activeElement)), 0);
  await tus(p, 'ArrowRight', 'Enter');
  is(await p.evaluate(() => document.activeElement.tagName), 'ASIDE');
  ok(/^AI’ye benziyor/.test(await p.evaluate(() => document.activeElement.innerText)));
  await tus(p, 'Escape');
  is([await odak(p), await p.$$eval('aside', (a) => a.length)], ['tag', 0]);
  is(await p.evaluate(() => document.activeElement.getAttribute('aria-expanded')), 'false');
  await tus(p, 'Space');
  is(
    await p.evaluate(() => [
      document.activeElement.className,
      document.activeElement.getAttribute('aria-expanded'),
      document.querySelectorAll('aside').length,
    ]),
    ['tag', 'true', 1],
  );
  await p.focus('#sum');
  await git('next', 4);
  await tus(p, 'Enter');
  is(await odak(p), 'next');
  ok(
    /paragraf: AI’ye benz(?:iyor|eyen bölümde)\. Gerekçe paragrafın altında açıldı\.$/.test(
      await p.textContent('#say'),
    ),
    await p.textContent('#say'),
  );
  await git('only', 2);
  await tus(p, 'Enter');
  is(await p.getAttribute('#only', 'aria-pressed'), 'true');
  await git('new', 3);
  await tus(p, 'Enter');
  ok(/lead/.test(await odak(p)), '“Yeni metin” sonrası odak ' + (await odak(p)));
});
await run('focus is not lost while the tool works', { fake: { kind: K, crash: 1 } }, async (p) => {
  await p.fill('#txt', long(6));
  await p.click('#run');
  await settled(p);
  await p.focus('#retry');
  await tus(p, 'Enter');
  is(await odak(p), 'sum');
  await p.waitForFunction(() => window.__d()?.done && !window.__d().fail);
  await p.click('nav [data-v=kendi]');
  await p.setInputFiles('#kf', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(long(21)) });
  await p.waitForSelector('text=Bu ayarı sil');
  ok(/21 paragraf eklendi\./.test(await p.textContent('#say')));
  await p.focus('text=Bu ayarı sil');
  await tus(p, 'Enter');
  is(await odak(p), 'H2');
});
await run('progress and messages are announced to screen readers', { fake: { ms: 60, kind: K } }, async (p) => {
  await p.evaluate(() => {
    window.__s = [];
    new MutationObserver(() => window.__s.push(document.getElementById('say').textContent)).observe(
      document.getElementById('say'),
      { childList: true },
    );
  });
  await p.fill('#txt', long(12));
  await p.click('#run');
  await p.waitForFunction(() => window.__d()?.U.filter((u) => u.r).length > 3);
  const b = await p.evaluate(() => {
    const e = document.getElementById('pbar');
    return [
      e.getAttribute('role'),
      +e.getAttribute('aria-valuenow'),
      document.getElementById(e.getAttribute('aria-labelledby')).textContent,
    ];
  });
  ok(b[0] === 'progressbar' && b[1] > 0 && b[1] < 100 && /\d+ \/ 12 paragraf/.test(b[2]), JSON.stringify(b));
  await settled(p);
  const S = await p.evaluate(() => window.__s);
  ok(
    S.includes('12 paragraf inceleniyor') &&
      S.includes('Yarısı incelendi') &&
      /AI kullanılmış görünüyor$/.test(S.at(-1)),
    S.join('|'),
  );
  ok(S.length < 6, 'çok sık konuşuyor: ' + S.length);
  is(await p.getAttribute('#err', 'role'), 'alert');
});
await run('the result is never told by colour alone', { fake: { kind: K } }, async (p) => {
  await p.fill('#txt', long(9));
  await p.click('#run');
  await settled(p);
  const E = await p.$$eval('#doc p.ai,#doc p.unsure', (a) =>
    a.map((x) => [x.className, x.querySelector('.tag')?.textContent]),
  );
  ok(
    E.length >= 3 &&
      E.every(
        ([c, t]) => t === (/^ai/.test(c) ? 'AI’ye benziyor' : /sec/.test(c) ? 'AI’ye benzeyen bölümde' : 'Kararsız'),
      ),
    JSON.stringify(E),
  );
  is(await p.$$eval('#doc p.human:not(.sec) .tag:not([hidden])', (a) => a.length), 0);
  ok(
    await p.$$eval('#map button', (a) =>
      a.every((b) =>
        /^\d+\. paragraf: (?:AI’ye benziyor|AI’ye benzeyen bölümde|Kararsız|İnsana benziyor|Hüküm yok)$/.test(
          b.getAttribute('aria-label'),
        ),
      ),
    ),
  );
  const h = await p.evaluate(() =>
    ['ai', 'human'].map((c) => getComputedStyle(document.querySelector('#map .' + c)).getPropertyValue('--y')),
  );
  ok(h[0] !== h[1]);
});

// contrast: at least 4.5 for all text on its own background, 3 for large text
const KARSIT = () => {
  const P = (c) => {
      const m = c.match(/[\d.]+/g).map(Number);
      return [m[0], m[1], m[2], m[3] ?? 1];
    },
    L = ([r, g, b]) => {
      const f = (x) => {
        x /= 255;
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    },
    over = (a, b) =>
      a
        .slice(0, 3)
        .map((x, i) => x * a[3] + b[i] * (1 - a[3]))
        .concat(1);
  const out = [];
  const W = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = W.nextNode())) {
    if (!n.textContent.trim()) continue;
    const e = n.parentElement;
    if (!e.offsetParent || e.closest('.vh,noscript,[hidden]') || e.closest('button:disabled')) continue;
    const st = getComputedStyle(e);
    let bg = [0, 0, 0, 0],
      op = 1;
    for (let x = e; x; x = x.parentElement) {
      const c = P(getComputedStyle(x).backgroundColor);
      op *= +getComputedStyle(x).opacity;
      if (bg[3] < 1) bg = bg[3] ? over(bg, c[3] === 1 ? c : over(c, [255, 255, 255])) : c;
    }
    if (bg[3] < 1) bg = [255, 255, 255, 1];
    const fg = over([...P(st.color).slice(0, 3), P(st.color)[3] * op], bg),
      a = L(fg),
      b = L(bg),
      r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      px = parseFloat(st.fontSize),
      big = px >= 24 || (px >= 18.66 && +st.fontWeight >= 700);
    if (r < (big ? 3 : 4.5))
      out.push(`${n.textContent.trim().slice(0, 30)} ${r.toFixed(2)} ${st.color} / ${bg.slice(0, 3)}`);
  }
  return [...new Set(out)];
};
const TASMA = () => {
  const W = document.documentElement.clientWidth,
    o = [];
  if (document.documentElement.scrollWidth > W) o.push('sayfa ' + document.documentElement.scrollWidth);
  for (const e of document.querySelectorAll('body *')) {
    if (!e.offsetParent || e.closest('.vh,.scroll,#bar')) continue;
    const r = e.getBoundingClientRect();
    if (r.width && (r.right > W + 1 || r.left < -13))
      o.push(`${e.tagName}#${e.id}.${e.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
    if (
      e.scrollWidth > e.clientWidth + 1 &&
      getComputedStyle(e).overflowX !== 'visible' &&
      !/^(?:TEXTAREA|INPUT|SELECT)$/.test(e.tagName)
    )
      o.push(`kesik ${e.tagName}#${e.id} ${e.scrollWidth}>${e.clientWidth}`);
  }
  return o.slice(0, 6);
};
await run('the text stays readable during the check', { fake: { ms: 60 } }, async (p) => {
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.fill('#txt', long(9));
    await p.click('#run');
    await p.waitForSelector('#doc p.wait');
    is(await p.evaluate(KARSIT), [], scheme);
    await p.click('#new');
  }
});
const UZUN = 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft'.repeat(3),
  KUCUK = () =>
    [...document.querySelectorAll('button,input:not([type=file]),select,textarea')]
      .filter((e) => e.offsetParent && !e.closest('#map'))
      .map((e) => [
        e.id || e.textContent,
        Math.round(e.getBoundingClientRect().height),
        Math.round(e.getBoundingClientRect().width),
      ])
      .filter((x) => x[1] < 20 || x[2] < 20);
for (const scheme of ['light', 'dark'])
  for (const w of [320, 360, 768, 1440])
    await run(
      `${w} pixels, ${scheme}: overflow, contrast, button size`,
      { w, scheme, fake: { kind: K } },
      async (p) => {
        const bak = async (ad) => {
          is(await p.evaluate(TASMA), [], ad + ' taşma');
          is(await p.evaluate(KARSIT), [], ad + ' karşıtlık');
          is(await p.evaluate(KUCUK), [], ad + ' küçük düğme');
        };
        await bak('başlangıç');
        await p.click('#run');
        await bak('hata');
        await file(
          p,
          UZUN + '.txt',
          `${UZUN}\n\n${long(9)}\n\n${UZUN} ${TX.de[0]}\n\n${TX.fr[0]}\n\nKısa bir satır, tek başına.`,
        );
        await settled(p);
        await p.waitForTimeout(100);
        await bak('sonuç');
        await p.click('#next');
        await p.waitForTimeout(500);
        await bak('gerekçe');
        const o = await p.evaluate(() => {
          const u = document.querySelector('aside').previousElementSibling.getBoundingClientRect(),
            b = document.getElementById('bar').getBoundingClientRect();
          return [u.top >= b.bottom - 1, u.top < innerHeight];
        });
        is(o, [true, true], 'paragraf çubuğun altında kalmamalı');
        await p.click('nav [data-v=kendi]');
        await p.setInputFiles('#kf', [
          { name: UZUN + '.txt', mimeType: 'text/plain', buffer: Buffer.from('x') },
          { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(long(21)) },
        ]);
        await p.waitForFunction(() => /Eklediğin 21/.test(document.getElementById('v-kendi').innerText));
        await bak('kendi');
        await p.click('nav [data-v=beyan]');
        await p.fill('#b-tool', UZUN);
        await bak('beyan');
        await p.click('nav [data-v=alarm]');
        await p.fill('#a-title', UZUN);
        await bak('alarm');
        await p.click('nav [data-v=olcum]');
        await bak('ölçümler');
      },
    );
s.close();
await end();
