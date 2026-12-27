// node --test tests/extract.test.mjs
// app/extract.js: PDF, DOCX and plain text -> paragraphs and their kind. The sample texts were written for this repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';
import {
  extractPdf,
  extractDocx,
  textToParas,
  htmlBlocks,
  classify,
  joinLine,
  isCaption,
  isRefHead,
  refish,
} from '../app/extract.js';
import { minipdf, wrap, text } from './fixtures/minipdf.mjs';

const DOC = {
  doc: {
    verbosity: 0,
    cMapUrl: 'node_modules/pdfjs-dist/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/',
  },
};
const fix = (f) => new URL('./fixtures/' + f, import.meta.url),
  bytes = (f) => new Uint8Array(fs.readFileSync(fix(f))),
  json = (f) => JSON.parse(fs.readFileSync(fix(f), 'utf8'));
const flat = (s) => s.replace(/\s+/g, ' ').trim(),
  kindOf = (P, s) => P.find((p) => p.text.includes(s))?.kind;
const body = (P) => P.filter((p) => p.kind === 'body').map((p) => p.text),
  used = (P) => P.filter((p) => p.kind === 'body' || p.kind === 'list').map((p) => p.text);
const pdf = (pages) => extractPdf(pdfjs, minipdf(pages), DOC);
// hand-written text items instead of pdf.js: for letters missing from Helvetica and for broken files
const it = (s, x, y, h = 10, o = {}) => ({
  str: s,
  transform: [h, 0, 0, h, x, y],
  width: s.length * h * 0.5,
  height: h,
  fontName: 'f',
  ...o,
});
const fake = (pages, view = [0, 0, 595, 842]) =>
  extractPdf(
    {
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: pages.length,
          getPage: async (p) => ({ view, getTextContent: async () => ({ items: pages[p - 1] }), cleanup() {} }),
        }),
        destroy() {},
      }),
    },
    new Uint8Array(1),
    {},
  );
const lines = (t, x, y, n = 88, h = 10, o) => wrap(t, n).map((l, k) => it(l, x, y - k * h * 1.3, h, o));
const T = (...a) => a.map((t) => ({ t })),
  H = (t) => ({ t, k: 'head' });

const EN = [
  'The survey was carried out in four schools during the spring term and covered every pupil who had joined the reading programme in the previous autumn. Teachers filled in a short form after each lesson, and the forms were collected at the end of the week by the research team.',
  'Most of the pupils read for pleasure at least twice a week, although the time they spent on a book varied a great deal from one class to the next. The pattern did not change when the smaller schools were left out of the analysis.',
  'Parents were asked to describe the books they kept at home. Fewer than half of them could name a title that their child had finished in the last month, and several said that they had stopped asking about it.',
  'We returned to two of the schools in June. By then the library had moved to a brighter room, the shelves were lower, and the pupils who used to wait at the door were choosing their own books.',
];
const TR = [
  'Okuma alışkanlığı üzerine yapılan çalışmalar, çocukların evde gördüğü davranışların belirleyici olduğunu gösteriyor. Bu çalışmada dört ilçedeki okullardan toplanan veriler incelenmiş ve sonuçlar ayrı ayrı tartışılmıştır.',
  'Geliştirilmesi gereken yönlerin başında okul kitaplıkları geliyor. Öğretmenlerin çoğu kitaplığın haftada yalnız bir gün açık kaldığını, bu yüzden öğrencilerin ödünç kitap almakta zorlandığını belirtti.',
  'Kabul edilen görüşe göre evdeki kitap sayısı tek başına yeterli değildir. Çocuğun okuyan bir yetişkin görmesi daha güçlü bir etki yaratmaktadır ve bu etki yaşla birlikte azalmamaktadır.',
];
const DE = [
  'Angenommen wird dabei, dass die Kinder das Verhalten der Eltern übernehmen. Die Befragung fand im Frühjahr statt und umfasste alle Schulen des Bezirks, die sich im Vorjahr am Programm beteiligt hatten.',
];

