// Languages: opens in English, remembers the choice, can switch during and after a check, and never leaves text of another language on screen.
import {
  serve,
  open,
  browser,
  file,
  settled,
  state,
  err,
  test,
  is,
  ok,
  end,
  makePdf,
  ps,
  TX,
  long,
  FAKE,
} from './ui-lib.mjs';
import fs from 'fs';
const s = await serve(),
  Q = '?swsiz',
  kur = (p, d) => p.selectOption('#dil', d),
  gor = (p) =>
    p.evaluate(
      () =>
        document.body.innerText +
        ' ' +
        [...document.querySelectorAll('[aria-label],[placeholder],[title]')]
          .map((e) => [e.getAttribute('aria-label'), e.placeholder, e.title].join(' '))
          .join(' ') +
        ' ' +
        document.title,
    );
// On the English and German screens, Turkish letters may only appear in the language name and in sample names
const TRH = /[ğşıİŞĞ]/,
  temizle = (t) => t.replace(/Türkçe|Türkiye|Türkei/g, 'X'),
  EK = /\b(?:paragraf|kelime|yazı|metin|bölüm|dosya|sayfa)\b/i,
  IN = /\b(?:the|paragraph|marked|written|human|check|your)\b/i,
  AL = /\b(?:der|die|und|Absatz|markiert|Mensch|Ihre?)\b/;
const bak = (d, t, ad) => {
  t = temizle(t);
  if (d !== 'tr') {
    const m = TRH.exec(t) || EK.exec(t);
    ok(!m, `${ad}: ${d} ekranda Türkçe: ${m && t.slice(Math.max(0, m.index - 60), m.index + 60)}`);
  }
  if (d !== 'en') {
    const m = IN.exec(t);
    ok(!m, `${ad}: ${d} ekranda İngilizce: ${m && t.slice(Math.max(0, m.index - 60), m.index + 60)}`);
  }
  if (d !== 'de') {
    const m = AL.exec(t);
    ok(!m, `${ad}: ${d} ekranda Almanca: ${m && t.slice(Math.max(0, m.index - 60), m.index + 60)}`);
  }
  t = t.replace(/[ \t]+/g, ' ').replace(/ ?\n+ ?/g, '\n');
  for (const r of [/undefined|NaN|\bnull\b|\[object/, /\w [.,;:?](?:\s|$)/]) {
    const m = r.exec(t);
    ok(!m, `${ad} ${d} ${r}: ${m && t.slice(Math.max(0, m.index - 50), m.index + 50)}`);
  }
};

await test('all three languages have the same keys', async () => {
  const { DILLER } = await import('../app/dil.js'),
    k = (o) => Object.keys(o).sort().join();
  const E = DILLER.en;
  for (const d of ['tr', 'de']) {
    const x = { ...DILLER[d] };
    delete x.LA;
    is(k(x), k(E), d);
    for (const g in E) {
      is(typeof x[g], typeof E[g], d + '.' + g);
      if (E[g] && typeof E[g] === 'object' && !Array.isArray(E[g])) is(k(x[g]), k(E[g]), d + '.' + g);
      if (Array.isArray(E[g])) is(x[g].length, E[g].length, d + '.' + g);
    }
  }
});
await test('opens in English, ?lang and the selector switch it, the choice survives a reload', async () => {
  const p = await open(s.url, { query: Q });
  is(
    [await p.title(), await p.getAttribute('html', 'lang'), await p.innerText('h2.lead')],
    ['Local AI Detector', 'en', 'How much of this text is AI?'],
  );
  await kur(p, 'de');
  is([await p.title(), await p.getAttribute('html', 'lang')], ['KI-Detektor', 'de']);
  await p.reload();
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  is([await p.getAttribute('html', 'lang'), await p.inputValue('#dil')], ['de', 'de']);
  await p.goto(s.url + '?swsiz&lang=tr');
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  is([await p.title(), await p.inputValue('#dil')], ['AI dedektörü', 'tr']);
  await p.goto(s.url + '?swsiz&lang=xx');
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  is(await p.getAttribute('html', 'lang'), 'en');
  is(p.errors, []);
  await p.context().close();
});
await test('the language switches even if the browser cannot store anything', async () => {
  const p = await open(s.url, {
    query: Q,
    init: () =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('x', 'SecurityError');
        },
      }),
  });
  await kur(p, 'tr');
  is(await p.innerText('#run'), 'Metni incele');
  is(p.errors, []);
  await p.context().close();
});
const pdf = await makePdf(
    `<h2>1. Giriş</h2>${ps(long(9).split('\n\n'))}<h2>References</h2><p>Smith, J. (2010). A title of the paper. Journal of Things, 12(3), 45-67.</p><p>Yilmaz, A. (2012). Another title of a paper. Journal of Lakes, 2(1), 5-17.</p>`,
  ),
  kind =
    't=>{const n=+/(\\d+)\\. örnek/.exec(t)?.[1];return n>=2&&n<=5?"ai":n===7?"mid":n===8?"part":n===9?"karma":"human"}';
