// Sentence marks: only sentences that look AI-written are coloured, the text itself never changes; percentage, label, reasons, filter and report all agree.
import { serve, open, settled, state, file, makePdf, test, is, ok, end, long, TX, ps } from './ui-lib.mjs';
import fs from 'fs';
const s = await serve(),
  git = async (p, t) => {
    if (await p.isVisible('#new')) await p.click('#new');
    await p.fill('#txt', t);
    await p.click('#run');
    await settled(p);
    return state(p);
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
const kind = (...m) =>
    `t=>{const n=+/(\\d+)\\. örnek/.exec(t)?.[1];return ${JSON.stringify(Object.fromEntries(m))}[n]||"human"}`,
  isaret = (p) => p.$$eval('#doc mark', (a) => a.map((x) => x.textContent)),
  govde = (p, k) => p.evaluate((k) => window.__d().U[k].els.map((e) => e.querySelector(':scope>span').textContent), k);
const cumle = (t) => t.split(/(?<=\.)\s+(?=[A-ZÇĞİÖŞÜ])/);

await run(
  'in part: only sentences 2 to 4 are coloured, the text does not change',
  { fake: { kind: kind([5, 'part']) } },
  async (p) => {
    const t = long(12),
      P = t.split('\n\n'),
      S = await git(p, t);
    is([S.v[4], S.v.filter((x) => x !== 'human').length], ['part', 1]);
    const m = await isaret(p),
      c = cumle(P[4]);
    is(m, [c.slice(1, 4).join(' ')]);
    is(await govde(p, 4), [P[4]]);
    is(await p.innerText('#doc .part .tag'), 'Kısmen AI’ye benziyor');
    ok(/^%[1-9]$/.test(await p.innerText('#sum .halka b')), await p.innerText('#sum .halka b'));
    ok(/12 paragraftan 1’i işaretlendi, onun da yalnız bir bölümü AI’ye benziyor/.test(S.p), S.p);
    is(S.h, 'Büyük olasılıkla insan yazısı');
    await p.click('#next');
    const a = await p.innerText('#doc aside');
    ok(
      /art arda gelen 3 tanesi AI yazısına benziyor\. Türkçe insan yazısı makalelerde paragrafların %\d(?:,\d)? kadarı yanlışlıkla/.test(
        a,
      ),
      a,
    );
    await p.click('#only');
    is(await p.$$eval('#doc>p', (a) => a.filter((x) => x.offsetParent).map((x) => x.dataset.u)), ['4']);
  },
);
await run(
  'human sentences stay out of a marked paragraph, the percentage counts marked words only',
  { fake: { kind: kind([1, 'karma'], [2, 'human'], [3, 'human']) } },
  async (p) => {
    const t = long(3),
      P = t.split('\n\n'),
      S = await git(p, t),
      c = cumle(P[0]);
    is(S.v, ['ai', 'human', 'human']);
    is(await isaret(p), [c.slice(2).join(' ')]);
    const W = (x) => x.split(/\s+/).filter((y) => /\p{L}/u.test(y)).length,
      bek = Math.round((100 * W(c.slice(2).join(' '))) / W(t));
    is(await p.innerText('#sum .halka b'), '%' + bek);
    await p.click('#doc [data-u="0"]');
    ok(
      new RegExp(`${c.length} cümleden ${c.length - 2} tanesi işaretli\\. Ötekiler insan yazısına daha yakın`).test(
        await p.innerText('#doc aside'),
      ),
      await p.innerText('#doc aside'),
    );
  },
);
await run(
  'a marked paragraph that is less than half AI is called "partly", the reasons say it was marked on its own; not used inside a section',
  { fake: { kind: kind([1, 'azi'], [2, 'human'], [3, 'human']) } },
  async (p) => {
    const t = long(3),
      S = await git(p, t),
      c = cumle(t.split('\n\n')[0]);
    is([S.v, await isaret(p)], [['part', 'human', 'human'], [c.slice(0, 2).join(' ')]]);
    await p.click('#doc [data-u="0"]');
    const a = await p.innerText('#doc aside');
    ok(
      /yanlışlıkla böyle işaretlendi\. AI yazımı olanların/.test(a) &&
        new RegExp(`${c.length} cümleden 2 tanesi işaretli`).test(a) &&
        !/Paragrafın bütünü işaret için yetmedi/.test(a),
      a,
    );
    await p.evaluate(() => (window.__fake.kind = (t) => (+/(\d+)\. örnek/.exec(t)[1] < 6 ? 'azi' : 'human')));
    const T = await git(p, long(16));
    is(T.v.slice(0, 6), ['ai', 'ai', 'ai', 'ai', 'ai', 'human']);
    is(await p.evaluate(() => window.__d().S.map((x) => [x.n, x.ai])), [[5, 5]]);
  },
);
await run(
  'text with citations, brackets, quotes and HTML characters stays intact',
  { fake: { kind: 't=>"part"' } },
  async (p) => {
    const t =
      'Bu çalışmada göl suyundaki azot derişimi on iki ay boyunca izlenmiştir (Yılmaz ve Kaya, 2019: 14). Örnekler “kıyı” ve <orta> noktalardan alınmıştır (Demir, 2015; Çelik, 2018). Yaz aylarında derişimin düştüğü, sonbaharda yeniden yükseldiği görülmüştür [3, 4]. Kıyıdaki değerler (bkz. https://ornek.org/veri adresi) tarım alanlarına yakınlık nedeniyle daha yüksek çıkmıştır (Kaya, 2020). Bu fark mart ve kasım aylarında belirgindir & sürekli değildir. Ölçümler iki yıl daha sürecek ve sonuçlar ayrıca yayımlanacaktır. Bu sürede aynı noktalardan her ay yeniden örnek alınması, sıcaklığın ve yağışın da kaydedilmesi planlanmaktadır.';
    const S = await git(p, t);
    is(S.v, ['part']);
    is(await govde(p, 0), [t]);
    const m = await isaret(p);
    is(m.length, 1);
    ok(m[0].startsWith('Örnekler “kıyı” ve <orta>') && m[0].endsWith('daha yüksek çıkmıştır (Kaya, 2020).'), m[0]);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]),
      r = fs.readFileSync(await d.path(), 'utf8');
    ok(
      r.includes('<mark>Örnekler “kıyı” ve &lt;orta&gt; noktalardan') &&
        /class="part cm"/.test(r) &&
        /Kısmen AI’ye benziyor/.test(r) &&
        !r.includes('<orta>'),
      'rapor',
    );
  },
);
await run(
  'marks do not shift when an author name split by a citation appears again',
  { fake: { kind: 't=>"part"' } },
  async (p) => {
    const t =
      'Göl suyundaki azot derişimi ilk kez elli yıl önce ölçülmüştür. Yılmaz (2019) bu konuda ilk ayrıntılı çalışmayı yapmış ve üç gölü karşılaştırmıştır. Kaya (2020: 14) aynı ölçümleri yağışlı aylarda yinelemiştir. Demir ve Çelik (2021) ise kıyıdaki tarım alanlarının payını hesaplamıştır. Yılmaz bu konuda daha sonra bir kitap yayımlamıştır. Kaya aynı ölçümleri iki yıl sonra bir kez daha yapmış, sonuçların değişmediğini yazmıştır. Demir ve Çelik ise kıyıdaki köylerde yaşayanlarla görüşmüş, gübre kullanımının azaldığını bildirmiştir. Bu çalışmada aynı göllerin bugünkü durumu incelenmektedir.';
    await git(p, t);
    is(await isaret(p), [
      'Yılmaz (2019) bu konuda ilk ayrıntılı çalışmayı yapmış ve üç gölü karşılaştırmıştır. Kaya (2020: 14) aynı ölçümleri yağışlı aylarda yinelemiştir. Demir ve Çelik (2021) ise kıyıdaki tarım alanlarının payını hesaplamıştır.',
    ]);
    is(await govde(p, 0), [t]);
  },
);
await run(
  'a paragraph is coloured as a whole if all its sentences are marked, even if its own score is too low',
  { fake: { kind: kind([4, 'hep']) } },
  async (p) => {
    const S = await git(p, long(6));
    is([S.v[3], (await isaret(p)).length, await p.innerText('#doc [data-u="3"] .tag')], ['ai', 0, 'AI’ye benziyor']);
    ok(
      await p.evaluate(
        () => getComputedStyle(document.querySelector('#doc [data-u="3"]>span')).backgroundColor !== 'rgba(0, 0, 0, 0)',
      ),
      'boya yok',
    );
    await p.click('#doc [data-u="3"]');
    ok(
      /Paragrafın bütününe verilen puan işaret için yetmedi, ama cümlelerinin hepsi AI yazısına benziyor/.test(
        await p.innerText('#doc aside'),
      ),
      await p.innerText('#doc aside'),
    );
  },
);
await run('in joined short paragraphs the mark lands in the right one', { fake: { kind: 't=>"part"' } }, async (p) => {
  const a =
      'Örnekler her ayın ilk haftasında kıyıya yakın üç noktadan alınmıştır. Aynı gün laboratuvara taşınmış ve süzülerek ölçülmüştür. Ölçümler üç kez yinelenmiştir.',
    b =
      'Yaz aylarında derişimin düştüğü görülmüştür. Sonbahar yağışlarıyla birlikte değerler yeniden yükselmiştir. Kıyıdaki değerler ortadakilerden daha yüksek çıkmıştır. Bu fark mart ve kasım aylarında belirgindir. Nedeni gübre kullanımı olabilir ve ayrıca araştırılmalıdır. Göl çevresindeki köylerde yaşayanlar, suyun renginin son yıllarda değiştiğini ve balıkların azaldığını anlatmaktadır.';
  const S = await git(p, a + '\n\n' + b);
  is([S.n, S.v], [1, ['part']]);
  is(await govde(p, 0), [a, b]);
  is(await isaret(p), [
    'Aynı gün laboratuvara taşınmış ve süzülerek ölçülmüştür. Ölçümler üç kez yinelenmiştir.',
    'Yaz aylarında derişimin düştüğü görülmüştür.',
  ]);
});
await run(
  'if the sentences cannot be located, the paragraph is marked as a whole',
  {
    fake: { kind: kind([2, 'karma'], [4, 'part']) },
    init: () => {
      const W = () => {
        const F = window.Worker;
        window.Worker = class extends F {
          say(x) {
            if (x.type === 'one') delete x.S;
            super.say(x);
          }
        };
      };
      document.addEventListener('DOMContentLoaded', W);
    },
  },
  async (p) => {
    const S = await git(p, long(6));
    is([S.v[1], S.v[3], (await isaret(p)).length], ['ai', 'human', 0]);
  },
);
await run(
  'PDF: page numbers and marks together, no old marks in a second document',
  { fake: { kind: kind([3, 'part'], [7, 'karma']) } },
  async (p) => {
    const L = long(9).split('\n\n');
    await file(p, 'a.pdf', await makePdf(ps(L)));
    await settled(p);
    const S = await state(p);
    is([S.v[2], S.v[6]], ['part', 'ai']);
    is((await isaret(p)).length, 2);
    is((await govde(p, 2))[0].replace(/\s+/g, ' '), L[2]);
    await p.evaluate(() => (window.__fake.kind = () => 'human'));
    await git(p, long(6));
    is([(await isaret(p)).length, await p.$$eval('#doc .cm,#doc .part', (a) => a.length)], [0, 0]);
  },
);
await run(
  'a higher personal threshold makes sentence marks stricter too',
  { fake: { kind: 't=>"part"' } },
  async (p) => {
    await git(p, long(8));
    is(await p.$$eval('#doc .part', (a) => a.length), 8);
    await p.evaluate(() => (window.__fake.kind = () => 'ai'));
    await p.click('nav [data-v=kendi]');
    await p.setInputFiles('#kf', { name: 'eski.txt', mimeType: 'text/plain', buffer: Buffer.from(long(22)) });
    await p.waitForFunction(() => /Eşik yükseltildi/.test(document.getElementById('v-kendi').innerText));
    await p.click('nav [data-v=analiz]');
    is([await p.$$eval('#doc .part', (a) => a.length), (await isaret(p)).length], [0, 0]);
  },
);
await run('accuracy page: comparison and sentence tables', { fake: {} }, async (p) => {
  await p.click('nav [data-v=olcum]');
  const t = await p.innerText('#v-olcum');
  ok(
    /GPTZero ve ZeroGPT ile aynı metinlerde/.test(t) &&
      /\d+\/144/.test(t) &&
      /\d+\/72/.test(t) &&
      /Karşılaştırma yalnız İngilizce özetlerle yapıldı/.test(t) &&
      /GPTZero, Pangram ve ZeroGPT ile/.test(t) &&
      /Tek bir AI cümlesi güvenilir biçimde bulunamaz/.test(t),
    t.slice(0, 3000),
  );
  ok(!/NaN|undefined|null/.test(t), 'boş değer');
});
s.close();
await end();