// ------------------------------------------------------------------ documents
const check = (P, truth) => {
  const got = body(P).map(flat);
  assert.deepEqual(got, truth.body.map(flat));
  const u = used(P);
  for (const j of truth.junk)
    assert.ok(!u.some((t) => t.includes(flat(j)) && flat(j).split(' ').length > 2), 'gövdede: ' + j);
};

test('German thesis, PDF: all 19 paragraphs complete, in order and free of other text', async () => {
  const r = await extractPdf(pdfjs, bytes('de-arbeit.pdf'), DOC);
  check(r.paras, json('de-arbeit.truth.json'));
  assert.equal(r.scanned, false);
  assert.ok(body(r.paras)[0].includes('Nord- und Süddeutschland'));
  assert.equal(kindOf(r.paras, 'Vgl. Institut für Wohnen'), 'note');
  assert.equal(kindOf(r.paras, 'Keller, M. (2006)'), 'ref');
  assert.equal(kindOf(r.paras, 'Abbildung 1: Aufbau'), 'caption');
  const i = r.paras.findIndex((p) => p.text === 'Literaturverzeichnis' && p.kind === 'heading'),
    j = r.paras.findIndex((p) => p.text.startsWith('Die Haushalte erhielten den Fragebogen'));
  assert.ok(i > 0 && j > i && r.paras[j].kind === 'body', 'kaynakçadan sonraki ek metindir');
  assert.ok(
    r.paras.some((p) => p.kind === 'body' && p.endPage > p.page),
    'sayfa sonunda bölünen paragraf birleşir',
  );
});

test('German thesis, DOCX: footnotes, tables, lists and the automatic table of contents are set apart', async () => {
  const b = fs.readFileSync(fix('de-arbeit.docx')),
    r = await extractDocx(mammoth, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)),
    n = (k) => r.paras.filter((p) => p.kind === k).length;
  check(r.paras, json('de-arbeit.truth.json'));
  assert.equal(n('note'), 3);
  assert.equal(n('ref'), 7);
  assert.equal(n('table'), 1);
  assert.equal(n('list'), 3);
  assert.ok(n('toc') >= 8);
  assert.ok(!r.paras.some((p) => p.text.includes('\u00ad')));
});

test('Turkish article, PDF: two columns, article info and abstract side by side', async () => {
  const r = await extractPdf(pdfjs, bytes('tr-makale.pdf'), DOC);
  check(r.paras, json('tr-makale.truth.json'));
});

// ------------------------------------------------------------------ page layout (real pdf.js)
const col = (a, b, o) =>
  text(wrap(a, 38), { fs: 10, ld: 12, ...o }) + '\n' + text(wrap(b, 38), { fs: 10, ld: 12, ...o, y: o.y - 130 });

test('columns are read from left to right', async () => {
  const r = await pdf([{ ops: col(EN[0], EN[1], { x: 60, y: 770 }) + '\n' + col(EN[2], EN[3], { x: 320, y: 770 }) }]);
  assert.deepEqual(body(r.paras), EN);
});

test('landscape, rotated and shifted pages', async () => {
  const at = (x, y, dx, dy, m) =>
      text(wrap(EN[0], 86), { x, y, m }) + '\n' + text(wrap(EN[1], 86), { x: x + dx, y: y + dy, m }),
    want = [EN[0], EN[1]];
  const up = [1, 0, 0, 1],
    ccw = [0, 1, -1, 0],
    cw = [0, -1, 1, 0],
    flip = [-1, 0, 0, -1];
  for (const [name, page] of Object.entries({
    yatay: { w: 842, h: 595, ops: at(70, 520, 0, -90, up) },
    'Rotate 90, metin düz': { rotate: 90, ops: at(70, 770, 0, -90, up) },
    'metin yukarı akıyor': { ops: at(100, 70, 90, 0, ccw) },
    'yukarı akıyor, Rotate 90': { rotate: 90, ops: at(100, 70, 90, 0, ccw) },
    'aşağı akıyor, Rotate 270': { rotate: 270, ops: at(500, 770, -90, 0, cw) },
    'baş aşağı, Rotate 180': { rotate: 180, ops: at(520, 70, 0, 90, flip) },
    'MediaBox (-100,-200)': { box: [-100, -200, 495, 642], ops: at(-30, 570, 0, -90, up) },
  }))
    assert.deepEqual(body((await pdf([page])).paras), want, name);
});

