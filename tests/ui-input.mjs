// Inputs: every failing file gives a clear message and the next step, and the page stays usable.
import {
  serve,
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
  makeScan,
  makeDocx,
  lock,
  to1254,
  ps,
  TX,
  long,
} from './ui-lib.mjs';
const s = await serve(),
  p = await open(s.url),
  pdf = await makePdf(ps([...TX.tr, ...TX.en]));
const ENG = /\b(?:the|is|not|file|error|failed|zip|invalid|cannot|undefined|null|NaN)\b/i,
  NEXT = /dene\.|seç|kaydet|yükle|uygula|ekle\.|yaz\.|vermez/;
const works = async () => {
  await p.fill('#txt', TX.tr[0]);
  await p.click('#run');
  await settled(p);
  const S = await state(p);
  ok(S?.done && S.n === 1 && !S.fail, 'hatadan sonra yeni metin incelenemedi: ' + JSON.stringify([S, await err(p)]));
  await p.click('#new');
  await p.fill('#txt', '');
};
const bad = async (name, data, re) => {
  await file(p, name, data);
  await settled(p, 20000);
  const e = await err(p);
  ok(e, 'ileti yok');
  ok(re.test(e), 'beklenmeyen ileti: ' + e);
  ok(!ENG.test(e), 'İngilizce ileti: ' + e);
  ok(NEXT.test(e), 'sonraki adım yok: ' + e);
  is(await p.isVisible('#prog'), false, 'ilerleme çubuğu');
  ok(await p.isVisible('#pick'), 'başlangıç ekranı görünmüyor');
  await works();
};
const good = async (name, data, f) => {
  await file(p, name, data);
  await p.waitForFunction(
    (n) => (window.__d()?.done && window.__d().name === n) || !document.getElementById('err').hidden,
    name,
    { timeout: 20000 },
  );
  is(await err(p), null, 'ileti');
  await f(await state(p));
  await p.click('#new');
};
const text = async (t) => {
  await p.fill('#txt', t);
  await p.click('#run');
  await settled(p);
};

await test('a PDF opens and its two languages are told apart', () =>
  good('iyi.pdf', pdf, (S) => is(S.l, ['tr', 'tr', 'en', 'en'])));
await test('PDF with a password: wrong one first, then the right one', async () => {
  await file(p, 'kilitli.pdf', lock(pdf, 'dogru'));
  await p.waitForSelector('#pw');
  ok(/parola korumalı/.test(await err(p)));
  is(await p.evaluate(() => document.activeElement.id), 'pw', 'odak');
  await p.keyboard.type('yanlis');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => /Parola yanlış/.test(document.getElementById('err').innerText));
  is(await p.evaluate(() => document.activeElement.id), 'pw', 'odak');
  is(await p.isVisible('#prog'), false, 'ilerleme çubuğu');
  await p.keyboard.type('dogru');
  await p.click('#err button');
  await p.waitForFunction(() => window.__d()?.done);
  is((await state(p)).n, 4);
  is(await err(p), null);
  await p.click('#new');
});
await test('leaving the password prompt and pasting text instead', async () => {
  await file(p, 'kilitli.pdf', lock(pdf, 'dogru'));
  await p.waitForSelector('#pw');
  await works();
  is(await err(p), null);
});
await test('PDF workers are closed', async () => {
  await file(p, 'kilitli.pdf', lock(pdf, 'dogru'));
  await p.waitForSelector('#pw');
  for (let i = 0; i < 3; i++) {
    await p.fill('#pw', 'yanlis');
    await p.keyboard.press('Enter');
    await p.waitForFunction(
      () => /Parola yanlış/.test(document.getElementById('err').innerText) && !document.getElementById('pw').value,
    );
  }
  await works();
  await file(p, 'iyi.pdf', pdf);
  await settled(p);
  await p.click('#new');
  await p.waitForTimeout(100);
  is(p.workers().length, 0);
});
await test('broken PDF', () => bad('bozuk.pdf', '%PDF-1.4 bozuk', /bozuk/));
await test('half-downloaded PDF', () => bad('yarim.pdf', pdf.subarray(0, pdf.length >> 1), /yarım inmiş/));
await test('another kind of file with a PDF extension', () => bad('sahte.pdf', Buffer.alloc(5000, 7), /PDF değil/));
await test('scanned PDF', async () => bad('tarama.pdf', await makeScan(), /seçilebilir metin yok/));
for (const x of ['pdf', 'docx', 'txt']) await test('boş ' + x, () => bad('bos.' + x, Buffer.alloc(0), /dosya boş/));
await test('old .doc', () => bad('eski.doc', Buffer.from('d0cf11e0a1b11ae1', 'hex'), /\.docx olarak/));
await test('Word file with a password (or a .doc named .docx)', () =>
  bad('kilitli.docx', Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(3000)]), /parola korumalı/));
