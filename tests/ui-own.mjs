// Personal setting: the threshold only rises, needs twenty paragraphs, goes back when deleted, and its effect is stated in the result and the report.
import { serve, open, settled, state, test, is, ok, end, TX, long, lock, makePdf, makeScan, ps } from './ui-lib.mjs';
import fs from 'fs';
const s = await serve();
const T = 't=>/ [135]\\. örnek/.test(t)?"ai":"human"'; // samples 1, 3 and 5 look AI-written
const own = (p) => p.innerText('#v-kendi'),
  add = async (p, F, re) => {
    await p.click('nav [data-v=kendi]');
    await p.setInputFiles(
      '#kf',
      F.map(([name, b]) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(b) })),
    );
    await p.waitForFunction((r) => new RegExp(r).test(document.getElementById('v-kendi').innerText), re, {
      timeout: 30000,
    });
    return own(p);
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
    }),
  ana = async (p, t) => {
    await p.click('nav [data-v=analiz]');
    if (await p.isVisible('#new')) await p.click('#new');
    await p.fill('#txt', t);
    await p.click('#run');
    await settled(p);
    return state(p);
  },
  say = (S) => S.v.filter((x) => x === 'ai').length;
const esik = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('aidet:kendi')));

await run(
  'fewer than twenty paragraphs do not change the threshold, the missing number is shown',
  { fake: { kind: T } },
  async (p) => {
    const t = await add(p, [['a.txt', long(12)]], '12 paragraf eklendi');
    ok(/8 paragraf daha gerekiyor\. Eşik henüz değişmedi/.test(t), t);
    const S = await ana(p, long(6));
    is(say(S), 3);
    ok(!/Eşik/.test(S.warn), S.warn);
  },
);
await run(
  'files add up, the threshold rises, result and report say so, deleting restores it',
  { fake: { kind: T } },
  async (p) => {
    await add(p, [['a.txt', long(12)]], '12 paragraf eklendi');
    const t = await add(p, [['b.txt', long(24).split('\n\n').slice(12).join('\n\n')]], 'Eklediğin 24');
    ok(
      /24 paragraftan 3’ü yanlışlıkla AI’ye benziyor çıktı \(%13\)\. Eşik yükseltildi: artık bu örneklerin en çok %5’i işaretlenir\./.test(
        t,
      ),
      t,
    );
    const S = await ana(p, long(24));
    ok(say(S) <= 1, 'işaret ' + say(S));
    ok(/Eşik, Türkçe için senin yazım örneklerine göre yükseltildi/.test(S.warn), S.warn);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
    ok(
      /Eşik, Türkçe için kişisel yazım örneklerine göre yükseltildi; bu yüzden varsayılan ayardan daha az paragraf işaretlenir/.test(
        fs.readFileSync(await d.path(), 'utf8'),
      ),
      'rapor eşiği söylemiyor',
    );
    await p.click('nav [data-v=kendi]');
    await p.click('text=Bu ayarı sil');
    ok(/Türkçe ayarı silindi/.test(await own(p)));
    is(await esik(p), {});
    await p.click('nav [data-v=analiz]');
    const N = await state(p);
    is(say(N), 3, 'açık belge yenilenmedi');
    is(N.warn, '');
  },
);
await run('an open document is judged again when the setting changes', { fake: { kind: T } }, async (p) => {
  is(say(await ana(p, long(24))), 3);
  await add(p, [['a.txt', long(24)]], 'Eşik yükseltildi');
  await p.click('nav [data-v=analiz]');
  ok(say(await state(p)) <= 1);
});
await run(
  'without mistakes the threshold stays as it is and never drops',
  { fake: { kind: 't=>"human"' } },
  async (p) => {
    const t = await add(p, [['a.txt', long(22)]], 'Eklediğin 22');
    ok(/hiçbiri AI’ye benziyor çıkmadı\. Eşiği değiştirmeye gerek yok/.test(t), t);
    const K = await esik(p);
    ok(
      K.tr.s.every((x) => x < -3),
      'puanlar eşikten uzak olmalı',
    );
    await p.evaluate(() => (window.__fake.kind = (t) => (/ 2\. örnek/.test(t) ? 'ai' : 'human')));
    const S = await ana(p, long(6));
    is([say(S), S.warn], [1, '']);
  },
);
await run(
  'tampered storage cannot lower the threshold',
  {
    fake: { kind: T },
    init: () => {
      fetch('model.json')
        .then((r) => r.json())
        .then((m) =>
          localStorage.setItem(
            'aidet:kendi',
            JSON.stringify({
              tr: {
                v: [m.version, m.probe.b, ...m.langs.tr.thr.ai].map((x) => x.toFixed?.(4) ?? x).join('|'),
                shift: -9,
                s: Array(30).fill(-50),
              },
            }),
          ),
        );
    },
  },
  async (p) => {
    await p.waitForFunction(() => localStorage.getItem('aidet:kendi'));
    await p.reload();
    await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
    const S = await ana(p, long(6));
    is([say(S), S.warn], [3, '']);
    ok(
      /hiçbiri AI’ye benziyor çıkmadı/.test(
        await p.evaluate(
          () => document.getElementById('v-kendi').innerText || document.getElementById('v-kendi').textContent,
        ),
      ),
      'kayıt okunmadı',
    );
  },
);
await run('if it is often wrong, the tool says not to rely on it', { fake: { kind: 't=>"ai"' } }, async (p) => {
  ok(
    /Araç bu üslupta çok sık yanılıyor, sonuçlarına güvenme/.test(await add(p, [['a.txt', long(22)]], 'Eklediğin 22')),
  );
});
await run('the same file does not count twice', {}, async (p) => {
  await add(p, [['a.txt', long(12)]], '12 paragraf eklendi');
  const t = await add(p, [['kopya.txt', long(12)]], 'daha önce eklenmiş');
  ok(/kopya\.txt: bu dosya daha önce eklenmiş/.test(t) && /8 paragraf daha gerekiyor/.test(t), t);
});
await run('an unreadable file is named and does not affect the others', {}, async (p) => {
  const pdf = await makePdf(ps(TX.tr));
  const t = await add(
    p,
    [
      ['kilitli.pdf', lock(pdf, 'x')],
      ['tarama.pdf', await makeScan()],
      ['kisa.txt', 'kısa'],
      ['eski.doc', 'x'],
      ['bozuk.docx', 'x'],
      ['iyi.txt', long(21)],
    ],
    'Eklediğin 21',
  );
  for (const r of [
    /kilitli\.pdf: parola korumalı/,
    /tarama\.pdf: seçilebilir metin yok/,
    /kisa\.txt: en az 60 kelimelik/,
    /eski\.doc: Eski \.doc/,
    /bozuk\.docx: Bu Word dosyası/,
    /21 paragraf eklendi\./,
  ])
    ok(r.test(t), r + ' yok: ' + t);
  is(await p.isEnabled('#kadd'), true);
});
await run('message if the model cannot start, and a later retry works', { fake: { loadFail: 1 } }, async (p) => {
  ok(/Model indirilemedi\. Ölçüm yapılamadı\. İnternet/.test(await add(p, [['a.txt', long(21)]], 'yapılamadı')));
  await add(p, [['a.txt', long(21)]], 'Eklediğin 21');
});
await run('the three languages are kept apart', {}, async (p) => {
  const t = await add(p, [['a.txt', long(21) + '\n\n' + long(20, 'en') + '\n\n' + long(5, 'de')]], 'Almanca');
  ok(
    /Türkçe\s+Eklediğin 21/.test(t) &&
      /İngilizce\s+Eklediğin 20/.test(t) &&
      /Almanca\s+5 paragraf eklendi, 15 paragraf daha/.test(t),
    t,
  );
});
s.close();
await end();
