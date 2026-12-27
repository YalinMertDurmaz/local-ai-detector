// Texts of the "Accuracy" tab in three languages. All numbers come from model.json (report), written by train/final.py.
import { L, dil, yuv } from './dil.js?v=c0ec286a';
const nf = (x) => x.toLocaleString(L.loc, { maximumFractionDigits: 1 }),
  p = (x) => (x == null ? L.yok : L.pct(nf(yuv(x)))),
  n = (x) => x.toLocaleString(L.loc),
  son = (x) => nf(yuv(x));
const ar = (a, b) => L.pct(son(a) + '–' + son(b)),
  kes = (k, t) => `${n(k)}/${n(t)}`,
  ok = ([a, b]) => `${p(a)} → ${p(b)}`,
  oc = (v) => (v ? `${p(v[0])} (${n(v[1])})` : L.yok),
  LG = ['tr', 'en', 'de'],
  sira = () => [dil, ...LG.filter((l) => l !== dil)];
const enk = (o) => Math.min(...Object.values(o)),
  enb = (o) => Math.max(...Object.values(o));

const T = {
  en: (R) => ({
    h: 'How reliable is it?',
    p: [
      'False alarm: paragraphs written by humans that come out as “Looks AI-written”. Caught: AI-written paragraphs that come out as “Looks AI-written”.',
      '“Familiar text” means paragraphs from the collections used for training, but not used in training themselves. “New source” shows what happens when that whole collection is left out of training. For your own text, expect something between the two on average. A single collection can be much worse; “In real articles” and “Known limits” have examples.',
    ],
    main: [
      'Error rates by language',
      [
        'Language',
        'False alarms, familiar text',
        'False alarms, new source',
        'Caught, familiar text',
        'Caught, new source',
        'AI taken for human, new source',
      ],
    ],
    mainS: `Paragraphs measured: ${sira()
      .map((l) => `${L.LN[l]} ${n(R.main[l].nH)} human and ${n(R.main[l].nA)} AI`)
      .join(', ')}. When every source and model counts equally, the share caught with a new source is ${sira()
      .map((l) => `${p(R.main[l].esit)} for ${L.LN[l]}`)
      .join(', ')}. Texts by GPT-3.5 and other models of its time were used for training but are not counted here.`,
    yeniS: `Turkish by a recent Gemini is the hardest case. Trained without that collection, the current version finds ${p(R.gemini)} of its paragraphs.`,
    yeni: [
      'ChatGPT and Gemini texts it had never seen',
      'Before these texts were added to the training data, the previous version was tested on them. It had seen none of them, so this is the fairest picture of what to expect from ChatGPT and Gemini. The archive with the answers to real users was not new to it, though: it had learned from other conversations in there.',
      ['Text', 'Paragraphs', 'Caught'],
    ],
    Y: {
      'tr/dpsoru': 'Turkish, Gemini 1.5 answering questions about journal articles',
      'tr/uunan': 'Turkish academic text by open models from OpenAI and Google',
      'tr/wild48': 'Turkish, written by ChatGPT for real users',
      'tr/kultur': 'Turkish encyclopedia-style text by a recent Gemini',
      'de/drx': 'German on academic topics, GPT-4o and Gemini 2.5',
      'de/wild48': 'German, written by ChatGPT for real users',
      'de/idea': 'German web articles by Gemini 3.7',
    },
    kiyas: [
      'Against GPTZero and ZeroGPT, on the same texts',
      'In a peer-reviewed study (A. R. Pratama, PeerJ Computer Science, 2025), GPTZero and ZeroGPT were given 72 English abstracts and their counterparts written by ChatGPT and Gemini. The same texts were scored here with a copy that was trained without them. For all three tools, a text counts as marked even if only part of it is.',
      ['Tool', 'AI abstracts caught', 'Human abstracts wrongly marked'],
      'This tool',
    ],
    kiyasS: `The comparison covers English abstracts only. It used the versions of the two sites at that time. Newer ones are in the next table. It is not known whether the underlying neural network had seen these texts before. The study also has ${R.kiyas.bu.duzelti[1]} human abstracts that were only polished with AI: this tool marks ${R.kiyas.bu.duzelti[0]} of them, at least in part. No independent test of these sites on Turkish or German academic text was found.`,
    yeniler: [
      'The newest models, against GPTZero, Pangram and ZeroGPT',
      'The provider of another detector, WasItAIGenerated, published a benchmark in September 2026. It holds texts by the newest models, such as GPT-6, Claude Opus 5.5 and Gemini 3.8, along with the verdicts of other tools. The table counts the texts that all four tools scored. None of them was used to train this tool. “Marked” means that the tool calls the text AI; for this tool, that at least half of it is marked. “In part” also counts verdicts such as “mixed”.',
      ['Tool', 'AI texts marked', 'Marked at least in part', 'Human texts marked', 'Marked at least in part'],
    ],
    yenilerS: `These are ${R.son?.n[0]} AI and ${R.son?.n[1]} human texts, nearly all in English. With partial marks, this tool finds about as much AI text as GPTZero and Pangram. The difference is in the human texts: those two mark none of them, this tool marks ${Math.round(R.son?.bu[3] * R.son?.n[1])} at least in part, mostly technical documentation. Epoch AI, a research group, also found no human text marked by either of the two in July 2026, among 495 passages. Of ${R.son?.hz[1]} AI texts that a rewriting service had changed, this tool marked ${p(R.son?.hz[0])}, and of ${R.son?.pa[1]} that had only been paraphrased, ${R.son?.pa[0]}.`,
    oran: [
      'How close is the figure to the truth?',
      'The large percentage is the share of checked words that are marked. The table shows what the tool displays on average when the true share is known; eight out of ten texts fall within the range in brackets. The first two rows are real articles written entirely by humans. The others are a simulation: AI paragraphs from sources the tool had never seen were placed together somewhere in human-written articles.',
      ['How much of the text is AI-written?', ...sira().map((l) => L.LN[l])],
      [
        'None, articles from a familiar collection',
        'None, from a collection new to the tool',
        'A quarter',
        'Half',
        'Three quarters',
        'All of it',
      ],
    ],
    oranS: `If AI sentences are scattered through the paragraphs in twos and threes, the figure comes out clearly lower than the true share: ${sira()
      .map((l) => `${p(R.serpis[l][1])} on average instead of ${p(R.serpis[l][0])} for ${L.LN[l]}`)
      .join(', ')}.`,
    mansetS: `The headline “AI appears to have been used” only appears above a limit that few human texts reach. Of ${R.manset.n} human-written articles, ${R.manset.tan} would get it, and ${R.manset.yeni} if the tool had never seen their collections. In texts with fewer than five paragraphs, more than half of the text has to be marked. Below the limit, the page says that part of the text looks AI-written.`,
    cumle: [
      'Sentence marks',
      'Even when a paragraph does not qualify as a whole, at least two consecutive sentences in it may clearly look AI-written. Then only those sentences are marked, and the paragraph is called “Partly looks AI-written”. In a marked paragraph, sentences that clearly look human are left out.',
      [
        'Language',
        'Wrong marks',
        'If its collection had never been seen',
        '2 AI sentences inside',
        '3 sentences',
        '4 sentences',
        'All AI',
      ],
    ],
    cumleS: `The first two columns show how many paragraphs were wrongly marked in part, in articles written before ChatGPT; for the second one, the collection those articles come from was left out of training. In the other columns, consecutive AI sentences were placed inside a human paragraph, and the tool had seen neither source. Left of the arrow: found by looking at paragraphs only. Right: with sentences as well. In these paragraphs, about ${p(R.isabet)} of the marked words really were AI-written, so a human sentence at the edge can be marked too. A single AI sentence cannot be found reliably.`,
    bolum: [
      'Section marks',
      `AI text often comes in one block. The tool therefore also looks at three or more consecutive paragraphs together, and marks a section when it reaches a level that is rare in human-written documents. The limit was set with ${n(R.ayarN)} human-written documents that are not among the articles below. The third column shows what would happen if the collection those articles come from had never been part of training: in an unusual style, wrong sections are more frequent.`,
      [
        'Human-written articles',
        'With a wrong section',
        'If its collection had never been seen',
        'AI section of 3 paragraphs',
        '5 paragraphs',
        '8 paragraphs',
      ],
    ],
    bolumS: [
      `The last three columns are a simulation. Scores of paragraphs written one by one by a single AI model were placed in a row among the scores of human-written articles, and every model counts equally. Left of the arrow: paragraphs caught one by one. Right: with the section mark. A human paragraph or two can slip into the edge of a section, and about ${p(R.ara)} of the human paragraphs between two AI sections can end up inside. For AI paragraphs scattered one by one, the section mark is not reliable.`,
      `It was also tested on ${R.bol4.tr.n} Turkish and ${R.bol4.de.n} German sections that Claude wrote in one go. This version knows Claude and caught nearly all of them: read one by one, ${p(R.bol4.tr.son)} of the Turkish and ${p(R.bol4.de.son)} of the German paragraphs were marked. If the tool had never seen Claude, the section mark would raise this from ${p(R.bol4.tr.bir)} to ${p(R.bol4.tr.iki)} (${ar(R.bol4.tr.lo, R.bol4.tr.hi)}) for Turkish and from ${p(R.bol4.de.bir)} to ${p(R.bol4.de.iki)} (${ar(R.bol4.de.lo, R.bol4.de.hi)}) for German. A newly released model can behave like this.`,
    ],
    docs: [
      'In real articles',
      `These documents were not used in training and were read from start to finish (German as plain text, the others as PDF). In 2021 and earlier there was no ChatGPT, so every mark there is a false alarm. The thresholds were chosen with these articles in view. In separate documents that were not looked at, the false alarm rate was ${p(R.ayar.tr[1])} for Turkish (${R.ayar.tr[0]} documents), ${p(R.ayar.de[1])} for German (${R.ayar.de[0]}), ${p(R.ayar.en_dergi[1])} for English articles in journals from Türkiye (${R.ayar.en_dergi[0]}) and ${p(R.ayar.en_bilisim[1])} for computer science papers from a collection the tool had never seen (${R.ayar.en_bilisim[0]}). For 2024 and later, nobody knows who wrote what. The range in brackets shows where the true share may lie, because the number of documents is limited.`,
      ['Documents', 'Number', 'Paragraphs', 'Marked', 'At most, in 95% of documents'],
    ],
    D: {
      'dergi/tr/old': 'Turkish journal articles, 2021 and earlier',
      'dergi/en/old': 'English articles in journals from Türkiye, 2021 and earlier',
      'bilisim/en/old': 'Computer science conference papers (ACL, ICLR, CoNLL), 2016–2017',
      'oa/de/old': 'German open-access articles, 2021 and earlier',
      'dergi/tr/new': 'Turkish journal articles, 2024 and later',
      'dergi/en/new': 'English articles in journals from Türkiye, 2024 and later',
    },
    dYok: 'not calculated',
    years: [
      'By year',
      'Share of marked abstracts on DergiPark, the national journal platform of Türkiye, with the number of abstracts in brackets. These abstracts were not used in training. ChatGPT came out in November 2022. The rise goes in the expected direction, but it does not show how many abstracts were really written with AI.',
      ['Year', L.LN.tr, L.LN.en],
      '2021 and earlier',
    ],
    gens: [
      'AI models it does not know',
      `For each row, all texts of that AI family were left out of training in all three languages. The numbers show what the tool does when it meets a model it has never seen. The hardest case is academic text by Claude: when Claude is unknown, about ${p(R.claude.hu)} of its Turkish paragraphs come out as “Looks human-written”. This version knows Claude: it caught ${R.claude.bag[1]} of ${R.claude.bag[0]} paragraphs that Claude Opus 5.6 wrote to different prompts and that are not in the training data.`,
      ['AI model', 'Language', 'Academic text', 'Chat answers'],
    ],
    lim: [
      'Known limits',
      [
        `The human texts date from before ChatGPT, that is up to November 2022. Where a source gives no date, this was judged by the years mentioned in the texts. There is one exception: the Turkish Wikipedia texts used for training are from November 2023. The false alarm rate for human text written today is unknown. For Turkish abstracts submitted at the end of 2021 it was ${p(R.sinir.h2[0])}, for older ones ${p(R.sinir.h2[1])}.`,
        `Most of the Turkish human texts come from DergiPark. When DergiPark is left out of training completely, Turkish false alarms rise to ${p(R.sinir.dpsiz[0])}, and ${p(R.sinir.dpsiz[1])} of human-written Turkish articles get a wrong section. Expect more wrong marks in text whose style is far from journal articles.`,
        `Theses were not measured separately; only ${R.sinir.tez} human-written articles had more than 80 paragraphs. When articles were joined into texts of 130 paragraphs, a wrong section appeared in ${sira()
          .map((l) => `${p(R.sinir.uzun[l])} (${L.LN[l]})`)
          .join(', ')} of them. In a real thesis this may differ.`,
        `Do not trust the result for non-academic text. False alarms were ${p(R.sinir.diger.college)} for American college application essays, ${p(R.sinir.diger.taz)} for the German newspaper taz, ${p(R.sinir.diger.web)} for German web pages, ${p(R.sinir.diger.wiki)} for Turkish Wikipedia as it was around 2020 and ${p(R.sinir.diger.toefl)} for TOEFL essays by non-native writers. For Turkish Wikipedia as of November 2023 it was ${p(R.sinir.diger.wiki23)}. Whether those articles include machine-translated or AI-written text is not known.`,
        `Of ${R.sinir.faid[0]} pieces of English theses and articles without a known date, about ${p(R.sinir.faid[1])} were marked. Some of them may have been edited with AI, so they are not in the table.`,
        `An unmarked paragraph says little. Of AI paragraphs from a new source, looked at one by one, ${sira()
          .map((l) => `${p(R.sinir.kacan[l])} (${L.LN[l]})`)
          .join(', ')} were not marked.`,
        `If a human text was only polished with AI, the result is uncertain. Depending on the collection, between ${p(R.sinir.mixed[0])} and ${p(R.sinir.mixed[1])} of such English texts came out as “Looks AI-written”, as did ${R.sinir.pol.tr[1]} of ${R.sinir.pol.tr[0]} Turkish and ${R.sinir.pol.de[1]} of ${R.sinir.pol.de[0]} German samples.`,
        'Machine translation (DeepL, Google Translate) was not measured.',
        'The training texts of the underlying neural network are not known. It may have seen some of the public texts used for testing.',
        'The result is never proof. Version history, drafts and a talk with the author show how a text was written.',
      ],
    ],
    nasil: [
      'How does it work?',
      `A ready-made multilingual neural network (sloptotal/multilingual-fast-ai-detector, MIT licence) turns a paragraph into numbers. An extra layer, trained for this tool on ${n(R.n)} paragraphs in three languages, turns those numbers into a score. Both run in this browser, and nothing is sent anywhere.`,
      `The ready-made network is an AI detector itself. On a random sample of ${n(R.taban.tr.n)} human and ${n(R.taban.tr.n)} AI paragraphs per language and at the same rate of false alarms, it finds ${p(R.taban.tr.taban)} of the Turkish and ${p(R.taban.de.taban)} of the German AI paragraphs on its own; with the extra layer it is ${p(R.taban.tr.bu)} and ${p(R.taban.de.bu)}. For English, the network alone finds ${p(R.taban.en.taban)}, with the layer ${p(R.taban.en.bu)}. It may have seen some of these texts in its own training, while the layer had not seen their sources.`,
    ],
    surum: 'Model version ',
  }),
  tr: (R) => ({
    h: 'Ne kadar güvenilir?',
    p: [
      'Yanlış alarm: insan yazısı olup “AI’ye benziyor” çıkan paragraflar. Yakalama: AI yazısı olup “AI’ye benziyor” çıkan paragraflar.',
      '“Tanıdık metin”, eğitimdeki derlemelerden gelen ama eğitimde kullanılmayan paragraflardır. “Yeni kaynak”, o derleme eğitimden bütünüyle çıkarılınca ne olduğunu gösterir. Kendi metninde ortalama olarak ikisinin arasını bekle. Tek bir derlemede oran çok daha kötü olabiliyor, örnekleri “Gerçek makalelerde” ve “Bilinen sınırlar” başlıklarında.',
    ],
    main: [
      'Dile göre hata oranları',
      [
        'Dil',
        'Yanlış alarm, tanıdık metin',
        'Yanlış alarm, yeni kaynak',
        'Yakalama, tanıdık metin',
        'Yakalama, yeni kaynak',
        'İnsan sanılan AI, yeni kaynak',
      ],
    ],
    mainS: `Ölçülen paragraf sayısı: ${sira()
      .map((l) => `${L.LN[l]} ${n(R.main[l].nH)} insan ve ${n(R.main[l].nA)} AI`)
      .join(', ')}. Her kaynak ve model eşit sayılınca yeni kaynakta yakalama ${sira()
      .map((l) => `${L.LN[l]} için ${p(R.main[l].esit)}`)
      .join(', ')} çıkıyor. GPT-3.5 ve aynı dönemin öteki modellerinin metinleri eğitimde var, burada sayılmıyor.`,
    yeniS: `En zor durum, yeni bir Gemini’nin Türkçesi. Bugünkü sürüm o derleme olmadan eğitildiğinde paragrafların ${p(R.gemini)} kadarını buluyor.`,
    yeni: [
      'Hiç görmediği ChatGPT ve Gemini metinleri',
      'Bu metinler eğitime katılmadan önce, bir önceki sürüm onlarla sınandı. Hiçbirini görmemişti, bu yüzden ChatGPT ve Gemini’den ne bekleneceğini en dürüst bu tablo gösterir. Yalnız, gerçek kullanıcılara verilen yanıtların geldiği arşiv ona yabancı değildi, oradaki başka konuşmalardan öğrenmişti.',
      ['Metin', 'Paragraf', 'Yakalama'],
    ],
    Y: {
      'tr/dpsoru': 'Türkçe, Gemini 1.5’in dergi makaleleri üzerine yanıtları',
      'tr/uunan': 'Türkçe akademik metin, OpenAI ve Google’ın açık modelleri',
      'tr/wild48': 'Türkçe, ChatGPT’nin gerçek kullanıcılara yazdığı metinler',
      'tr/kultur': 'Türkçe ansiklopedik metin, yeni Gemini',
      'de/drx': 'Almanca akademik konular, GPT-4o ve Gemini 2.5',
      'de/wild48': 'Almanca, ChatGPT’nin gerçek kullanıcılara yazdığı metinler',
      'de/idea': 'Almanca internet yazıları, Gemini 3.7',
    },
    kiyas: [
      'GPTZero ve ZeroGPT ile aynı metinlerde',
      'Hakemli bir çalışmada (A. R. Pratama, PeerJ Computer Science, 2025) 72 İngilizce makale özeti ile ChatGPT ve Gemini’ye yazdırılmış karşılıkları GPTZero ve ZeroGPT’ye verilmişti. Aynı metinler, bu metinler olmadan eğitilen bir kopyayla burada da puanlandı. Üç araçta da bir bölümü işaretlenen metin, işaretli sayıldı.',
      ['Araç', 'Yakalanan AI özetleri', 'Yanlış işaretlenen insan özetleri'],
      'Bu araç',
    ],
    kiyasS: `Karşılaştırma yalnız İngilizce özetlerle yapıldı. İki sitenin o günkü sürümleri ölçüldü, daha yenileri bir sonraki tabloda. Hazır sinir ağının bu metinleri daha önce görüp görmediği bilinmiyor. Çalışmada, insan yazısı olup AI’ye yalnız düzelttirilmiş ${R.kiyas.bu.duzelti[1]} özet de var; bu araç onların ${R.kiyas.bu.duzelti[0]} tanesinde en az bir yeri işaretliyor. Türkçe ve Almanca akademik metinde bu siteler için bağımsız bir ölçüm bulunamadı.`,
    yeniler: [
      'En yeni modellerde GPTZero, Pangram ve ZeroGPT ile',
      'Kendi dedektörünü sunan WasItAIGenerated, Eylül 2026’da bir karşılaştırma yayımladı. İçinde GPT-6, Claude Opus 5.5 ve Gemini 3.8 gibi en yeni modellerin metinleri ile öteki araçların hükümleri var. Tablo, dört aracın da puanladığı metinleri sayar. Hiçbiri bu aracın eğitiminde kullanılmadı. “İşaretli”, aracın metne AI dediği anlamına gelir; bu araçta metnin en az yarısının işaretlenmesidir. “En az bir yeri işaretli” sütunları “karışık” gibi hükümleri de sayar.',
      ['Araç', 'İşaretli AI metni', 'En az bir yeri işaretli', 'İşaretli insan metni', 'En az bir yeri işaretli'],
    ],
    yenilerS: `Tabloda neredeyse tamamı İngilizce ${R.son?.n[0]} AI ve ${R.son?.n[1]} insan metni var. Kısmi işaretler de sayılınca bu araç, GPTZero ve Pangram kadar AI metni buluyor. Fark insan metinlerinde: o ikisi hiçbirini işaretlemiyor, bu araç ${Math.round(R.son?.bu[3] * R.son?.n[1])} tanesinin en az bir yerini işaretliyor, çoğu teknik belge. Araştırma grubu Epoch AI da Temmuz 2026’da 495 insan metninde o iki aracın hiç yanlış işaretini bulmadı. Bir yeniden yazma hizmetinden geçirilmiş ${R.son?.hz[1]} AI metninde bu aracın işaretlediği pay ${p(R.son?.hz[0])}. Yalnız başka sözcüklerle yeniden yazdırılmış ${R.son?.pa[1]} AI metninin de ${R.son?.pa[0]} tanesini işaretledi.`,
    oran: [
      'Gösterilen yüzde ne kadar doğru?',
      'Sonuçtaki büyük yüzde, incelenen sözcüklerin ne kadarının işaretli olduğunu gösterir. Tablo, gerçek pay bilindiğinde aracın ortalama ne gösterdiğini verir; ayraç içinde her on metinden sekizinin düştüğü aralık var. İlk iki satır, baştan sona insan yazısı gerçek makalelerdir. Ötekiler bir benzetimdir: insan yazısı makalelerin bir yerine, aracın kaynağını hiç görmediği AI paragrafları topluca kondu.',
      ['Metnin ne kadarı AI yazısı?', ...sira().map((l) => L.LN[l])],
      [
        'Hiçbiri, tanıdık derlemeden makaleler',
        'Hiçbiri, araca yabancı derlemeden',
        'Dörtte biri',
        'Yarısı',
        'Dörtte üçü',
        'Tamamı',
      ],
    ],
    oranS: `AI cümleleri paragrafların içine ikişer üçer serpiştirilmişse oran gerçek paydan belirgin düşük çıkar: ${sira()
      .map((l) => `${L.LN[l]} metinde gerçekte ${p(R.serpis[l][0])} iken ortalama ${p(R.serpis[l][1])}`)
      .join(', ')}.`,
    mansetS: `“AI kullanılmış görünüyor” başlığı ancak insan yazısı metinlerin pek azının ulaştığı bir sınırın üstünde çıkar. İnsan yazısı ${R.manset.n} makaleden ${R.manset.tan} tanesinde bu başlık çıkardı, araç geldikleri derlemeleri hiç görmemiş olsaydı ${R.manset.yeni} tanesinde. Beş paragraftan kısa metinlerde bunun için metnin yarısından çoğunun işaretli olması gerekir. Sınırın altında sayfa, metnin bir bölümünün AI’ye benzediğini söyler.`,
    cumle: [
      'Cümle işareti',
      'Paragrafın bütünü işaret için yetmese de içinde art arda en az iki cümle açıkça AI’ye benziyorsa yalnız o cümleler işaretlenir, paragraf da “Kısmen AI’ye benziyor” adını alır. İşaretli paragrafta açıkça insana benzeyen cümleler dışarıda bırakılır.',
      ['Dil', 'Yanlış işaret', 'Derlemesi hiç görülmeseydi', 'İçinde 2 AI cümlesi', '3 cümle', '4 cümle', 'Bütünü AI'],
    ],
    cumleS: `İlk iki sütun, ChatGPT’den önce yazılmış makalelerde yanlışlıkla kısmen işaretlenen paragrafların payı; ikincisinde makalelerin geldiği derleme eğitimden çıkarıldı. Öteki sütunlarda insan yazısı bir paragrafın içine art arda AI cümleleri kondu ve iki tarafın kaynağı da araca hiç gösterilmedi. Okun solu yalnız paragrafa bakınca, sağı cümlelere de bakınca bulunanlar. Bu paragraflarda işaretlenen sözcüklerin ortalama ${p(R.isabet)} kadarı gerçekten AI yazısıydı, yani sınırdaki bir insan cümlesi de işarete karışabilir. Tek bir AI cümlesi güvenilir biçimde bulunamaz.`,
    bolum: [
      'Bölüm işareti',
      `AI yazısı çoğu zaman bir bölüme topluca girer. Araç bu yüzden art arda gelen en az üç paragrafı birlikte de değerlendirir ve insan yazısı belgelerde ender görülen düzeye çıkan bölümü ayrıca işaretler. Sınır, aşağıdaki makalelerden ayrı ${n(R.ayarN)} insan yazısı belgeyle kondu. Üçüncü sütun, o makalelerin geldiği derleme eğitimde hiç olmasaydı ne çıkacağını gösterir: alışılmadık bir üslupta yanlış bölüm daha sık çıkar.`,
      [
        'İnsan yazısı makaleler',
        'Yanlış bölüm çıkan',
        'Derlemesi hiç görülmeseydi',
        '3 paragraflık AI bölümü',
        '5 paragraf',
        '8 paragraf',
      ],
    ],
    bolumS: [
      `Son üç sütun bir benzetimdir. Tek bir AI modelinin ayrı ayrı yazdığı paragrafların puanları, insan yazısı makalelerin puanları arasına art arda yerleştirildi ve her model eşit sayıldı. Okun solu tek tek bakınca, sağı bölüm işaretiyle birlikte yakalanan paragrafların payı. Bölümün ucuna bir iki insan paragrafı karışabilir, iki AI bölümünün arasındaki insan paragraflarının da ${p(R.ara)} kadarı içeride kalabilir. Metne tek tek serpiştirilmiş AI paragraflarında bölüm işareti güvenilir değildir.`,
      `Claude’un tek seferde yazdığı ${R.bol4.tr.n} Türkçe ve ${R.bol4.de.n} Almanca bölümde de denendi. Bu sürüm Claude’u tanıyor ve bu bölümlerin neredeyse tamamını yakaladı; tek tek bakınca Türkçe paragrafların ${p(R.bol4.tr.son)}, Almancaların ${p(R.bol4.de.son)} kadarı işaretleniyordu. Araç Claude’u hiç tanımasaydı bölüm işaretiyle Türkçede ${p(R.bol4.tr.bir)} yerine ${p(R.bol4.tr.iki)} (${ar(R.bol4.tr.lo, R.bol4.tr.hi)}), Almancada ${p(R.bol4.de.bir)} yerine ${p(R.bol4.de.iki)} (${ar(R.bol4.de.lo, R.bol4.de.hi)}) yakalanırdı. Yeni çıkan bir model de böyle davranabilir.`,
    ],
    docs: [
      'Gerçek makalelerde',
      `Bu belgeler eğitimde kullanılmadı ve baştan sona okundu (Almancalar düz metin, ötekiler PDF). 2021 ve öncesinde ChatGPT olmadığı için oradaki her işaret yanlış alarmdır. Eşikler seçilirken bu makalelere de bakıldı. Bakılmayan ayrı belgelerde yanlış alarm Türkçede ${p(R.ayar.tr[1])} (${R.ayar.tr[0]} belge), Almancada ${p(R.ayar.de[1])} (${R.ayar.de[0]}), Türkiye’deki dergilerin İngilizce makalelerinde ${p(R.ayar.en_dergi[1])} (${R.ayar.en_dergi[0]}), aracın hiç görmediği bir derlemeden gelen bilgisayar bilimi makalelerinde ${p(R.ayar.en_bilisim[1])} (${R.ayar.en_bilisim[0]}) çıktı. 2024 ve sonrası için kimin nasıl yazdığı bilinmiyor. Ayraç içindeki aralık, belge sayısı sınırlı olduğu için gerçek payın nerede olabileceğini gösterir.`,
      ['Belge kümesi', 'Belge', 'Paragraf', 'İşaretlenen', 'Belgelerin %95’inde en çok'],
    ],
    D: {
      'dergi/tr/old': 'Türkçe dergi makaleleri, 2021 ve öncesi',
      'dergi/en/old': 'Türkiye’deki dergilerde İngilizce makaleler, 2021 ve öncesi',
      'bilisim/en/old': 'Bilgisayar bilimi konferans makaleleri (ACL, ICLR, CoNLL), 2016-2017',
      'oa/de/old': 'Almanca açık erişim makaleleri, 2021 ve öncesi',
      'dergi/tr/new': 'Türkçe dergi makaleleri, 2024 ve sonrası',
      'dergi/en/new': 'Türkiye’deki dergilerde İngilizce makaleler, 2024 ve sonrası',
    },
    dYok: 'hesaplanmadı',
    years: [
      'Yıllara göre',
      'DergiPark özetlerinde işaretlenen pay, ayraç içinde özet sayısı. Bu özetler eğitimde yoktu. ChatGPT Kasım 2022’de çıktı. Artış beklenen yönde, ama kaç özetin gerçekten AI ile yazıldığını göstermez.',
      ['Yıl', L.LN.tr, L.LN.en],
      '2021 ve öncesi',
    ],
    gens: [
      'Tanımadığı AI modellerinde yakalama',
      `Her satırda o AI ailesinin bütün metinleri üç dilde de eğitimden çıkarıldı. Sayılar, aracın hiç tanımadığı bir modelle karşılaşınca ne yapacağını gösterir. En zor durum Claude’un akademik paragrafları: Claude tanınmayınca Türkçe olanların ${p(R.claude.hu)} kadarı “İnsana benziyor” çıktı. Bu sürüm Claude’u tanıyor: Claude Opus 5.6’nın farklı isteklerle yazdığı, eğitimde olmayan ${R.claude.bag[0]} paragraftan ${R.claude.bag[1]} tanesini yakaladı.`,
      ['AI modeli', 'Dil', 'Akademik metin', 'Sohbet yanıtı'],
    ],
    lim: [
      'Bilinen sınırlar',
      [
        `İnsan metinleri ChatGPT’den öncesine, yani en geç Kasım 2022’ye ait. Kaynağın tarih vermediği yerde buna metinlerde geçen yıllara bakılarak karar verildi. Tek istisna, eğitimdeki Türkçe Vikipedi metinleri, onlar Kasım 2023 tarihli. Bugün yazılan insan metnindeki yanlış alarm oranı bilinmiyor. 2021 sonunda gönderilen Türkçe özetlerde ${p(R.sinir.h2[0])}, daha eskilerde ${p(R.sinir.h2[1])} idi.`,
        `Türkçe insan metinlerinin çoğu DergiPark’tan. DergiPark bütünüyle eğitimden çıkarılınca Türkçe yanlış alarm ${p(R.sinir.dpsiz[0])} oldu, insan yazısı Türkçe makalelerin ${p(R.sinir.dpsiz[1])} kadarında yanlış bölüm çıktı. Üslubu dergi makalelerinden uzak metinlerde daha çok yanlış işaret bekle.`,
        `Tezler ayrıca ölçülmedi, 80 paragraftan uzun yalnız ${R.sinir.tez} insan yazısı makale vardı. Makaleler uç uca eklenip 130 paragraflık metinler kurulunca yanlış bölüm ${sira()
          .map((l) => `${L.LN[l]} için ${p(R.sinir.uzun[l])}`)
          .join(', ')} sıklıkta çıktı. Gerçek bir tezde bu oran farklı olabilir.`,
        `Akademik olmayan metinde sonuca güvenme. Yanlış alarm Amerikan üniversite başvuru yazılarında ${p(R.sinir.diger.college)}, Almanca taz gazetesinde ${p(R.sinir.diger.taz)}, Almanca internet sayfalarında ${p(R.sinir.diger.web)}, Türkçe Vikipedi’nin 2020 dolaylarındaki hâlinde ${p(R.sinir.diger.wiki)}, anadili İngilizce olmayanların TOEFL denemelerinde ${p(R.sinir.diger.toefl)} çıktı. Türkçe Vikipedi’nin Kasım 2023 tarihli hâlinde ${p(R.sinir.diger.wiki23)} idi. O maddelerde makine çevirisi ya da AI yazısı olup olmadığı bilinmiyor.`,
        `Yazım tarihi belli olmayan ${R.sinir.faid[0]} İngilizce tez ve makale parçasının ${p(R.sinir.faid[1])} kadarı işaretlendi. Bir bölümü AI ile düzeltilmiş olabilir, bu yüzden tabloya katılmadı.`,
        `İşaret çıkmaması zayıf bir bilgidir. Yeni kaynaktan gelen AI paragraflarının tek başına bakınca ${sira()
          .map((l) => `${L.LN[l]} için ${p(R.sinir.kacan[l])}`)
          .join(', ')} kadarı işaretlenmedi.`,
        `İnsan yazısı AI’ye yalnız düzelttirildiyse sonuç belirsizdir. Bu tür İngilizce metinlerin, derlemeye göre ${p(R.sinir.mixed[0])} ile ${p(R.sinir.mixed[1])} arası “AI’ye benziyor” çıktı. Türkçe ${R.sinir.pol.tr[0]} örneğin ${R.sinir.pol.tr[1]} tanesi, Almanca ${R.sinir.pol.de[0]} örneğin ${R.sinir.pol.de[1]} tanesi işaretlendi.`,
        'Makine çevirisi (DeepL, Google Çeviri) ölçülmedi.',
        'Hazır sinir ağının kendi eğitim metinleri bilinmiyor. Ölçümde kullanılan bazı açık metinleri daha önce görmüş olabilir.',
        'Sonuç hiçbir durumda kanıt değildir. Metnin nasıl yazıldığını sürüm geçmişi, taslaklar ve yazarla görüşme gösterir.',
      ],
    ],
    nasil: [
      'Nasıl çalışıyor?',
      `Çok dilli hazır bir sinir ağı modeli (sloptotal/multilingual-fast-ai-detector, MIT lisansı) paragrafı sayılara çevirir. Bu araç için üç dilde ${n(R.n)} paragrafla eğitilen bir ek katman o sayılardan puanı üretir. İkisi de bu tarayıcıda çalışır, dışarıya hiçbir şey gönderilmez.`,
      `Hazır ağın kendisi de bir AI dedektörüdür. Her dilde rastgele seçilen ${n(R.taban.tr.n)} insan ve ${n(R.taban.tr.n)} AI paragrafında, aynı yanlış alarm oranıyla tek başına Türkçe AI paragraflarının ${p(R.taban.tr.taban)}, Almancaların ${p(R.taban.de.taban)} kadarını buluyor; ek katmanla bu ${p(R.taban.tr.bu)} ve ${p(R.taban.de.bu)} oluyor. İngilizcede ağ tek başına ${p(R.taban.en.taban)}, ek katmanla ${p(R.taban.en.bu)} buluyor. Ağ bu metinlerin bir kısmını kendi eğitiminde görmüş olabilir, ek katman ise kaynaklarını görmemişti.`,
    ],
    surum: 'Model sürümü ',
  }),
  de: (R) => ({
    h: 'Wie zuverlässig ist es?',
    p: [
      'Fehlalarm: von Menschen geschriebene Absätze, die als „Wirkt KI-geschrieben“ erscheinen. Erkannt: KI-geschriebene Absätze, die als „Wirkt KI-geschrieben“ erscheinen.',
      '„Vertrauter Text“ sind Absätze aus den Sammlungen, mit denen trainiert wurde, die selbst aber nicht im Training waren. „Neue Quelle“ zeigt, was passiert, wenn die ganze Sammlung im Training fehlt. Bei Ihrem eigenen Text liegt der Wert im Schnitt vermutlich dazwischen. Bei einer einzelnen Sammlung kann er viel schlechter sein; Beispiele stehen unter „In echten Artikeln“ und „Bekannte Grenzen“.',
    ],
    main: [
      'Fehlerquoten nach Sprache',
      [
        'Sprache',
        'Fehlalarme, vertrauter Text',
        'Fehlalarme, neue Quelle',
        'Erkannt, vertrauter Text',
        'Erkannt, neue Quelle',
        'KI für Mensch gehalten, neue Quelle',
      ],
    ],
    mainS: `Gemessene Absätze: ${sira()
      .map((l) => `${L.LN[l]} ${n(R.main[l].nH)} von Menschen und ${n(R.main[l].nA)} von KI`)
      .join(', ')}. Zählen alle Quellen und Modelle gleich viel, werden bei einer neuen Quelle ${sira()
      .map((l) => `${p(R.main[l].esit)} (${L.LN[l]})`)
      .join(
        ', ',
      )} erkannt. Texte von GPT-3.5 und anderen Modellen dieser Zeit waren im Training, zählen hier aber nicht mit.`,
    yeniS: `Am schwierigsten ist Türkisch von einem neueren Gemini. Ohne diese Sammlung trainiert, findet die aktuelle Version ${p(R.gemini)} der Absätze.`,
    yeni: [
      'ChatGPT- und Gemini-Texte, die es nie gesehen hatte',
      'Bevor diese Texte ins Training kamen, wurde die vorherige Version damit getestet. Sie kannte keinen davon. Deshalb zeigt diese Tabelle am ehrlichsten, was bei ChatGPT und Gemini zu erwarten ist. Nur das Archiv mit den Antworten für echte Nutzer war ihr nicht neu: Aus anderen Gesprächen darin hatte sie gelernt.',
      ['Text', 'Absätze', 'Erkannt'],
    ],
    Y: {
      'tr/dpsoru': 'Türkisch, Antworten von Gemini 1.5 zu Zeitschriftenartikeln',
      'tr/uunan': 'Türkische akademische Texte offener Modelle von OpenAI und Google',
      'tr/wild48': 'Türkisch, von ChatGPT für echte Nutzer geschrieben',
      'tr/kultur': 'Türkische Lexikontexte eines neueren Gemini',
      'de/drx': 'Deutsch zu akademischen Themen, GPT-4o und Gemini 2.5',
      'de/wild48': 'Deutsch, von ChatGPT für echte Nutzer geschrieben',
      'de/idea': 'Deutsche Webartikel von Gemini 3.7',
    },
    kiyas: [
      'Im Vergleich mit GPTZero und ZeroGPT, mit denselben Texten',
      'In einer begutachteten Studie (A. R. Pratama, PeerJ Computer Science, 2025) bekamen GPTZero und ZeroGPT 72 englische Abstracts und deren Gegenstücke von ChatGPT und Gemini. Dieselben Texte wurden hier mit einer Kopie bewertet, die ohne sie trainiert wurde. Bei allen drei Werkzeugen zählt ein Text auch dann als markiert, wenn nur ein Teil davon markiert ist.',
      ['Werkzeug', 'Erkannte KI-Abstracts', 'Fälschlich markierte menschliche Abstracts'],
      'Dieses Werkzeug',
    ],
    kiyasS: `Der Vergleich umfasst nur englische Abstracts. Gemessen wurden die damaligen Versionen der beiden Seiten, neuere stehen in der nächsten Tabelle. Ob das zugrunde liegende neuronale Netz diese Texte schon kannte, ist unbekannt. Die Studie enthält auch ${R.kiyas.bu.duzelti[1]} menschliche Abstracts, die nur mit KI überarbeitet wurden: Dieses Werkzeug markiert ${R.kiyas.bu.duzelti[0]} davon mindestens teilweise. Ein unabhängiger Test dieser Seiten mit türkischen oder deutschen akademischen Texten wurde nicht gefunden.`,
    yeniler: [
      'Die neuesten Modelle, im Vergleich mit GPTZero, Pangram und ZeroGPT',
      'WasItAIGenerated, selbst Anbieter eines Detektors, hat im September 2026 einen Vergleich veröffentlicht. Er enthält Texte der neuesten Modelle, etwa GPT-6, Claude Opus 5.5 und Gemini 3.8, und die Urteile anderer Werkzeuge. Die Tabelle zählt die Texte, die alle vier Werkzeuge bewertet haben. Keiner davon wurde zum Training dieses Werkzeugs verwendet. „Markiert“ heißt, dass das Werkzeug den Text als KI einstuft; bei diesem Werkzeug, dass mindestens die Hälfte markiert ist. „Teilweise“ zählt auch Urteile wie „gemischt“ mit.',
      [
        'Werkzeug',
        'KI-Texte markiert',
        'Mindestens teilweise markiert',
        'Menschliche Texte markiert',
        'Mindestens teilweise markiert',
      ],
    ],
    yenilerS: `Es sind ${R.son?.n[0]} KI-Texte und ${R.son?.n[1]} menschliche Texte, fast alle auf Englisch. Zählen auch Teilmarkierungen, findet dieses Werkzeug etwa so viele KI-Texte wie GPTZero und Pangram. Der Unterschied liegt bei den menschlichen Texten: Die beiden markieren keinen, dieses Werkzeug markiert ${Math.round(R.son?.bu[3] * R.son?.n[1])} mindestens teilweise, meist technische Dokumentation. Auch die Forschungsgruppe Epoch AI fand im Juli 2026 unter 495 menschlichen Texten keinen, den eines der beiden markiert hätte. Von ${R.son?.hz[1]} KI-Texten, die ein Umschreibdienst verändert hatte, markierte dieses Werkzeug ${p(R.son?.hz[0])}, von ${R.son?.pa[1]} nur umformulierten ${R.son?.pa[0]}.`,
    oran: [
      'Wie nah liegt der Wert an der Wahrheit?',
      'Der große Prozentwert ist der Anteil der geprüften Wörter, die markiert sind. Die Tabelle zeigt, was das Werkzeug im Schnitt anzeigt, wenn der wahre Anteil bekannt ist. In Klammern steht der Bereich, in dem acht von zehn Texten liegen. Die ersten beiden Zeilen sind echte, vollständig von Menschen geschriebene Artikel. Die übrigen sind eine Simulation: KI-Absätze aus Quellen, die das Werkzeug nie gesehen hat, wurden zusammen an eine Stelle menschlicher Artikel gesetzt.',
      ['Wie viel des Textes ist von KI?', ...sira().map((l) => L.LN[l])],
      [
        'Nichts, Artikel aus vertrauter Sammlung',
        'Nichts, aus einer dem Werkzeug neuen Sammlung',
        'Ein Viertel',
        'Die Hälfte',
        'Drei Viertel',
        'Alles',
      ],
    ],
    oranS: `Sind KI-Sätze zu zweit oder zu dritt über die Absätze verstreut, liegt der Wert deutlich unter dem wahren Anteil: ${sira()
      .map((l) => `im Schnitt ${p(R.serpis[l][1])} statt ${p(R.serpis[l][0])} (${L.LN[l]})`)
      .join(', ')}.`,
    mansetS: `Die Überschrift „… wurde offenbar KI verwendet“ erscheint nur oberhalb einer Grenze, die wenige menschliche Texte erreichen. Von ${R.manset.n} menschlichen Artikeln bekämen sie ${R.manset.tan}, und ${R.manset.yeni}, wenn das Werkzeug deren Sammlungen nie gesehen hätte. Bei Texten mit weniger als fünf Absätzen muss dafür mehr als die Hälfte des Textes markiert sein. Unterhalb der Grenze sagt die Seite, dass ein Teil des Textes KI-geschrieben wirkt.`,
    cumle: [
      'Satzmarkierung',
      'Auch wenn ein Absatz als Ganzes nicht reicht, können mindestens zwei aufeinanderfolgende Sätze darin klar KI-geschrieben wirken. Dann werden nur diese Sätze markiert, und der Absatz heißt „Wirkt teilweise KI-geschrieben“. In einem markierten Absatz bleiben Sätze außen vor, die klar menschlich wirken.',
      [
        'Sprache',
        'Falsche Markierungen',
        'Wenn die Sammlung unbekannt wäre',
        '2 KI-Sätze darin',
        '3 Sätze',
        '4 Sätze',
        'Ganz KI',
      ],
    ],
    cumleS: `Die ersten beiden Spalten zeigen, wie viele Absätze in Artikeln aus der Zeit vor ChatGPT fälschlich teilweise markiert wurden; bei der zweiten fehlte die Sammlung dieser Artikel im Training. In den übrigen Spalten wurden aufeinanderfolgende KI-Sätze in einen menschlichen Absatz gesetzt, und das Werkzeug kannte keine der beiden Quellen. Links vom Pfeil: nur mit Blick auf Absätze gefunden. Rechts: auch mit Blick auf Sätze. In diesen Absätzen stammten etwa ${p(R.isabet)} der markierten Wörter wirklich von KI, ein menschlicher Satz am Rand kann also mitmarkiert werden. Ein einzelner KI-Satz lässt sich nicht zuverlässig finden.`,
    bolum: [
      'Abschnittsmarkierung',
      `KI-Text kommt oft am Stück. Deshalb betrachtet das Werkzeug auch drei oder mehr aufeinanderfolgende Absätze gemeinsam und markiert einen Abschnitt, wenn er einen Wert erreicht, der in menschlichen Dokumenten selten ist. Die Grenze wurde mit ${n(R.ayarN)} menschlichen Dokumenten gesetzt, die nicht zu den Artikeln unten gehören. Die dritte Spalte zeigt, was passiert, wenn die Sammlung dieser Artikel nie im Training gewesen wäre: Bei ungewohntem Stil kommen falsche Abschnitte häufiger vor.`,
      [
        'Von Menschen geschriebene Artikel',
        'Mit falschem Abschnitt',
        'Wenn die Sammlung unbekannt wäre',
        'KI-Abschnitt mit 3 Absätzen',
        '5 Absätze',
        '8 Absätze',
      ],
    ],
    bolumS: [
      `Die letzten drei Spalten sind eine Simulation. Werte von Absätzen, die ein einzelnes KI-Modell einzeln geschrieben hat, wurden hintereinander zwischen die Werte menschlicher Artikel gesetzt, und jedes Modell zählt gleich viel. Links vom Pfeil: einzeln erkannte Absätze. Rechts: zusammen mit der Abschnittsmarkierung. Am Rand eines Abschnitts können ein oder zwei menschliche Absätze hineingeraten, und von den menschlichen Absätzen zwischen zwei KI-Abschnitten können etwa ${p(R.ara)} mit eingeschlossen werden. Bei einzeln verstreuten KI-Absätzen ist die Abschnittsmarkierung nicht zuverlässig.`,
      `Getestet wurde auch mit ${R.bol4.tr.n} türkischen und ${R.bol4.de.n} deutschen Abschnitten, die Claude in einem Zug geschrieben hat. Diese Version kennt Claude und hat fast alle erkannt: Einzeln betrachtet wurden ${p(R.bol4.tr.son)} der türkischen und ${p(R.bol4.de.son)} der deutschen Absätze markiert. Hätte das Werkzeug Claude nie gesehen, würde die Abschnittsmarkierung den Anteil von ${p(R.bol4.tr.bir)} auf ${p(R.bol4.tr.iki)} (${ar(R.bol4.tr.lo, R.bol4.tr.hi)}) im Türkischen und von ${p(R.bol4.de.bir)} auf ${p(R.bol4.de.iki)} (${ar(R.bol4.de.lo, R.bol4.de.hi)}) im Deutschen heben. Ein ganz neues Modell kann sich so verhalten.`,
    ],
    docs: [
      'In echten Artikeln',
      `Diese Dokumente waren nicht im Training und wurden von Anfang bis Ende gelesen (deutsche als reiner Text, die übrigen als PDF). 2021 und früher gab es kein ChatGPT, deshalb ist dort jede Markierung ein Fehlalarm. Bei der Wahl der Schwellen wurden diese Artikel berücksichtigt. In getrennten Dokumenten, die nicht berücksichtigt wurden, lag die Fehlalarmquote bei ${p(R.ayar.tr[1])} im Türkischen (${R.ayar.tr[0]} Dokumente), ${p(R.ayar.de[1])} im Deutschen (${R.ayar.de[0]}), ${p(R.ayar.en_dergi[1])} bei englischen Artikeln in Zeitschriften aus der Türkei (${R.ayar.en_dergi[0]}) und ${p(R.ayar.en_bilisim[1])} bei Informatik-Artikeln aus einer Sammlung, die das Werkzeug nie gesehen hat (${R.ayar.en_bilisim[0]}). Ab 2024 weiß niemand, wer was geschrieben hat. Der Bereich in Klammern zeigt, wo der wahre Anteil liegen kann, denn die Zahl der Dokumente ist begrenzt.`,
      ['Dokumente', 'Anzahl', 'Absätze', 'Markiert', `Höchstens, bei 95\u00a0% der Dokumente`],
    ],
    D: {
      'dergi/tr/old': 'Türkische Zeitschriftenartikel, 2021 und früher',
      'dergi/en/old': 'Englische Artikel in Zeitschriften aus der Türkei, 2021 und früher',
      'bilisim/en/old': 'Informatik-Konferenzbeiträge (ACL, ICLR, CoNLL), 2016–2017',
      'oa/de/old': 'Deutsche Open-Access-Artikel, 2021 und früher',
      'dergi/tr/new': 'Türkische Zeitschriftenartikel, ab 2024',
      'dergi/en/new': 'Englische Artikel in Zeitschriften aus der Türkei, ab 2024',
    },
    dYok: 'nicht berechnet',
    years: [
      'Nach Jahr',
      'Anteil der markierten Abstracts auf DergiPark, der nationalen Zeitschriftenplattform der Türkei, in Klammern die Zahl der Abstracts. Diese Abstracts waren nicht im Training. ChatGPT erschien im November 2022. Der Anstieg geht in die erwartete Richtung, zeigt aber nicht, wie viele Abstracts wirklich mit KI geschrieben wurden.',
      ['Jahr', L.LN.tr, L.LN.en],
      '2021 und früher',
    ],
    gens: [
      'KI-Modelle, die es nicht kennt',
      `Für jede Zeile fehlten alle Texte dieser KI-Familie in allen drei Sprachen im Training. Die Zahlen zeigen, was das Werkzeug tut, wenn es auf ein unbekanntes Modell trifft. Am schwierigsten sind akademische Absätze von Claude: Ist Claude unbekannt, wirken etwa ${p(R.claude.hu)} seiner türkischen Absätze menschlich. Diese Version kennt Claude: Von ${R.claude.bag[0]} Absätzen, die Claude Opus 5.6 zu anderen Aufträgen geschrieben hat und die nicht im Training waren, hat sie ${R.claude.bag[1]} erkannt.`,
      ['KI-Modell', 'Sprache', 'Akademischer Text', 'Chat-Antworten'],
    ],
    lim: [
      'Bekannte Grenzen',
      [
        `Die menschlichen Texte stammen aus der Zeit vor ChatGPT, also bis November 2022. Wo eine Quelle kein Datum nennt, wurde das anhand der Jahreszahlen in den Texten beurteilt. Eine Ausnahme gibt es: Die Texte der türkischen Wikipedia im Training sind vom November 2023. Wie hoch die Fehlalarmquote bei heute geschriebenen Texten ist, ist unbekannt. Bei türkischen Abstracts von Ende 2021 lag sie bei ${p(R.sinir.h2[0])}, bei älteren bei ${p(R.sinir.h2[1])}.`,
        `Die meisten türkischen Texte stammen von DergiPark. Fehlt DergiPark ganz im Training, steigen die türkischen Fehlalarme auf ${p(R.sinir.dpsiz[0])}, und ${p(R.sinir.dpsiz[1])} der menschlichen türkischen Artikel bekommen einen falschen Abschnitt. Rechnen Sie bei Texten, deren Stil weit von Zeitschriftenartikeln entfernt ist, mit mehr falschen Markierungen.`,
        `Abschlussarbeiten wurden nicht gesondert gemessen; nur ${R.sinir.tez} menschliche Artikel hatten mehr als 80 Absätze. Wurden Artikel zu Texten mit 130 Absätzen verbunden, trat ein falscher Abschnitt bei ${sira()
          .map((l) => `${p(R.sinir.uzun[l])} (${L.LN[l]})`)
          .join(', ')} davon auf. Bei einer echten Abschlussarbeit kann das anders sein.`,
        `Bei nicht akademischem Text ist auf das Ergebnis kein Verlass. Fehlalarme: ${p(R.sinir.diger.college)} bei amerikanischen Bewerbungsaufsätzen fürs College, ${p(R.sinir.diger.taz)} bei der taz, ${p(R.sinir.diger.web)} bei deutschen Webseiten, ${p(R.sinir.diger.wiki)} bei der türkischen Wikipedia im Stand von etwa 2020 und ${p(R.sinir.diger.toefl)} bei TOEFL-Aufsätzen von Nichtmuttersprachlern. Bei der türkischen Wikipedia vom November 2023 waren es ${p(R.sinir.diger.wiki23)}. Ob in diesen Artikeln maschinell übersetzter oder KI-geschriebener Text steckt, ist nicht bekannt.`,
        `Von ${R.sinir.faid[0]} Auszügen aus englischen Abschlussarbeiten und Artikeln ohne bekanntes Datum wurden etwa ${p(R.sinir.faid[1])} markiert. Einige davon wurden vielleicht mit KI überarbeitet, deshalb fehlen sie in der Tabelle.`,
        `Eine fehlende Markierung sagt wenig aus. Von KI-Absätzen aus einer neuen Quelle wurden, einzeln betrachtet, ${sira()
          .map((l) => `${p(R.sinir.kacan[l])} (${L.LN[l]})`)
          .join(', ')} nicht markiert.`,
        `Wurde ein menschlicher Text nur mit KI überarbeitet, ist das Ergebnis unsicher. Je nach Sammlung erschienen zwischen ${p(R.sinir.mixed[0])} und ${p(R.sinir.mixed[1])} solcher englischen Texte als „Wirkt KI-geschrieben“, ebenso ${R.sinir.pol.tr[1]} von ${R.sinir.pol.tr[0]} türkischen und ${R.sinir.pol.de[1]} von ${R.sinir.pol.de[0]} deutschen Proben.`,
        'Maschinelle Übersetzung (DeepL, Google Übersetzer) wurde nicht gemessen.',
        'Womit das zugrunde liegende neuronale Netz trainiert wurde, ist unbekannt. Es kann einige der öffentlichen Testtexte schon gesehen haben.',
        'Das Ergebnis ist nie ein Beweis. Wie ein Text entstanden ist, zeigen Versionsverlauf, Entwürfe und ein Gespräch mit der Autorin oder dem Autor.',
      ],
    ],
    nasil: [
      'Wie funktioniert es?',
      `Ein fertiges mehrsprachiges neuronales Netz (sloptotal/multilingual-fast-ai-detector, MIT-Lizenz) wandelt einen Absatz in Zahlen um. Eine zusätzliche Schicht, für dieses Werkzeug mit ${n(R.n)} Absätzen in drei Sprachen trainiert, macht daraus einen Wert. Beides läuft in diesem Browser, nichts wird irgendwohin gesendet.`,
      `Das fertige Netz ist selbst ein KI-Detektor. Bei einer Zufallsauswahl von ${n(R.taban.tr.n)} menschlichen und ${n(R.taban.tr.n)} KI-Absätzen je Sprache und gleicher Fehlalarmquote findet es allein ${p(R.taban.tr.taban)} der türkischen und ${p(R.taban.de.taban)} der deutschen KI-Absätze, mit der zusätzlichen Schicht sind es ${p(R.taban.tr.bu)} und ${p(R.taban.de.bu)}. Im Englischen findet das Netz allein ${p(R.taban.en.taban)}, mit der Schicht ${p(R.taban.en.bu)}. Einige dieser Texte kann es aus dem eigenen Training kennen, die Schicht hatte ihre Quellen dagegen nie gesehen.`,
    ],
    surum: 'Modellversion ',
  }),
};

