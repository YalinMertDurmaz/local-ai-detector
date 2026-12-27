// Interface texts in English, Turkish and German. Every language has the same keys (tests/ui-dil.mjs checks this).
// Sentences with numbers are functions, because each language builds them differently. The texts of the "Accuracy" tab are in olcum.js.

// ---- numbers. Shares are never shown as 0 when something was found, nor as 100 when something was missed.
export const yuv = (x) => {
  const k = x < 0.1 || x > 0.99 ? 10 : 1;
  let v = Math.round(x * 100 * k) / k;
  if (v <= 0 && x > 0) v = 0.1;
  if (v >= 100 && x < 1) v = 99.9;
  return v;
};
const num = (loc) => (x) => x.toLocaleString(loc, { maximumFractionDigits: 1 });

// ---- Turkish suffixes (81’i, %40’ı, %25’in): the suffix follows the last word of the number when it is read aloud
const oku = (n) =>
  n === 0
    ? 'sıfır'
    : n % 10
      ? ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'][n % 10]
      : n % 100
        ? ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'][(n % 100) / 10]
        : n % 1000
          ? 'yüz'
          : 'bin';
const ses = (w) => ({ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' })[w.match(/[aeıioöuü]/g).pop()],
  unlu = (w) => /[aeıioöuü]$/.test(w),
  son = (x) => +ntr(yuv(x)).split(',').pop(),
  ntr = num('tr-TR'),
  ptr = (x) => '%' + ntr(yuv(x));
export const suf = (n) => {
  const w = oku(n);
  return (unlu(w) ? 's' : '') + ses(w);
};
const nin = (n) => {
    const w = oku(n);
    return (unlu(w) ? 'n' : '') + ses(w) + 'n';
  },
  ye = (n) => {
    const w = oku(n);
    return (unlu(w) ? 'y' : '') + (/[aıou]/.test(w.match(/[aeıioöuü]/g).pop()) ? 'a' : 'e');
  },
  nde = (n) => (/[ıu]$/.test(suf(n)) ? 'nda' : 'nde');
export const ps = (x) => ptr(x) + '’' + suf(son(x)),
  pni = (x) => {
    const t = ps(x);
    return t + 'n' + t.slice(-1);
  },
  pin = (x) => ptr(x) + '’' + nin(son(x)),
  dahi = (t) => t + (/[ıu]$/.test(t) ? ' da' : ' de'); // %75’i, %75’ini, %75’in, %75’i de

const sr = (a, z) => a + (z > a ? '-' + z : ''),
  top = (S) => S.reduce((a, x) => a + x.n, 0),
  q = (a, b) => (t) => a + t + b;

// ---- English
const pe = (x) => num('en-GB')(yuv(x)) + '%',
  s1 = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`,
  are = (n) => (n === 1 ? 'is' : 'are');
const en = {
  ad: 'English',
  loc: 'en-GB',
  pct: (s) => s + '%',
  and: 'and',
  LN: { en: 'English', tr: 'Turkish', de: 'German' },
  title: 'Local AI Detector',
  nav: 'Sections',
  nAnaliz: 'Check',
  nKendi: 'My writing',
  nBeyan: 'AI statement',
  nAlarm: 'False alarm',
  nOlcum: 'Accuracy',
  dil: 'Language',
  lead: 'How much of this text is AI?',
  drop1: 'Drop your PDF, Word or TXT file here',
  drop2: 'Documents over 50 pages are fine. References, tables and equations are not checked.',
  pick: 'Choose file',
  txt: 'Text',
  txtPh: 'Or paste your text here. Separate paragraphs with a blank line.',
  run: 'Check text',
  demo: 'Try an example',
  note: 'English, Turkish and German. Your text never leaves this device.',
  ft: 'Open source under the MIT licence.',
  ftL: 'Source code and data sources on GitHub',
  map: 'Document map. Use the arrow keys to move between paragraphs and Enter to open one.',
  hint: 'Click a paragraph to see the reasons and the measured error rate.',
  next: 'Next mark',
  only: 'Marked only',
  save: 'Download report',
  yeni: 'New text',
  V: {
    ai: 'Looks AI-written',
    part: 'Partly looks AI-written',
    sec: 'In a section that looks AI-written',
    unsure: 'Unsure',
    human: 'Looks human-written',
    none: 'No verdict',
    wait: 'Queued',
  },
  lAi: 'AI',
  lUn: 'Unsure',
  lHu: 'Human',
  yok: 'not measured',
  words: (n) => s1(n, 'word'),
  cnt: (n) => s1(n, 'word') + (n < 60 ? ', at least 60 needed' : ''),
  pages: (n) => s1(n, 'page'),
  pg: (n) => 'p. ' + n,
  par: (k, p) => `Paragraph ${k}${p ? `, page ${p}` : ''}`,
  neden: {
    indirme: ['The model could not be downloaded.', 'Check your internet connection and try again.'],
    sunucu: ['The server did not deliver the model file.', 'Try again in a while.'],
    sınama: [
      'The model did not give the expected result in this browser, so it was not used.',
      'Update your browser or try another one.',
    ],
    atlandı: [
      'The tab closed last time while the model was running, so the model did not start by itself this time.',
      'Close other tabs and try again. If it fails on a phone, use a computer.',
    ],
    x: [
      'The model did not run in this browser. There may not be enough memory.',
      'Close other tabs and try again. If it fails on a phone, use a computer.',
    ],
  },
  dlRetry: (a, b) => `Connection lost, trying again: ${a} / ${b} MB`,
  dlSaved: 'Opening the model saved in this browser',
  dl: (a, b) => `Downloading the model: ${a} / ${b} MB. This happens only on first use.`,
  gpu: 'Starting the model on the graphics card',
  cpu: 'Starting the model',
  msNo: 'This browser could not store the model, so it downloads again the next time you open the page.',
  msYes: 'The model is saved in this browser and does not download again.',
  msIlk: (mb) => `On first use, a model of about ${mb} MB is downloaded and stored in the browser.`,
  ePdfLib: 'The PDF reader could not be loaded. Check your internet connection and try again.',
  eWordLib: 'The Word reader could not be loaded. Check your internet connection and try again.',
  eOpen: 'The file could not be opened. It may have been moved, deleted or locked by another program. Choose it again.',
  eEmpty: 'This file is empty. Make sure it is the right one, or download or save it again.',
  page: (i, t) => `Reading page ${i} of ${t}`,
  ePdfBad:
    'This PDF could not be opened: it is damaged, only partly downloaded or not really a PDF. Download it again, or export it as PDF again from the program it was written in.',
  ePdf: 'This PDF could not be read. Try the Word (.docx) version, or copy the text and paste it.',
  eDocxPw:
    'This Word file is password-protected or in the old .doc format. Open it in Word, remove the password, save it as .docx and try again.',
  eDocx:
    'This Word file could not be opened, it may be damaged. Open it in Word, save it as a new .docx and try again.',
  eDoc: 'The old .doc format cannot be read. Open the file in Word, save it as .docx and try again.',
  eTex: 'LaTeX commands distort the result. Choose the compiled PDF.',
  eType: 'This file type cannot be read. Save the text as PDF, Word (.docx) or TXT and try again.',
  reading: 'Reading the file',
  eScan:
    'This PDF has no selectable text, so it is most likely a scan. Run text recognition (OCR) first, for example “Recognize Text” in Adobe Acrobat. Opening the file with Google Docs in Google Drive also works, but then the file is uploaded to Google.',
  tek: (n) => `Only one file is checked at a time. Only ${n} was opened.`,
  pw: 'PDF password',
  pwBad: 'Wrong password. Check upper and lower case and try again.',
  pwNeed:
    'This PDF is password-protected. Enter the password to open it. It is not saved and does not leave this device.',
  ac: 'Open',
  eFile: 'The file could not be read. Choose it again, or copy the text and paste it.',
  pasted: 'Pasted text',
  eText: 'This text could not be checked. Paste it as plain text and try again.',
  eLang: (p) =>
    `This text does not appear to be English, Turkish or German. The tool was only tested in these three languages and gives no verdict in others.${p ? ' If the text is in one of them, the font encoding of the PDF may be broken: try the Word file.' : ''}`,
  eShort:
    'There is not enough text to check. A verdict needs at least 60 words of running text in the same section; headings, tables and references do not count. Add a longer passage.',
  done: (a, b) => `${a} of ${s1(b, 'paragraph')}`,
  start: (n) => `Checking ${s1(n, 'paragraph')}`,
  ownWait: 'Starts when the measurement in “My writing” is finished',
  left: (s) => (s > 90 ? `, about ${Math.round(s / 60)} minutes left` : `, about ${Math.ceil(s / 5) * 5} seconds left`),
  half: 'Halfway done',
  ring: (v) => `Estimated AI share: ${v} percent`,
  checking: 'Checking',
  checkingP: (n) => `${s1(n, 'paragraph')}. Results appear in the text as they come in.`,
  secH: 'Section that looks AI-written:',
  secP: ({ a, z, n, ai }) =>
    ` ${a ? `${z > a ? 'pages' : 'page'} ${sr(a, z)}, ` : ''}${n} paragraphs. ${ai === n ? 'Each of them is also marked on its own.' : ai ? `On their own, ${ai} of them ${are(ai)} marked.` : 'On their own, none of them is marked.'}`,
  half1: 'The check stopped halfway',
  half0: 'The check could not run',
  halfP: (t, n) => ` ${n} of ${s1(t, 'paragraph')} ${n === 1 ? 'was' : 'were'} checked, the rest have no verdict.`,
  half0P: ' No paragraph was given a verdict.',
  resume: 'Continue',
  retry: 'Try again',
  sum({ ai, n, isa, part, unsure, S, lim, lim2, az, kesin, pages }) {
    const kac = `${isa} of ${s1(n, 'paragraph')} ${are(isa)} marked${!part ? '' : isa === 1 ? ', and only part of it looks AI-written' : part === isa ? ', each of them only in part' : `, ${part} of them only in part`}`;
    if (!ai)
      return [
        'No sign of AI found in this text',
        `${n === 1 ? 'The paragraph is not marked' : `None of the ${n} paragraphs is marked`}${unsure ? (n === 1 ? ', but the result is unsure' : `, ${unsure} ${are(unsure)} unsure`) : ''}. The tool misses some AI text, so this does not prove that no AI was used.`,
      ];
    if (az)
      return [
        'Most likely human-written',
        `${ai}% of the text looks AI-written: ${kac}. Articles written entirely by humans can also reach ${lim}%. Still, take a look at the marked passages.`,
      ];
    return [
      !kesin
        ? `${ai}% of this text looks AI-written`
        : ai === 100
          ? 'AI appears to have been used throughout this text'
          : `AI appears to have been used in ${ai}% of this text`,
      `${kac}. ${S.length === 1 ? `${S[0].n === isa ? 'All' : S[0].n} of them follow one another${pages ? ` (${S[0].z > S[0].a ? 'pages' : 'page'} ${sr(S[0].a, S[0].z)})` : ''}. ` : S.length ? `${top(S)} of them are in ${S.length} separate runs. ` : ''}${n < 5 ? 'The text is short, so the figure rests on very few paragraphs and is less certain.' : ai <= lim2 ? `Human-written articles in a style the tool does not know can also reach ${lim2}%.` : `In 95% of articles written entirely by humans, this figure was ${lim2}% or less, even when the style was unfamiliar to the tool.`} The figure is an estimate, not proof on its own.`,
    ];
  },
  wEmpty: (n) => `No text was found on ${s1(n, 'page')}. ${n === 1 ? 'It' : 'They'} may contain figures or scans.`,
  wLang: (n) =>
    `${s1(n, 'paragraph')} ${n === 1 ? 'was' : 'were'} not checked because ${n === 1 ? 'it does' : 'they do'} not appear to be English, Turkish or German.`,
  wEsik: (l) =>
    `The threshold for ${l} was raised to fit your own writing samples. Fewer paragraphs are marked, and AI text is missed more easily.`,
  skip: 'Not checked: ',
  K: {
    ref: (n) => s1(n, 'reference'),
    table: (n) => s1(n, 'table row'),
    eq: (n) => s1(n, 'equation'),
    caption: (n) => s1(n, 'caption'),
    toc: (n) => s1(n, 'table of contents line'),
    note: (n) => s1(n, 'footnote'),
    front: (n) => s1(n, 'short line'),
    x: (n, k) => `${n} ${k}`,
  },
  acildi: '. The reasons are open below the paragraph.',
  R: {
    len: (s, c, r) =>
      `Sentence lengths are very similar: ${s} words on average, with a coefficient of variation of ${pe(c)}. In most human-written samples it is above ${pe(r)}.`,
    top: (T) => `Patterns that are more frequent in the AI texts used for training: ${T.map(q('“', '”')).join(', ')}.`,
    num: 'The paragraph contains no number, date or source.',
    long: 'It uses long words more often than most human-written samples.',
    comma: 'It uses commas more often than most human-written samples.',
  },
  Ö: {
    src: 'Which claims here rest on a source? Add it.',
    num: 'If you have your own measurement, case or sample, give the concrete figure.',
    own: 'Which interpretation in this paragraph is yours? Without one, the paragraph can read as generic.',
    ai: 'If you wrote or edited this passage with AI, prepare a statement in the “AI statement” tab.',
  },
  olc({ v, ln, b, fpr, tpr, miss, yanlis10, n, m, y, kismi }) {
    const bl = ['60 to 99 words', '100 to 159 words', '160 words or more'][b],
      az = ' The number of samples is limited, so this is no guarantee.',
      k = (t) => `${t} ${ln} paragraphs of this length (${bl}) from sources the tool had never seen`;
    if (v === 'kismi')
      return `The paragraph as a whole did not score high enough to be marked, but ${n === m ? 'each of its sentences looks' : y > 1 ? `${n} of its ${m} sentences, in ${y} places, look` : `${n} consecutive sentences out of ${m} look`} AI-written. In human-written ${ln} articles, about ${pe(kismi.yanlis)} of paragraphs were marked like this by mistake. With sources the tool had never seen, it found about ${pe(kismi.yakala)} of the paragraphs that had three AI sentences inserted.`;
    if (v === 'unsure')
      return 'The score falls in the range where human and AI texts overlap. It does not support a conclusion on its own.';
    if (v === 'human')
      return `${k('Of AI-written')}, ${miss ? `${pe(miss)} also ended up in this group: the tool missed them.` : 'none ended up in this group.' + az} With an AI model the tool does not know, this share can be much higher.`;
    return `${k('Of human-written')}, ${fpr ? `${pe(fpr)} were marked like this by mistake.` : 'none were marked like this.' + az} The tool caught ${tpr < 1 ? pe(tpr) + ' of the AI-written ones' : 'all AI-written ones'}.${yanlis10 ? ` If only 5% of a document is AI-written, about ${yanlis10} out of every 10 marks ${are(yanlis10)} wrong at these rates.` : ''}`;
  },
  dWait: 'This paragraph has not been checked yet.',
  dShort: (n) => `${s1(n, 'word')}. Below 60 words the error rate rises sharply, so no verdict is given.`,
  dFail: 'The model did not run, so this paragraph could not be checked.',
  dLang:
    'This paragraph does not appear to be English, Turkish or German. The tool was only tested in these three languages.',
  dCum: (k, m) =>
    k
      ? `${k} of ${m} sentences ${are(k)} marked. The others were left out because they are closer to human writing.`
      : 'Its sentences are closer to human writing, so they were not counted in the figure.',
  dSec: (n, t) =>
    `This paragraph is part of a section of ${n} paragraphs that looks AI-written when read together.${{ tek: '', unsure: ' On its own it did not score high enough to be marked, but together with its neighbours it reaches a level that is rare in human-written documents.', human: ' On its own it looks human-written. It is in the section because it sits between marked neighbours, and it may well be human.' }[t]}`,
  dEsik:
    'The threshold was raised to fit your own writing, so there may be fewer false alarms and more missed AI text than in this measurement.',
  dNe: 'What stood out',
  dIpucu:
    'These are only hints. The verdict comes from the neural network, and its score cannot be traced back to single words.',
  dGuc: 'To make the text stronger',
  dBirlikte: 'Short paragraphs were scored together.',
  rT: 'AI detector report',
  rFile: 'ai-detector-report.html',
  rHu: 'human',
  rLine: ({ ai, un, hu, n, isa, S, no }) =>
    `AI ${ai}%, unsure ${un}%, human ${hu}%. Paragraphs checked: ${n}, marked: ${isa}, sections that look AI-written: ${S}, paragraphs without a verdict: ${no}.`,
  rNot: 'This report is not proof.',
  rHata: (L) =>
    ` Error rates measured on sources the tool had never seen: ${L.map(([l, f, t]) => `${l}, false alarms ${f}, caught ${t}`).join('; ')}.`,
  rSur: (v) => ` Model version ${v}.`,
  rEsik: (l) =>
    ` The threshold for ${l} was raised to fit personal writing samples, so fewer paragraphs are marked than with the default setting.`,
  rDis: (n) =>
    ` ${s1(n, 'part')} (references, footnotes, tables and the like) ${n === 1 ? 'was' : 'were'} not checked and ${are(n)} not in the report.`,
  eSave: 'The report could not be saved. Try again in a moment.',
  copy: 'Copy',
  copied: 'Copied',
  copyBad: 'Could not copy. Select the text and copy it',
  kH: 'Tune the tool to your own writing',
  kP1: 'Add homework, papers or thesis files that you wrote yourself before ChatGPT came out, that is before November 2022. The tool measures how often it gets your style wrong. If that is often, it raises the threshold for you. It never lowers it.',
  kP2: (n) =>
    `At least ${n} paragraphs per language are needed. Your files stay on this device and are not stored. Only the scores are kept in this browser.`,
  kAdd: 'Add files',
  kOld: 'The model has been updated, so the old measurement no longer applies. Add your files again.',
  kFew: (n, k) => `${s1(n, 'paragraph')} added, ${k} more needed. The threshold has not changed yet.`,
  kBad: (n, b, p) =>
    b
      ? `${b} of the ${n} paragraphs you added ${b === 1 ? 'was' : 'were'} wrongly marked as AI-written (${pe(p)}). `
      : `None of the ${n} paragraphs you added was marked as AI-written. `,
  kUp: 'The threshold was raised: at most 5% of these samples are marked now. In return, the tool misses AI text more often.',
  kOk: 'The threshold does not need to change.',
  kSik: ' The tool gets this style wrong very often. Do not rely on its results.',
  kDel: 'Delete this setting',
  kDeleted: (l) => `The setting for ${l} was deleted. The default threshold applies.`,
  kRead: (n) => `Reading ${n}`,
  kScan: 'no selectable text, it may be a scan.',
  kNone: 'no English, Turkish or German paragraph of at least 60 words was found.',
  kWait: 'Starts when the current check is finished',
  kDup: 'this file has already been added.',
  kPw: 'password-protected. Remove the password and add it again.',
  kUnread: 'could not be read.',
  kFail: ' Nothing was measured. ',
  kAdded: (n) => `${s1(n, 'paragraph')} added.`,
  kStore: 'This browser does not allow saving, so the setting only lasts while the tab is open.',
  U: {
    dil: 'Language and spelling',
    ceviri: 'Translation',
    yapi: 'Structuring the text',
    taslak: 'Drafting text',
    ozet: 'Summarising sources',
    lit: 'Literature search',
    kod: 'Writing and debugging code',
    veri: 'Data analysis',
  },
  bH: 'Statement on AI use',
  bP: 'Tick only what you actually did. The text appears below in the language you choose.',
  bLang: 'Language of the statement',
  bTool: 'Tool and version',
  bToolPh: 'For example Claude (Opus 5, Anthropic)',
  bUses: 'What did you use it for?',
  bParts: 'In which parts? (optional, in the language of the statement)',
  bPartsPh: 'For example Introduction and Discussion',
  bN: 'Number of authors',
  bCok: 'More than one',
  bTek: 'One',
  bCheck: 'I read the output, checked it for accuracy and changed what was needed',
  bNone: 'Nothing is ticked, so the text says that no AI was used. If you did use it, tick what for.',
  bMiss: 'You entered a tool or parts but did not tick what you used it for. Tick at least one use to get the text.',
  bWhere: 'Where does it go?',
  bWhereP:
    'It differs from journal to journal. Elsevier journals ask for a separate statement section, except for spelling and grammar checks. Springer Nature does not ask for a statement on language editing, but wants other uses described in the Methods section. This information is from December 2026. Before you submit, read the current rules of the journal and of your university.',
  E: {
    surum: 'Version history from Word or Google Docs',
    taslak: 'Dated drafts',
    not: 'Reading and field notes',
    veri: 'Raw data, code and analysis files',
    mail: 'Supervisor feedback and correspondence',
  },
  aH: 'When text you wrote yourself is flagged',
  aP: 'Disproving one detector with another does not work. What convinces people is showing how the text was written.',
  aL: [
    'Stop editing the file and keep a copy of it as it is now.',
    'Open the version history. In Word: File > Info > Version History. In Google Docs: File > Version history. Word only keeps it if the file is on OneDrive or SharePoint.',
    'Collect drafts, notes, data and code files with their dates in one folder.',
    'If you used AI for language editing, say so from the start. It does more harm if it comes out later.',
    'Offer to explain the content in person.',
  ],
  aH3: 'Text you can send',
  aP3: 'Use it only if you really wrote the text. Fill in the parts in square brackets.',
  aLang: 'Language',
  aWho: 'To',
  aWhoPh: 'For example Prof. Jane Smith',
  aTitle: 'Title of the work',
  aEv: 'What do you have? Tick only what you can show.',
  aDil: 'I used AI only for language editing',
  eNo: 'Paste your text or choose a file first.',
  eBoot: 'The files of the tool could not be loaded. Check your internet connection and try again.',
  eCrash:
    'The tab closed last time while the model was running. This device may not have enough memory. Close other tabs and try again.',
  demoAd: 'Example: paragraph 1 is by Charles Darwin (1859), paragraph 2 is AI-written.',
  demoT: `When on board H.M.S. 'Beagle,' as naturalist, I was much struck with certain facts in the distribution of the inhabitants of South America, and in the geological relations of the present to the past inhabitants of that continent. These facts seemed to me to throw some light on the origin of species—that mystery of mysteries, as it has been called by one of our greatest philosophers. On my return home, it occurred to me, in 1837, that something might perhaps be made out on this question by patiently accumulating and reflecting on all sorts of facts which could possibly have any bearing on it.\n\nBiodiversity plays a crucial role in maintaining the stability and resilience of ecosystems worldwide. A wide range of species contributes to essential processes such as pollination, nutrient cycling and climate regulation, which in turn support human well-being. However, rapid urbanisation, habitat loss and climate change are placing increasing pressure on these systems. Addressing these challenges requires a comprehensive approach that combines scientific research, effective policy measures and active community engagement. By integrating conservation strategies into land use planning, decision-makers can foster sustainable development while preserving natural habitats for future generations. Ultimately, protecting biodiversity is not only an environmental priority but also a key investment in long-term social and economic resilience.`,
};

// ---- Turkish
const tr = {
  ad: 'Türkçe',
  loc: 'tr-TR',
  pct: (s) => '%' + s,
  and: 've',
  LN: { en: 'İngilizce', tr: 'Türkçe', de: 'Almanca' },
  title: 'AI dedektörü',
  nav: 'Bölümler',
  nAnaliz: 'Analiz',
  nKendi: 'Kendi yazım',
  nBeyan: 'AI beyanı',
  nAlarm: 'Yanlış alarm',
  nOlcum: 'Ölçümler',
  dil: 'Dil',
  lead: 'Bu metnin yüzde kaçı AI?',
  drop1: 'PDF, Word veya TXT dosyanı buraya bırak',
  drop2: '50 sayfadan uzun belgeler de olur. Kaynakça, tablo ve denklemler incelenmez.',
  pick: 'Dosya seç',
  txt: 'Metin',
  txtPh: 'Ya da metni buraya yapıştır. Paragrafları boş satırla ayır.',
  run: 'Metni incele',
  demo: 'Örnekle dene',
  note: 'Türkçe, İngilizce ve Almanca. Metnin bu cihazdan çıkmaz.',
  ft: 'MIT lisanslı açık kaynak.',
  ftL: 'Kaynak kod ve veri kaynakları GitHub’da',
  map: 'Belge haritası. Paragraflar arasında ok tuşlarıyla gez, Enter ile aç.',
  hint: 'Gerekçeyi ve ölçülen hata payını görmek için paragrafa tıkla.',
  next: 'Sonraki işaret',
  only: 'Yalnız işaretliler',
  save: 'Raporu indir',
  yeni: 'Yeni metin',
  V: {
    ai: 'AI’ye benziyor',
    part: 'Kısmen AI’ye benziyor',
    sec: 'AI’ye benzeyen bölümde',
    unsure: 'Kararsız',
    human: 'İnsana benziyor',
    none: 'Hüküm yok',
    wait: 'Sırada',
  },
  lAi: 'AI',
  lUn: 'Kararsız',
  lHu: 'İnsan',
  yok: 'ölçülmedi',
  words: (n) => `${ntr(n)} kelime`,
  cnt: (n) => `${ntr(n)} kelime${n < 60 ? ', en az 60 gerekir' : ''}`,
  pages: (n) => `${n} sayfa`,
  pg: (n) => 's. ' + n,
  par: (k, p) => `${k}. paragraf${p ? `, sayfa ${p}` : ''}`,
  neden: {
    indirme: ['Model indirilemedi.', 'İnternet bağlantını denetleyip yeniden dene.'],
    sunucu: ['Sunucu model dosyasını vermedi.', 'Bir süre sonra yeniden dene.'],
    sınama: [
      'Model bu tarayıcıda beklenen sonucu vermedi, bu yüzden kullanılmadı.',
      'Tarayıcını güncelle ya da başka bir tarayıcı dene.',
    ],
    atlandı: [
      'Geçen sefer model çalışırken sekme kapandığı için model bu kez kendiliğinden açılmadı.',
      'Öteki sekmeleri kapatıp yeniden dene. Telefonda olmuyorsa bilgisayarda aç.',
    ],
    x: [
      'Model bu tarayıcıda çalışmadı, bellek yetmemiş olabilir.',
      'Öteki sekmeleri kapatıp yeniden dene. Telefonda olmuyorsa bilgisayarda aç.',
    ],
  },
  dlRetry: (a, b) => `Bağlantı koptu, yeniden deneniyor: ${a} / ${b} MB`,
  dlSaved: 'Model bu tarayıcıda kayıtlı, açılıyor',
  dl: (a, b) => `Model iniyor: ${a} / ${b} MB. Yalnız ilk kullanımda iner.`,
  gpu: 'Model ekran kartında açılıyor',
  cpu: 'Model açılıyor',
  msNo: 'Tarayıcı modeli saklayamadı, sayfa yeniden açılınca model yeniden iner.',
  msYes: 'Model bu tarayıcıda kayıtlı, yeniden inmez.',
  msIlk: (mb) => `İlk kullanımda yaklaşık ${mb} MB’lık model iner ve tarayıcıda saklanır.`,
  ePdfLib: 'PDF okuyucu yüklenemedi. İnternet bağlantını denetleyip yeniden dene.',
  eWordLib: 'Word okuyucu yüklenemedi. İnternet bağlantını denetleyip yeniden dene.',
  eOpen: 'Dosya açılamadı. Taşınmış, silinmiş ya da başka bir programda kilitli olabilir. Dosyayı yeniden seç.',
  eEmpty: 'Bu dosya boş. Doğru dosyayı seçtiğinden emin ol, gerekirse yeniden indir ya da kaydet.',
  page: (i, t) => `Sayfa ${i} / ${t} okunuyor`,
  ePdfBad:
    'Bu PDF açılamadı: dosya bozuk, yarım inmiş ya da gerçekte PDF değil. Dosyayı yeniden indir ya da yazıldığı programdan yeniden PDF olarak kaydet.',
  ePdf: 'Bu PDF okunamadı. Belgenin Word (.docx) sürümünü dene ya da metni kopyalayıp yapıştır.',
  eDocxPw:
    'Bu Word dosyası parola korumalı ya da eski .doc biçiminde. Word’de aç, parolayı kaldır ve .docx olarak kaydedip yeniden dene.',
  eDocx: 'Bu Word dosyası açılamadı, bozuk olabilir. Word’de aç, yeni bir .docx olarak kaydedip yeniden dene.',
  eDoc: 'Eski .doc biçimi okunamıyor. Dosyayı Word’de aç, .docx olarak kaydedip yeniden dene.',
  eTex: 'LaTeX komutları sonucu bozar. Derlenmiş PDF’yi seç.',
  eType: 'Bu dosya türü okunamıyor. Metni PDF, Word (.docx) ya da TXT olarak kaydedip yeniden dene.',
  reading: 'Dosya okunuyor',
  eScan:
    'Bu PDF’de seçilebilir metin yok, büyük olasılıkla taranmış. Önce metin tanıma (OCR) uygula. Adobe Acrobat’ta “Metni Tanı” işini görür. Google Drive’da dosyayı Google Dokümanlar ile açmak da olur, ama o yolda dosya Google’a yüklenir.',
  tek: (n) => `Tek seferde bir dosya incelenir. Yalnız ${n} açıldı.`,
  pw: 'PDF parolası',
  pwBad: 'Parola yanlış. Büyük ve küçük harfe dikkat edip yeniden dene.',
  pwNeed: 'Bu PDF parola korumalı. Açmak için parolasını yaz. Parola kaydedilmez ve bu cihazdan çıkmaz.',
  ac: 'Aç',
  eFile: 'Dosya okunamadı. Dosyayı yeniden seç ya da metni kopyalayıp yapıştır.',
  pasted: 'Yapıştırılan metin',
  eText: 'Bu metin incelenemedi. Metni düz yazı olarak yapıştırıp yeniden dene.',
  eLang: (p) =>
    `Bu metin Türkçe, İngilizce ya da Almanca görünmüyor. Araç yalnız bu üç dilde ölçüldü, başka dilde hüküm vermez.${p ? ' Metin bu dillerden birindeyse PDF’nin yazı tipi kodlaması bozuk olabilir: Word dosyasını dene.' : ''}`,
  eShort:
    'İncelenecek kadar metin yok. Hüküm için aynı bölümde en az 60 kelimelik düz metin gerekiyor; başlık, tablo ve kaynakça sayılmaz. Daha uzun bir parça ekle.',
  done: (a, b) => `${a} / ${b} paragraf`,
  start: (n) => `${n} paragraf inceleniyor`,
  ownWait: '“Kendi yazım” ölçümü bitince başlayacak',
  left: (s) => `, yaklaşık ${s > 90 ? Math.round(s / 60) + ' dakika' : Math.ceil(s / 5) * 5 + ' saniye'} kaldı`,
  half: 'Yarısı incelendi',
  ring: (v) => `Tahmini AI oranı yüzde ${v}`,
  checking: 'İnceleniyor',
  checkingP: (n) => `${n} paragraf. Sonuçlar geldikçe metnin üzerinde işaretlenir.`,
  secH: 'AI’ye benzeyen bölüm:',
  secP: ({ a, z, n, ai }) =>
    ` ${a ? `sayfa ${sr(a, z)}, ` : ''}${n} paragraf. ${ai === n ? 'Her biri tek başına da işaretlendi.' : ai ? `Tek başına bakınca ${ai}’${suf(ai)} işaretlendi.` : 'Tek başına bakınca hiçbiri işaretlenmedi.'}`,
  half1: 'İnceleme yarıda kaldı',
  half0: 'İnceleme yapılamadı',
  halfP: (t, n) => ` ${t} paragraftan ${n}’${suf(n)} incelendi, kalanlar için hüküm yok.`,
  half0P: ' Bu yüzden hiçbir paragrafa hüküm verilmedi.',
  resume: 'Kaldığı yerden sürdür',
  retry: 'Yeniden dene',
  sum({ ai, n, isa, part, unsure, S, lim, lim2, az, kesin, pages }) {
    const kac = `${n} paragraftan ${isa}’${suf(isa)} işaretlendi${part ? `, ${isa === 1 ? 'onun da' : part === isa ? 'hepsinin' : part + ' tanesinin'} yalnız bir bölümü AI’ye benziyor` : ''}`;
    if (!ai)
      return [
        'Bu metinde AI izi bulunmadı',
        `${n === 1 ? 'Tek paragraf var ve işaretlenmedi' : `${n} paragrafın hiçbiri işaretlenmedi`}${unsure ? (n === 1 ? ', ama sonuç kararsız' : `, ${unsure} tanesi kararsız kaldı`) : ''}. Araç AI metinlerinin bir kısmını kaçırır, bu yüzden sonuç AI kullanılmadığını kanıtlamaz.`,
      ];
    if (az)
      return [
        'Büyük olasılıkla insan yazısı',
        `Metnin %${ai}’${suf(ai)} AI’ye benziyor: ${kac}. Tamamı insan yazısı olan makalelerde de %${lim}’${ye(lim)} kadar çıkabiliyor. İşaretli yerlere yine de göz at.`,
      ];
    return [
      !kesin
        ? `Bu metnin %${ai}’${suf(ai)} AI’ye benziyor`
        : ai === 100
          ? 'Bu metnin tamamında AI kullanılmış görünüyor'
          : `Bu metnin %${ai}’${suf(ai) + nde(ai)} AI kullanılmış görünüyor`,
      `${kac}. ${S.length === 1 ? `${S[0].n === isa ? 'Hepsi' : S[0].n + ' tanesi'} art arda geliyor${pages ? ` (sayfa ${sr(S[0].a, S[0].z)})` : ''}. ` : S.length ? `${top(S)} tanesi ${S.length} ayrı bölümde art arda geliyor. ` : ''}${n < 5 ? 'Metin kısa olduğu için oran çok az paragrafa dayanıyor, sonuç daha belirsiz.' : ai <= lim2 ? `Üslubu araca yabancı olan insan yazısı makalelerde de oran %${lim2}’${ye(lim2)} kadar çıkabiliyor.` : `Tamamı insan yazısı makalelerin %95’inde bu oran, üslubu araca yabancı olanlarda bile %${lim2} ya da daha azdı.`} Oran bir tahmindir, tek başına kanıt değildir.`,
    ];
  },
  wEmpty: (n) => `${n} sayfada metin bulunamadı. Şekil ya da taranmış sayfa olabilir.`,
  wLang: (n) => `${n} paragraf Türkçe, İngilizce ya da Almanca görünmediği için incelenmedi.`,
  wEsik: (l) =>
    `Eşik, ${l} için senin yazım örneklerine göre yükseltildi. Bu yüzden daha az paragraf işaretlenir, AI yazısı da daha kolay gözden kaçar.`,
  skip: 'İnceleme dışı: ',
  K: {
    ref: (n) => n + ' kaynakça girdisi',
    table: (n) => n + ' tablo satırı',
    eq: (n) => n + ' denklem',
    caption: (n) => n + ' şekil ve tablo yazısı',
    toc: (n) => n + ' içindekiler satırı',
    note: (n) => n + ' dipnot',
    front: (n) => n + ' kısa satır',
    x: (n, k) => `${n} ${k}`,
  },
  acildi: '. Gerekçe paragrafın altında açıldı.',
  R: {
    len: (s, c, r) =>
      `Cümle uzunlukları birbirine çok yakın: ortalama ${s} kelime, değişim katsayısı ${ptr(c)}. İnsan yazısı örneklerin çoğunda katsayı ${pin(r)} üzerinde.`,
    top: (T) => `Eğitimdeki AI metinlerinde daha sık geçen kalıplar: ${T.map(q('“', '”')).join(', ')}.`,
    num: 'Paragrafta sayı, tarih ya da kaynak yok.',
    long: 'Uzun sözcük oranı insan yazısı örneklerin çoğundakinden yüksek.',
    comma: 'Virgül, insan yazısı örneklerin çoğundakinden daha sık.',
  },
  Ö: {
    src: 'Buradaki iddialardan hangisi bir kaynağa dayanıyor? Kaynağını ekle.',
    num: 'Kendi ölçümün, örnek olayın ya da örneklemin varsa somut değeriyle yaz.',
    own: 'Bu paragrafta sana ait yorum hangisi? Yoksa paragraf genel geçer kalıyor olabilir.',
    ai: 'Bu bölümü AI ile yazdıysan ya da düzelttirdiysen “AI beyanı” sekmesinden açıklama metni hazırla.',
  },
  olc({ v, ln, b, fpr, tpr, miss, yanlis10, n, m, y, kismi }) {
    const bl = ['60-99 kelime', '100-159 kelime', '160 kelime ve üzeri'][b],
      az = ' Örnek sayısı sınırlı olduğu için bu bir güvence değildir.',
      kim = `Aracın hiç görmediği kaynaklardan gelen, bu uzunluktaki (${bl})`;
    if (v === 'kismi')
      return `${n === m ? 'Paragrafın bütününe verilen puan işaret için yetmedi, ama cümlelerinin hepsi AI yazısına benziyor.' : `Paragrafın bütünü işaret için yetmedi, ama içindeki ${m} cümleden ${y > 1 ? `${n} tanesi, ${y} ayrı yerde,` : `art arda gelen ${n} tanesi`} AI yazısına benziyor.`} ${ln} insan yazısı makalelerde paragrafların ${ptr(kismi.yanlis)} kadarı yanlışlıkla böyle işaretlendi. Aracın görmediği kaynaklarda, içine üç AI cümlesi konmuş paragrafların ${ptr(kismi.yakala)} kadarı bulundu.`;
    if (v === 'unsure')
      return 'Puan, insan ve AI metinlerinin iç içe geçtiği aralıkta. Bu puandan tek başına sonuç çıkmaz.';
    if (v === 'human')
      return `${kim} AI yazımı ${ln} paragrafların ${miss ? `${dahi(ps(miss))} bu gruba düştü: araç onları kaçırdı.` : 'hiçbiri bu gruba düşmedi.' + az} Aracın tanımadığı bir AI modelinde bu pay çok daha yüksek olabilir.`;
    return `${kim} ${ln} insan yazısı paragrafların ${fpr ? `${dahi(ps(fpr))} yanlışlıkla böyle işaretlendi.` : 'hiçbiri böyle işaretlenmedi.' + az} AI yazımı olanların ${tpr < 1 ? ps(tpr) : 'tamamı'} yakalandı.${yanlis10 ? ` Bir belgenin yalnız %5’i AI yazısıysa, bu oranlarla her 10 işaretten yaklaşık ${yanlis10}’${suf(yanlis10)} yanlış çıkar.` : ''}`;
  },
  dWait: 'Bu paragraf henüz incelenmedi.',
  dShort: (n) => `${n} kelime. 60 kelimeden kısa metinde hata oranı çok yükseldiği için hüküm verilmiyor.`,
  dFail: 'Model çalışmadığı için bu paragraf incelenemedi.',
  dLang: 'Bu paragraf Türkçe, İngilizce ya da Almanca görünmüyor. Araç yalnız bu üç dilde ölçüldü.',
  dCum: (k, m) =>
    k
      ? `${m} cümleden ${k} tanesi işaretli. Ötekiler insan yazısına daha yakın çıktığı için dışarıda bırakıldı.`
      : 'Cümleleri insan yazısına daha yakın çıktığı için orana katılmadı.',
  dSec: (n, t) =>
    `Bu paragraf, birlikte bakılınca AI’ye benzeyen ${n} paragraflık bölümün içinde.${{ tek: '', unsure: ' Tek başına puanı işaret için yetmedi, ama komşularıyla birlikte insan yazısı belgelerde ender görülen bir düzeye çıkıyor.', human: ' Tek başına insana benziyor, işaretli komşularının arasında kaldığı için bölüme girdi. İnsan yazısı olabilir.' }[t]}`,
  dEsik:
    'Eşik senin yazım örneklerine göre yükseltildiği için yanlış alarm bu ölçümdekinden az, kaçırılan AI metni daha çok olabilir.',
  dNe: 'Ne dikkat çekti',
  dIpucu: 'Bunlar yalnız ipucudur. Kararı sinir ağı modeli verir, onun puanı tek tek sözcüklere indirgenemez.',
  dGuc: 'Metni güçlendirmek için',
  dBirlikte: 'Kısa paragraflar birlikte puanlandı.',
  rT: 'AI dedektörü raporu',
  rFile: 'ai-dedektor-raporu.html',
  rHu: 'insan',
  rLine: ({ ai, un, hu, n, isa, S, no }) =>
    `AI %${ai}, kararsız %${un}, insan %${hu}. İncelenen paragraf ${n}, işaretlenen ${isa}, AI’ye benzeyen bölüm ${S}, hüküm verilmeyen paragraf ${no}.`,
  rNot: 'Bu rapor kanıt değildir.',
  rHata: (L) =>
    ` Aracın hiç görmediği kaynaklarda ölçülen hata payı: ${L.map(([l, f, t]) => `${l} yanlış alarm ${f}, yakalama ${t}`).join('; ')}.`,
  rSur: (v) => ` Model sürümü ${v}.`,
  rEsik: (l) =>
    ` Eşik, ${l} için kişisel yazım örneklerine göre yükseltildi; bu yüzden varsayılan ayardan daha az paragraf işaretlenir.`,
  rDis: (n) => ` ${n} parça (kaynakça, dipnot, tablo ve benzeri) incelenmedi ve rapora alınmadı.`,
  eSave: 'Rapor kaydedilemedi. Birazdan yeniden dene.',
  copy: 'Kopyala',
  copied: 'Kopyalandı',
  copyBad: 'Kopyalanamadı, metni seçip kopyala',
  kH: 'Aracı kendi yazına göre ayarla',
  kP1: 'ChatGPT çıkmadan önce, yani Kasım 2022’den önce kendin yazdığın ödev, makale ya da tez dosyalarını ekle. Araç senin üslubunda ne sıklıkla yanıldığını ölçer. Sık yanılıyorsa eşiği senin için yükseltir, hiçbir zaman düşürmez.',
  kP2: (n) =>
    `Dil başına en az ${n} paragraf gerekir. Dosyaların bu cihazdan çıkmaz ve saklanmaz; bu tarayıcıda yalnız puanlar kalır.`,
  kAdd: 'Dosya ekle',
  kOld: 'Model güncellendiği için eski ölçüm geçersiz. Dosyalarını yeniden ekle.',
  kFew: (n, k) => `${n} paragraf eklendi, ${k} paragraf daha gerekiyor. Eşik henüz değişmedi.`,
  kBad: (n, b, p) =>
    b
      ? `Eklediğin ${n} paragraftan ${b}’${suf(b)} yanlışlıkla AI’ye benziyor çıktı (${ptr(p)}). `
      : `Eklediğin ${n} paragrafın hiçbiri AI’ye benziyor çıkmadı. `,
  kUp: 'Eşik yükseltildi: artık bu örneklerin en çok %5’i işaretlenir. Karşılığında araç AI metinlerini daha sık kaçırır.',
  kOk: 'Eşiği değiştirmeye gerek yok.',
  kSik: ' Araç bu üslupta çok sık yanılıyor, sonuçlarına güvenme.',
  kDel: 'Bu ayarı sil',
  kDeleted: (l) => `${l} ayarı silindi, varsayılan eşik geçerli.`,
  kRead: (n) => `${n} okunuyor`,
  kScan: 'seçilebilir metin yok, taranmış olabilir.',
  kNone: 'en az 60 kelimelik Türkçe, İngilizce ya da Almanca paragraf bulunamadı.',
  kWait: 'Süren analiz bitince ölçülecek',
  kDup: 'bu dosya daha önce eklenmiş.',
  kPw: 'parola korumalı. Parolasını kaldırıp yeniden ekle.',
  kUnread: 'okunamadı.',
  kFail: ' Ölçüm yapılamadı. ',
  kAdded: (n) => `${n} paragraf eklendi.`,
  kStore: 'Tarayıcı kayda izin vermiyor, bu ayar yalnız sekme açıkken geçerli.',
  U: {
    dil: 'Dil ve yazım düzeltmesi',
    ceviri: 'Çeviri',
    yapi: 'Metnin yapısını düzenleme',
    taslak: 'Taslak metin üretme',
    ozet: 'Kaynakları özetleme',
    lit: 'Literatür tarama',
    kod: 'Kod yazma ve hata ayıklama',
    veri: 'Veri analizi',
  },
  bH: 'AI kullanım beyanı',
  bP: 'Yalnız gerçekten yaptığını işaretle. Metin, seçtiğin dilde aşağıda oluşur.',
  bLang: 'Beyanın dili',
  bTool: 'Araç ve sürüm',
  bToolPh: 'Örneğin Claude (Opus 5, Anthropic)',
  bUses: 'Ne için kullandın?',
  bParts: 'Hangi bölümlerde? (isteğe bağlı, beyan dilinde yaz)',
  bPartsPh: 'Örneğin Giriş ve Tartışma',
  bN: 'Yazar sayısı',
  bCok: 'Birden çok',
  bTek: 'Tek',
  bCheck: 'Çıktıyı okudum, doğruluğunu denetledim ve gerekeni değiştirdim',
  bNone:
    'Hiçbir kullanım işaretli değil, bu yüzden metin AI kullanılmadığını söylüyor. Kullandıysan ne için kullandığını işaretle.',
  bMiss: 'Araç ya da bölüm yazdın ama ne için kullandığını işaretlemedin. Metin için en az bir kullanım işaretle.',
  bWhere: 'Nereye konur?',
  bWhereP:
    'Dergiden dergiye değişir. Elsevier dergileri ayrı bir beyan bölümü ister, yalnız yazım ve dil bilgisi denetimi bunun dışındadır. Springer Nature dil düzeltmesi için beyan istemez, başka kullanımların Yöntem bölümünde belirtilmesini ister. Bu bilgi Aralık 2026 tarihlidir. Göndermeden önce derginin ve üniversitenin güncel kuralını oku.',
  E: {
    surum: 'Word veya Google Dokümanlar sürüm geçmişi',
    taslak: 'Tarihli ara taslaklar',
    not: 'Okuma ve alan notları',
    veri: 'Ham veri, kod ve analiz dosyaları',
    mail: 'Danışman geri bildirimleri ve yazışmalar',
  },
  aH: 'Kendi yazdığın metin işaretlenirse',
  aP: 'Bir dedektörün puanını başka bir dedektörle çürütmek işe yaramaz. İkna eden şey, metnin nasıl yazıldığını göstermektir.',
  aL: [
    'Dosyayı düzenlemeyi bırak ve şu anki hâlinin bir kopyasını sakla.',
    'Sürüm geçmişini aç. Word’de Dosya > Bilgi > Sürüm Geçmişi, Google Dokümanlar’da Dosya > Sürüm geçmişi. Word’de geçmiş, dosya OneDrive ya da SharePoint’te duruyorsa tutulur.',
    'Taslakları, notları, veri ve kod dosyalarını tarihleriyle bir klasörde topla.',
    'AI’yi dil düzeltmesi için kullandıysan bunu baştan söyle. Sonradan ortaya çıkması daha çok zarar verir.',
    'İçeriği sözlü olarak anlatmayı öner.',
  ],
  aH3: 'Gönderebileceğin metin',
  aP3: 'Yalnız metin gerçekten senin yazınsa kullan. Köşeli ayraç içindeki yerleri doldur.',
  aLang: 'Dil',
  aWho: 'Kime',
  aWhoPh: 'Örneğin Prof. Dr. Ayşe Yılmaz',
  aTitle: 'Çalışmanın adı',
  aEv: 'Elinde ne var? Yalnız gösterebileceklerini işaretle.',
  aDil: 'AI’yi yalnız dil düzeltmesi için kullandım',
  eNo: 'Önce metni yapıştır ya da bir dosya seç.',
  eBoot: 'Aracın dosyaları yüklenemedi. İnternet bağlantını denetleyip yeniden dene.',
  eCrash:
    'Geçen sefer model çalışırken sekme kapandı, bu cihazın belleği yetmemiş olabilir. Öteki sekmeleri kapatıp yeniden dene.',
  demoAd: 'Örnek: 1. paragraf Çelik ve ark. (2020), CC BY 4.0. 2. paragraf AI yazımı.',
  demoT: `Bu çalışmanın amacı, oksidatif stres belirteci olarak kullanılan tiyol / disülfit dengesi ile kronik hepatit B (KHB) arasındaki ilişkiyi değerlendirmektir. Bu çalışma Mayıs 2016 - Temmuz 2016 tarihleri arasında Erzurum Bölge Eğitim ve Araştırma Hastanesi Enfeksiyon Hastalıkları Polikliniğinde yapıldı. Çalışmaya KHB’li 63 hasta ve bilinen herhangi bir hastalığı olmayan 60 sağlıklı gönüllü dahil edildi. Dinamik tiyol / disülfit dengesini ölçmek için Erel ve Neselioğlu tarafından geliştirilen yeni otomatik analiz yöntemini kullanıldı.\n\nEğitim ortamlarında akustik konfor, öğrenme süreçlerinin etkinliği açısından kritik bir öneme sahiptir. Uygun akustik koşulların sağlanması, öğrencilerin dikkat düzeylerini artırmakta ve öğretmen ile öğrenci arasındaki iletişimi güçlendirmektedir. Bu bağlamda, sınıf tasarımında ses yalıtımı, yankı süresi ve arka plan gürültüsü gibi unsurların bütüncül bir yaklaşımla ele alınması gerekmektedir. Ayrıca, politika yapıcıların okul binalarına ilişkin standartları güncellemesi, sürdürülebilir ve kapsayıcı öğrenme ortamlarının oluşturulmasına önemli katkılar sağlayacaktır. Sonuç olarak, akustik kalitenin iyileştirilmesi yalnızca akademik başarıyı değil, aynı zamanda öğrencilerin genel refahını da olumlu yönde etkileyecektir.`,
};

// ---- German. A no-break space keeps the number and the percent sign together.
const nd = num('de-DE'),
  P = '\u00a0%',
  pd = (x) => nd(yuv(x)) + P,
  n1 = (n, a, b) => `${nd(n)} ${n === 1 ? a : b}`,
  abs = (n) => n1(n, 'Absatz', 'Absätze'),
  sind = (n) => (n === 1 ? 'ist' : 'sind'),
  wur = (n) => (n === 1 ? 'wurde' : 'wurden');
const de = {
  ad: 'Deutsch',
  loc: 'de-DE',
  pct: (s) => s + P,
  and: 'und',
  LN: { en: 'Englisch', tr: 'Türkisch', de: 'Deutsch' },
  LA: { en: 'englischen', tr: 'türkischen', de: 'deutschen' },
  title: 'KI-Detektor',
  nav: 'Bereiche',
  nAnaliz: 'Prüfen',
  nKendi: 'Mein Stil',
  nBeyan: 'KI-Erklärung',
  nAlarm: 'Fehlalarm',
  nOlcum: 'Genauigkeit',
  dil: 'Sprache',
  lead: 'Wie viel von diesem Text ist KI?',
  drop1: 'PDF-, Word- oder TXT-Datei hier ablegen',
  drop2:
    'Auch Dokumente mit mehr als 50 Seiten sind möglich. Literaturverzeichnis, Tabellen und Formeln werden nicht geprüft.',
  pick: 'Datei auswählen',
  txt: 'Text',
  txtPh: 'Oder den Text hier einfügen. Absätze mit einer Leerzeile trennen.',
  run: 'Text prüfen',
  demo: 'Beispiel ansehen',
  note: 'Deutsch, Englisch und Türkisch. Ihr Text verlässt dieses Gerät nicht.',
  ft: 'Open Source unter der MIT-Lizenz.',
  ftL: 'Quellcode und Datenquellen auf GitHub',
  map: 'Dokumentkarte. Mit den Pfeiltasten zwischen Absätzen wechseln, mit der Eingabetaste öffnen.',
  hint: 'Klicken Sie auf einen Absatz, um die Gründe und die gemessene Fehlerquote zu sehen.',
  next: 'Nächste Markierung',
  only: 'Nur Markierte',
  save: 'Bericht speichern',
  yeni: 'Neuer Text',
  V: {
    ai: 'Wirkt KI-geschrieben',
    part: 'Wirkt teilweise KI-geschrieben',
    sec: 'In einem Abschnitt, der KI-geschrieben wirkt',
    unsure: 'Unklar',
    human: 'Wirkt menschlich',
    none: 'Kein Urteil',
    wait: 'Wartet',
  },
  lAi: 'KI',
  lUn: 'Unklar',
  lHu: 'Mensch',
  yok: 'nicht gemessen',
  words: (n) => n1(n, 'Wort', 'Wörter'),
  cnt: (n) => n1(n, 'Wort', 'Wörter') + (n < 60 ? ', mindestens 60 nötig' : ''),
  pages: (n) => n1(n, 'Seite', 'Seiten'),
  pg: (n) => 'S. ' + n,
  par: (k, p) => `Absatz ${k}${p ? `, Seite ${p}` : ''}`,
  neden: {
    indirme: [
      'Das Modell konnte nicht heruntergeladen werden.',
      'Prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
    ],
    sunucu: ['Der Server hat die Modelldatei nicht geliefert.', 'Versuchen Sie es später noch einmal.'],
    sınama: [
      'Das Modell hat in diesem Browser nicht das erwartete Ergebnis geliefert und wurde deshalb nicht verwendet.',
      'Aktualisieren Sie den Browser oder nehmen Sie einen anderen.',
    ],
    atlandı: [
      'Beim letzten Mal wurde der Tab geschlossen, während das Modell lief. Deshalb ist es diesmal nicht von selbst gestartet.',
      'Schließen Sie andere Tabs und versuchen Sie es erneut. Klappt es auf dem Handy nicht, nehmen Sie einen Computer.',
    ],
    x: [
      'Das Modell lief in diesem Browser nicht. Möglicherweise reicht der Arbeitsspeicher nicht aus.',
      'Schließen Sie andere Tabs und versuchen Sie es erneut. Klappt es auf dem Handy nicht, nehmen Sie einen Computer.',
    ],
  },
  dlRetry: (a, b) => `Verbindung unterbrochen, neuer Versuch: ${a} / ${b} MB`,
  dlSaved: 'Das in diesem Browser gespeicherte Modell wird geöffnet',
  dl: (a, b) => `Modell wird geladen: ${a} / ${b} MB. Das passiert nur beim ersten Mal.`,
  gpu: 'Modell startet auf der Grafikkarte',
  cpu: 'Modell startet',
  msNo: 'Dieser Browser konnte das Modell nicht speichern. Beim nächsten Öffnen wird es erneut geladen.',
  msYes: 'Das Modell ist in diesem Browser gespeichert und wird nicht erneut geladen.',
  msIlk: (mb) => `Beim ersten Mal wird ein Modell mit etwa ${mb} MB geladen und im Browser gespeichert.`,
  ePdfLib: 'Der PDF-Leser konnte nicht geladen werden. Prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
  eWordLib:
    'Der Word-Leser konnte nicht geladen werden. Prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
  eOpen:
    'Die Datei ließ sich nicht öffnen. Vielleicht wurde sie verschoben, gelöscht oder von einem anderen Programm gesperrt. Wählen Sie sie erneut aus.',
  eEmpty: 'Diese Datei ist leer. Prüfen Sie, ob es die richtige ist, oder laden oder speichern Sie sie erneut.',
  page: (i, t) => `Seite ${i} von ${t} wird gelesen`,
  ePdfBad:
    'Dieses PDF ließ sich nicht öffnen: Es ist beschädigt, unvollständig geladen oder kein echtes PDF. Laden Sie es erneut herunter oder exportieren Sie es noch einmal aus dem ursprünglichen Programm.',
  ePdf: 'Dieses PDF konnte nicht gelesen werden. Versuchen Sie es mit der Word-Datei (.docx) oder fügen Sie den Text ein.',
  eDocxPw:
    'Diese Word-Datei ist passwortgeschützt oder im alten .doc-Format. Öffnen Sie sie in Word, entfernen Sie das Passwort, speichern Sie sie als .docx und versuchen Sie es erneut.',
  eDocx:
    'Diese Word-Datei ließ sich nicht öffnen, sie ist vielleicht beschädigt. Öffnen Sie sie in Word, speichern Sie sie als neue .docx und versuchen Sie es erneut.',
  eDoc: 'Das alte .doc-Format kann nicht gelesen werden. Öffnen Sie die Datei in Word, speichern Sie sie als .docx und versuchen Sie es erneut.',
  eTex: 'LaTeX-Befehle verfälschen das Ergebnis. Wählen Sie das fertige PDF.',
  eType:
    'Dieser Dateityp kann nicht gelesen werden. Speichern Sie den Text als PDF, Word (.docx) oder TXT und versuchen Sie es erneut.',
  reading: 'Datei wird gelesen',
  eScan:
    'Dieses PDF enthält keinen auswählbaren Text, vermutlich ist es ein Scan. Führen Sie zuerst eine Texterkennung (OCR) durch, zum Beispiel mit „Text erkennen“ in Adobe Acrobat. Auch das Öffnen mit Google Docs in Google Drive funktioniert, dabei wird die Datei aber zu Google hochgeladen.',
  tek: (n) => `Es wird immer nur eine Datei geprüft. Geöffnet wurde nur ${n}.`,
  pw: 'PDF-Passwort',
  pwBad: 'Falsches Passwort. Achten Sie auf Groß- und Kleinschreibung und versuchen Sie es erneut.',
  pwNeed:
    'Dieses PDF ist passwortgeschützt. Geben Sie das Passwort ein, um es zu öffnen. Es wird nicht gespeichert und verlässt dieses Gerät nicht.',
  ac: 'Öffnen',
  eFile: 'Die Datei konnte nicht gelesen werden. Wählen Sie sie erneut aus oder fügen Sie den Text ein.',
  pasted: 'Eingefügter Text',
  eText: 'Dieser Text konnte nicht geprüft werden. Fügen Sie ihn als reinen Text ein und versuchen Sie es erneut.',
  eLang: (p) =>
    `Dieser Text scheint nicht auf Deutsch, Englisch oder Türkisch zu sein. Das Werkzeug wurde nur in diesen drei Sprachen getestet und gibt in anderen kein Urteil ab.${p ? ' Falls der Text doch in einer davon ist, kann die Schriftkodierung des PDFs fehlerhaft sein: Versuchen Sie es mit der Word-Datei.' : ''}`,
  eShort:
    'Der Text reicht für eine Prüfung nicht aus. Für ein Urteil braucht es mindestens 60 Wörter Fließtext im selben Abschnitt. Überschriften, Tabellen und Literaturangaben zählen nicht. Fügen Sie eine längere Passage hinzu.',
  done: (a, b) => `${a} von ${n1(b, 'Absatz', 'Absätzen')}`,
  start: (n) => `${abs(n)} ${n === 1 ? 'wird' : 'werden'} geprüft`,
  ownWait: 'Beginnt, sobald die Messung in „Mein Stil“ fertig ist',
  left: (s) => (s > 90 ? `, noch etwa ${Math.round(s / 60)} Minuten` : `, noch etwa ${Math.ceil(s / 5) * 5} Sekunden`),
  half: 'Die Hälfte ist geprüft',
  ring: (v) => `Geschätzter KI-Anteil: ${v} Prozent`,
  checking: 'Prüfung läuft',
  checkingP: (n) => `${abs(n)}. Die Ergebnisse erscheinen nach und nach im Text.`,
  secH: 'Abschnitt, der KI-geschrieben wirkt:',
  secP: ({ a, z, n, ai }) =>
    ` ${a ? `${z > a ? 'Seiten' : 'Seite'} ${sr(a, z)}, ` : ''}${n} Absätze. ${ai === n ? 'Jeder davon ist auch für sich allein markiert.' : ai ? `Für sich allein ${sind(ai)} ${ai} davon markiert.` : 'Für sich allein ist keiner davon markiert.'}`,
  half1: 'Die Prüfung wurde unterbrochen',
  half0: 'Die Prüfung war nicht möglich',
  halfP: (t, n) => ` ${n} von ${t} Absätzen ${wur(n)} geprüft, für die übrigen gibt es kein Urteil.`,
  half0P: ' Deshalb gibt es für keinen Absatz ein Urteil.',
  resume: 'Fortsetzen',
  retry: 'Erneut versuchen',
  sum({ ai, n, isa, part, unsure, S, lim, lim2, az, kesin, pages }) {
    const kac = `${isa} von ${n1(n, 'Absatz', 'Absätzen')} ${sind(isa)} markiert${!part ? '' : isa === 1 ? ', und auch der nur zum Teil' : part === isa ? ', alle nur zum Teil' : `, davon ${part} nur zum Teil`}`;
    if (!ai)
      return [
        'In diesem Text wurden keine KI-Spuren gefunden',
        `${n === 1 ? 'Der Absatz ist nicht markiert' : `Keiner der ${n} Absätze ist markiert`}${unsure ? (n === 1 ? ', das Ergebnis ist aber unklar' : `, ${unsure} ${unsure === 1 ? 'blieb' : 'blieben'} unklar`) : ''}. Das Werkzeug übersieht einen Teil der KI-Texte. Das Ergebnis beweist deshalb nicht, dass keine KI verwendet wurde.`,
      ];
    if (az)
      return [
        'Sehr wahrscheinlich von einem Menschen geschrieben',
        `${ai}${P} des Textes ${sind(ai) === 'ist' ? 'wirkt' : 'wirken'} KI-geschrieben: ${kac}. Auch vollständig von Menschen geschriebene Artikel können bis zu ${lim}${P} erreichen. Sehen Sie sich die markierten Stellen trotzdem an.`,
      ];
    return [
      !kesin
        ? `${ai}${P} dieses Textes ${sind(ai) === 'ist' ? 'wirkt' : 'wirken'} KI-geschrieben`
        : ai === 100
          ? 'Im gesamten Text wurde offenbar KI verwendet'
          : `In ${ai}${P} dieses Textes wurde offenbar KI verwendet`,
      `${kac}. ${S.length === 1 ? `${S[0].n === isa ? 'Alle' : S[0].n + ' davon'} folgen direkt aufeinander${pages ? ` (${S[0].z > S[0].a ? 'Seiten' : 'Seite'} ${sr(S[0].a, S[0].z)})` : ''}. ` : S.length ? `${top(S)} davon liegen in ${S.length} getrennten Abschnitten. ` : ''}${n < 5 ? 'Der Text ist kurz. Der Wert beruht auf sehr wenigen Absätzen und ist deshalb unsicherer.' : ai <= lim2 ? `Auch von Menschen geschriebene Artikel in einem Stil, den das Werkzeug nicht kennt, können bis zu ${lim2}${P} erreichen.` : `Bei 95${P} der vollständig von Menschen geschriebenen Artikel lag dieser Wert bei höchstens ${lim2}${P}, selbst wenn das Werkzeug den Stil nicht kannte.`} Der Wert ist eine Schätzung und allein kein Beweis.`,
    ];
  },
  wEmpty: (n) =>
    `Auf ${n1(n, 'Seite', 'Seiten')} wurde kein Text gefunden. Vielleicht sind dort Abbildungen oder Scans.`,
  wLang: (n) =>
    `${abs(n)} ${wur(n)} nicht geprüft, weil ${n === 1 ? 'er' : 'sie'} nicht auf Deutsch, Englisch oder Türkisch zu sein ${n === 1 ? 'scheint' : 'scheinen'}.`,
  wEsik: (l) =>
    `Die Schwelle für ${l} wurde an Ihre eigenen Schreibproben angepasst und erhöht. Dadurch werden weniger Absätze markiert, und KI-Text wird leichter übersehen.`,
  skip: 'Nicht geprüft: ',
  K: {
    ref: (n) => n1(n, 'Literaturangabe', 'Literaturangaben'),
    table: (n) => n1(n, 'Tabellenzeile', 'Tabellenzeilen'),
    eq: (n) => n1(n, 'Formel', 'Formeln'),
    caption: (n) => n1(n, 'Bildunterschrift', 'Bildunterschriften'),
    toc: (n) => n1(n, 'Zeile im Inhaltsverzeichnis', 'Zeilen im Inhaltsverzeichnis'),
    note: (n) => n1(n, 'Fußnote', 'Fußnoten'),
    front: (n) => n1(n, 'kurze Zeile', 'kurze Zeilen'),
    x: (n, k) => `${n} ${k}`,
  },
  acildi: '. Die Gründe stehen jetzt unter dem Absatz.',
  R: {
    len: (s, c, r) =>
      `Die Sätze sind fast gleich lang: im Schnitt ${s} Wörter, Variationskoeffizient ${pd(c)}. In den meisten menschlichen Textproben liegt er über ${pd(r)}.`,
    top: (T) => `Muster, die in den KI-Texten aus dem Training häufiger vorkommen: ${T.map(q('„', '“')).join(', ')}.`,
    num: 'Der Absatz enthält keine Zahl, kein Datum und keine Quelle.',
    long: 'Lange Wörter kommen häufiger vor als in den meisten menschlichen Textproben.',
    comma: 'Kommas kommen häufiger vor als in den meisten menschlichen Textproben.',
  },
  Ö: {
    src: 'Welche Aussagen hier stützen sich auf eine Quelle? Geben Sie sie an.',
    num: 'Wenn Sie eigene Messungen, Fallbeispiele oder Stichproben haben, nennen Sie den konkreten Wert.',
    own: 'Welche Deutung in diesem Absatz stammt von Ihnen? Ohne eigene Deutung wirkt er schnell allgemein.',
    ai: 'Wenn Sie diese Stelle mit KI geschrieben oder überarbeitet haben, erstellen Sie im Bereich „KI-Erklärung“ einen Hinweis dazu.',
  },
  olc({ v, l, b, fpr, tpr, miss, yanlis10, n, m, y, kismi }) {
    const bl = ['60 bis 99 Wörter', '100 bis 159 Wörter', 'ab 160 Wörtern'][b],
      az = ' Die Zahl der Proben ist begrenzt, eine Garantie ist das nicht.',
      LA = de.LA[l],
      k = (t) => `Von den ${t} ${LA} Absätzen dieser Länge (${bl}) aus Quellen, die das Werkzeug nie gesehen hat,`;
    if (v === 'kismi')
      return `Der Absatz als Ganzes hat für eine Markierung nicht gereicht, aber ${n === m ? 'jeder seiner Sätze wirkt' : y > 1 ? `${n} seiner ${m} Sätze, an ${y} Stellen, wirken` : `${n} aufeinanderfolgende seiner ${m} Sätze wirken`} KI-geschrieben. In von Menschen geschriebenen ${LA} Artikeln wurden etwa ${pd(kismi.yanlis)} der Absätze irrtümlich so markiert. Bei Quellen, die das Werkzeug nie gesehen hat, fand es etwa ${pd(kismi.yakala)} der Absätze, in die drei KI-Sätze eingefügt waren.`;
    if (v === 'unsure')
      return 'Der Wert liegt in dem Bereich, in dem sich menschliche und KI-Texte überschneiden. Für sich allein lässt er keinen Schluss zu.';
    if (v === 'human')
      return `${k('KI-geschriebenen')} ${miss ? `landeten ${pd(miss)} ebenfalls in dieser Gruppe: Das Werkzeug hat sie übersehen.` : 'landete keiner in dieser Gruppe.' + az} Bei einem KI-Modell, das das Werkzeug nicht kennt, kann dieser Anteil viel höher sein.`;
    return `${k('von Menschen geschriebenen')} ${fpr ? `wurden ${pd(fpr)} irrtümlich so markiert.` : 'wurde keiner so markiert.' + az} Von den KI-geschriebenen wurden ${tpr < 1 ? pd(tpr) : 'alle'} erkannt.${yanlis10 ? ` Wenn nur 5${P} eines Dokuments von KI stammen, ${yanlis10 === 1 ? 'ist' : 'sind'} bei diesen Quoten etwa ${yanlis10} von 10 Markierungen falsch.` : ''}`;
  },
  dWait: 'Dieser Absatz wurde noch nicht geprüft.',
  dShort: (n) =>
    `${n1(n, 'Wort', 'Wörter')}. Unter 60 Wörtern steigt die Fehlerquote stark, deshalb gibt es kein Urteil.`,
  dFail: 'Das Modell lief nicht, deshalb konnte dieser Absatz nicht geprüft werden.',
  dLang:
    'Dieser Absatz scheint nicht auf Deutsch, Englisch oder Türkisch zu sein. Das Werkzeug wurde nur in diesen drei Sprachen getestet.',
  dCum: (k, m) =>
    k
      ? `${k} von ${m} Sätzen ${sind(k)} markiert. Die übrigen ähneln eher menschlichem Text und wurden ausgelassen.`
      : 'Seine Sätze ähneln eher menschlichem Text und zählen deshalb nicht zum Anteil.',
  dSec: (n, t) =>
    `Dieser Absatz gehört zu einem Abschnitt aus ${n} Absätzen, der im Zusammenhang KI-geschrieben wirkt.${{ tek: '', unsure: ' Für sich allein hat er für eine Markierung nicht gereicht, aber zusammen mit seinen Nachbarn erreicht er einen Wert, der in von Menschen geschriebenen Dokumenten selten ist.', human: ' Für sich allein wirkt er menschlich. Er gehört nur dazu, weil er zwischen markierten Nachbarn liegt, und kann gut von einem Menschen stammen.' }[t]}`,
  dEsik:
    'Die Schwelle wurde an Ihren Stil angepasst und erhöht. Es kann deshalb weniger Fehlalarme und mehr übersehene KI-Texte geben als in dieser Messung.',
  dNe: 'Was aufgefallen ist',
  dIpucu:
    'Das sind nur Hinweise. Das Urteil kommt vom neuronalen Netz, und dessen Wert lässt sich nicht auf einzelne Wörter zurückführen.',
  dGuc: 'So wird der Text stärker',
  dBirlikte: 'Kurze Absätze wurden gemeinsam bewertet.',
  rT: 'Bericht des KI-Detektors',
  rFile: 'ki-detektor-bericht.html',
  rHu: 'Mensch',
  rLine: ({ ai, un, hu, n, isa, S, no }) =>
    `KI ${ai}${P}, unklar ${un}${P}, Mensch ${hu}${P}. Geprüfte Absätze: ${n}, markiert: ${isa}, Abschnitte, die KI-geschrieben wirken: ${S}, Absätze ohne Urteil: ${no}.`,
  rNot: 'Dieser Bericht ist kein Beweis.',
  rHata: (L) =>
    ` Fehlerquoten bei Quellen, die das Werkzeug nie gesehen hat: ${L.map(([l, f, t]) => `${l}, Fehlalarme ${f}, erkannt ${t}`).join('; ')}.`,
  rSur: (v) => ` Modellversion ${v}.`,
  rEsik: (l) =>
    ` Die Schwelle für ${l} wurde an persönliche Schreibproben angepasst und erhöht. Es werden deshalb weniger Absätze markiert als mit der Standardeinstellung.`,
  rDis: (n) =>
    ` ${n1(n, 'Teil', 'Teile')} (Literaturangaben, Fußnoten, Tabellen und Ähnliches) ${wur(n)} nicht geprüft und ${n === 1 ? 'steht' : 'stehen'} nicht im Bericht.`,
  eSave: 'Der Bericht konnte nicht gespeichert werden. Versuchen Sie es gleich noch einmal.',
  copy: 'Kopieren',
  copied: 'Kopiert',
  copyBad: 'Kopieren nicht möglich. Bitte Text markieren und kopieren',
  kH: 'Das Werkzeug an Ihren Stil anpassen',
  kP1: 'Fügen Sie Hausarbeiten, Artikel oder Abschlussarbeiten hinzu, die Sie vor ChatGPT selbst geschrieben haben, also vor November 2022. Das Werkzeug misst, wie oft es sich bei Ihrem Stil irrt. Irrt es sich oft, erhöht es die Schwelle für Sie. Gesenkt wird sie nie.',
  kP2: (n) =>
    `Pro Sprache sind mindestens ${n} Absätze nötig. Ihre Dateien bleiben auf diesem Gerät und werden nicht gespeichert. Nur die Werte bleiben in diesem Browser.`,
  kAdd: 'Dateien hinzufügen',
  kOld: 'Das Modell wurde aktualisiert, die alte Messung gilt nicht mehr. Fügen Sie Ihre Dateien erneut hinzu.',
  kFew: (n, k) =>
    `${abs(n)} hinzugefügt, ${k} ${k === 1 ? 'weiterer' : 'weitere'} nötig. Die Schwelle ist noch unverändert.`,
  kBad: (n, b, p) =>
    b
      ? `${b} der ${n} hinzugefügten Absätze ${wur(b)} irrtümlich als KI-geschrieben markiert (${pd(p)}). `
      : `Keiner der ${n} hinzugefügten Absätze wurde als KI-geschrieben markiert. `,
  kUp: `Die Schwelle wurde erhöht: Jetzt werden höchstens 5${P} dieser Proben markiert. Dafür übersieht das Werkzeug KI-Texte häufiger.`,
  kOk: 'Die Schwelle muss nicht geändert werden.',
  kSik: ' Das Werkzeug irrt sich bei diesem Stil sehr oft. Verlassen Sie sich nicht auf seine Ergebnisse.',
  kDel: 'Diese Einstellung löschen',
  kDeleted: (l) => `Die Einstellung für ${l} wurde gelöscht. Es gilt die Standardschwelle.`,
  kRead: (n) => `${n} wird gelesen`,
  kScan: 'kein auswählbarer Text, vielleicht ein Scan.',
  kNone: 'kein deutscher, englischer oder türkischer Absatz mit mindestens 60 Wörtern gefunden.',
  kWait: 'Beginnt, sobald die laufende Prüfung fertig ist',
  kDup: 'diese Datei wurde bereits hinzugefügt.',
  kPw: 'passwortgeschützt. Entfernen Sie das Passwort und fügen Sie sie erneut hinzu.',
  kUnread: 'konnte nicht gelesen werden.',
  kFail: ' Es wurde nichts gemessen. ',
  kAdded: (n) => `${abs(n)} hinzugefügt.`,
  kStore: 'Dieser Browser erlaubt kein Speichern. Die Einstellung gilt nur, solange der Tab offen ist.',
  U: {
    dil: 'Sprache und Rechtschreibung',
    ceviri: 'Übersetzung',
    yapi: 'Gliederung des Textes',
    taslak: 'Entwerfen von Textpassagen',
    ozet: 'Zusammenfassen von Quellen',
    lit: 'Literaturrecherche',
    kod: 'Programmieren und Fehlersuche',
    veri: 'Datenanalyse',
  },
  bH: 'Erklärung zur KI-Nutzung',
  bP: 'Kreuzen Sie nur an, was Sie wirklich getan haben. Der Text erscheint unten in der gewählten Sprache.',
  bLang: 'Sprache der Erklärung',
  bTool: 'Werkzeug und Version',
  bToolPh: 'Zum Beispiel Claude (Opus 5, Anthropic)',
  bUses: 'Wofür haben Sie es verwendet?',
  bParts: 'In welchen Teilen? (freiwillig, in der Sprache der Erklärung)',
  bPartsPh: 'Zum Beispiel Einleitung und Diskussion',
  bN: 'Anzahl der Autorinnen und Autoren',
  bCok: 'Mehrere',
  bTek: 'Eine Person',
  bCheck: 'Ich habe die Ausgaben gelesen, auf Richtigkeit geprüft und wo nötig geändert',
  bNone:
    'Es ist nichts angekreuzt, deshalb sagt der Text, dass keine KI verwendet wurde. Falls doch, kreuzen Sie an, wofür.',
  bMiss:
    'Sie haben ein Werkzeug oder Teile eingetragen, aber nicht angekreuzt, wofür Sie es verwendet haben. Kreuzen Sie mindestens einen Zweck an.',
  bWhere: 'Wohin gehört sie?',
  bWhereP:
    'Das ist je nach Zeitschrift verschieden. Zeitschriften von Elsevier verlangen einen eigenen Abschnitt dafür, ausgenommen reine Rechtschreib- und Grammatikprüfung. Springer Nature verlangt für sprachliche Überarbeitung keine Erklärung, andere Verwendungen sollen im Methodenteil stehen. Stand: Dezember 2026. Lesen Sie vor dem Einreichen die aktuellen Regeln der Zeitschrift und Ihrer Hochschule.',
  E: {
    surum: 'Versionsverlauf aus Word oder Google Docs',
    taslak: 'Datierte Zwischenfassungen',
    not: 'Lese- und Feldnotizen',
    veri: 'Rohdaten, Code und Auswertungsdateien',
    mail: 'Rückmeldungen der Betreuung und Schriftverkehr',
  },
  aH: 'Wenn Ihr selbst geschriebener Text markiert wird',
  aP: 'Einen Detektor mit einem anderen zu widerlegen bringt nichts. Überzeugend ist, wenn Sie zeigen, wie der Text entstanden ist.',
  aL: [
    'Bearbeiten Sie die Datei nicht weiter und sichern Sie eine Kopie des jetzigen Stands.',
    'Öffnen Sie den Versionsverlauf. In Word: Datei > Informationen > Versionsverlauf. In Google Docs: Datei > Versionsverlauf. Word führt ihn nur, wenn die Datei auf OneDrive oder SharePoint liegt.',
    'Sammeln Sie Entwürfe, Notizen, Daten und Code mit Datum in einem Ordner.',
    'Wenn Sie KI für die sprachliche Überarbeitung verwendet haben, sagen Sie es gleich. Kommt es später heraus, schadet es mehr.',
    'Bieten Sie an, den Inhalt mündlich zu erläutern.',
  ],
  aH3: 'Text zum Versenden',
  aP3: 'Verwenden Sie ihn nur, wenn der Text wirklich von Ihnen stammt. Füllen Sie die Stellen in eckigen Klammern aus.',
  aLang: 'Sprache',
  aWho: 'An',
  aWhoPh: 'Zum Beispiel Prof. Dr. Anna Weber',
  aTitle: 'Titel der Arbeit',
  aEv: 'Was haben Sie? Kreuzen Sie nur an, was Sie zeigen können.',
  aDil: 'Ich habe KI nur für die sprachliche Überarbeitung verwendet',
  eNo: 'Fügen Sie zuerst einen Text ein oder wählen Sie eine Datei aus.',
  eBoot:
    'Die Dateien des Werkzeugs konnten nicht geladen werden. Prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
  eCrash:
    'Beim letzten Mal wurde der Tab geschlossen, während das Modell lief. Vielleicht reicht der Speicher dieses Geräts nicht aus. Schließen Sie andere Tabs und versuchen Sie es erneut.',
  demoAd: 'Beispiel: Absatz 1 ist von Albert Einstein (1905), Absatz 2 von einer KI.',
  demoT: `Daß die Elektrodynamik Maxwells – wie dieselbe gegenwärtig aufgefaßt zu werden pflegt – in ihrer Anwendung auf bewegte Körper zu Asymmetrien führt, welche den Phänomenen nicht anzuhaften scheinen, ist bekannt. Man denke z. B. an die elektrodynamische Wechselwirkung zwischen einem Magneten und einem Leiter. Das beobachtbare Phänomen hängt hier nur ab von der Relativbewegung von Leiter und Magnet, während nach der üblichen Auffassung die beiden Fälle, daß der eine oder der andere dieser Körper der bewegte sei, streng voneinander zu trennen sind.\n\nDie Digitalisierung der Hochschullehre eröffnet vielfältige Möglichkeiten, stellt Lehrende und Studierende jedoch zugleich vor neue Herausforderungen. Digitale Lernplattformen ermöglichen einen flexiblen Zugang zu Lerninhalten und fördern das selbstgesteuerte Lernen. Gleichzeitig gewinnt die gezielte Förderung digitaler Kompetenzen zunehmend an Bedeutung, um eine aktive und reflektierte Teilhabe zu gewährleisten. Darüber hinaus spielt die didaktische Gestaltung eine entscheidende Rolle, da der bloße Einsatz technischer Werkzeuge noch keinen Lernerfolg garantiert. Insgesamt zeigt sich, dass eine nachhaltige Integration digitaler Formate nur durch ein ganzheitliches Konzept gelingen kann, das technische, organisatorische und pädagogische Aspekte gleichermaßen berücksichtigt.`,
};

export const DILLER = { en, tr, de };
export let L = en,
  dil = 'en';
export const setDil = (d) => {
  dil = DILLER[d] ? d : 'en';
  L = DILLER[dil];
  return L;
};
