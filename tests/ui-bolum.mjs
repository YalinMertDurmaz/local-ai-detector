// Section marks: paragraphs that do not qualify one by one are marked together; document, map, box, report and personal threshold all agree.
import { serve, open, settled, state, file, makePdf, test, is, ok, end, long } from './ui-lib.mjs';
import fs from 'fs';
const s = await serve(),
  kind = (...m) =>
    `t=>{const n=+/(\\d+)\\. örnek/.exec(t)[1];return ${JSON.stringify(Object.fromEntries(m.flatMap(([k, a, z]) => Array.from({ length: z - a + 1 }, (_, i) => [a + i, k]))))}[n]||"human"}`;
const run = (ad, o, f) =>
    test(ad, async () => {
      const p = await open(s.url, o);
      try {
        await f(p);
        is(p.errors, [], 'page errors');
      } finally {
        await p.context().close();
      }
    }),
  git = async (p, t) => {
    if (await p.isVisible('#new')) await p.click('#new');
    await p.fill('#txt', t);
    await p.click('#run');
    await settled(p);
    return state(p);
  },
  sec = (p) => p.evaluate(() => window.__d().S.map((S) => [S.U[0].k + 1, S.U[S.n - 1].k + 1, S.ai]));
const gorunen = (p) => p.$$eval('#doc>*', (a) => a.filter((x) => x.offsetParent).length);