// The page as a list of blocks: h2/h3 heading, p paragraphs, tablo [name, header, rows], son closing paragraphs, liste bullet points, soft small print
export function olcum(R, surum) {
  const t = T[dil](R),
    B = (b, x = {}) => ({ h3: b[0], p: [b[1]], ...x }),
    MD = { GPT: 'GPT', 'Gemini ve Gemma': 'Gemini, Gemma' };
  const q = ['0', '0d', '0.25', '0.5', '0.75', '1.0'],
    aralik = (v, k) => `${p(v[0])} (${ar(k.startsWith('0d') || k === '0' ? 0 : v[1], v[3])})`;
  return [
    {
      h2: t.h,
      p: t.p,
      tablo: [
        t.main[0],
        t.main[1],
        sira().map((l) => {
          const m = R.main[l];
          return [L.LN[l], p(m.fk), p(m.fy), p(m.yk), p(m.yy), p(m.miss)];
        }),
      ],
      soft: t.mainS,
    },
    R.yeni && {
      h3: t.yeni[0],
      p: [t.yeni[1]],
      tablo: [
        t.yeni[0],
        t.yeni[2],
        [...R.yeni]
          .sort((a, b) => sira().indexOf(a.k.slice(0, 2)) - sira().indexOf(b.k.slice(0, 2)))
          .map((x) => [t.Y[x.k], n(x.n), p(x.y)]),
      ],
      son: [t.yeniS],
    },
    B(t.kiyas, {
      tablo: [
        t.kiyas[0],
        t.kiyas[2],
        [
          ['bu', t.kiyas[3]],
          ['GPTZero', 'GPTZero'],
          ['ZeroGPT', 'ZeroGPT'],
        ].map(([k, ad]) => [
          ad,
          ...['ai', 'insan'].map((x) => {
            const [a, b] = R.kiyas[k][x];
            return `${p(a / b)} (${kes(a, b)})`;
          }),
        ]),
      ],
      son: [t.kiyasS],
    }),
    R.son &&
      B(t.yeniler, {
        tablo: [
          t.yeniler[0],
          t.yeniler[2],
          [
            ['bu', t.kiyas[3]],
            ['gptzero', 'GPTZero'],
            ['pangram', 'Pangram'],
            ['zerogpt', 'ZeroGPT'],
          ].map(([k, ad]) => [ad, ...R.son[k].map(p)]),
        ],
        son: [t.yenilerS],
      }),
    B(t.oran, {
      tablo: [t.oran[0], t.oran[2], q.map((k, i) => [t.oran[3][i], ...sira().map((l) => aralik(R.oran[l][k], k))])],
      son: [t.oranS, t.mansetS],
    }),
    B(t.cumle, {
      tablo: [
        t.cumle[0],
        t.cumle[2],
        sira().map((l) => {
          const c = R.cumle[l];
          return [L.LN[l], p(c.y), p(c.yd), ok(c.k2), ok(c.k3), ok(c.k4), ok(c.tam)];
        }),
      ],
      son: [t.cumleS],
    }),
    B(t.bolum, {
      tablo: [
        t.bolum[0],
        t.bolum[2],
        R.bolum.map((b) => [
          t.D[b.k],
          `${kes(b.y, b.n)}, ${p(b.y / b.n)} (${ar(b.lo, b.hi)})`,
          `${kes(b.dy, b.dn)}, ${p(b.dy / b.dn)}`,
          ...[3, 5, 8].map((i) => ok(R.bolumYak[b.l][i])),
        ]),
      ],
      son: t.bolumS,
    }),
    B(t.docs, {
      tablo: [
        t.docs[0],
        t.docs[2],
        R.docs.map((d) => [
          t.D[d.k],
          n(d.docs),
          n(d.units),
          `${p(d.ai)} (${ar(d.lo, d.hi)})`,
          d.k.endsWith('old') ? p(d.p95) : t.dYok,
        ]),
      ],
    }),
    B(t.years, {
      tablo: [t.years[0], t.years[2], R.years.map((y) => [y.y === '2021' ? t.years[3] : y.y, oc(y.tr), oc(y.en)])],
    }),
    B(t.gens, {
      tablo: [
        t.gens[0],
        t.gens[2],
        [...R.gens]
          .sort((a, b) => sira().indexOf(a.l) - sira().indexOf(b.l))
          .map((g) => [MD[g.a] || g.a, L.LN[g.l], oc(g.ak), oc(g.so)]),
      ],
    }),
    { h3: t.lim[0], liste: t.lim[1] },
    { h3: t.nasil[0], p: t.nasil.slice(1), soft: t.surum + surum },
  ].filter(Boolean);
}
