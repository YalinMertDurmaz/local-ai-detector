"""Tasks for testing the section marks realistically: passages of seven paragraphs written in one go (for measuring only, never used in training)."""

import json, random

random.seed(404)
TR = [
    "Mikro şebekelerde batarya enerji depolama sistemlerinin ekonomik boyutlandırılması",
    "Meme ultrason görüntülerinde benek gürültüsünün derin öğrenmeyle azaltılması",
    "Ortaokul öğrencilerinde matematik kaygısı ile akademik başarı ilişkisi",
    "Kırsal turizmin yerel kadın istihdamına etkisi: Bir ilçe örneği",
    "Hastanelerde hemşirelerin iş yükü algısı ve işten ayrılma niyeti",
    "Zeytin karasuyunun membran biyoreaktörle arıtımı",
    "Osmanlı son dönem taşra basınında eğitim tartışmaları",
    "Fırçasız doğru akım motorlarında algılayıcısız hız denetimi",
    "Küçük işletmelerde bulut muhasebe kullanımını belirleyen etmenler",
    "Depremden sonra geçici barınma alanlarının yer seçimi",
    "Türkçe tıbbi raporlardan varlık ismi tanıma",
    "Yaşlı bireylerde evde egzersiz programına uyum",
    "Yerel yönetimlerde katılımcı bütçe uygulamaları",
    "Geri dönüştürülmüş agregalı betonun donma-çözülme dayanımı",
    "Uzaktan çalışmanın örgütsel bağlılığa etkisi",
]
DE = [
    "Fachkräftesicherung in kleinen Handwerksbetrieben",
    "Zustandsüberwachung von Wälzlagern mit Schwingungsdaten und maschinellem Lernen",
    "Digitale Unterrichtsmaterialien in der beruflichen Bildung",
    "Psychische Gefährdungsbeurteilung in mittelständischen Unternehmen",
    "Bürgerbeteiligung bei Windkraftprojekten im ländlichen Raum",
    "Schlafqualität von Pflegekräften im Schichtdienst",
    "Netzdienliches Laden von Elektrofahrzeugen in Wohnquartieren",
    "Darstellung von Migration in deutschen Schulbüchern nach 1990",
    "Mikroplastik im Ablauf kommunaler Kläranlagen",
    "Automatische Erkennung von Fachbegriffen in Rechtstexten",
    "Homeoffice und Führungsverhalten in der öffentlichen Verwaltung",
    "Holz-Beton-Verbunddecken im mehrgeschossigen Wohnungsbau",
]
ST = ["Giriş", "Literatür taraması", "Yöntem", "Bulgular ve tartışma", "Sonuç ve öneriler"]
SD = ["Einleitung", "Forschungsstand", "Methodik", "Ergebnisse und Diskussion", "Fazit und Ausblick"]
QT = [
    "Yüksek lisans tezimin {s} bölümünü yaz. 7 paragraf olsun.",
    "Bu konudaki makalem için {s} bölümünü yazar mısın? 7 paragraf, gerekli yerlere (Yazar, yıl) biçiminde atıf koy.",
    "{s} bölümünü akademik bir dille, 7 paragraf hâlinde hazırla. Elimde yalnız başlık var, makul ayrıntılar kullan.",
]
QD = [
    "Schreib das Kapitel {s} meiner Masterarbeit zu diesem Thema. Es sollen 7 Absätze sein.",
    "Kannst du für meinen Artikel den Abschnitt {s} schreiben? 7 Absätze, mit Verweisen im Format (Autor, Jahr).",
    "Formuliere {s} in wissenschaftlicher Sprache, 7 Absätze. Ich habe nur den Titel, nutze plausible Einzelheiten.",
]
a = 0
b = 0
for w in ("haiku", "sonnet", "opus"):
    o = []
    for i in range(5):
        o.append(dict(id=f"b4-{w}-tr-{i}", lang="tr", topic=TR[a], request=QT[a % 3].format(s=ST[(a + a // 5) % 5])))
        a += 1
    for i in range(4):
        o.append(dict(id=f"b4-{w}-de-{i}", lang="de", topic=DE[b], request=QD[b % 3].format(s=SD[(b + b // 4) % 5])))
        b += 1
    json.dump(o, open(f"data/gen/b4-{w}.tasks.json", "w"), ensure_ascii=False, indent=1)
    print(w, len(o), [x["request"][:60] for x in o][:3])