await run(
  'five unsure paragraphs, none of which qualifies on its own, are marked together',
  { fake: { kind: kind(['mid', 8, 12]) } },
  async (p) => {
    const S = await git(p, long(20));
    is(await sec(p), [[8, 12, 0]]);
    ok(/^Bu metnin %2\d’.* AI kullanılmış görünüyor$/.test(S.h), S.h);
    ok(/^20 paragraftan 5’i işaretlendi\. Hepsi art arda geliyor\./.test(S.p), S.p);
    is(S.v.filter((x) => x === 'ai').length, 0, 'paragraf hükmü değişmemeli');
    is(await p.innerText('#doc .sech'), 'AI’ye benzeyen bölüm: 5 paragraf. Tek başına bakınca hiçbiri işaretlenmedi.');
    is(await p.$$eval('#doc p.sec', (a) => a.length), 5);
    is(await p.$$eval('#map .sec', (a) => a.length), 5);
    ok(/AI’ye benzeyen bölümde$/.test(await p.getAttribute('#map button:nth-child(9)', 'aria-label')));
    is([await p.isDisabled('#next'), await p.isDisabled('#only')], [false, false]);
    await p.click('#next');
    ok(
      /birlikte bakılınca AI’ye benzeyen 5 paragraflık bölümün içinde\. Tek başına puanı işaret için yetmedi/.test(
        await p.innerText('#doc aside'),
      ),
      await p.innerText('#doc aside'),
    );
    is(
      await p.evaluate(() => document.querySelector('#doc aside').previousElementSibling.dataset.u),
      '7',
      'ilk bölüm paragrafı açılmalı',
    );
    await p.click('#only');
    is(await gorunen(p), 7, 'başlık, beş paragraf ve kutu');
  },
);
await run(
  'two paragraphs are not a section, they are marked one by one',
  { fake: { kind: kind(['ai', 5, 6]) } },
  async (p) => {
    const S = await git(p, long(20));
    is([await sec(p), S.v.filter((x) => x === 'ai').length], [[], 2]);
  },
);
await run(
  'human text at the edge stays out of the section, human text in between is included',
  { fake: { kind: kind(['ai', 5, 7], ['ai', 9, 11]) } },
  async (p) => {
    await git(p, long(20));
    const S = await sec(p);
    ok(
      JSON.stringify(S) === JSON.stringify([[5, 11, 6]]) ||
        JSON.stringify(S) ===
          JSON.stringify([
            [5, 7, 3],
            [9, 11, 3],
          ]),
      JSON.stringify(S),
    );
  },
);
await run(
  'a human paragraph inside a section says so, a long human passage splits the section',
  { fake: { kind: kind(['ai', 5, 8], ['ai', 10, 13], ['ai', 18, 21]) } },
  async (p) => {
    await git(p, long(26));
    is(await sec(p), [
      [5, 13, 8],
      [18, 21, 4],
    ]);
    await p.click('#doc p[data-u="8"]');
    ok(
      /Tek başına insana benziyor, işaretli komşularının arasında kaldığı için bölüme girdi\. İnsan yazısı olabilir/.test(
        await p.innerText('#doc aside'),
      ),
      await p.innerText('#doc aside'),
    );
  },
);
await run(
  'two separate sections and a single mark outside',
  { fake: { kind: kind(['ai', 3, 7], ['ai', 14, 14], ['ai', 20, 25]) } },
  async (p) => {
    const S = await git(p, long(30));
    is(await sec(p), [
      [3, 7, 5],
      [20, 25, 6],
    ]);
    ok(/^30 paragraftan 12’si işaretlendi\. 11 tanesi 2 ayrı bölümde art arda geliyor\./.test(S.p), S.p);
  },
);
await run(
  'all human: no section, and no old section is left in a new document',
  { fake: { kind: kind(['ai', 3, 8]) } },
  async (p) => {
    await git(p, long(20));
    is(await p.$$eval('#doc .sech', (a) => a.length), 1);
    await p.evaluate(() => (window.__fake.kind = () => 'human'));
    const S = await git(p, long(20));
    is(
      [await sec(p), await p.$$eval('#doc .sec,#doc .sech,#map .sec', (a) => a.length), S.h],
      [[], 0, 'Bu metinde AI izi bulunmadı'],
    );
  },
);
await run('the report shows the section', { fake: { kind: kind(['mid', 4, 9]) } }, async (p) => {
  await git(p, long(20));
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]),
    t = fs.readFileSync(await d.path(), 'utf8');
  is((t.match(/class="sh"/g) || []).length, 1);
  is((t.match(/<p class="unsure sec">/g) || []).length, 6);
  ok(/<div class="o">%(\d+) <small>AI/.test(t) && /işaretlenen 6, AI’ye benzeyen bölüm 1,/.test(t), 'özet');
});
await run(
  'PDF: sections come with page numbers, a heading in between does not break the line',
  { fake: { kind: kind(['ai', 5, 10]) } },
  async (p) => {
    const L = long(16).split('\n\n'),
      pdf = await makePdf(
        L.map((x, i) => (i % 4 === 0 ? `<h2>${i / 4 + 1}. Bölüm</h2>` : '') + `<p>${x}</p>`).join(''),
      );
    await file(p, 'a.pdf', pdf);
    await settled(p);
    const S = await state(p);
    is(await sec(p), [[5, 10, 6]]);
    ok(/^16 paragraftan 6’sı işaretlendi\. Hepsi art arda geliyor \(sayfa \d+(?:-\d+)?\)\./.test(S.p), S.p);
    ok(
      /^AI’ye benzeyen bölüm: sayfa \d+(?:-\d+)?, 6 paragraf\./.test(await p.innerText('#doc .sech')),
      await p.innerText('#doc .sech'),
    );
    is(await p.$$eval('#doc h3.sec', (a) => a.length), 1);
  },
);
await run(
  'a higher personal threshold makes section marks stricter too',
  { fake: { kind: kind(['mid', 1, 24]) } },
  async (p) => {
    await git(p, long(24));
    is((await sec(p)).length, 1);
    await p.evaluate(() => (window.__fake.kind = () => 'ai'));
    await p.click('nav [data-v=kendi]');
    await p.setInputFiles('#kf', { name: 'eski.txt', mimeType: 'text/plain', buffer: Buffer.from(long(22)) });
    await p.waitForFunction(() => /Eşik yükseltildi/.test(document.getElementById('v-kendi').innerText));
    await p.click('nav [data-v=analiz]');
    is([await sec(p), await p.$$eval('#doc .sech', (a) => a.length)], [[], 0]);
  },
);
await run(
  'the section heading shows the new count if the personal threshold rises while a document is open',
  { fake: { kind: kind(['ai', 5, 12]) } },
  async (p) => {
    await git(p, long(24));
    is(await sec(p), [[5, 12, 8]]);
    ok(/Her biri tek başına da işaretlendi/.test(await p.innerText('#doc .sech')));
    await p.evaluate(() => {
      window.__fake.kind = () => 'ai';
      window.__fake.kayma = 0.6;
    });
    await p.click('nav [data-v=kendi]');
    await p.setInputFiles('#kf', { name: 'eski.txt', mimeType: 'text/plain', buffer: Buffer.from(long(22)) });
    await p.waitForFunction(() => /Eşik yükseltildi/.test(document.getElementById('v-kendi').innerText));
    await p.click('nav [data-v=analiz]');
    is(await sec(p), [[5, 12, 0]]);
    ok(
      /Tek başına bakınca hiçbiri işaretlenmedi/.test(await p.innerText('#doc .sech')),
      await p.innerText('#doc .sech'),
    );
  },
);
await run(
  'no sections if the model stops halfway, sections appear once it continues',
  { fake: { crash: 1, kind: 't=>"ai"' } },
  async (p) => {
    const S = await git(p, long(8));
    is([S.fail, await sec(p)], [true, []]);
    await p.click('#retry');
    await p.waitForFunction(() => window.__d()?.done && !window.__d().fail);
    is(await sec(p), [[1, 8, 8]]);
    is((await state(p)).h, 'Bu metnin tamamında AI kullanılmış görünüyor');
  },
);
s.close();
await end();
