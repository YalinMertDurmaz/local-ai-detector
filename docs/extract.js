// PDF / DOCX / TXT -> paragraphs: [{text,page,endPage,kind}]. Works the same in the browser and in Node.
//
// PDF: text items (pageItems) -> regions and columns (regions) -> lines (linesOf)
//      -> running heads and feet (dropRunning) -> blocks (blocks) -> kind and merging (classify)
// Blocks from DOCX and TXT go straight to classify.
//
// Regular expressions must stay linear: never two unbounded repeats in a row; on long text either anchored at the start or of fixed length.

// ------------------------------------------------------------------ shared
const LET = /\p{L}/u;
const med = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
};
const pct = (a, q) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
};
const push = (m, k, v) => {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
};
const fold = (s) => s.replace(/[İIı]/g, 'i').toLowerCase(); // İ, I and ı count as the same letter; the patterns below are written in this form
const words = (t) => {
  let n = 0;
  for (const w of t.split(/\s+/)) if (LET.test(w)) n++;
  return n;
};
const alphaRatio = (t) => {
  let a = 0,
    n = 0;
  for (const c of t) {
    if (c === ' ') continue;
    n++;
    if (LET.test(c)) a++;
  }
  return n ? a / n : 0;
};
const endS = (t) => /[.!?…:;]["”“'’»)\]]{0,4}\s?\[?\d{0,3}\]?$/.test(t); // end of a sentence or clause
const endHard = (t) => /[.!?…]["”“'’»)\]]{0,4}\s?\[?\d{0,3}\]?$/.test(t); // certain end of a sentence
const LO = /^["“”‘’'«(\[,;:–-]{0,3}\p{Ll}/u,
  UP = /^["“”‘’'«(\[]{0,3}\p{Lu}/u;
const SENTIN = /\p{Ll}{2}[.!?]["”’)]?\s["“(]?\p{Lu}/u; // contains a sentence boundary
const YEAR = /(?<!\d)(?:1[89]|20)\d{2}(?!\d)/,
  YEARS = /(?<!\d)(?:1[89]|20)\d{2}(?!\d)/g;
const FN = new Set(
  (
    've bir bu için ile olarak olan daha çok gibi da de ise en kadar göre sonra ancak ya her ne değil arasinda tarafindan üzerinde olduğu ki veya hem diğer bunun ' +
    'the of and to in is that for with as are this by from on be was which an it at or were has have not we our can these their than its also between ' +
    'der die und den von zu das mit sich des auf für ist im dem nicht ein eine einer eines als auch es werden aus er hat dass wird bei oder durch nach wurde zur zum sowie sind einem einen über'
  ).split(' '),
);
// share of function words: tells running text from table cells and mastheads
const fnShare = (t) => {
  let n = 0,
    f = 0;
  for (const w of fold(t).split(/[^\p{L}]+/u))
    if (w) {
      n++;
      if (FN.has(w)) f++;
    }
  return n ? f / n : 0;
};
const capShare = (t) => {
  let n = 0,
    c = 0;
  for (const w of t.split(/[^\p{L}'’]+/u))
    if (w.length > 2) {
      n++;
      if (/^\p{Lu}/u.test(w)) c++;
    }
  return n ? c / n : 0;
};
const MATH = /[=∑∫√≤≥∂×·^∈∀∃→⇒∞≈≠±∏∇⊂⊆∪∩⋅∥‖]/g,
  mathN = (t) => (t.match(MATH) || []).length;
const real = (t) => {
  let n = 0;
  for (const w of t.split(' ')) if (/^["“‘'(\[]?\p{L}\p{Ll}{2,}/u.test(w)) n++;
  return n;
}; // words of three letters or more
const isNum = (w) => /^[-–−+±<>≤≥(~]*\d[\d.,:/%*)±–-]*$/.test(w);
const caps = (t) => {
  t = t.replace(/ (?:ve|ile|and|or|of|the|in|for|und|oder|für|der|die|des|von|im)(?= )/g, '');
  return t.length > 3 && t === t.toLocaleUpperCase('tr') && alphaRatio(t) > 0.7;
}; // "MATERYAL ve METOD" counts as upper case too
const mail = (t) => {
  // \S+@\S+ is quadratic on long text without spaces, so look by hand
  for (let i = t.indexOf('@'); i > 0; i = t.indexOf('@', i + 1))
    if (/[\w.}\])-]$/.test(t.slice(Math.max(0, i - 2), i)) && /^[\w-]{1,40}\.\w/.test(t.slice(i + 1, i + 60)))
      return true;
  return false;
};

// ------------------------------------------------------------------ character repair
// private use area of the Symbol and Wingdings fonts (U+F020-F0FF)
const SYM = {};
[...'αβχδεφγηιϕκλμνοπθρστυϖωξψζ'].forEach((c, i) => (SYM[0x61 + i] = c));
[...'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ'].forEach((c, i) => (SYM[0x41 + i] = c));
[...'()∗+,−./0123456789:;<=>'].forEach((c, i) => (SYM[0x28 + i] = c));
for (const p of [
  '20 ',
  '22∀',
  '24∃',
  '25%',
  '5b[',
  '5d]',
  '7b{',
  '7c|',
  '7d}',
  '7e∼',
  'a3≤',
  'a5∞',
  'a7•',
  'a8•',
  'ae→',
  'b0°',
  'b1±',
  'b3≥',
  'b4×',
  'b5∝',
  'b6∂',
  'b7•',
  'b8÷',
  'b9≠',
  'ba≡',
  'bb≈',
  'bc…',
  'c7∩',
  'c8∪',
  'cc⊂',
  'cd⊆',
  'ce∈',
  'd1∇',
  'd5∏',
  'd6√',
  'd7⋅',
  'd8•',
  'de⇒',
  'e5∑',
  'f2∫',
  'fc•',
])
  SYM[parseInt(p.slice(0, 2), 16)] = p.slice(2);
const ODD = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\ue000-\uf8ff\ufeff\ufffd]/,
  ODDG = new RegExp(ODD.source, 'g');
const DBL = /^(?:(\S)\1|\s)+$/u; // fake bold with every letter printed twice: "GGiirriişş"
function cleanStr(s) {
  if (ODD.test(s))
    s = s
      .replace(/[\t\n\r]/g, ' ')
      .replace(/[\uf020-\uf0ff]/g, (c) => SYM[c.charCodeAt(0) - 0xf000] || '')
      .replace(ODDG, '');
  return s.length > 7 && DBL.test(s) ? s.replace(/(\S)\1/gu, '$1') : s;
}
// TrueType without a ToUnicode table: glyph numbers arrive instead of letters ("7KLV" = "This") and a space becomes U+0003. The order is fixed in Windows fonts.
const GID = {};
for (let i = 3; i < 98; i++) GID[i] = String.fromCharCode(i + 29);
[...'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü'].forEach((c, i) => (GID[98 + i] = c));
Object.assign(GID, {
  171: '…',
  177: '–',
  178: '—',
  179: '“',
  180: '”',
  181: '‘',
  182: '’',
  191: 'fi',
  192: 'fl',
  213: 'ı',
  246: 'Ğ',
  247: 'ğ',
  248: 'İ',
  249: 'Ş',
  250: 'ş',
});
const lowShare = (s) => (s.match(/\p{Ll}/gu) || []).length / s.length;
function glyphFonts(raw) {
  const c = new Map();
  for (const i of raw) if (i.str) push(c, i.fontName, i.str);
  const T = [...c].map(([f, a]) => [f, a.join('\n')]),
    out = new Set();
  for (const [f, t] of T) {
    const z = t.split('\u0003').length - 1;
    if (z >= 5 && z > t.length * 0.04) out.add(f);
  }
  if (out.size)
    for (const [f, t] of T) if (t.length > 3 && lowShare(t) < 0.35 && lowShare(unglyph(t)) > 0.45) out.add(f); // rarely used fonts on the same page
  return out;
}
// glyphs 9-13 (& ' ( ) *) turn into spaces in pdf.js; most of them are brackets
const unglyph = (s) =>
  [...s]
    .map((c, k, a) =>
      c !== ' '
        ? (GID[c.charCodeAt(0)] ?? '')
        : (k ? a[k - 1] === '\u0003' : true)
          ? a[k + 1] === '\u0003'
            ? '&'
            : '('
          : ')',
    )
    .join('');
// LaTeX OT1: accents are printed apart from the letter ("¨u", "¸s", "˘g")
const ACC = { '¨': '\u0308', '¸': '\u0327', '˘': '\u0306', ˇ: '\u030c', '˙': '\u0307', '˜': '\u0303' };
const accents = (t) =>
  !/[¨¸˘ˇ˙˜]/.test(t)
    ? t
    : t.replace(/([¨¸˘ˇ˙˜]) ?(\p{L})/gu, (m, a, l) => {
        if (a === '˙' && l === 'ı') l = 'i';
        const c = (l + ACC[a]).normalize('NFC');
        return [...c].length === 1 ? c : m;
      });
// old Turkish Word PDFs: Ģ, Ġ, ġ instead of ş, İ, Ş; Turkish mistaken for Latin-1: þ ý ð
const TR1 = { Ģ: 'ş', Ġ: 'İ', ġ: 'Ş' },
  TR2 = { þ: 'ş', ý: 'ı', ð: 'ğ', Þ: 'Ş', Ý: 'İ', Ð: 'Ğ' };
function fixTurkish(B) {
  if (B.some((b) => /[ĢĠġ]/.test(b.t))) for (const b of B) b.t = b.t.replace(/[ĢĠġ]/g, (c) => TR1[c]);
  let a = 0,
    n = 0;
  for (const b of B) {
    a += (b.t.match(/[þýð]/g) || []).length;
    n += (b.t.match(/[şığ]/g) || []).length;
  }
  if (a > 20 && a > n * 3) for (const b of B) b.t = b.t.replace(/[þýðÞÝÐ]/g, (c) => TR2[c]);
}

// ------------------------------------------------------------------ patterns (searched in folded text)
const NUM = /^(?:(?:\d{1,2}(?:\.\d{1,2}){0,3}|[ivx]{1,5}|[a-h])[.)]?\s+|\d{1,2}(?:\.\d{1,2}){0,3}[.)])/;
const HNUM = /^(?:\d{1,2}(?:\.\d{1,2}){0,3}(?:\.\s?|\s)|[IVX]{1,5}\.\s?|[A-H]\.\s)\p{Lu}/u; // numbered heading (in the original text)
const unspace = (t) => (/^(?:\S ){3,}\S$/.test(t) ? t.replace(/ /g, '') : t); // K A Y N A K Ç A
const REFW = new Set([
  'reference',
  'references',
  'reference list',
  'list of references',
  'references cited',
  'cited references',
  'bibliography',
  'selected bibliography',
  'works cited',
  'literature',
  'literature cited',
  'cited literature',
  'kaynak',
  'kaynaklar',
  'kaynakça',
  'kaynakçasi',
  'kaynaklar dizini',
  'kaynaklar listesi',
  'kaynak listesi',
  'kaynakça listesi',
  'yararlanilan kaynaklar',
  'referanslar',
  'bibliyografya',
  'internet kaynaklari',
  'elektronik kaynaklar',
  'literatur',
  'literaturverzeichnis',
  'literaturangaben',
  'literaturliste',
  'literaturnachweis',
  'literaturhinweise',
  'quellen',
  'quellenverzeichnis',
  'quellenangaben',
  'referenzen',
  'bibliographie',
  'bibliografie',
  'notes and references',
  'quellen- und literaturverzeichnis',
  'literatur- und quellenverzeichnis',
]);
const NOTEH = /^(?:end ?notes|notes|son ?notlar|dipnotlar|notlar|anmerkungen|endnoten|fu(?:ß|ss)noten)$/; // notes section at the end of the text
export function isRefHead(t) {
  if (t.length > 90 || /^\p{Ll}/u.test(t)) return false;
  const s = unspace(fold(t).replace(/\s+/g, ' ').trim())
    .replace(NUM, '')
    .replace(/[\s:.]+$/, '');
  if (REFW.has(s)) return true;
  const p = s.split(/\s*[/|(),–—]\s*|\s+-\s+|\s+(?:&|ve|and|und)\s+/).filter(Boolean);
  return p.length > 1 && p.every((x) => REFW.has(x));
}
const AFTERREF =
  /^(?:appendix|appendices|appendixes|ek|ekler|ek ?[-–.:]? ?(?:\d{1,2}|[a-z])|anhang|anhänge|supplement\w*|özgeçmiş|lebenslauf|curriculum vitae|extended (?:abstract|summary)|genişletilmiş (?:özet|türkçe özet)|uzun özet|geniş özet|abstract|summary|zusammenfassung|kurzfassung|özet|öz|eidesstattliche \w+|eigenständigkeitserklärung|selbstständigkeitserklärung)(?![\p{L}])/u;
const ABST = /^(?:abstract|summary|özet|öz|zusammenfassung|kurzfassung|introduction|giriş|einleitung)(?![\p{L}])/u;
const TOCH =
  /^(?:contents|table of contents|içindekiler|inhaltsverzeichnis|inhalt|(?:şekil|şekiller|çizelge|çizelgeler|tablo|tablolar|simge|simgeler|kisaltma|kisaltmalar|grafik|grafikler|resim|resimler|harita|haritalar)\s(?:ve \S{1,20} )?(?:listesi|dizini)|(?:list|index) of (?:figures|tables|symbols|abbreviations|appendices)|abbildungsverzeichnis|tabellenverzeichnis|abkürzungsverzeichnis|symbolverzeichnis)(?![\p{L}])/u;
const DOTS = /(?:\. ?){5}|…{2}|(?:_ ?){5}/,
  TOCL = /\S\s{0,3}(?:\d{1,3}|[ivxl]{1,6})$/;
const KEYW =
  /^(?:anahtar\s?(?:kelime|sözcük)(?:ler)?|key\s?-?words?(?: and phrases)?|index terms|schlüsselwörter|schlagwörter|schlagworte|stichwörter|jel\s?-? ?(?:codes?|kodlari|kodu|siniflandirmasi|classifications?|klassifikation)|ccs concepts)(?![\p{L}])/u;
// masthead line. Words like "geliş", "kabul", "published" count only before a date or a colon: "geliştirilmesi", "kabul edilen" are running text
const META = new RegExp(
  '^(?:(?:geliş|gönderi|gönderim|başvuru|kabul|yayin|yayimlanma|yayinlanma|düzeltme|revizyon|received|accepted|published|revised|submitted|available online|eingereicht|angenommen|veröffentlicht)(?: (?:tarihi|date|online|in revised form|on|am|for publication))?(?: ?[/|(–-] ?[^:]{0,40})? ?(?:: ?|(?:\\d|\\p{L}{3,9}\\.? \\d))' +
    '|doi(?![\\p{L}])|https?:|www\\.|e-?issn|p-?issn|issn|isbn|orcid|to cite this|cite this|how to cite|please cite|citation(?: information)? ?[:/(]|atif(?: için| bilgisi)? ?[:/(]|atif yapmak|alintilamak için|kaynak göster|zitiervorschlag|copyright|©|\\(c\\) ?\\d|this is an open.access|bu makale,? ?(?:creative|cc)|licensed under' +
    '|sorumlu yazar|yazişma adresi|(?:yazişma|iletişim|correspondence) ?[:/(]|corresponding author|correspondence to|address (?:for|all) correspondence|korrespondenz|\\*? ?e-?(?:mail|posta) ?:|makale (?:bilgisi|türü|geçmişi)|article (?:info|history|type)|(?:araştirma makalesi|research article|derleme makalesi|review article|original article)(?: ?[/|(]|$))',
  'u',
);
const AFF =
  /(?:üniversite|university|universität|universitesi|fakülte|faculty|fakultät|department|bölümü|anabilim|enstitü|institut|hastane|hospital|klinik|clinic|school of|college|yüksekokul|laborator|orcid|assist\.? prof|assoc\.? prof|doç\. ?dr|öğr\. ?üyesi|prof\. ?dr|arş\. ?gör|öğr\. ?gör)/;
const MAST =
  /(?:cilt|sayi|yil|volume|vol|issue|jahrgang|heft)\s?[.:/]?\s?\d|(?:dergisi|journal|bülteni|zeitschrift|bulletin)[^.]{0,90}\d{4}/; // journal masthead: "... Dergisi 2018, Yıl:6, Sayı:15"
const BUL = /^[•▪◦●‣■□○✓➢►⁃∙·*]\s?(?=\S)/,
  ENUM = /^(?:\(?(?:\d{1,2}|[a-z]|[ivx]{1,4})\)|\d{1,2}\.|[–-])\s/;

const CAPL =
  /^(?:figure|fig|table|tablo|tabelle|tab|şekil|sekil|çizelge|cizelge|resim|grafik|harita|fotoğraf|foto|görsel|abbildung|abb|algorithm|algoritma|scheme|chart|diagram|diyagram|schema|şema|listing|plate)\s?[.:–-]?\s?\(?(?:[a-z]\.?\s?-?)?\d{1,3}(?:[.\-–]\d{1,3}){0,3}[a-z]?\)?(?![\p{L}\d])/u;
const CAPVERB =
  /^(?:shows?|presents?|illustrates?|depicts?|gives?|lists?|reports?|compares?|summari[sz]es?|provides?|displays?|contains?|demonstrates?|indicates?|describes?|reveals?|highlights?|includes?|plots?|is|are|was|were|has|can|and|also|we|zeigt|stellt|gibt|enthält|fasst|und|incelendiğinde|görüldüğü|gösterildiği|verilmiştir|verilen|gösterilmiştir|gösterilen|sunulmuştur|ile|ve|de|da|te|ta|den|dan|ten|tan)(?![\p{L}])/u;
const CAPN =
  /^(?:kaynak|source|quelle|not|note|anmerkung|legend|legende|abbreviations|kisaltmalar|abkürzungen)\s?:\s?\S/; // source and note lines below a table
// A caption, or a sentence that starts with "Tablo 1'de görüldüğü gibi" or "Figure 4 shows"?
export function isCaption(t) {
  const s = fold(t.slice(0, 160)),
    m = CAPL.exec(s);
  if (!m) return CAPN.test(s);
  let r = s.slice(m[0].length);
  if (/^\s?['’‘`´‟"”]/.test(r)) return false;
  const sep = /^\s?[.:;–—|-]/.test(r);
  r = r.replace(/^[\s.:;–—|-]+/, '').replace(/^\([^)]{0,20}\)\s?/, '');
  if (CAPVERB.test(r)) return false;
  return sep || !/^\p{Ll}/u.test(t.slice(m[0].length).trimStart()) || /^(?:cont|devam|fortsetzung)/.test(r);
}

// Does it look like a reference? loose: we are already in the reference list, so less evidence is enough
const REFINIT = /\p{Lu}[\p{L}'’-]{1,30},?\s(?:\p{Lu}\.[ -]?){1,3}/gu;
const PUB =
  /(?:arXiv|In Proc|Proceedings|Conference|Journal|Dergisi|Bülteni|Yayın|Yay\.|Basımevi|Matbaa|Üniversitesi|University Press|Press(?![\p{L}])|Publish|Springer|Elsevier|Wiley|Verlag|Zeitschrift|Hrsg|\(Eds?\.\)|Tezi|Thesis|Dissertation|preprint|https?:|www\.|\bdoi\b|Vol\.|Cilt)/u;
// Names at the start: "Yansong Feng and Mirella Lapata. 2010. ...", "Jia Deng, Wei Dong, et al. Imagenet: ..." Returns the number of names, or 0 if the list does not end with a full stop or a year
const JOIN = new Set(['and', 've', 'und', '&', 'et', 'y', 'e']),
  PART = new Set([
    'van',
    'von',
    'de',
    'der',
    'den',
    'del',
    'della',
    'di',
    'da',
    'dos',
    'la',
    'le',
    'al',
    'el',
    'bin',
    'ibn',
    'zu',
    'ten',
    'ter',
    'others',
    'arkadaşlari',
    'ark',
    'jr',
    'editors',
    'eds',
    'ed',
    'hrsg',
  ]);
function nameRun(t) {
  let n = 0,
    sep = 0,
    k = 0,
    pv = '';
  const W = t.slice(0, 2500).split(' ');
  for (const w of W) {
    const c = w.replace(/^[("“]|[.,;:)]+$/g, ''),
      l = fold(c),
      nx = W[++k];
    if ((/^[([]/.test(w) && !/^\((?:\d{4}|eds?\.|hrsg)/i.test(w)) || /^\d{4}[a-z]?\)/.test(w)) return 0; // "In (Kim and Rush, 2016)", "Beltagy, 2016), and": running text with citations
    if (/^(?:1[89]|20)\d\d[a-z]?$/.test(c))
      return (n >= 2 || (n && sep)) && (/[.,:;]$/.test(w) || !nx || /^["“”‘'«]|^\p{Lu}/u.test(nx)) ? n : 0; // "Demir ve Kaya (2015) tarafından" is running text
    if (JOIN.has(l)) {
      sep++;
      continue;
    }
    if (PART.has(l)) {
      if (/\.$/.test(w) && n >= 2) return n;
      continue;
    }
    if (!/^[´`¨ˇ˘']?\p{Lu}/u.test(c)) return 0;
    n++;
    if (/[,;]$/.test(w)) sep++;
    if (
      /[.:]$/.test(w) &&
      (c.length > 2 || (c.length === 2 && /\p{Ll}$/u.test(pv) && !/^(?:hz|dr|av|sn|st|mr|ms|bk|op)$/.test(l)))
    )
      return n >= 2 && (sep || (n <= 4 && w.endsWith('.'))) ? n : 0;
    pv = w;
  } // "Bing Xu." is a name, "Joshua B. Kaya" has an initial
  return 0;
}
const CITE = /\((?!(?:1[89]|20)\d\d)[^():]{2,90}(?:1[89]|20)\d\d[a-z]?(?:[,;:][^()]{0,90})?(?:\)|$)/g; // in-text citation: "(Kılıç, 2022, ss. 104-105)" is no evidence for a reference entry
export function refish(t, loose) {
  const w = words(t);
  t = t.replace(CITE, '');
  const y = YEAR.test(t),
    n = (t.match(REFINIT) || []).length;
  if (
    /^(?:\[\d{1,3}\]|\(\d{1,3}\)|\d{1,3}\.)\s?\p{Lu}/u.test(t) &&
    (y || /\bdoi\b|https?:/i.test(t)) &&
    (loose || (w < 60 && (n || PUB.test(t) || /\d\s?[-–:]\s?\d/.test(t)) && fnShare(t) < 0.25))
  )
    return true;
  if (y && n >= 2 && n > w / 16) return true;
  if (
    y &&
    (loose || w < 70) &&
    /^\p{Lu}[\p{L}'’-]{1,30}(?:[ -]\p{Lu}[\p{L}'’-]{1,30}){0,2},?\s(?:\p{Lu}\.[ -]?){1,4}/u.test(t)
  )
    return true;
  if (
    w < 70 &&
    (y || n) &&
    (/(?<!\d)\d{1,4}\s?\(\d{1,3}\)\s?[:,]\s?\d{1,5}\s?[-–]\s?\d{1,5}/.test(t) ||
      /\bdoi\b/i.test(t) ||
      /(?<!\p{L})(?:pp?|ss?|S)\.\s?\d{1,4}\s?[-–]\s?\d{1,4}/u.test(t))
  )
    return true;
  if (!loose) return false;
  if (y && w < 60 && PUB.test(t)) return true;
  const k = nameRun(t);
  if (k && (y || k > 2 || PUB.test(t)) && (w < 80 || k > w * 0.3)) return true;
  const ys = (t.match(YEARS) || []).length;
  return ys >= 2 && ys > w / 45 && PUB.test(t);
}

// ------------------------------------------------------------------ 1. items on the page
// Finds the main text direction of the page and turns it upright; diagonal watermarks and rotated margin text are dropped.
export function pageItems(raw, view) {
  const [x0, y0, x1, y1] = view,
    W = x1 - x0,
    H = y1 - y0,
    all = [],
    dir = [0, 0, 0, 0],
    seen = new Map(),
    gf = glyphFonts(raw);
  for (const i of raw) {
    if (!i.transform || !i.str) continue;
    const s = cleanStr(gf.has(i.fontName) ? unglyph(i.str) : i.str);
    if (!s.trim()) continue;
    const [a, b, c, d, e, f] = i.transform,
      an = Math.atan2(b, a),
      q = Math.round(an / (Math.PI / 2)),
      h = Math.hypot(c, d) || i.height || 10;
    if (Math.abs(an - (q * Math.PI) / 2) > 0.2 || h < 2.5) continue;
    const o = {
      s,
      k: (q + 4) % 4,
      x: e - x0,
      y: f - y0,
      w: Math.abs(i.width) || 0,
      h,
      f: i.fontName || '',
      i: all.length,
      pua: s.length === 1 && /[\ue000-\uf8ff]/.test(i.str),
    };
    if (s.length > 2) {
      // text printed again in the same place for a shadow or fake bold
      const L = seen.get(s);
      if (L) {
        if (L.some((p) => Math.abs(p.x - o.x) < 1.5 && Math.abs(p.y - o.y) < 1.5)) continue;
        if (L.length < 50) L.push(o);
      } else seen.set(s, [o]);
    }
    dir[o.k] += s.length;
    all.push(o);
  }
  const k = dir.indexOf(Math.max(...dir));
  let its = all.filter((o) => o.k === k);
  if (k) for (const o of its) [o.x, o.y] = k === 1 ? [o.y, W - o.x] : k === 2 ? [W - o.x, H - o.y] : [H - o.y, o.x];
  its = its.flatMap((o) => {
    // texts side by side in one item with a wide gap between them
    const t = o.s;
    if (!/\s{4}/.test(t.trim())) return [o];
    const p = [],
      re = /\S+(?:\s{1,3}\S+)*/g;
    let m;
    while ((m = re.exec(t)))
      p.push({ ...o, s: m[0], x: o.x + (o.w * m.index) / t.length, w: (o.w * m[0].length) / t.length });
    return p;
  });
  its = dropLineNumbers(dropHidden(its), k % 2 ? W : H);
  return { its, W: k % 2 ? H : W, H: k % 2 ? W : H, fs: domSize(its) };
}

const domSize = (its) => {
  const c = new Map();
  let b = 10,
    n = 0;
  for (const i of its) {
    const k = Math.round(i.h * 2) / 2,
      v = (c.get(k) || 0) + i.s.length;
    c.set(k, v);
    if (v > n) {
      n = v;
      b = k;
    }
  }
  return b;
};

// Of two text layers printed on top of each other, drop the invisible one (cropped embedded page, old text covered up):
// the format used less is the hidden one (in embedded pages the hidden layer was often printed later); if the formats are equal, the one printed first. The hidden layer is contiguous in the stream.
function dropHidden(its) {
  const B = new Map(),
    P = [],
    big = its.filter((i) => i.s.trim().length >= 6),
    st = (i) => i.f + '|' + Math.round(i.h);
  for (const i of big) push(B, Math.floor(i.y / 12), i);
  for (const i of big)
    for (let d = -1; d <= 1; d++)
      for (const q of B.get(Math.floor(i.y / 12) + d) || [])
        if (
          q.i > i.i &&
          Math.min(i.x + i.w, q.x + q.w) - Math.max(i.x, q.x) > 0.4 * Math.min(i.w, q.w) &&
          Math.min(i.y + i.h * 0.6, q.y + q.h * 0.6) - Math.max(i.y, q.y) > 0.22 * Math.min(i.h, q.h)
        )
          P.push([i, q]);
  if (P.length < 5) return its;
  const C = new Map(),
    bad = new Set(),
    good = new Set(),
    X = new Map();
  for (const i of its) C.set(st(i), (C.get(st(i)) || 0) + i.s.length);
  for (const [a, b] of P) {
    const x = st(a) === st(b) || C.get(st(a)) <= C.get(st(b)) ? a : b;
    bad.add(x);
    good.add(x === a ? b : a);
  }
  const R = [...bad].map((i) => i.i).sort((a, b) => a - b),
    lo = R[Math.floor(R.length * 0.02)],
    hi = R[Math.ceil(R.length * 0.98) - 1],
    top = Math.max(...C.values());
  let mix = 0;
  for (const i of good) if (!bad.has(i) && i.i >= lo && i.i <= hi) mix++;
  const pure = mix <= bad.size * 0.1;
  for (const i of bad) X.set(st(i), (X.get(st(i)) || 0) + i.s.length);
  return its.filter((i) => {
    const k = st(i);
    return !bad.has(i) && !(pure && i.i >= lo && i.i <= hi) && !((X.get(k) || 0) >= C.get(k) * 0.5 && C.get(k) < top);
  });
}

// Line numbers in the margin of review copies: aligned numbers that grow in constant steps
function dropLineNumbers(its, H) {
  const g = new Map(),
    bad = new Set();
  for (const i of its)
    if (/^\s*\d{1,4}\s*$/.test(i.s)) {
      const k = Math.round((i.x + i.w) / 4);
      push(g, k - 1, i);
      push(g, k, i);
    }
  for (const L of g.values()) {
    if (L.length < 10) continue;
    L.sort((p, q) => q.y - p.y);
    let ok = 0;
    for (let k = 1; k < L.length; k++) {
      const d = +L[k].s - +L[k - 1].s;
      if (d === 1 || d === 5) ok++;
    }
    if (ok >= (L.length - 1) * 0.85 && L[0].y - L[L.length - 1].y > H * 0.35) for (const i of L) bad.add(i);
  }
  return bad.size ? its.filter((i) => !bad.has(i)) : its;
}

// ------------------------------------------------------------------ 2. regions
// Finds vertical gaps with text on both sides (between columns, next to margin notes) and splits the page there. Reading order: top, left, right, bottom.
function rowsBy(its, k) {
  // close baselines -> one row
  const s = [...its].sort((p, q) => q.y - p.y || p.x - q.x),
    R = [];
  let r = null;
  for (const i of s) {
    if (r && r.y - i.y <= k * Math.min(r.h, i.h)) {
      r.its.push(i);
      if (i.h > r.h) r.h = i.h;
    } else R.push((r = { y: i.y, h: i.h, its: [i] }));
  }
  for (const q of R) q.its.sort((a, b) => a.x - b.x);
  return R;
}
export function regions(its, fs, cols) {
  const out = [];
  carve(rowsBy(its, 0.35), fs, out, 0, cols);
  return out;
}
function carve(R, fs, out, depth, cols) {
  if (!R.length) return;
  const g = depth < 8 ? (R.length >= 4 && gutter(R, fs)) || (cols && !depth && known(R, fs, cols)) : null,
    go = (r) => carve(r, fs, out, depth + 1, cols);
  if (!g) {
    out.push(R.flatMap((r) => r.its));
    return;
  }
  if (cols && !g.known && g.e - g.s > 11) cols.push(g.x);
  const cut = refCut(R, g, fs);
  if (cut) {
    go(R.slice(0, cut));
    go(R.slice(cut));
    return;
  }
  const side = (f) =>
    R.slice(g.s, g.e + 1)
      .map((r) => ({ ...r, its: r.its.filter(f) }))
      .filter((r) => r.its.length);
  go(R.slice(0, g.s));
  go(side((i) => i.x + i.w / 2 < g.x));
  go(side((i) => i.x + i.w / 2 >= g.x));
  go(R.slice(g.e + 1));
}

const freeOf = (r, G) => {
  const o = [];
  let p = -1e5;
  for (const i of r.its) {
    if (i.x - p >= G) o.push([p, i.x]);
    p = Math.max(p, i.x + i.w);
  }
  o.push([p, 1e5]);
  return o;
};
function gutter(R, fs) {
  const G = Math.max(5, fs * 0.55),
    n = R.length,
    done = [],
    fin = (a) => a.lo > -1e5 && a.hi < 1e5;
  let act = [];
  for (let k = 0; k < n; k++) {
    const free = freeOf(R[k], G),
      nx = new Map(),
      put = (lo, hi, s) => {
        const q = Math.round(lo) * 4e5 + Math.round(hi),
          v = nx.get(q);
        if (!v || v.s > s) nx.set(q, { lo, hi, s });
      };
    for (const a of act) {
      let same = false;
      for (const [lo, hi] of free) {
        const l = Math.max(a.lo, lo),
          h = Math.min(a.hi, hi);
        if (h - l >= G) {
          put(l, h, a.s);
          if (l === a.lo && h === a.hi) same = true;
        }
      }
      if (!same && k - a.s >= 4 && fin(a)) done.push({ ...a, e: k - 1 });
    }
    for (const [lo, hi] of free) put(lo, hi, k);
    act = [...nx.values()];
    if (act.length > 400) act = act.sort((a, b) => a.s - b.s).slice(0, 400);
  }
  for (const a of act) if (n - a.s >= 4 && fin(a)) done.push({ ...a, e: n - 1 });
  for (const c of done) {
    c.l = c.r = 0;
    for (let k = c.s; k <= c.e; k++) {
      const t = R[k].its;
      if (t[0].x < c.lo + 0.01) c.l++;
      if (t[t.length - 1].x > c.hi - 0.01) c.r++;
    }
    c.v = (c.l + c.r + Math.min(c.l, c.r) * 0.5) * (1 + Math.min(c.hi - c.lo, fs * 3) / fs / 6);
  }
  for (const c of done
    .filter((c) => c.l >= 3 && c.r >= 3)
    .sort((a, b) => b.v - a.v)
    .slice(0, 40))
    if (judge(R, c, fs)) return trim(R, c);
  return null;
}
// Are the two sides of the gap text columns or table cells: are the lines long and full, does the stream jump between the sides?
function judge(R, c, fs) {
  const X = (c.lo + c.hi) / 2,
    S = [[], []],
    ord = [];
  for (let k = c.s; k <= c.e; k++) {
    const p = [null, null];
    for (const i of R[k].its) {
      const q = i.x + i.w / 2 < X ? 0 : 1,
        o = (p[q] ??= { x: i.x, e: i.x, c: 0, t: '', g: 0 });
      if (i.x - o.e > fs * 1.5) o.g++;
      o.e = Math.max(o.e, i.x + i.w);
      o.c += i.s.length;
      o.t += i.s + ' ';
      if (i.s.length > 3) ord.push([i.i, q]);
    }
    for (const q of [0, 1]) if (p[q]) S[q].push(p[q]);
  }
  const [L, Q] = S.map((r) => {
    const w = Math.max(
      1,
      pct(
        r.map((o) => o.e),
        0.95,
      ) -
        pct(
          r.map((o) => o.x),
          0.05,
        ),
    );
    let p = 0,
      pc = 0,
      gc = 0,
      all = 0,
      k = 0,
      m = 0;
    for (const o of r) {
      all += o.c;
      if (o.g) gc += o.c;
      if (o.c >= 18 && o.e - o.x >= w * 0.6 && alphaRatio(o.t) >= 0.7) {
        p++;
        pc += o.c;
      }
    }
    for (const n of r.map((o) => o.c).sort((a, b) => b - a)) {
      k += n;
      m = n;
      if (k >= all / 2) break;
    }
    return { p: p >= 3 && pc >= all * 0.5, g: gc / all, m };
  }); // m: median line length, weighted by letters
  ord.sort((a, b) => a[0] - b[0]);
  let T = 0;
  for (let k = 1; k < ord.length; k++) if (ord[k][1] !== ord[k - 1][1]) T++;
  c.few = T <= Math.max(3, Math.min(c.l, c.r) * 0.35);
  if (c.few)
    return (
      (L.p && Q.p) || ((L.p || Q.p) && Math.min(L.m, Q.m) >= 6) || (c.l >= 5 && c.r >= 5 && Math.min(L.m, Q.m) >= 10)
    );
  return (
    L.p &&
    Q.p &&
    L.g < 0.2 &&
    Q.g < 0.2 &&
    Math.min(L.m, Q.m) >= 22 &&
    (c.hi - c.lo >= fs * 1.5 || Math.min(c.l, c.r) >= 8)
  );
} // if the stream changes sides on every line, a word space that lines up over a few lines is not a column gap
// Short lines on one side only, right above or below the columns (such as the next heading), do not belong to a column
function trim(R, c) {
  const X = (c.lo + c.hi) / 2,
    has = (k, q) => R[k].its.some((i) => (i.x + i.w / 2 < X ? 0 : 1) === q),
    gap = (k) => R[k - 1].y - R[k].y;
  let { s, e } = c;
  const ld = med(Array.from({ length: e - s }, (_, k) => gap(s + k + 1)));
  // columns are printed one after the other, yet two neighbours in the stream share a line: a full-width line whose word space happens to fall on the column gap
  const whole = (k) => {
    const t = R[k].its,
      j = t.findIndex((i) => i.x + i.w / 2 >= X);
    return j > 0 && t[j].i - t[j - 1].i > 0 && t[j].i - t[j - 1].i <= 2;
  };
  if (c.few) {
    for (let k = Math.min(s + 5, e); k >= s; k--)
      if (whole(k)) {
        s = k + 1;
        break;
      }
    for (let k = Math.max(e - 5, s); k <= e; k++)
      if (whole(k)) {
        e = k - 1;
        break;
      }
    if (e - s < 3) return { s: c.s, e: c.e, x: X };
  }
  // lines of running text that fill the column, and those right below, are the last lines of that column; cut after them
  const part = (k, q) => R[k].its.filter((i) => (i.x + i.w / 2 < X ? 0 : 1) === q),
    end = (t) => Math.max(...t.map((i) => i.x + i.w)),
    wide = [0, 1].map((q) => {
      const A = [];
      for (let k = c.s; k <= c.e; k++) {
        const t = part(k, q);
        if (t.length) A.push(t);
      }
      return (
        pct(A.map(end), 0.95) -
        pct(
          A.map((t) => t[0].x),
          0.05,
        )
      );
    });
  const keep = (k, e) => {
    let j = k;
    for (; j < e; j++) {
      const q = has(j + 1, 0) ? 0 : 1,
        t = part(j + 1, q),
        x = t
          .map((i) => i.s)
          .join(' ')
          .trim();
      if (
        !(end(t) - t[0].x >= wide[q] * 0.85 && fnShare(x) >= 0.1) &&
        !(j > k && gap(j + 1) <= ld * 1.35 && !isRefHead(x))
      )
        break;
    }
    return j;
  };
  if (e < R.length - 1) {
    let k = e;
    while (k > s && has(k, 0) !== has(k, 1)) k--;
    if (e - k <= 3 && e > k && gap(k + 1) > ld * 1.35) e = keep(k, e);
  }
  if (s > 0) {
    let k = s;
    while (k < e && has(k, 1) && !has(k, 0)) k++;
    if (k > s && k - s <= 3 && gap(k) > ld * 1.35) s = k;
    k = s;
    while (k < e && has(k, 0) !== has(k, 1)) k++;
    if (k > s && k - s <= 3 && gap(s) <= ld * 1.5 && gap(k) > Math.max(gap(s), ld) * 1.15) s = k;
  } // last line of the full-width block above
  return { s, e, x: X };
}
// If a column holds only a caption, the gap cannot be found on its own; try the column gap known from earlier pages
function known(R, fs, cols) {
  const G = Math.max(5, fs * 0.55);
  for (const x of new Set(cols.slice(-6).map(Math.round))) {
    if (cols.filter((c) => Math.abs(c - x) < 6).length < 2) continue;
    const ok = R.map(
      (r) =>
        freeOf(r, G).some(([lo, hi]) => lo < x && hi > x) &&
        !r.its.some((i, k) => k && r.its[k - 1].x < x && i.x > x && Math.abs(i.i - r.its[k - 1].i) === 1),
    );
    let best = null;
    for (let s = 0; s < R.length; s++) {
      if (!ok[s]) continue;
      let e = s,
        l = 0,
        r = 0,
        c = 0;
      for (; e < R.length && ok[e]; e++) {
        const t = R[e].its;
        if (t[0].x < x) l++;
        if (t[t.length - 1].x > x) r++;
        for (const i of t) c += i.s.length;
      }
      e--;
      if (l && r && l + r >= 5 && c > 150 && (!best || l + r > best.v)) best = { s, e, x, v: l + r, known: true };
      s = e + 1;
    }
    if (best) return best;
  }
  return null;
}
// A full-width "References" heading below two columns, followed by a two-column list: cut horizontally at the heading
function refCut(R, g, fs) {
  const txt = (q) => q.map((i) => i.s).join(' '),
    ys = (L) => L.filter((q) => YEAR.test(txt(q))).length / L.length,
    rt = (a, b) =>
      R.slice(a, b)
        .map((q) => q.its.filter((i) => i.x + i.w / 2 >= g.x))
        .filter((q) => q.length);
  for (let k = g.s + 4; k < g.e - 2; k++) {
    if (!R[k].its.every((i) => i.x + i.w <= g.x) || !isRefHead(txt(R[k].its).trim())) continue;
    const up = rt(g.s, k),
      dn = rt(k + 1, g.e + 1);
    if (
      up.length >= 4 &&
      dn.length >= 2 &&
      up[up.length - 1][0].y - dn[0][0].y >= fs * 2.6 &&
      (ys(up) < 0.2 || ys(dn) > ys(up) * 1.5)
    )
      return k;
  }
  return 0;
}

// ------------------------------------------------------------------ 3. region -> lines
const UNIT =
  /(?:^|[^\p{L}])(?:[munkcd]?m|km|kg|g|s|h|R|r|χ|x|y|n|p|L|l|W|V|A|K|C|N|J|Pa|Hz|O|H|CO|SO|NO|Ca|Na|Mg|Fe|e|σ|η|β|α)$/u;
const MARK = /^[\s\d*†‡§¶,;.()[\]–-]+$/;
export function linesOf(its, W, H, reg) {
  const R = rowsBy(its, 0.24),
    out = [];
  for (const r of R) {
    const c = new Map();
    let b = 0;
    r.n = 0;
    for (const i of r.its) {
      const l = i.s.trim().length,
        v = (c.get(i.h) || 0) + l;
      c.set(i.h, v);
      r.n += l;
      if (v > b) {
        b = v;
        r.h = i.h;
      }
    }
    r.y = med(r.its.filter((i) => i.h === r.h).map((i) => i.y));
  }
  // superscripts, subscripts and footnote marks are part of the neighbouring line, not lines of their own
  R.forEach((r, k) => {
    if (r.n > 24) return;
    r.its = r.its.filter((i) => {
      if (i.s.trim().length > 12) return true;
      for (const q of [k - 1, k + 1, k - 2, k + 2]) {
        const h = R[q],
          dy = h && i.y - h.y;
        if (!h || h.gone || h.h < i.h * 1.12 || h.n < 2 || dy > h.h * 0.85 || dy < -h.h * 0.5) continue;
        if (
          h.its.some(
            (j) =>
              i.x - j.x - j.w < h.h * 0.55 &&
              j.x - i.x - i.w < h.h * 0.55 &&
              (i.x >= j.x + j.w - h.h * 0.3 || i.x + i.w <= j.x + h.h * 0.3),
          )
        ) {
          (h.add ??= []).push(i);
          return false;
        }
      }
      return true;
    });
    if (!r.its.length) r.gone = true;
  });
  for (const r of R) {
    if (r.add) r.its = [...r.its, ...r.add].sort((a, b) => a.x - b.x);
    if (!r.its.length) continue;
    let s = '',
      p = null,
      cells = 0,
      mark = false,
      n = 0;
    const F = new Map(),
      gaps = [];
    for (const i of r.its) {
      const t = i.s,
        g = p === null ? 0 : i.x - p,
        small = i.h < r.h * 0.84;
      if (small && i.y - r.y > r.h * 0.12 && MARK.test(t)) {
        // footnote and citation marks are dropped, exponents stay
        if (!s.trim()) mark = true;
        else if (UNIT.test(s) || /\d$/.test(s)) s = s.trimEnd() + t.trim();
        p = Math.max(p ?? -1e9, i.x + i.w);
        continue;
      }
      if (p !== null && !small && g > r.h * 0.14) {
        gaps.push(g);
        if (g > r.h * 1.6) cells++;
      }
      if (p !== null && g > r.h * 0.16 && !s.endsWith(' ') && !t.startsWith(' ')) s += ' ';
      s += i.pua && !s.trim() ? '• ' : t;
      p = Math.max(p ?? -1e9, i.x + i.w);
      F.set(i.f, (F.get(i.f) || 0) + t.length);
      n += t.length;
    }
    s = accents(s.normalize('NFC').replace(/\s+/g, ' ').trim());
    if (!s) continue;
    if (cells > 1 && Math.max(...gaps) <= Math.min(...gaps) * (gaps.length > 2 ? 1.6 : 1.2) && !/\d/.test(s)) cells = 0; // evenly stretched word spaces of a justified line are not cells
    let f = '',
      b = 0;
    for (const [k, v] of F)
      if (v > b) {
        b = v;
        f = k;
      }
    out.push({
      t: s,
      x: r.its[0].x,
      r: Math.max(...r.its.map((i) => i.x + i.w)),
      y: r.y,
      h: r.h,
      f,
      uf: n ? b / n : 1,
      cells,
      mark,
      reg,
      W,
      H,
    });
  }
  return out;
}

// ------------------------------------------------------------------ 4. running heads and feet, page numbers
const PNO =
  /^[-–—\s|~•.()[\]]*(?:(?:page|sayfa|seite|s\.|p\.)\s?)?(?:\d{1,4}|[ivxlc]{1,7})(?:\s?(?:\/|of|von|-)\s?\d{1,4})?[-–—\s|~•.()[\]]*$/;
const rkey = (t) => {
  const s = fold(t),
    k = s.replace(/[^\p{L}]+/gu, ' ').trim();
  return k.length > 3 ? k : s.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}; // number pattern of a line without letters: "8/3, 2024" -> "#/#, #"
export function dropRunning(pages) {
  const n = pages.length,
    cnt = new Map(),
    band = new Map(),
    out = (l) => l.y > l.H * 0.88 || l.y < l.H * 0.12;
  const edge = pages.map((p) => {
    const y = [...new Set(p.lines.map((l) => Math.round(l.y)))].sort((a, b) => b - a),
      hi = y[Math.min(2, y.length - 1)],
      lo = y[Math.max(0, y.length - 3)];
    return (l) => l.y >= hi - 1 || l.y <= lo + 1 || l.y > l.H * 0.9 || l.y < l.H * 0.09;
  });
  pages.forEach((p, k) => {
    const S = new Set();
    for (const l of p.lines) if (edge[k](l)) S.add(rkey(l.t));
    for (const q of S) cnt.set(q, (cnt.get(q) || 0) + 1);
  });
  const rep = (l) => {
    const q = rkey(l.t),
      m = cnt.get(q) || 0,
      L = q.replace(/[^\p{L}]/gu, '').length;
    return L > 3 ? m >= 3 || (m >= 2 && n <= 8 && L >= 8) : m >= 3 && q.length > 3 && q.includes('#') && out(l);
  };
  pages.forEach((p, k) => {
    for (const l of p.lines)
      if (edge[k](l) && rkey(l.t).length >= 8 && rep(l))
        for (let b = Math.round(l.y / 2), d = -1; d <= 1; d++) {
          const q = (b + d) * 1e3 + Math.round(l.h);
          band.set(q, (band.get(q) || 0) + 1);
        }
  });
  return pages.map((p, k) => ({
    ...p,
    lines: p.lines.filter((l) => {
      if (!edge[k](l)) return true;
      if ((PNO.test(fold(l.t)) && (l.y > l.H * 0.8 || l.y < l.H * 0.2)) || rep(l)) return false;
      return !(
        (band.get(Math.round(l.y / 2) * 1e3 + Math.round(l.h)) || 0) >= Math.max(3, n * 0.3) &&
        out(l) &&
        words(l.t) < 18
      );
    }),
  }));
} // running head that changes with the chapter: always at the same height, in the same size

// ------------------------------------------------------------------ hyphens at line ends
const LOWCONT = /^(?:und|oder|bzw|sowie|bis|ve|veya|ya|ile|and|or|to)(?![\p{L}-])/iu;
export function joinLine(a, b, lex) {
  a = a.replace(/[\u2010\u2011\u00ac\u00ad]$/, '-');
  if (!/[\p{L}\d]-$/u.test(a)) return a + ' ' + b;
  if (/(?:^|[\s(])\p{Lu}{2,}s?-$/u.test(a.slice(-24))) return a + b; // COVID-19, PCR-testi
  const y = /^\p{Ll}+/u.exec(b.slice(0, 40));
  if (!y || !/\p{L}-$/u.test(a)) return /^[\p{Lu}\d]/u.test(b) ? a + b : a + ' ' + b;
  if (LOWCONT.test(b)) return a + ' ' + b; // Nord- und Süddeutschland
  if (/^(?:to|of|by|in|on|and|the|up|und)-\p{L}/u.test(b)) return a + b; // left-to-right, state-of-the-art
  if (lex) {
    const x = (/\p{L}+-$/u.exec(a.slice(-40))?.[0] || '').slice(0, -1).toLowerCase(),
      w = y[0]; // the hyphen stays if the document contains "self-reported"
    if (
      x &&
      !lex.w.has(x + w) &&
      (lex.w.has(x + '-' + w) || (x.length > 2 && w.length > 3 && lex.p.has(x) && lex.w.has(w)))
    )
      return a + b;
  }
  return a.slice(0, -1) + b;
}
function lexicon(T) {
  const w = new Set(),
    p = new Set();
  for (const t of T)
    for (const m of t.matchAll(/\p{L}+(?:-\p{L}+)?/gu)) {
      const x = m[0].toLowerCase();
      if (m.index + x.length >= t.length - 1 && t.endsWith('-')) continue;
      w.add(x);
      const d = x.indexOf('-');
      if (d > 0) p.add(x.slice(0, d));
    }
  return { w, p };
}

// ------------------------------------------------------------------ 5. lines -> blocks
const half = (h) => Math.round(h * 2) / 2;
// Font size and fonts of the body: weighted by function words, from the text before the references, so that the size used in tables and references is not mistaken for the body.
function docStats(all) {
  const ri = all.findIndex((l, k) => k > all.length * 0.3 && l.t.length < 40 && isRefHead(l.t)),
    L = ri > 120 || ri > all.length * 0.5 ? all.slice(0, ri) : all;
  const size = new Map(),
    font = new Map(),
    g = new Map();
  let body = 10,
    b = -1,
    tot = 0;
  for (const l of L) {
    const k = half(l.h),
      v = (size.get(k) || 0) + fnShare(l.t) * words(l.t) * 3 + l.t.length * 0.02;
    size.set(k, v);
  }
  for (const [k, v] of size)
    if (v > b) {
      b = v;
      body = k;
    }
  for (const l of L)
    if (Math.abs(l.h - body) <= body * 0.06) {
      font.set(l.f, (font.get(l.f) || 0) + l.t.length);
      tot += l.t.length;
    }
  for (let k = 1; k < L.length; k++) {
    const a = L[k - 1],
      c = L[k],
      d = a.y - c.y;
    if (
      a.pg === c.pg &&
      a.reg === c.reg &&
      d > 2 &&
      d < a.h * 3.5 &&
      Math.abs(a.h - c.h) < 0.6 &&
      a.t.length > 25 &&
      c.t.length > 15
    )
      push(g, half(c.h), d);
  }
  return {
    body,
    text: new Set([...font].filter((x) => x[1] >= tot * 0.1).map((x) => x[0])),
    lead: new Map([...g].map(([k, v]) => [k, med(v)])),
    lex: lexicon(all.map((l) => l.t)),
  };
}
// Left and right edge of the region, line spacing
function regionStats(L, D) {
  const long = L.filter((l) => l.t.length > 25 && !l.cells),
    S = long.length >= 2 ? long : L,
    c = new Map(),
    g = new Map(),
    lo = Math.min(...S.map((l) => l.x));
  let x0 = lo,
    n = 0;
  for (const l of S) {
    const k = Math.round(l.x / 2);
    c.set(k, (c.get(k) || 0) + 1);
  }
  for (const [k, v0] of c) {
    const v = v0 + (c.get(k + 1) || 0);
    if (v > n || (v === n && k * 2 < x0)) {
      n = v;
      x0 = k * 2;
    }
  }
  if (n < S.length * 0.34) x0 = lo;
  const r = pct(
    S.map((l) => l.r),
    0.85,
  );
  for (let k = 1; k < L.length; k++) {
    const a = L[k - 1],
      b = L[k],
      d = a.y - b.y;
    if (d > 2 && d < a.h * 3.5 && Math.abs(a.h - b.h) < 0.6 && a.t.length > 20 && b.t.length > 12)
      push(g, half(b.h), d);
  }
  return {
    l: x0,
    r,
    w: Math.max(20, r - x0),
    lead: (h) => {
      const v = g.get(half(h));
      return v && v.length >= 4 ? med(v) : D.lead.get(half(h)) || (v ? med(v) : h * 1.25);
    },
  };
}
// Do lines a and b belong to the same paragraph: a is full, the sentence has not ended, b starts at the same edge
const flows = (a, b, G) =>
  !!a &&
  !a.cap &&
  !a.hd &&
  Math.abs(a.h - b.h) <= Math.max(0.6, b.h * 0.06) &&
  a.y - b.y <= G.lead(b.h) * 1.4 + 0.6 &&
  !endHard(a.t) &&
  ((a.r >= G.r - G.w * 0.1 && b.x <= G.l + b.h * 1.2 && a.r - a.x >= G.w * 0.75) ||
    (Math.abs(a.x - b.x) < b.h * 0.6 &&
      a.t.length >= 30 &&
      b.r <= a.r + b.h &&
      !a.cells &&
      real(a.t) >= 4 &&
      a.r - a.x >= G.w * 0.55));

// Was the line ended on purpose: the first word of the next line would have fitted into the space left
const forced = (a, b, R) =>
  R - a.r >
  ((((b.t.indexOf(' ') < 0 ? b.t.length : b.t.indexOf(' ')) + 1) * Math.max(a.r - a.x, 1)) / a.t.length) * 1.15 +
    a.h * 0.3;

function markCaptions(L, G) {
  // second and later lines of the caption
  L.forEach((l, i) => {
    const a = L[i - 1];
    if (!a || l.cap || !(a.cap || a.capc) || Math.abs(a.h - l.h) > 0.6 || a.y - l.y > l.h * 1.65 || endHard(a.t))
      return;
    const m = a.cap && CAPL.exec(fold(a.t));
    if (m && a.t.length - m[0].length < 3 && !l.cells && words(l.t) < 25) {
      l.capc = true;
      return;
    } // "Tablo 1" on its own, its title on the next line
    if (
      LO.test(l.t) ||
      (!a.cells && a.f === l.f && (a.r - a.x >= G.w * 0.6 || a.t.length > 45) && !BUL.test(l.t) && !l.cells)
    )
      l.capc = true;
  });
}

// A heading is a short block with evidence: larger than the body, a font the body does not use, all upper case, or a number
function markHeads(L, G, D) {
  const run = [];
  L.forEach((l, i) => {
    const a = L[i - 1],
      q = run[i - 1];
    if (a && !a.cap && !l.cap && a.f === l.f && Math.abs(a.h - l.h) < 0.6 && a.y - l.y < l.h * 2.1 && a.y > l.y) {
      q.n++;
      q.w += words(l.t);
      q.t += ' ' + l.t;
      q.e = l;
      run.push(q);
    } else run.push({ n: 1, w: words(l.t), t: l.t, e: l });
  });
  for (const q of new Set(run))
    q.prose =
      q.n > 1 && ((endHard(q.e.t) && q.w >= 12 && !caps(q.t)) || (q.w >= 16 && SENTIN.test(q.t.replace(HNUM, ''))));
  const inList = (i) => {
    const m = /^(\d{1,2})[.)]\s/.exec(L[i].t);
    if (!m) return false;
    for (let k = Math.max(0, i - 14); k < Math.min(L.length, i + 15); k++) {
      const q = /^(\d{1,2})[.)]\s/.exec(L[k].t);
      if (q && Math.abs(q[1] - m[1]) === 1) return true;
    }
    return false;
  }; // a neighbouring number close by means a numbered list
  L.forEach((l, i) => {
    const t = l.t,
      w = words(t),
      pv = L[i - 1],
      nx = L[i + 1];
    if (l.cap || l.capc || w < 1 || w > 22 || t.length > 150 || DOTS.test(t) || KEYW.test(fold(t))) return;
    const big = l.h >= D.body * 1.08,
      odd = !D.text.has(l.f) && l.uf >= 0.85 && l.h >= D.body * 0.94,
      cp = caps(t) && /\p{Lu}{3}/u.test(t),
      num = HNUM.test(t),
      fl = flows(pv, l, G),
      open = !pv || pv.hd || endS(pv.t);
    if (isRefHead(t) && !fl && (big || odd || cp || open || pv.y - l.y > l.h * 1.5)) {
      l.hd = true;
      return;
    }
    if (fl || /[;,]$/.test(t) || l.cells > 1 || (real(t) < 1 && !cp) || (SENTIN.test(t.replace(HNUM, '')) && !cp))
      return;
    if (
      (big || odd) &&
      !run[i].prose &&
      run[i].n <= (l.pg ? 4 : 6) &&
      run[i].w <= (l.pg ? 30 : 50) &&
      !/^["“”‘«•(]/.test(t) &&
      (!/[.!?]$/.test(t) || num || cp || w <= 6) &&
      !(t.endsWith(':') && w > 8)
    ) {
      l.hd = true;
      return;
    }
    if (cp && w <= 16 && alphaRatio(t) > 0.8 && !(t.endsWith('.') && w > 8)) {
      l.hd = true;
      return;
    }
    if (
      num &&
      w <= 14 &&
      !/[.:]$/.test(t) &&
      nx &&
      (l.r < G.r - G.w * 0.15 || w <= 8) &&
      (open || pv.y - l.y > l.h * 1.7) &&
      !inList(i)
    ) {
      l.hd = true;
      return;
    }
    // in justified text: a short line without a full stop, followed by a new sentence
    if (
      nx &&
      w <= 9 &&
      G.w >= 120 &&
      l.r <= G.l + G.w * 0.66 &&
      !/[.,;:]$/.test(t) &&
      !l.cells &&
      UP.test(t) &&
      alphaRatio(t) >= 0.75 &&
      (open || pv.y - l.y > l.h * 2) &&
      UP.test(nx.t) &&
      nx.t.length > 25 &&
      !nx.cap &&
      nx.r - nx.x > G.w * 0.6 &&
      !nx.cells
    )
      l.hd = true;
  });
  // if the next line continues in lower case, this is the first line of a paragraph and not a heading
  for (let i = L.length - 2; i >= 0; i--) {
    const a = L[i],
      b = L[i + 1];
    if (
      a.hd &&
      !b.hd &&
      !b.cap &&
      Math.abs(a.h - b.h) < 0.6 &&
      !caps(a.t) &&
      !isRefHead(a.t) &&
      ((LO.test(b.t) && a.y - b.y < G.lead(b.h) * 1.45) ||
        (a.r >= G.r - G.w * 0.06 &&
          a.y - b.y < G.lead(b.h) * 1.15 &&
          !endS(a.t) &&
          words(a.t) >= 9 &&
          fnShare(a.t) >= 0.15 &&
          !HNUM.test(a.t)))
    )
      a.hd = false;
  } // or a sentence that fills the line
  // many "headings" in a row are really text with short lines (list, poem)
  for (let i = 0; i < L.length;) {
    if (!L[i].hd) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < L.length && L[j + 1].hd) j++;
    if (j - i >= 7) for (let k = i; k <= j; k++) if (!isRefHead(L[k].t) && !HNUM.test(L[k].t)) L[k].hd = false;
    i = j + 1;
  }
}

function lineKind(l, G) {
  if (l.cap || l.capc || l.hd) return '';
  const t = l.t,
    k = t.split(' '),
    n = k.length,
    rw = real(t),
    num = k.filter(isNum).length,
    ar = alphaRatio(t);
  if (
    rw < 3 &&
    rw < n * 0.5 &&
    (mathN(t) ||
      (ar < 0.8 && /\(\s?[a-z]?\d{1,2}(?:\.\d{1,2})?[a-z]?\s?\)$/.test(t)) ||
      (n > 2 && k.every((x) => x.length <= 3)))
  )
    return 'eq';
  if (ar < 0.45 && rw < 4 && n < 30 && (mathN(t) || n < 3) && !/\d{4}/.test(t))
    return !mathN(t) && num === n ? 'num' : 'eq';
  if (l.cells >= 2 || (l.cells && num >= n * 0.3) || (num >= 2 && num >= n * 0.45)) return 'tab';
  if (rw >= 5 && l.x - G.l < G.w * 0.25 && l.r - l.x >= G.w * 0.55 && !l.cells) return 'prose';
  return l.cells || l.x - G.l > G.w * 0.35 ? 'cell' : '';
}
// Table: lines with cells and the short lines between them
function markTables(L, G) {
  const K = L.map((l) => lineKind(l, G));
  const flush = (l) => !!l && Math.abs(l.x - G.l) < l.h * 1.2 && Math.abs(l.r - G.r) < l.h * 0.8;
  L.forEach((l, k) => {
    if ((K[k] === 'eq' || K[k] === 'num') && K[k - 1] !== 'tab' && flows(L[k - 1], l, G)) K[k] = '';
    if (K[k] === 'tab' && !/\d/.test(l.t) && flush(l) && [L[k - 1], L[k + 1]].some((a) => flush(a) && !a.cells))
      K[k] = 'prose';
    l.k = K[k];
  });
  const loose = (k) => !L[k].cap && !L[k].hd && K[k] !== 'prose' && K[k] !== 'eq' && !endHard(L[k].t);
  for (let i = 0; i < L.length;) {
    if (K[i] !== 'tab') {
      i++;
      continue;
    }
    let a = i,
      b = i,
      ns = 1,
      miss = 0;
    for (let k = i + 1; k < L.length && !L[k].cap && !(L[k].hd && HNUM.test(L[k].t)); k++) {
      if (K[k] === 'tab') {
        ns++;
        b = k;
        miss = 0;
      } else if (K[k] === 'cell' || K[k] === 'num') {
        b = k;
        miss = 0;
      } else if (++miss > (K[k] === 'prose' ? 2 : 3)) break;
    }
    while (a > 0 && loose(a - 1) && L[a - 1].y - L[a].y < L[a].h * 3 && words(L[a - 1].t) < 14) a--;
    if (ns >= 2 || (a > 0 && (L[a - 1].cap || L[a - 1].capc))) {
      while (
        b + 1 < L.length &&
        loose(b + 1) &&
        L[b].y - L[b + 1].y < L[b + 1].h * 2.2 &&
        words(L[b + 1].t) < 8 &&
        L[b + 1].r - L[b + 1].x < G.w * 0.6
      )
        b++;
      for (let k = a; k <= b; k++) L[k].tb = true;
    }
    i = b + 1;
  }
}
// Footnote: a block at the bottom of the page that starts with a mark and is smaller or set tighter than the body. Small text without a mark (abstract, block quote) stays text.
const NMARK = (l) => l.mark || /^(?:\d{1,3}|[*†‡§¶]{1,3}|[ivx]{1,5})[.)]?\s?[\p{Lu}"“«(]/u.test(l.t);
function markNotes(p, D) {
  const small = (l) => l.h < D.body * 0.955,
    ld = D.lead.get(half(D.body)) || D.body * 1.25,
    set = (L, k) => {
      for (; k < L.length; k++) L[k].note = true;
    };
  for (const L of p.regs) {
    const end = L[L.length - 1];
    if (
      p.regs.some(
        (q) =>
          q !== L &&
          q[0].y < end.y - 2 &&
          q[0].x < end.r &&
          q[q.length - 1].r > end.x &&
          q.some((l) => !small(l) && l.t.length > 25),
      )
    )
      continue; // body text continues below
    const rule = L.findIndex((l) => l.y < l.H * 0.62 && /^[_\s–—-]{8,}$/.test(l.t));
    if (
      rule > 0 &&
      (!L[rule + 1] ||
        small(L[rule + 1]) ||
        NMARK(L[rule + 1]) ||
        META.test(fold(L[rule + 1].t)) ||
        mail(L[rule + 1].t))
    ) {
      set(L, rule);
      continue;
    } // footnotes set off by a line of dashes
    let j = L.findIndex(
      (l, k) => k && l.mark && l.y < l.H * 0.5 && (L[k - 1].y - l.y > ld * 1.2 || (small(l) && !small(L[k - 1]))),
    );
    if (
      j > 0 &&
      L.slice(j).every((l) => l.h <= D.body * 1.03) &&
      (small(L[j]) || L.length - j === 1 || med(L.slice(j + 1).map((l, k) => L[j + k].y - l.y)) <= ld * 0.86)
    ) {
      set(L, j);
      continue;
    }
    let k = L.length,
      n = 0;
    while (
      k > 0 &&
      (small(L[k - 1]) || L[k - 1].t.length < 4) &&
      !(L[k - 1].cap && !CAPN.test(fold(L[k - 1].t))) &&
      !isRefHead(L[k - 1].t)
    ) {
      k--;
      if (L[k].t.length > 12) n++;
    }
    if (!n || (k && isRefHead(L[k - 1].t))) continue;
    j = k;
    while (j < L.length && !NMARK(L[j])) j++;
    const has = j < L.length;
    if (
      has &&
      (j - k > 4 ||
        words(
          L.slice(k, j)
            .map((l) => l.t)
            .join(' '),
        ) > 45)
    )
      k = j;
    const top = L[k];
    if (top.y > top.H * 0.62) continue;
    if (
      !(k
        ? L.slice(0, k).some((l) => l.t.length > 25 && (!small(l) || (k === j && l.h > top.h * 1.05)))
        : p.regs.some((q) => q !== L && q.some((l) => !small(l) && l.t.length > 25 && l.y > top.y)))
    )
      continue;
    if (
      has ||
      L.slice(k, k + 3).some((l) => META.test(fold(l.t)) || mail(l.t)) ||
      ((k ? L[k - 1].y - top.y : 99) > top.h * 1.6 &&
        words(
          L.slice(k)
            .map((l) => l.t)
            .join(' '),
        ) < 90)
    )
      set(L, k);
  }
}

export function blocks(pages) {
  const all = [],
    B = [];
  pages.forEach((p, k) => {
    const m = new Map();
    for (const l of p.lines) {
      l.pg = k;
      push(m, l.reg, l);
      all.push(l);
    }
    p.regs = [...m.values()];
  });
  if (!all.length) return { B, D: null };
  const D = docStats(all),
    tol = Math.max(0.5, D.body * 0.05);
  let cur = null;
  const flush = () => {
    if (cur) {
      if (cur.k === 'text') cur.full = cur.last.r >= cur.G.r - cur.G.w * 0.2;
      B.push(cur);
      cur = null;
    }
  };
  const open = (l, k, G) => {
    flush();
    cur = { t: l.t, page: l.pg + 1, endPage: l.pg + 1, h: l.h, k, last: l, G, ind: !!G && l.x - G.l > l.h * 0.7 };
  };
  const add = (l) => {
    cur.t = joinLine(cur.t, l.t, D.lex);
    cur.endPage = l.pg + 1;
    cur.last = l;
  };
  const keyw = () => KEYW.test(fold(cur.t.slice(0, 40)));
  // two consecutive lines in the same region: does a new paragraph start?
  const breaks = (a, l, G, edge) => {
    const t = l.t,
      gap = a.y - l.y,
      ld = G.lead(l.h),
      R = Math.min(G.r, edge),
      low = LO.test(t),
      end = endS(cur.t),
      ind = l.x - G.l,
      stop = forced(a, l, R);
    if (gap > ld * 1.42 + 0.6) return !(low && !endHard(cur.t) && gap < ld * 2.4);
    if (Math.abs(l.h - cur.h) > tol && t.length > 12 && cur.t.length > 12) return true;
    if (!low && ind > l.h * 0.7 && ind < l.h * 6 && a.x - G.l < l.h * 0.6 && (end || stop)) return true; // first-line indent
    if (!low && end && (stop || gap > ld * 1.15 + 0.5)) return true;
    if (UP.test(t) && stop && a.r < R - G.w * 0.3 && !/[,(-]$/.test(a.t)) return true;
    return (ENUM.test(t) && (end || stop)) || (keyw() && stop);
  };
  for (const p of pages) {
    for (const L of p.regs) for (const l of L) l.cap = isCaption(l.t);
    markNotes(p, D);
    const notes = [];
    for (const L0 of p.regs) {
      const L = L0.filter((l) => {
        if (l.note) notes.push(l);
        return !l.note;
      });
      if (!L.length) continue;
      const G = regionStats(L, D);
      markCaptions(L, G);
      markHeads(L, G, D);
      markTables(L, G);
      L.forEach((l, i) => {
        const a = i ? L[i - 1] : null,
          t = l.t,
          gap = a ? a.y - l.y : null,
          after = (k) => cur && cur.k === k && cur.last === a;
        if (l.hd && !l.tb) {
          if (
            after('head') &&
            Math.abs(a.h - l.h) < 0.6 &&
            a.f === l.f &&
            gap < l.h * 2.2 &&
            !HNUM.test(t) &&
            !isRefHead(cur.t) &&
            !isRefHead(t)
          )
            add(l);
          else open(l, 'head');
          return;
        }
        const k = l.tb || l.k === 'num' ? 'table' : l.k === 'eq' ? 'eq' : null;
        if (k) {
          if (after(k)) add(l);
          else open(l, k);
          return;
        }
        if (l.cap && (!cur || !a || cur.k !== 'text' || gap > G.lead(l.h) * 1.15 || endS(cur.t))) {
          open(l, 'cap');
          return;
        }
        if (after('cap') && l.capc) {
          add(l);
          return;
        }
        if (after('table') && l.h < D.body * 0.93) {
          let j = i,
            w = words(t);
          while (
            j + 1 < L.length &&
            Math.abs(L[j + 1].h - l.h) < 0.3 &&
            L[j].y - L[j + 1].y < l.h * 1.6 &&
            !L[j + 1].hd
          )
            w += words(L[++j].t);
          if (w <= 60) {
            for (let q = i + 1; q <= j; q++) L[q].capc = true;
            open(l, 'cap');
            return;
          }
        } // explanation below a table
        if (!cur || cur.k !== 'text' || BUL.test(t)) {
          open(l, 'text', G);
          return;
        }
        const ft = fold(t.slice(0, 90));
        if (KEYW.test(ft) || (META.test(ft) && (endS(cur.t) || (a && gap > G.lead(l.h) * 1.2) || l.pg < 2))) {
          open(l, 'text', G);
          return;
        }
        if (after('text')) {
          if (breaks(a, l, G, Math.max(...L.slice(Math.max(0, i - 3), i + 3).map((x) => x.r)))) open(l, 'text', G);
          else add(l);
          return;
        }
        // new region or page: the paragraph continues if the sentence does
        const go =
          LO.test(t) ||
          /^\((?:1[89]|20)\d\d/.test(t) ||
          (!endS(cur.t) && !forced(cur.last, l, cur.G.r) && words(cur.t) >= 6 && !ENUM.test(t));
        if (go && !keyw() && (Math.abs(l.h - cur.h) <= tol || t.length <= 12)) add(l);
        else open(l, 'text', G);
      });
    }
    if (notes.length) {
      flush();
      let q = null;
      for (const l of notes) {
        if (q && !(l.mark || (endS(q.t) && /^\d{1,3}\s?\p{Lu}/u.test(l.t)))) q.t = joinLine(q.t, l.t, D.lex);
        else B.push((q = { t: l.t, page: l.pg + 1, endPage: l.pg + 1, h: l.h, k: 'note' }));
      }
    }
  }
  flush();
  return { B, D };
}

// ------------------------------------------------------------------ 6. kind
// What the text looks like on its own: equation, table cells or '' (may be running text)
function shape(t, w) {
  const ar = alphaRatio(t),
    n = t.split(' ').length,
    m = mathN(t);
  if (ar < 0.62 || (w < 4 && ar < 0.75)) return m ? 'eq' : 'table';
  if (w > 3 && t.split(' ').filter(isNum).length > n * 0.33) return 'table';
  if (m >= 3 && m > n * 0.14 && real(t) < n * 0.45) return 'eq';
  return (w >= 14 && fnShare(t) < 0.025 && !/[.;:!?](?:\s|$)/.test(t)) ||
    (w >= 5 && w < 40 && !endS(t) && capShare(t) >= 0.5 && fnShare(t) < 0.05 && !LO.test(t))
    ? 'table'
    : '';
}
// Blocks: {t, page, endPage, h, full, k: text|head|cap|table|eq|note, list}, or with a known kind {kind}
export function classify(raw, o = {}) {
  fixTurkish(raw);
  const T = raw
      .map((p) => ({
        ...p,
        t: p.t
          .normalize('NFC')
          .replace(/\u00ad(?=.)/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      }))
      .filter((p) => p.t),
    out = [];
  for (const p of T) {
    p.w = words(p.t);
    p.hd = p.k === 'head';
    p.txt = !p.kind && (p.k === 'text' || !p.k);
  }
  const prose = (p) =>
    p.txt &&
    p.w >= 18 &&
    fnShare(p.t) >= 0.06 &&
    endS(p.t) &&
    (!refish(p.t, true) ||
      (p.w >= 50 && fnShare(p.t) >= 0.2 && SENTIN.test(p.t) && (p.t.match(REFINIT) || []).length < p.w / 25)); // a long paragraph with many citations is running text too
  let inRef = false,
    hadRef = false,
    toc = false,
    abs = false,
    notes = false,
    wait = []; // wait: blocks inside the reference list that do not look like references; they go back to the text once the list turns out to have ended
  const ahead = (i) => {
    let ref = 0,
      txt = 0,
      seen = 0;
    for (let k = i + 1; k < T.length && seen < 6; k++) {
      const p = T[k];
      if (p.hd && seen && !inRef) break;
      const r = refish(p.t, true);
      if (!p.txt && !(p.hd && r)) continue;
      seen++;
      if (prose(p)) txt += p.w;
      else if (r) ref += p.w;
    }
    return { ref, txt };
  }; // words in references and in running text among the next blocks
  T.forEach((p, i) => {
    const t = p.t,
      w = p.w,
      ft = fold(t.slice(0, 200)),
      s = unspace(ft).replace(NUM, ''),
      early = p.page ? p.page <= 2 : i < 25;
    let kind = 'body';
    if (p.kind) kind = p.kind;
    else if (p.k === 'note') kind = inRef && refish(t, true) ? 'ref' : 'note';
    else if (p.hd && !inRef && i >= T.length * 0.3 && NOTEH.test(s.replace(/[\s:.]+$/, ''))) {
      notes = true;
      toc = false;
      kind = 'heading';
    } else if (notes && !p.hd && !isRefHead(t)) kind = 'note';
    else if (isRefHead(t) && (p.hd || w <= 6)) {
      notes = false;
      const q = ahead(i);
      if (q.ref || q.txt < 40) {
        inRef = hadRef = true;
        wait = [];
      }
      toc = false;
      kind = 'heading';
    } else if (p.hd) {
      notes = false;
      if (inRef && !refish(t, true)) {
        const q = ahead(i);
        if (AFTERREF.test(s) || AFTERREF.test(ft) || q.txt > q.ref) inRef = false;
      }
      if (TOCH.test(s)) toc = true;
      else if (toc && !DOTS.test(t) && !TOCL.test(t) && ahead(i).txt >= 18) toc = false;
      kind = inRef ? 'ref' : toc && !TOCH.test(s) ? 'toc' : 'heading';
      if (ABST.test(s)) abs = true;
    } else if (inRef && w < 8 && AFTERREF.test(s) && !refish(t, true)) {
      inRef = false;
      kind = 'heading';
    } else if (p.k === 'table') kind = inRef && refish(t, true) ? 'ref' : 'table';
    else if (p.k === 'eq') kind = inRef && !mathN(t) ? 'ref' : 'eq';
    else if (
      (DOTS.test(t) && !(w >= 30 && fnShare(t) > 0.1)) ||
      (toc && !(w >= 25 && endHard(t) && fnShare(t) >= 0.06))
    )
      kind = 'toc';
    else {
      toc = false;
      if (p.k === 'cap' || (isCaption(t) && w < 150)) kind = 'caption';
      else if (inRef) {
        kind = 'ref';
        if (refish(t, true)) wait = [];
        else {
          wait.push([out.length, w, w >= 40 && prose(p) && SENTIN.test(t)]);
          const P = wait.filter((x) => x[2]);
          if (
            P.length >= 2 &&
            wait[wait.length - 1][2] &&
            P.reduce((a, x) => a + x[1], 0) >= wait.reduce((a, x) => a + x[1], 0) * 0.6
          ) {
            const q = ahead(i);
            if (q.txt >= q.ref) {
              inRef = false;
              for (const [k] of wait) if (out[k]) out[k].kind = shape(out[k].text, words(out[k].text)) || 'body';
              kind = 'body';
            }
          }
        }
      } else if (w < 70 && (KEYW.test(ft) || META.test(ft))) kind = 'front';
      else if (
        hadRef &&
        (refish(t) || (w < 45 && fnShare(t) < 0.16 && refish(t, true))) &&
        !(w >= 40 && fnShare(t) >= 0.1 && SENTIN.test(t))
      )
        kind = 'ref';
      else {
        kind = shape(t, w) || 'body';
        if (kind === 'table' && refish(t)) kind = 'ref';
        if (
          kind === 'body' &&
          ((w < 70 && mail(t) && fnShare(t) < 0.2) ||
            (early &&
              w < 110 &&
              ((AFF.test(fold(t)) && capShare(t) >= 0.6) ||
                (w < 30 && capShare(t) >= 0.5 && MAST.test(fold(t))) ||
                (w < 60 && refish(t)) ||
                (!abs && w >= 2 && w < 30 && capShare(t) >= 0.9 && !endS(t)))))
        )
          kind = 'front';
      }
    }
    if (kind === 'body' && /^(?:\S ){6}/.test(t)) {
      const k = t.split(' ');
      if (k.filter((x) => x.length === 1).length > k.length * 0.6) kind = 'front';
    } // l e t t e r  s p a c e d
    out.push({
      text: t,
      page: p.page || 1,
      endPage: p.endPage || p.page || 1,
      kind,
      h: p.h,
      full: p.full,
      ind: p.ind,
      list: p.list || BUL.test(t) || ENUM.test(t),
    });
  });
  // no reference heading found: blocks that look like references and either have a neighbour that does too or contain no sentence
  out.forEach((p, i) => {
    if (p.kind !== 'body' || words(p.text) >= 70 || !refish(p.text)) return;
    if (
      fnShare(p.text) < 0.12 ||
      !SENTIN.test(p.text) ||
      [out[i - 1], out[i + 1]].some((q) => q && (q.kind === 'ref' || refish(q.text)))
    )
      p.kind = 'ref';
  });
  // long runs in the same case: at least five entries in a row (names, year or publisher, few function words)
  const X = out.filter((p) => p.kind === 'body' || p.kind === 'ref' || p.kind === 'front' || p.kind === 'heading'),
    E = X.map(
      (p) =>
        p.kind === 'ref' ||
        (p.kind !== 'heading' &&
          words(p.text) < 80 &&
          UP.test(p.text) &&
          ((YEAR.test(p.text) && nameRun(p.text) > 0) ||
            (fnShare(p.text) < 0.16 &&
              (YEAR.test(p.text)
                ? (refish(p.text, true) && capShare(p.text) >= 0.3) || capShare(p.text) >= 0.5
                : refish(p.text, true))))),
    );
  for (let a = 0; a < X.length; a++) {
    if (!E[a]) continue;
    let b = a,
      n = 1;
    for (let k = a + 1; k < X.length && k - b < 4 && X[k].kind !== 'heading'; k++)
      if (E[k]) {
        n++;
        b = k;
      }
    if (n >= 5 && n >= (b - a + 1) * 0.6)
      for (let k = a; k <= b; k++)
        if (
          X[k].kind === 'body' &&
          (E[k] || (words(X[k].text) < 60 && !(fnShare(X[k].text) >= 0.12 && SENTIN.test(X[k].text))))
        )
          X[k].kind = 'ref';
    a = b;
  }
  // document with line-end hyphens left inside the text ("değiş- me")
  const HY = /(?<=\p{L}{2})- (?!(?:und|oder|bzw|sowie|bis|ve|veya|ya|ile|and|or|to)(?!\p{L}))(?=\p{Ll}{2})/gu;
  let hy = 0;
  for (const p of out) if (p.kind === 'body') hy += (p.text.match(HY) || []).length;
  if (hy >= 4 && hy >= out.length * 0.03) for (const p of out) if (p.kind === 'body') p.text = p.text.replace(HY, '');
  const r = stitch(out, o.lex);
  for (const p of r)
    if (p.kind === 'body') {
      const w = words(p.text);
      if (!endS(p.text) && w < 30 && !(w >= 15 && SENTIN.test(p.text) && fnShare(p.text) >= 0.05))
        p.kind = p.list ? 'list' : 'front';
      else if (p.list && w < 25) p.kind = 'list';
    }
  return r.map(({ text, page, endPage, kind }) => ({ text, page, endPage, kind }));
}

// Join paragraphs split by a figure, table, equation, footnote or a running head that was not removed
const SOFT = new Set(['caption', 'table', 'eq', 'note', 'toc', 'ref']);
function stitch(P, lex) {
  const o = [];
  for (const p of P) {
    const low = LO.test(p.text) || /^\(?(?:1[89]|20)\d\d[a-z]?\)/.test(p.text);
    if (p.kind === 'body' && !p.list && (low || /^["“‘(]?[\p{Lu}\d(]/u.test(p.text))) {
      let k = o.length - 1,
        eq = false,
        hop = 0;
      const hd = [];
      for (; k >= 0 && hop < 80; k--, hop++) {
        const q = o[k],
          w = words(q.text);
        if (q.kind === 'eq') eq = true;
        if (SOFT.has(q.kind) || (q.kind === 'front' && w < 40)) continue;
        if (
          q.kind === 'body' &&
          !endS(q.text) &&
          ((w < 14 && !LO.test(q.text) && !q.full) || (w < 60 && p.h && q.h && Math.abs(p.h - q.h) > p.h * 0.06))
        )
          continue; // text inside figures and tables
        if (q.kind === 'heading' && w <= 9 && low && hd.length < 2 && !isRefHead(q.text)) {
          hd.push(q);
          continue;
        }
        break;
      }
      const q = o[k];
      if (
        q &&
        q.kind === 'body' &&
        p.page - q.endPage <= (hop > 3 ? 2 : 1) &&
        (p.h == null || q.h == null || Math.abs(p.h - q.h) <= Math.max(0.6, q.h * 0.06))
      ) {
        const open = !endS(q.text);
        if (
          low || /\p{L}-$/u.test(q.text)
            ? open || (eq && !endHard(q.text))
            : hop &&
              !eq &&
              !hd.length &&
              open &&
              q.full &&
              !p.ind &&
              words(q.text) >= 8 &&
              words(p.text) >= 8 &&
              /[\p{L},]$/u.test(q.text)
        ) {
          for (const h of hd) h.kind = 'front';
          q.text = joinLine(q.text, p.text, lex);
          q.endPage = Math.max(q.endPage, p.endPage);
          q.full = p.full;
          continue;
        }
      }
    }
    o.push(p);
  }
  return o;
}

// ------------------------------------------------------------------ entry points
export function pageLayout(items, view, cols) {
  const p = pageItems(items, view);
  let lines = [];
  regions(p.its, p.fs, cols).forEach((r, k) => {
    lines = lines.concat(linesOf(r, p.W, p.H, k));
  });
  return { lines, W: p.W, H: p.H };
}
export async function extractPdf(pdfjs, data, opt = {}) {
  const task = pdfjs.getDocument({
      data,
      password: opt.password,
      isEvalSupported: false,
      useSystemFonts: true,
      ...(opt.doc || {}),
    }),
    pages = [],
    cols = [],
    first = [];
  let np = 0,
    chars = 0,
    empty = 0;
  try {
    const doc = await task.promise;
    np = doc.numPages;
    for (let p = 1; p <= np; p++) {
      if (opt.alive && !opt.alive()) throw new Error('durduruldu');
      const pg = await doc.getPage(p),
        tc = await pg.getTextContent(),
        n0 = cols.length,
        L = pageLayout(tc.items, pg.view, cols),
        n = L.lines.reduce((a, l) => a + l.t.length, 0);
      if (n0 < 2 && first.length < 4) first.push([p - 1, tc.items, pg.view]);
      chars += n;
      if (n < 80) empty++;
      pages.push(L);
      pg.cleanup();
      opt.onPage?.(p, np);
    }
  } finally {
    Promise.resolve()
      .then(() => task.destroy?.())
      .catch(() => {});
  } // the worker is closed even if the document could not be opened or was abandoned; an error while closing does not hide the real one
  if (cols.length > 1) for (const [k, items, view] of first) pages[k] = pageLayout(items, view, [...cols]); // the column gap is known now: split the short columns at the bottom of the first pages too
  const { B, D } = blocks(dropRunning(pages));
  return {
    pages: np,
    emptyPages: empty,
    chars,
    scanned: empty > np * 0.5 || chars < np * 150,
    paras: classify(B, { lex: D?.lex }),
  };
}

// ---- Word: HTML from mammoth -> blocks. Table cells count as tables; long text is kept only in tables used for layout.
const STYLES = [
  "p[style-name^='toc '] => p.toc:fresh",
  "p[style-name='table of figures'] => p.toc:fresh",
  "p[style-name='caption'] => p.cap:fresh",
  "p[style-name='Bibliography'] => p.ref:fresh",
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
];
const ENT = { lt: '<', gt: '>', quot: '"', amp: '&', nbsp: ' ', apos: "'" },
  unent = (s) =>
    s.replace(/&(?:#(\d{1,7})|([a-z]{2,4}));/g, (m, n, e) =>
      n ? String.fromCodePoint(Math.min(+n, 0x10ffff)) : (ENT[e] ?? m),
    );
export function htmlBlocks(html) {
  const out = [],
    re = /<(\/?)([a-z][a-z0-9]*)([^>]*)>|[^<]+/gi;
  let m,
    cur = null,
    bold = 0,
    skip = 0,
    note = false,
    sup = -1,
    tab = null,
    depth = 0;
  const open = (x) => {
    flush();
    cur = { t: '', b: 0, ...x };
  };
  const flush = () => {
    const c = cur;
    cur = null;
    if (!c) return;
    const t = c.t.replace(/\s+/g, ' ').trim();
    if (!t) return;
    const w = words(t),
      short = w > 0 && w <= 15 && t.length < 120 && !/[.;,]$/.test(t) && !(t.endsWith(':') && w > 6);
    const b = { t, list: c.li };
    if (note) b.k = 'note';
    else if (c.toc) b.kind = 'toc';
    else if (c.ref) b.kind = 'ref';
    else
      b.k = c.cap ? 'cap' : c.h || (short && (c.b >= c.t.length * 0.85 || caps(t) || isRefHead(t))) ? 'head' : 'text';
    if (tab) tab.push(b);
    else out.push(b);
  };
  while ((m = re.exec(html))) {
    if (!m[2]) {
      if (skip) continue;
      const t = unent(m[0]);
      if (!cur) {
        if (!t.trim()) continue;
        open({});
      }
      cur.t += t;
      if (bold) cur.b += t.length;
      continue;
    }
    const end = !!m[1],
      tag = m[2].toLowerCase(),
      at = m[3];
    if (tag === 'p' || /^h[1-6]$/.test(tag)) {
      if (end) flush();
      else if (!(cur && cur.li && !cur.t))
        open({ h: tag !== 'p', toc: /"toc"/.test(at), cap: /"cap"/.test(at), ref: /"ref"/.test(at) });
    } else if (tag === 'li') {
      if (end) {
        flush();
        if (note && !depth) note = false;
      } else {
        flush();
        note = /id="(?:foot|end)note-/.test(at);
        open({ li: !note });
      }
    } else if (tag === 'ul' || tag === 'ol') flush();
    else if (tag === 'table') {
      flush();
      if (!end) {
        if (!depth++) tab = [];
      } else if (!--depth) {
        const B = tab,
          W = B.reduce((a, b) => a + words(b.t), 0),
          long = B.filter((b) => words(b.t) >= 40 && fnShare(b.t) >= 0.06 && SENTIN.test(b.t));
        tab = null;
        if (long.length && long.reduce((a, b) => a + words(b.t), 0) >= W * 0.5) out.push(...B);
        else if (B.length) out.push({ t: B.map((b) => b.t).join(' '), k: 'table' });
      }
      if (depth < 0) depth = 0;
    } else if (tag === 'strong' || tag === 'b') bold = Math.max(0, bold + (end ? -1 : 1));
    else if (tag === 'a') {
      if (end) skip = 0;
      else if (/href="#(?:foot|end)note-/.test(at)) skip = 1;
      else if (/href="#_Toc/.test(at) && cur && !cur.t.trim()) cur.toc = true;
    } else if (tag === 'sup' && cur) {
      if (!end) sup = cur.t.length;
      else if (sup >= 0) {
        const a = cur.t.slice(0, sup),
          x = cur.t.slice(sup);
        if (x && a.trim() && MARK.test(x) && !UNIT.test(a) && !/\d$/.test(a)) cur.t = a;
        sup = -1;
      }
    } else if (tag === 'br' && cur) cur.t += ' ';
  }
  flush();
  return out;
}
export async function extractDocx(mammoth, arrayBuffer) {
  const { value } = await mammoth.convertToHtml(
    { arrayBuffer, ...(typeof Buffer !== 'undefined' ? { buffer: Buffer.from(arrayBuffer) } : {}) },
    { styleMap: STYLES, convertImage: mammoth.images.imgElement(async () => ({ src: '' })) },
  );
  const B = htmlBlocks(value);
  return { pages: null, paras: classify(B, { lex: lexicon(B.map((b) => b.t)) }) };
}

// ---- plain text (pasted, .txt, .md, .tex)
const TEXDROP = new Set(
  [
    'equation',
    'align',
    'gather',
    'multline',
    'eqnarray',
    'displaymath',
    'math',
    'table',
    'figure',
    'tabular',
    'tabularx',
    'longtable',
    'lstlisting',
    'verbatim',
    'minted',
    'algorithm',
    'algorithmic',
    'tikzpicture',
    'thebibliography',
    'titlepage',
  ].flatMap((x) => [x, x + '*']),
);
function plainTex(t) {
  const a = t.indexOf('\\begin{document}'),
    z = t.indexOf('\\end{document}');
  t = t.slice(a < 0 ? 0 : a + 16, z < 0 ? undefined : z).replace(/(^|[^\\])%[^\n]*/gm, '$1');
  let o = '',
    p = 0,
    m;
  const miss = new Set(),
    re = /\\begin\{([a-zA-Z]{1,20}\*?)\}/g;
  while ((m = re.exec(t))) {
    if (m.index < p || !TEXDROP.has(m[1]) || miss.has(m[1])) continue;
    const e = t.indexOf(`\\end{${m[1]}}`, re.lastIndex);
    if (e < 0) {
      miss.add(m[1]);
      continue;
    }
    o += t.slice(p, m.index);
    p = e + m[1].length + 6;
  }
  t = o + t.slice(p);
  t = t
    .replace(/\$\$[^$]{0,3000}\$\$|\\\[[^\]]{0,3000}\\\]/g, ' ')
    .replace(/\$([^$\n]{0,300})\$/g, '$1')
    .replace(/\\begin\{abstract\}/g, '\n\n# Abstract\n\n')
    .replace(/\\(?:begin|end)\{[^{}]{0,40}\}(?:\[[^\]]{0,60}\])?/g, '\n\n')
    .replace(
      /\\(?:part|chapter|(?:sub){0,2}section|paragraph)\*?(?:\[[^\]]{0,200}\])?\{([^{}]{1,300})\}/g,
      '\n\n# $1\n\n',
    )
    .replace(/\\item(?:\[[^\]]{0,100}\])?/g, '\n\n• ')
    .replace(
      /[~ ]?\\(?:cite\w{0,10}|ref|eqref|label|autoref|pageref|input|include|includegraphics|bibliography\w{0,6}|footnote|url|vspace|hspace)\*?(?:\[[^\]]{0,200}\]){0,2}\{[^{}]{0,600}\}/g,
      '',
    );
  for (let k = 0; k < 3; k++) t = t.replace(/\\[a-zA-Z]{1,30}\*?(?:\[[^\]]{0,200}\])?\{([^{}]{0,2000})\}/g, '$1');
  return t
    .replace(/\\[a-zA-Z]{1,30}\*? ?/g, '')
    .replace(/\\([%&_#$])/g, '$1')
    .replace(/``|''/g, '"')
    .replace(/---?/g, '–')
    .replace(/~|\\\\/g, ' ')
    .replace(/[{}]/g, '');
}
// is line b the next item of the list that starts with c: "- … / - …", "1. … / 2. …"
const nextItem = (c, b) => {
  if (!ENUM.test(b) || !ENUM.test(c)) return false;
  if (/^[–-]\s/.test(b)) return /^[–-]\s/.test(c);
  const n = (x) => +(/^\(?(\d{1,2})[.)]/.exec(x)?.[1] || 0),
    k = n(c);
  return k ? n(b) === k + 1 : !n(b);
};
export function textToParas(txt) {
  let t = txt
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/\f/g, '\n\n')
    .replace(/[\u0000-\u0008\u000b\u000e-\u001f\ufeff]/g, '');
  if (/\\(?:documentclass|begin\{document\}|section\*?\{|chapter\*?\{)/.test(t)) t = plainTex(t);
  const B = [];
  let fence = false,
    chunk = [];
  const add = (t, one) => {
    const h = /^#{1,6}\s+/.exec(t);
    if (h) t = t.slice(h[0].length);
    const w = words(t),
      li = BUL.test(t) || ENUM.test(t);
    if (/^\d{1,4}$/.test(t)) return;
    B.push({
      t,
      li,
      k:
        h ||
        (w &&
          w <= 14 &&
          t.length < 110 &&
          !/[.;,!?]$/.test(t) &&
          !(t.endsWith(':') && w > 6) &&
          !BUL.test(t) &&
          (caps(t) || isRefHead(t) || HNUM.test(t) || (one && !li)))
          ? 'head'
          : 'text',
    });
  };
  const flush = () => {
    const L = chunk;
    chunk = [];
    if (!L.length) return;
    const W = pct(
      L.map((l) => l.length),
      0.9,
    );
    if (L.length === 1 || W > 135 || L.filter((l) => l.length >= W * 0.6).length < L.length * 0.5) {
      for (const l of L) add(l, true);
      return;
    } // every line is a paragraph
    let c = L[0],
      one = true;
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1],
        b = L[i],
        item = nextItem(c, b),
        room = W - a.length > (b.indexOf(' ') < 0 ? b.length : b.indexOf(' ')) + 2; // lines cut at a fixed width (copied from a PDF)
      if (
        /^#{1,6}\s/.test(b) ||
        BUL.test(b) ||
        item ||
        (room && ((endS(c) && !LO.test(b)) || (UP.test(b) && a.length < W * 0.6) || ENUM.test(b)))
      ) {
        add(c, one);
        c = b;
        one = true;
      } else {
        c = joinLine(c, b);
        one = false;
      }
    }
    add(c, one);
  };
  for (const l0 of t.split('\n')) {
    const l = l0.trim();
    if (l.startsWith('```')) {
      fence = !fence;
      flush();
      continue;
    }
    if (fence) continue;
    if (l) chunk.push(l);
    else flush();
  }
  flush();
  B.forEach((b, i) => {
    const n = (x) => /^(\d{1,2})[.)]\s/.exec(x?.t || '')?.[1];
    if (b.k === 'head' && n(b) && [B[i - 1], B[i + 1]].some((q) => n(q) && Math.abs(n(q) - n(b)) === 1)) b.k = 'text';
  }); // consecutive numbers: a list
  return classify(B, { lex: lexicon(B.map((b) => b.t)) });
}