test('empty documents, single pages and documents with blank pages', async () => {
  const pg = (t) => ({ ops: text(wrap(t, 86)) });
  let r = await pdf([{ ops: '' }]);
  assert.deepEqual([r.pages, r.emptyPages, r.scanned, r.paras.length], [1, 1, true, 0]);
  r = await pdf([pg(EN[0])]);
  assert.deepEqual(body(r.paras), [EN[0]]);
  assert.equal(r.scanned, false);
  r = await pdf([pg(EN[0]), { ops: '' }, pg(EN[1])]);
  assert.deepEqual(body(r.paras), [EN[0], EN[1]]);
  assert.equal(r.emptyPages, 1);
  assert.deepEqual(
    r.paras.map((p) => p.page),
    [1, 3],
  );
});

test('running heads and page numbers are dropped, paragraphs split by a page break are joined', async () => {
  const L = wrap(EN.join(' '), 80),
    P = [];
  for (let k = 0; k < 4; k++)
    P.push({
      ops:
        text(['Journal of Reading Studies 12 (2019) 45-60'], { y: 800, fs: 9 }) +
        '\n' +
        text(L.slice(k * 3, k * 3 + 3), { y: 760 }) +
        '\n' +
        text([String(45 + k)], { x: 300, y: 40, fs: 9 }),
    });
  assert.ok([2, 5, 8].every((k) => !L[k].endsWith('.')));
  const r = await pdf(P);
  assert.deepEqual(body(r.paras), [EN.join(' ')]);
  assert.equal(r.paras[0].endPage, 4);
});

test('the pdf.js task is closed for documents that cannot be opened or are abandoned, and the real error is passed on', async () => {
  let shut = 0;
  const api = (promise, bad) => ({
      getDocument: () => ({
        promise,
        destroy() {
          shut++;
          if (bad) return Promise.reject(new Error('kapanmadı'));
        },
      }),
    }),
    wait = () => new Promise((r) => setTimeout(r, 5));
  await assert.rejects(
    extractPdf(
      api(Promise.reject(Object.assign(new Error('parola'), { name: 'PasswordException' })), true),
      new Uint8Array(1),
    ),
    { name: 'PasswordException' },
  );
  await wait();
  assert.equal(shut, 1);
  await assert.rejects(
    extractPdf(api(Promise.resolve({ numPages: 1 })), new Uint8Array(1), { alive: () => false }),
    /durduruldu/,
  );
  await wait();
  assert.equal(shut, 2);
  await assert.rejects(extractPdf(pdfjs, new TextEncoder().encode('bu bir PDF değil'), DOC), {
    name: 'InvalidPDFException',
  });
});

