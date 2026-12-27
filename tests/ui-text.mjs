// Texts: Turkish number suffixes, statement and letter with every option, sentences on screen, no overclaiming and no evasion wording.
import { serve, open, settled, state, test, is, ok, end, ROOT, TX, long } from './ui-lib.mjs';
import fs from 'fs';
const s = await serve(),
  p = await open(s.url);
const cok = (f, ...a) => p.evaluate(f, ...a);
const temiz = (t, ad = '') => {
  for (const r of [/!/, / {2}/, /undefined|NaN|\bnull\b|\[object/, / [.,;:?]/, /\.\./, /,\./, /\p{L}'\p{L}/u, /\n{3}/])
    ok(!r.test(t), `${ad} ${r}: ${t.slice(0, 400)}`);
};

await test('Turkish number suffixes (81’i, 40’ı, %90’ı, %2,6’sı da, %25’in)', async () => {
  const B = {
    0: 'ı',
    1: 'i',
    2: 'si',
    3: 'ü',
    4: 'ü',
    5: 'i',
    6: 'sı',
    7: 'si',
    8: 'i',
    9: 'u',
    10: 'u',
    11: 'i',
    12: 'si',
    16: 'sı',
    19: 'u',
    20: 'si',
    23: 'ü',
    30: 'u',
    36: 'sı',
    40: 'ı',
    44: 'ü',
    50: 'si',
    59: 'u',
    60: 'ı',
    66: 'sı',
    70: 'i',
    75: 'i',
    80: 'i',
    81: 'i',
    90: 'ı',
    97: 'si',
    99: 'u',
    100: 'ü',
    106: 'sı',
    110: 'u',
    200: 'ü',
    300: 'ü',
    1000: 'i',
    1040: 'ı',
  };
  is(
    await cok(async (B) => {
      const { suf } = await import('./dil.js');
      return Object.keys(B)
        .filter((n) => suf(+n) !== B[n])
        .map((n) => n + suf(+n));
    }, B),
    [],
  );
  is(
    await cok(async () => {
      const { ps, pin, pni, dahi, DILLER, yuv } = await import('./dil.js'),
        pc = (x) => DILLER.tr.pct(yuv(x).toLocaleString('tr-TR', { maximumFractionDigits: 1 }));
      return [0.018, 0.026, 0.019, 0.9, 0.4, 0.03, 0.06, 0.1, 0.81, 1, 0.9957, 0.9999, 0.0004, 0]
        .map((x) => dahi(ps(x)))
        .concat(
          [0.25, 0.24, 0.36, 0.2, 0.3, 0.4, 0.06, 0.09, 0.8].map(pin),
          [0.75, 0.91, 0.4, 0.06, 0.09, 0.03].map(pni),
          [0.9957, 0.0004].map(pc),
        );
    }),
    [
      '%1,8’i de',
      '%2,6’sı da',
      '%1,9’u da',
      '%90’ı da',
      '%40’ı da',
      '%3’ü de',
      '%6’sı da',
      '%10’u da',
      '%81’i de',
      '%100’ü de',
      '%99,6’sı da',
      '%99,9’u da',
      '%0,1’i de',
      '%0’ı da',
      '%25’in',
      '%24’ün',
      '%36’nın',
      '%20’nin',
      '%30’un',
      '%40’ın',
      '%6’nın',
      '%9’un',
      '%80’in',
      '%75’ini',
      '%91’ini',
      '%40’ını',
      '%6’sını',
      '%9’unu',
      '%3’ünü',
      '%99,6',
      '%0,1',
    ],
  );
});

await test('statement: 6144 combinations', async () => {
  const R = await cok(async () => {
    const { declare } = await import(document.querySelector('script[type=module]').src),
      K = ['dil', 'ceviri', 'yapi', 'taslak', 'ozet', 'lit', 'kod', 'veri'],
      o = [];
    for (const lang of ['tr', 'en', 'de'])
      for (const n of ['cok', 'tek'])
        for (const check of [true, false])
          for (const parts of ['', 'Giriş ve Tartışma. '])
            for (let m = 0; m < 256; m++) {
              const uses = K.filter((_, i) => (m >> i) & 1);
              o.push([
                { lang, n, check, parts, m },
                declare({ lang, n, check, parts, uses, tool: ' Claude (Opus 5, Anthropic) ' }),
              ]);
            }
    return o;
  });
  is(R.length, 6144);
  for (const [c, t] of R) {
    if (!c.m) {
      is(t, '', 'kullanım seçilmeden araç yazıldı, metin çıkmamalı');
      continue;
    }
    temiz(t, JSON.stringify(c));
    ok(t.includes('Claude (Opus 5, Anthropic)') && /\.$/.test(t));
    ok(t.includes('Tartışma.') === !!c.parts, 'bölümler');
    const g = t.split('\n\n')[1],
      u = {
        tr: /Anthropic\), (.*?) amacıyla kullanılmıştır\./,
        en: /Anthropic\) for (.*?) while preparing/,
        de: /Anthropic\) für (.*?) eingesetzt\./,
      }[c.lang].exec(g)?.[1];
    ok(u, 'kullanım cümlesi: ' + g);
    const say = c.m.toString(2).replace(/0/g, '').length;
    is(u.split(/, | ve | and | und /).length, say, 'sıralama: ' + u);
    if (c.lang === 'tr')
      ok((c.n === 'tek') === /içeriğinden yazar sorumludur\.$/.test(g) && c.check === /gözden geçirilmiş/.test(g), g);
    if (c.lang === 'en')
      ok(
        (c.n === 'tek') === /^The author used/.test(g) &&
          (c.n === 'tek') === /The author takes full/.test(g) &&
          (c.n === 'cok') === /The authors take full/.test(g) &&
          c.check === /reviewed all output/.test(g),
        g,
      );
    if (c.lang === 'de')
      ok(
        (c.n === 'tek') === / habe ich /.test(g) &&
          (c.n === 'tek') === /liegt bei mir\.$/.test(g) &&
          (c.n === 'cok') === /haben die Autorinnen und Autoren/.test(g) &&
          c.check === /durchgesehen/.test(g),
        g,
      );
  }
});
await test('statement and letter: no box is ticked in advance', async () => {
  is(
    await p.$$eval('#v-beyan input[type=checkbox],#v-alarm input[type=checkbox]', (a) =>
      a.filter((x) => x.checked).map((x) => x.id),
    ),
    [],
  );
});
await test('statement: placeholder if the tool name is empty; if nothing is ticked, the "no AI" text and a warning', async () => {
  await p.click('nav [data-v=beyan]');
  await p.check('#u-dil');
  ok((await p.innerText('#bout')).includes('[araç adı]'));
  await p.uncheck('#u-dil');
  ok(/kullanılmamıştır\.$/.test(await p.innerText('#bout')));
  ok(/AI kullanılmadığını söylüyor\. Kullandıysan/.test(await p.innerText('#bnote')));
  await p.fill('#b-tool', 'Claude');
  is(
    [await p.isVisible('#bout'), await p.isDisabled('#v-beyan .go')],
    [false, true],
    'araç yazılıyken kullanılmadı metni verilmemeli',
  );
  await p.check('#u-dil');
  is([await p.isVisible('#bout'), await p.isVisible('#bnote')], [true, false]);
  for (const l of ['en', 'de']) {
    await p.selectOption('#b-lang', l);
    is(await p.getAttribute('#bout', 'lang'), l);
  }
  await p.selectOption('#b-lang', 'tr');
});