await test('result, reasons and report in every language; switching does not change verdicts', async () => {
  const p = await open(s.url, { query: Q, fake: { kind } });
  await file(p, 'a.pdf', pdf);
  await settled(p);
  const v = (await state(p)).v;
  ok(v.includes('ai') && v.includes('unsure') && v.includes('part'), v.join());
  for (const d of ['en', 'de', 'tr', 'en']) {
    await kur(p, d);
    is((await state(p)).v, v, 'hüküm değişti');
    const N = v.length;
    for (let i = 0; i < N; i++) {
      await p.click(`#map button:nth-child(${i + 1})`);
      const t = await p.evaluate(() => {
        const D = document.getElementById('doc').cloneNode(true);
        D.querySelectorAll('p[data-u]>span,h3:not(aside h3)').forEach((x) => x.remove());
        return (
          document.getElementById('sum').innerText +
          '\n' +
          document
            .getElementById('map')
            .innerHTML.replace(/<[^>]*?(?:aria-label="([^"]*)")?[^>]*>/g, ' $1 ')
            .replace(/\s+/g, ' ') +
          '\n' +
          D.innerText +
          '\n' +
          document.getElementById('fn').innerText +
          '\n' +
          document.getElementById('bar').innerText
        );
      });
      bak(d, t.replace(/“[^”]*”|„[^“]*“/g, 'x').replace('a.pdf', 'x'), 'paragraf ' + (i + 1));
    }
    const [x] = await Promise.all([p.waitForEvent('download'), p.click('#save')]),
      h = fs.readFileSync(await x.path(), 'utf8');
    ok(h.includes(`<html lang="${d}">`));
    is(
      x.suggestedFilename(),
      { en: 'ai-detector-report.html', tr: 'ai-dedektor-raporu.html', de: 'ki-detektor-bericht.html' }[d],
    );
    const r = h
      .replace(/<style>.*?<\/style>/s, '')
      .replace(/<span>.*?<\/span>|<h3>.*?<\/h3>/gs, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/ +/g, ' ')
      .replace(/ ([.,;:])/g, '$1');
    bak(d, r.replace('a.pdf', 'x'), 'rapor');
  }
  is(p.errors, []);
  await p.context().close();
});
await test('a check goes on when the language is switched halfway', async () => {
  const p = await open(s.url, { query: Q, fake: { kind: "t=>'human'", ms: 60 } });
  await p.fill('#txt', long(14));
  await p.click('#run');
  await p.waitForFunction(() => window.__d()?.U.filter((u) => u.r).length >= 3);
  await kur(p, 'de');
  await p.waitForFunction(() => /Absätzen/.test(document.getElementById('pt').textContent));
  await kur(p, 'tr');
  await settled(p);
  const S = await state(p);
  is([S.n, S.fail, S.h, S.name], [14, false, 'Bu metinde AI izi bulunmadı', 'Yapıştırılan metin']);
  is(await p.$$eval('#doc p[data-u]', (a) => a.filter((x) => !x.classList.contains('human')).length), 0);
  is(p.errors, []);
  await p.context().close();
});
await test('all tabs and error messages in every language', async () => {
  const p = await open(s.url, { query: Q });
  for (const d of ['en', 'de', 'tr']) {
    await kur(p, d);
    for (const v of ['analiz', 'kendi', 'beyan', 'alarm', 'olcum']) {
      await p.click(`nav [data-v=${v}]`);
      if (v === 'alarm') await p.selectOption('#a-lang', d);
      if (v === 'beyan') await p.selectOption('#b-lang', d);
      bak(d, (await gor(p)).replace(/English|Deutsch|Ayşe Yılmaz|taz\b/g, 'X').replace(/sloptotal\/[\w-]+/g, 'X'), v);
    }
    await p.click('nav [data-v=analiz]');
    await p.click('#run');
    bak(d, await err(p), 'boş');
    await p.fill('#txt', 'Kısa bir metin.');
    await p.click('#run');
    await p.waitForFunction(() => !document.getElementById('err').hidden);
    bak(d, await err(p), 'kısa');
    await p.fill('#txt', TX.fr[0]);
    await p.click('#run');
    await p.waitForFunction(() => !document.getElementById('err').hidden);
    bak(d, await err(p), 'dil');
    for (const ad of ['a.doc', 'a.tex', 'a.xyz', 'bos.pdf']) {
      await file(p, ad, ad === 'bos.pdf' ? '%PDF-1.4 bozuk' : 'x');
      await p.waitForFunction(() => !document.getElementById('err').hidden, null, { timeout: 20000 });
      bak(d, (await err(p)).replace(/Word|\.docx?/g, 'X'), ad);
    }
    await p.fill('#txt', '');
  }
  is(p.errors, []);
  await p.context().close();
});
await test('the example opens in every language and says which paragraph is human and which is AI-written', async () => {
  const p = await open(s.url, { query: Q, fake: { kind: "t=>'human'" } });
  for (const [d, a] of [
    ['en', /Darwin \(1859\), paragraph 2 is AI-written/],
    ['de', /Einstein \(1905\), Absatz 2 von einer KI/],
    ['tr', /Çelik ve ark\. \(2020\), CC BY 4\.0\. 2\. paragraf AI yazımı/],
  ]) {
    await kur(p, d);
    await p.click('#demo');
    await settled(p);
    const S = await state(p);
    is([S.n, S.l[0]], [2, d]);
    ok(a.test(S.name), S.name);
    await kur(p, d === 'en' ? 'de' : 'en');
    ok((await p.innerText('#fn')).length > 20);
    await kur(p, d);
    await p.click('#new');
  }
  await p.context().close();
});
await test('the personal setting and the fields of the letter survive a language switch', async () => {
  const p = await open(s.url, { query: Q });
  await p.click('nav [data-v=alarm]');
  await p.fill('#a-who', 'Prof. Smith');
  await p.check('#e-taslak');
  await kur(p, 'de');
  is(
    [await p.inputValue('#a-who'), await p.isChecked('#e-taslak'), await p.inputValue('#a-lang')],
    ['Prof. Smith', true, 'en'],
  );
  ok((await p.innerText('#aout')).startsWith('Dear Prof. Smith'));
  await p.click('nav [data-v=beyan]');
  is(await p.inputValue('#b-lang'), 'de');
  await p.check('#u-dil');
  await kur(p, 'en');
  is([await p.isChecked('#u-dil'), await p.inputValue('#b-lang')], [true, 'de']);
  await p.context().close();
});
await test('headline and plural forms in every language', async () => {
  const p = await open(s.url, { query: Q });
  const g = await p.evaluate(async () => {
    const { DILLER } = await import(document.querySelector('script[type=module]').src.replace('app.js', 'dil.js')),
      x = { ai: 12, n: 40, isa: 5, part: 0, unsure: 2, S: [], lim: 7, lim2: 15, az: false, pages: 0 },
      o = {};
    for (const [d, L] of Object.entries(DILLER))
      o[d] = [
        L.sum({ ...x, kesin: false })[0],
        L.sum({ ...x, kesin: true })[0],
        L.sum({ ...x, ai: 100, isa: 40, kesin: true })[0],
        L.sum({ ...x, az: true })[0],
        L.halfP(40, 1).trim(),
        L.rDis(1).trim(),
      ];
    return o;
  });
  is(g.en, [
    '12% of this text looks AI-written',
    'AI appears to have been used in 12% of this text',
    'AI appears to have been used throughout this text',
    'Most likely human-written',
    '1 of 40 paragraphs was checked, the rest have no verdict.',
    '1 part (references, footnotes, tables and the like) was not checked and is not in the report.',
  ]);
  is(g.de.slice(0, 5), [
    '12\u00a0% dieses Textes wirken KI-geschrieben',
    'In 12\u00a0% dieses Textes wurde offenbar KI verwendet',
    'Im gesamten Text wurde offenbar KI verwendet',
    'Sehr wahrscheinlich von einem Menschen geschrieben',
    '1 von 40 Absätzen wurde geprüft, für die übrigen gibt es kein Urteil.',
  ]);
  is(g.tr.slice(0, 4), [
    'Bu metnin %12’si AI’ye benziyor',
    'Bu metnin %12’sinde AI kullanılmış görünüyor',
    'Bu metnin tamamında AI kullanılmış görünüyor',
    'Büyük olasılıkla insan yazısı',
  ]);
  await p.context().close();
});
s.close();
await end();