await test('broken .docx', () => bad('bozuk.docx', 'bozuk', /bozuk olabilir/));
await test('unsupported file types', async () => {
  for (const n of ['resim.png', 'yazi.odt', 'yazi.rtf', 'sayfa.html']) await bad(n, 'x', /dosya türü okunamıyor/);
  await bad('tez.tex', '\\section{Giriş}', /PDF’yi seç/);
});
await test('intact .docx', async () => good('iyi.docx', await makeDocx(TX.tr), (S) => is([S.n, S.lang], [2, 'tr'])));
await test('a .docx named .doc opens', async () => good('iyi.doc', await makeDocx(TX.tr), (S) => is(S.n, 2)));
for (const [k, b] of [
  ['windows-1254', to1254(TX.tr.join('\r\n\r\n'))],
  ['UTF-16', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(TX.tr.join('\r\n\r\n'), 'utf16le')])],
  ['UTF-8, BOM’lu', Buffer.from('\ufeff' + TX.tr.join('\n\n'))],
])
  await test('TXT ' + k, () =>
    good('metin.txt', b, async (S) => {
      is([S.n, S.lang], [2, 'tr']);
      const t = await p.innerText('#doc');
      ok(
        t.startsWith(TX.tr[0].slice(0, 60)) && t.includes('zorlandığını söylemiştir'),
        'Türkçe harfler bozuk: ' + t.slice(0, 80),
      );
    }),
  );
await test('text under 60 words', async () => {
  await text('Bu kısa bir metin. Yalnız birkaç kelime var ve hüküm için yetmez.');
  const e = await err(p);
  ok(/en az 60 kelime/.test(e) && /ekle\.$/.test(e), e);
  is(await state(p), null);
  await works();
});
await test('empty text field', async () => {
  await p.fill('#txt', '  ');
  await p.click('#run');
  ok(/Önce metni yapıştır/.test(await err(p)));
  await works();
});
await test('unsupported languages get no verdict', async () => {
  for (const l of ['fr', 'es', 'nl', 'az', 'it', 'pt', 'ru', 'ar']) {
    await text(TX[l].join('\n\n'));
    const e = await err(p);
    ok(e && /yalnız bu üç dilde/.test(e), l + ': ' + (e || 'hüküm verildi ' + JSON.stringify((await state(p)).v)));
    await works();
  }
});
await test('three languages mixed', async () => {
  await text([...TX.tr, ...TX.en, ...TX.de].join('\n\n'));
  const S = await state(p);
  is(S.l, ['tr', 'tr', 'en', 'en', 'de']);
  is(S.warn, '');
  is(
    await p.$$eval('#doc p[data-u]', (a) => a.map((x) => x.querySelector('span[lang]')?.lang || '')),
    ['', '', 'en', 'en', 'de'],
    'lang attribute',
  );
  await p.click('#new');
});
await test('paragraphs in other languages inside a Turkish text get no verdict', async () => {
  await text([TX.tr[0], TX.fr[0], TX.ru[0], TX.it[0], TX.pt[0], TX.ar[0], TX.tr[1]].join('\n\n'));
  const S = await state(p);
  is(
    S.v.map((x) => x === 'none'),
    [false, true, true, true, true, true, false],
  );
  ok(/^5 paragraf Türkçe, İngilizce ya da Almanca görünmediği için incelenmedi\.$/.test(S.warn), S.warn);
  await p.click('#new');
});
await test('PDF with more than 50 pages', async () => {
  const b = await makePdf(
    Array.from(
      { length: 60 },
      (_, i) =>
        `<h2>${i + 1}. Bölüm başlığı</h2>${ps(
          long(5)
            .split('\n\n')
            .map((t) => t + ' ' + (i + 1)),
        )}`,
    ).join(''),
  );
  const t = Date.now();
  await file(p, 'uzun.pdf', b);
  await settled(p, 120000);
  const S = await state(p);
  ok(S?.done && !S.fail, 'bitmedi ' + (await err(p)));
  const n = await p.evaluate(() => window.__d().pages);
  ok(n >= 50, 'sayfa ' + n);
  ok(S.n > 100, 'paragraf ' + S.n);
  is(await p.evaluate(() => document.querySelectorAll('#map button').length), S.n);
  console.log(`         ${n} sayfa, ${S.n} paragraf, ${Date.now() - t} ms (sahte model)`);
  await p.click('#new');
  await works();
});
is(p.errors, [], 'page errors');
s.close();
await end();