await test('letter: three languages, every option', async () => {
  const R = await cok(async () => {
    const { letter } = await import(document.querySelector('script[type=module]').src),
      o = [];
    for (const lang of ['tr', 'en', 'de'])
      for (const who of ['', 'Prof. Dr. Ayşe Yılmaz'])
        for (const title of ['', 'Göl Suyunda Azot'])
          for (const ev of [[], ['surum'], ['surum', 'taslak', 'not', 'veri', 'mail']])
            for (const dil of [false, true])
              o.push([{ lang, who, title, ev: ev.length, dil }, letter({ lang, who, title, ev, dil })]);
    return o;
  });
  is(R.length, 72);
  for (const [c, t] of R) {
    temiz(t.replace(/^- /gm, ''), JSON.stringify(c));
    is((t.match(/^- /gm) || []).length, c.ev);
    is(/\[(?:danışman|supervisor)/.test(t), c.lang !== 'de' && !c.who);
    is(/\[(?:çalışmanın|title|Titel)/.test(t), !c.title);
    ok(/yanlışlıkla|by mistake|irrtümlich/.test(t), 'hata payı');
    is(/dil düzeltmesi|language editing|sprachliche/.test(t), c.dil);
    ok(
      !c.ev ? !/şunları|the following|Folgendes/.test(t) : /şunları|the following|Folgendes/.test(t),
      'boş liste girişi',
    );
  }
});

await test('all sentences on screen: no exclamation marks, double spaces, straight apostrophes or leftover English', async () => {
  for (const v of ['analiz', 'kendi', 'beyan', 'alarm', 'olcum']) {
    await p.click(`nav [data-v=${v}]`);
    temiz((await p.innerText('main')).replace(/\n+/g, '\n'), v);
  }
});
await test('result sentences: no claim of proof, error margin stated', async () => {
  const q = await open(s.url, {
    fake: {
      kind: 't=>{const n=+/(\\d+)\\. örnek/.exec(t)[1];return n%window.__a===0&&n/window.__a<=window.__k?"ai":"human"}',
    },
  });
  const D = async (n, k, a = 1) => {
    await q.evaluate(
      ([k, a]) => {
        window.__k = k;
        window.__a = a;
      },
      [k, a],
    );
    if (await q.isVisible('#new')) await q.click('#new');
    await q.fill('#txt', long(n));
    await q.click('#run');
    await settled(q);
    const S = await state(q);
    temiz(S.h + '\n' + S.p, n + '/' + k);
    return S;
  };
  const pay = () =>
      q.evaluate(() => {
        const D = window.__d();
        let t = 0,
          a = 0;
        for (const u of D.U) {
          t += u.words;
          if (u.v === 'ai' || u.sec) a += u.words;
        }
        return Math.min(99, Math.max(1, Math.round((a / t) * 100)));
      }),
    gor = async () => {
      const x = await q.evaluate(() => [
        document.querySelector('.halka b').textContent,
        document.querySelector('.halka').getAttribute('aria-label'),
        [...document.querySelectorAll('#sum dd')].map((x) => +x.textContent.slice(1)),
      ]);
      is(
        x[2].reduce((a, b) => a + b),
        100,
        'paylar 100 etmeli',
      );
      is([x[0], x[1]], ['%' + x[2][0], 'Tahmini AI oranı yüzde ' + x[2][0]]);
      return x[2][0];
    };
  let S = await D(6, 0);
  is([S.h, await gor()], ['Bu metinde AI izi bulunmadı', 0]);
  ok(/^6 paragrafın hiçbiri işaretlenmedi\. .*kanıtlamaz\.$/.test(S.p), S.p);
  S = await D(3, 2);
  ok(
    /^Bu metnin %6\d’s?[iıuü]nd[ae] AI kullanılmış görünüyor$/.test(S.h) &&
      /^3 paragraftan 2’si işaretlendi\. Metin kısa olduğu için/.test(S.p),
    S.h + ' ' + S.p,
  );
  is(await gor(), await pay());
  // short text: the strong headline only if more than half of the text is marked
  S = await D(3, 1);
  ok(/^Bu metnin %3\d’[a-zıü]+ AI’ye benziyor$/.test(S.h) && /Metin kısa olduğu için/.test(S.p), S.h + ' ' + S.p);
  for (const n of [1, 3]) is([(await D(n, n)).h, await gor()], ['Bu metnin tamamında AI kullanılmış görünüyor', 100]);
  const [lim, lim2] = await q.evaluate(async () => {
    const t = (await (await fetch('model.json')).json()).langs.tr;
    return [t.docLim, t.docLim2];
  });
  S = await D(90, 2, 20);
  ok(
    S.h === 'Büyük olasılıkla insan yazısı' &&
      /^Metnin %2’si AI’ye benziyor: 90 paragraftan 2’si işaretlendi\. Tamamı insan yazısı olan makalelerde de %\d+’[aey]+ kadar çıkabiliyor\./.test(
        S.p,
      ),
    S.h + ' ' + S.p,
  );
  S = await D(200, Math.ceil(200 * lim * 1.5), 5);
  ok(
    /^Bu metnin %1?\d’s?[iıuü] AI’ye benziyor$/.test(S.h) &&
      /Üslubu araca yabancı olan insan yazısı makalelerde de oran %\d+’[aey]+ kadar çıkabiliyor\. Oran bir tahmindir, tek başına kanıt değildir\.$/.test(
        S.p,
      ),
    S.h + ' ' + S.p,
  );
  S = await D(90, Math.ceil(90 * lim2 * 1.2), 3);
  ok(
    /^Bu metnin %[2-4]\d’s?[iıuü]nd[ae] AI kullanılmış görünüyor$/.test(S.h) &&
      /Tamamı insan yazısı makalelerin %95’inde bu oran, üslubu araca yabancı olanlarda bile %\d+ ya da daha azdı\. Oran bir tahmindir, tek başına kanıt değildir\.$/.test(
        S.p,
      ),
    S.h + ' ' + S.p,
  );
  S = await D(100, 6);
  ok(
    /^Bu metnin %6’sı AI’ye benziyor$/.test(S.h) &&
      /^100 paragraftan 6’sı işaretlendi\. Hepsi art arda geliyor\. /.test(S.p),
    S.h + ' ' + S.p,
  );
  S = await D(20, 15);
  ok(/^Bu metnin %7\d’/.test(S.h) && /kanıt değildir\.$/.test(S.p), S.p);
  is(await gor(), await pay());
  S = await D(20, 20);
  is([S.h, await gor()], ['Bu metnin tamamında AI kullanılmış görünüyor', 100]);
  S = await D(20, 18);
  await q.click('#next');
  temiz((await q.innerText('#doc aside')).replace(/\n+/g, '\n'), 'kutu');
  ok(/insan yazısı paragrafların/.test(await q.innerText('#doc aside')));
  await q.context().close();
});
await test('no wording that helps to evade detectors', () => {
  const t = ['app.js', 'dil.js', 'olcum.js', 'index.html']
    .map((f) => fs.readFileSync(ROOT + '/app/' + f, 'utf8'))
    .join('\n');
  for (const r of [
    /h[üu]manize/i,
    /insanlaştır/i,
    /atlat/i,
    /yakalanma(?:mak|dan)/i,
    /tespit edileme/i,
    /puanı? düşür/i,
    /%100 (?:doğru|kesin)/i,
    /kesin (?:sonuç|olarak AI)/i,
    /kanıtla(?:r|mış)/i,
  ])
    ok(!r.test(t), String(r));
});
is(p.errors, []);
s.close();
await end();