// ------------------------------------------------------------------ repairing text items
test('hidden text layer, line numbers, footnote marks and exponents', async () => {
  const old =
    'Bu eski taslak metni sayfanın altında kalmış ve üzeri kapatılmıştır, okuyan kişi bunu hiçbir zaman göremez. '.repeat(
      6,
    );
  let r = await fake([
    [...lines(old.trim(), 62, 768, 84, 10, { fontName: 'g' }), ...lines([...TR, ...EN].join(' '), 60, 770)],
  ]);
  assert.ok(!r.paras.some((p) => p.text.includes('taslak')));
  assert.deepEqual(body(r.paras), [[...TR, ...EN].join(' ')]);
  const L = lines([...EN, ...EN].join(' '), 90, 780, 30, 10);
  r = await fake([[...L, ...L.map((l, k) => it(String(k + 1), 40, l.transform[5], 8))]]);
  assert.ok(body(r.paras)[0].startsWith(EN[0]), 'kenardaki satır numaraları metne karışmaz');
  r = await fake([
    [
      it('Alan 40 m', 60, 700),
      it('2', 105, 704, 6),
      it('olarak ölçüldü', 111, 700),
      it('1', 182, 704, 6),
      it('ve bütün odalarda aynı sonuç bulundu.', 190, 700),
    ],
  ]);
  assert.equal(r.paras[0].text, 'Alan 40 m2 olarak ölçüldü ve bütün odalarda aynı sonuç bulundu.');
});

test('fonts that deliver glyph numbers instead of letters are decoded', async () => {
  const g = (s) => [...s].map((c) => String.fromCharCode(c.charCodeAt(0) - 29)).join(''),
    t = EN[0].replace(/[(),']/g, '');
  const r = await fake([lines(t, 60, 770, 80).map((i) => ({ ...i, str: g(i.str) }))]);
  assert.deepEqual(body(r.paras), [t]);
});

test('NUL, private use area, decomposed letters, old Turkish encoding', async () => {
  let r = await fake([
    [
      it(
        'The value of \uf061 was fixed\u0000 at 0\u200b.05 before the data were seen by any of the two coders.',
        60,
        740,
      ),
    ],
  ]);
  assert.equal(r.paras[0].text, 'The value of α was fixed at 0.05 before the data were seen by any of the two coders.');
  r = await fake([lines(TR[0].normalize('NFD'), 60, 770)]);
  assert.deepEqual(body(r.paras), [TR[0]]);
  r = await fake([lines(TR[1].replace(/ş/g, 'Ģ').replace(/İ/g, 'Ġ'), 60, 770)]);
  assert.deepEqual(body(r.paras), [TR[1]]);
  r = await fake([
    [
      { str: 'Boyutu bilinmeyen parça', transform: [0, 0, 0, 0, 60, 700], width: 0, height: 0, fontName: 'f' },
      { str: 'x', transform: [10, 0, 0, 10, 60, 600], width: NaN, height: 10 },
      { type: 'beginMarkedContent' },
    ],
  ]);
  assert.ok(Array.isArray(r.paras));
});

// ------------------------------------------------------------------ hyphens at line ends
test('hyphens at line ends', () => {
  const lex = { w: new Set(['self-reported', 'reported', 'effizient']), p: new Set(['self']) };
  for (const [a, b, want, l] of [
    ['in Nord-', 'und Süddeutschland', 'in Nord- und Süddeutschland'],
    ['Haupt-', 'oder Nebenfach', 'Haupt- oder Nebenfach'],
    ['çalış-', 'mada görülen', 'çalışmada görülen'],
    ['COVID-', '19 salgını', 'COVID-19 salgını'],
    ['die Ma\u00ad', 'schine läuft', 'die Maschine läuft'],
    ['from left-', 'to-right scripts', 'from left-to-right scripts'],
    ['the state-', 'of-the-art model', 'the state-of-the-art model'],
    ['the self-', 'reported data', 'the self-reported data', lex],
    ['effi-', 'zient genug', 'effizient genug', lex],
    ['Baden-', 'Württemberg', 'Baden-Württemberg'],
    ['iki ayrı', 'satır', 'iki ayrı satır'],
    ['2010-', '2015 dönemi', '2010-2015 dönemi'],
  ])
    assert.equal(joinLine(a, b, l), want);
});

// ------------------------------------------------------------------ patterns
test('captions are told apart from sentences that start with "Tablo 1 gösteriyor"', () => {
  for (const t of [
    'Tablo 1. Katılımcıların dağılımı',
    'Table 2: Results of the survey',
    'Abbildung 3: Aufbau der Messstrecke',
    'Şekil 4 Okulların konumu',
    'Tablo 5',
    'Fig. 2 (a) Overall view',
    'Kaynak: Yazar tarafından hazırlanmıştır',
    'TABLO 2.1. ÖĞRENCİ SAYILARI',
  ])
    assert.equal(isCaption(t), true, t);
  for (const t of [
    'Tablo 1’de görüldüğü gibi okulların çoğu merkezdedir.',
    "Şekil 7'de sonuçlar verilmiştir.",
    'Table 1 shows the results of the survey.',
    'Figure 4 is a good example of this.',
    'Abbildung 1 zeigt den Aufbau.',
    'Tabelle 2 enthält die Werte.',
    'Şekil 7 incelendiğinde artış görülmektedir.',
    'Kaynaklar arasında fark yoktur.',
    'Tables were cleaned.',
  ])
    assert.equal(isCaption(t), false, t);
});

test('reference headings', () => {
  for (const t of [
    'KAYNAKÇA',
    'Kaynaklar',
    'KAYNAKLAR (REFERENCES)',
    '5. KAYNAKÇA',
    'K A Y N A K Ç A',
    'References',
    'REFERENCES:',
    'VI. References',
    'Literaturverzeichnis',
    '7 Literatur',
    'Quellen- und Literaturverzeichnis',
    'Kaynaklar ve Referanslar',
    'YARARLANILAN KAYNAKLAR',
  ])
    assert.equal(isRefHead(t), true, t);
  for (const t of [
    'Kaynakların Yönetimi',
    'literature.',
    'References to earlier work are rare in this field.',
    'Literatur und Forschungsstand',
    'Enerji Kaynakları',
  ])
    assert.equal(isRefHead(t), false, t);
});

test('references are told apart from sentences that start with an author name', () => {
  for (const t of [
    'Demir, A. (2014). Okuma ve aile. Eğitim Dergisi, 12(3), 45-60.',
    'Yansong Feng and Mirella Lapata. 2010. Visual information in meaning. In Proceedings of the meeting.',
    '[12] Takita, T., Ikeda, J., 1998. Contraction in the dog. J Nerv Syst. 71, 69-74.',
    'Rich Caruana. Multitask learning. Machine Learning, 1997.',
    'Jia Deng, Wei Dong, and Li Li. A large image database for the study of scenes. In CVPR, 2009.',
    'Weber, T.; Yildiz, E. (2020): Lüftungsverhalten im Winter. Berlin: Musterverlag.',
  ])
    assert.equal(refish(t, true), true, t);
  for (const t of [
    'Demir ve Kaya (2015) tarafından yapılan çalışmada öğretmenlerin görüşleri alınmış ve benzer bulgulara ulaşılmıştır.',
    'Karakterlerin giysileri dizinin bütünlüğünü ve kimliklerini daha belirgin kılmaktadır. Bu unsurlar izleyici tarafından benimsenmektedir (Güngör Kılıç, 2022, ss. 104-105).',
    'In (Kim and Rush, 2016), the author first introduces a method that is widely used today.',
    'Amr bin Zer’a, Amr bin Cerir’den Hz. Peygamber’in şöyle dediğini rivayet etmiştir ve bu rivayet yaygındır.',
    'Cohesion Theory: Halliday (1971) pointed out that cohesion depends on the relation between words.',
    TR[0],
    EN[1],
  ])
    assert.equal(refish(t, true), false, t);
});

// ------------------------------------------------------------------ kinds
test('a masthead line needs a date or a colon to count as one', () => {
  const P = classify(
    T(
      'Geliş Tarihi: 12.03.2020',
      'Received 3 May 2019',
      'Sorumlu yazar: Ali Demir',
      'Anahtar Kelimeler: okuma, aile, okul',
      ...TR,
      ...DE,
      'Published studies on this subject are few, and most of them deal with older pupils. We therefore begin with a short review of what teachers say about reading at home.',
    ),
  );
  assert.deepEqual(
    P.slice(0, 4).map((p) => p.kind),
    ['front', 'front', 'front', 'front'],
  );
  assert.equal(body(P).length, 5);
});

test('an appendix after the references is text, the references are not', () => {
  const refs = [
    'Marco Baroni, Georgiana Dinu, and Anna Kaya. 2014. Do not count, predict: a comparison of the two families of models. In ACL.',
    'Daniel Abondolo. 2015. The Uralic Languages. Routledge.',
    'Jia Deng, Wei Dong, and Li Li. A large image database for the study of objects and of scenes. In CVPR, 2009.',
    'Demir, A. (2014). Okuma ve aile. Eğitim Dergisi, 12(3), 45-60.',
    'Rich Caruana. Multitask learning. Machine Learning, 1997.',
  ];
  for (const head of ['Appendix A', 'Ek 1. Görüşme Formu', 'Anhang', 'Supplementary details of the interviews']) {
    const P = classify([
      H('Giriş'),
      ...T(TR[0], EN[0]),
      H('KAYNAKLAR (REFERENCES)'),
      ...T(...refs),
      H(head),
      ...T(EN[1], EN[2]),
    ]);
    assert.deepEqual(body(P), [TR[0], EN[0], EN[1], EN[2]], head);
    assert.equal(P.filter((p) => p.kind === 'ref').length, refs.length);
  }
  let P = classify([H('Results'), ...T(EN[0], EN[1], ...refs)]);
  assert.deepEqual(body(P), [EN[0], EN[1]], 'başlığı olmayan kaynakça');
  P = classify([
    H('Results'),
    ...T(EN[0], EN[1], EN[2]),
    H('Notes'),
    ...T('See the report of the ministry, which gives the figures for every district.', 'Ibid., p. 12.', EN[3]),
  ]);
  assert.deepEqual(body(P), [EN[0], EN[1], EN[2]], 'sonnotlar');
  P = classify([
    H('Results'),
    ...T(EN[0], 'The change is small but it has to be watched closely over the next few years.'),
    H('Bibliographie der Schule'),
    ...T(...refs),
  ]);
  assert.equal(body(P)[1]?.slice(0, 10), 'The change', 'girdi dizisi önceki bölümün son paragrafını yutmaz');
});

test('short paragraphs with in-text citations and page numbers are not taken for references', () => {
  const P = [
    'Karakterlerin giysileri dizinin bütünlüğünü ve kimliklerini daha belirgin kılmaktadır. Bu unsurlar izleyici tarafından benimsenmektedir (Kılıç, 2022, ss. 104-105).',
    'Zeytin sözcüğünün kökeni üzerine farklı görüşler vardır. Araştırmacıların çoğu sözcüğün doğudan geldiğini kabul etmektedir (Aksoy 1998: 41-44).',
    'Akıl ve manevi kapasite açısından insanın üstün yaratıldığı bu metinlerde sıkça yinelenir (Yıldız, 2016, s. 263-264).',
  ];
  assert.deepEqual(body(classify(T(...P))), P);
});

test('thesis with references after every chapter: short paragraphs of the next chapter stay text', () => {
  const ref = [
      'Demir, A. (2014). Okuma ve aile. Eğitim Dergisi, 12(3), 45-60.',
      'Kaya, B. (2016). Kitaplık kültürü. Ankara: Örnek Yayınları.',
    ],
    short = [
      'Demir ve Kaya (2015) Ankara Üniversitesi öğrencileriyle yaptıkları çalışmada aynı sonuca ulaşmış ve bu bulguyu iki yıl sonra yinelemiştir.',
      'Next, we provide further results for the 2009 survey, because the report of the university press is not easy to find today.',
    ];
  const P = classify([
    H('1. Giriş'),
    ...T(TR[0]),
    H('Kaynaklar'),
    ...T(...ref),
    H('2. Yöntem'),
    ...T(TR[1], ...short, TR[2]),
    H('Kaynaklar'),
    ...T(...ref),
    H('3. Sonuç'),
    ...T(EN[0]),
  ]);
  assert.deepEqual(body(P), [TR[0], TR[1], ...short, TR[2], EN[0]]);
  assert.equal(P.filter((p) => p.kind === 'ref').length, 4);
});

test('tables of contents, tables, equations and short pieces stay out of the body', () => {
  const P = classify([
    H('İÇİNDEKİLER'),
    ...T('1. Giriş ........................ 3', '2. Yöntem ...................... 7'),
    H('1. Giriş'),
    ...T(TR[0], 'x = a + b × c − d ≤ 0', '12 14 15,2 18 20 21,4 33', 'ali.demir@ornek.edu.tr', TR[1]),
  ]);
  assert.deepEqual(body(P), [TR[0], TR[1]]);
  assert.deepEqual(P.filter((p) => p.kind === 'toc').length, 2);
  assert.equal(kindOf(P, '12 14'), 'table');
  assert.equal(kindOf(P, 'x = a'), 'eq');
});

test('a paragraph interrupted by a figure is joined, separate paragraphs are not', async () => {
  const w = EN[0].split(' '),
    a = w.slice(0, 15).join(' '),
    b = w.slice(15).join(' ');
  let P = classify([
    { t: a, k: 'text', h: 10, full: true },
    { t: 'Figure 2. The four schools', k: 'cap', h: 9 },
    { t: b, k: 'text', h: 10, full: true },
    { t: EN[1], k: 'text', h: 10 },
  ]);
  assert.deepEqual(body(P), [EN[0], EN[1]]);
  P = classify(T(EN[0], EN[1]));
  assert.equal(body(P).length, 2);
});

// ------------------------------------------------------------------ plain text and Word
test('plain text: copies with cut lines, one paragraph per line, Markdown, LaTeX', () => {
  const wrapped = [
    '1. Giriş',
    '',
    ...wrap(TR[0], 62),
    ...wrap(TR[1], 62),
    '',
    'KAYNAKÇA',
    '',
    'Demir, A. (2014). Okuma ve aile. Eğitim Dergisi, 12(3), 45-60.',
  ].join('\n');
  let P = textToParas(wrapped);
  assert.equal(body(P).join(' '), TR[0] + ' ' + TR[1]);
  assert.equal(P.at(-1).kind, 'ref'); // lines and split words are joined without losses
  P = textToParas(['Giriş', ...TR, 'Sonuç', EN[0]].join('\r\n'));
  assert.deepEqual(body(P), [...TR, EN[0]]);
  assert.equal(P.filter((p) => p.kind === 'heading').length, 2);
  P = textToParas(
    [
      '# Report',
      '',
      EN[0],
      '',
      '- pupils aged ten to twelve',
      '- one teacher for each class',
      '',
      '```',
      'x = 1',
      '```',
      '',
      EN[1],
    ].join('\n'),
  );
  assert.deepEqual(body(P), [EN[0], EN[1]]);
  assert.equal(P.filter((p) => p.kind === 'list').length, 2);
  assert.ok(!P.some((p) => p.text.includes('x = 1')));
  P = textToParas(
    String.raw`\documentclass{article}\begin{document}\section{Introduction}\label{s}` +
      '\n' +
      EN[0].replace('four schools', String.raw`four schools~\cite{a,b}`) +
      '\n' +
      String.raw`% not
\begin{equation} E = mc^2 \end{equation}` +
      '\n\n' +
      String.raw`\begin{itemize}\item The first school is in the town centre.\end{itemize}` +
      '\n\n' +
      EN[1].replace('twice', String.raw`\emph{twice}`) +
      '\n' +
      String.raw`\begin{thebibliography}{9}\bibitem{a} Demir 2014.\end{thebibliography}\end{document}`,
  );
  assert.deepEqual(body(P), [EN[0], EN[1]]);
  assert.ok(!P.some((p) => /itemize|equation|Demir|\\/.test(p.text)));
});

test('Word HTML: links in the table of contents, nested lists, layout tables, footnotes, exponents', () => {
  const P = classify(
    htmlBlocks(
      `<h1>Bericht</h1><p><a href="#_Toc1">1 Einleitung 3</a></p><p class="toc">2 Methode 5</p><h1><a id="_Toc1"></a>Einleitung</h1><p>${DE[0].replace('Bezirks', 'Bezirks<sup><a href="#footnote-1" id="footnote-ref-1">[1]</a></sup>')} Die Fläche betrug 12 m<sup>2</sup> je Raum &amp; Schule.</p><ul><li>erste Schule<ul><li>mit einer Bibliothek</li></ul></li><li>zweite Schule</li></ul><table><tr><td><p>Schule</p></td><td><p>Zahl</p></td></tr><tr><td><p>A</p></td><td><p>12</p></td></tr></table><table><tr><td><p>${EN[0]}</p></td><td><p>Bild</p></td></tr></table><ol><li id="footnote-1"><p>Die Liste der Schulen steht im Anhang. <a href="#footnote-ref-1">↑</a></p></li></ol>`,
    ),
  );
  assert.deepEqual(body(P), [DE[0] + ' Die Fläche betrug 12 m2 je Raum & Schule.', EN[0]]);
  assert.deepEqual(
    P.map((p) => p.kind).filter((k) => k === 'toc' || k === 'list' || k === 'table' || k === 'note'),
    ['toc', 'toc', 'list', 'list', 'list', 'table', 'note'],
  );
});

// ------------------------------------------------------------------ time: every input must stay linear
test('text without spaces, very long text and broken text finish within seconds', async () => {
  const N = 100000,
    rep = (s) => s.repeat(Math.ceil(N / s.length)).slice(0, N),
    S = {
      boşluksuz: rep('abcdefghij'),
      'uzun satır': rep(EN[0] + ' '),
      tire: rep('ab-'),
      '@': rep('a@b'),
      nokta: rep('a.b.'),
      rakam: rep('12 '),
      'büyük harf': rep('A. B, '),
      parantez: rep('(1990) '),
      aksan: rep('¨u¸s'),
      ters: rep('\\begin{a}{'),
      yıl: rep('Kaya, A. 1999. '),
    };
  for (const [k, s] of Object.entries(S)) {
    const t0 = performance.now();
    textToParas(s);
    classify(htmlBlocks(`<p>${s}</p>`));
    await fake([[it(s, 60, 700)]]);
    const ms = performance.now() - t0;
    assert.ok(ms < 5000, `${k}: ${ms.toFixed(0)} ms`);
  }
});

test('300 pages finish in a few seconds and no text is lost', async () => {
  const W = [...EN, ...TR].join(' ').replace(/[.,]/g, '').toLowerCase().split(' ');
  let s = 7;
  const w = () => W[(s = (s * 16807) % 2147483647) % W.length],
    para = () => 'Burada ' + Array.from({ length: 40 }, w).join(' ') + '.';
  const pages = Array.from({ length: 300 }, (_, k) => [
    it('Okuma Araştırmaları', 250, 810, 8),
    ...Array.from({ length: 7 }, (_, q) => lines(para(), 60, 780 - q * 80)).flat(),
    it(String(k + 1), 300, 30, 8),
  ]);
  const t0 = performance.now(),
    r = await fake(pages),
    ms = performance.now() - t0;
  assert.ok(ms < 20000, `${ms.toFixed(0)} ms`);
  assert.equal(body(r.paras).length, 300 * 7);
  assert.ok(!r.paras.some((p) => p.text.includes('Okuma Araştırmaları')));
});
