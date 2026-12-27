"""Writing tasks for Claude: topics from real articles, requests as a researcher or student would phrase them -> data/gen/*.tasks.json"""

import json, csv, random, os

random.seed(11)
R = "raw/repos/"
T = [
    l
    for l in csv.reader(open(R + "humakilicunlu_DergiParkEn/TRAll.txt", encoding="utf-8"), delimiter="\t")
    if len(l) >= 4
]
random.shuffle(T)
sec = {
    "tr": ["Giriş", "İlgili çalışmalar", "Yöntem", "Bulgular", "Tartışma", "Sonuç", "Özet", "Kuramsal çerçeve"],
    "de": [
        "Einleitung",
        "Stand der Forschung",
        "Methodik",
        "Ergebnisse",
        "Diskussion",
        "Fazit",
        "Zusammenfassung",
        "Theoretischer Rahmen",
    ],
    "en": ["Introduction", "Related work", "Methods", "Results", "Discussion", "Conclusion", "Abstract", "Background"],
}
sty = {
    "tr": [
        "Makalemin {s} bölümü için bir paragraf yaz.",
        "Yüksek lisans tezimin {s} bölümüne akademik dille bir paragraf ekle.",
        "{s} için akıcı ve doğal, bir araştırmacının yazacağı gibi bir paragraf yaz.",
        "Ödevimin {s} kısmını yaz, çok süslü olmasın.",
    ],
    "de": [
        "Schreib einen Absatz für den Abschnitt {s} meines Artikels.",
        "Schreib für meine Masterarbeit einen wissenschaftlichen Absatz zum Teil {s}.",
        "Formuliere einen natürlich klingenden Absatz ({s}), wie ihn eine Forscherin schreiben würde.",
        "Schreib den Teil {s} meiner Hausarbeit, bitte nicht zu geschwollen.",
    ],
    "en": [
        "Write a paragraph for the {s} section of my paper.",
        "Write a paragraph in academic style for the {s} chapter of my MSc thesis.",
        "Write a natural-sounding {s} paragraph, the way a researcher would.",
        "Write the {s} part of my assignment, nothing too fancy.",
    ],
}
extra_de = [
    "Energiespeicher in Verteilnetzen",
    "Arbeitsschutz und psychische Belastung",
    "Inklusion an Grundschulen",
    "Kreislaufwirtschaft im Bauwesen",
    "Datenschutz im Gesundheitswesen",
    "Wahlbeteiligung junger Menschen",
    "Additive Fertigung von Titanlegierungen",
    "Bildverarbeitung in der Mammographie",
    "Pflegekräftemangel in Krankenhäusern",
    "Mittelalterliche Stadtrechte",
    "Ultraschallbasierte Prozessüberwachung",
    "Lieferkettengesetz und Mittelstand",
    "Spracherwerb bei mehrsprachigen Kindern",
    "Regelung von Asynchronmaschinen",
    "Moorrenaturierung und Treibhausgasbilanz",
    "Betriebliches Eingliederungsmanagement",
    "Kryptographie für eingebettete Systeme",
    "Tourismus in den Alpen",
    "Diabetes Typ 2 und Bewegungstherapie",
    "Lesekompetenz und digitale Medien",
    "Rechtliche Haftung autonomer Fahrzeuge",
    "Fachkräftezuwanderung",
    "Korrosion von Stahlbeton",
    "Erinnerungskultur nach 1945",
    "Vergütungssysteme im öffentlichen Dienst",
    "Neuronale Netze zur Lastprognose",
    "Antibiotikaresistenz in der Tierhaltung",
    "Agile Methoden in Behörden",
    "Hydrologische Modellierung kleiner Einzugsgebiete",
    "Theaterpädagogik",
    "Photovoltaik-Wechselrichter",
    "Steuerliche Förderung von Forschung",
    "Schlafqualität bei Schichtarbeit",
    "Photonische Kristalle",
    "Migrationsliteratur der Gegenwart",
]
extra_en = [
    "speckle noise in ultrasound images",
    "domain shift in medical segmentation",
    "grid-connected inverters",
    "wage inequality after minimum wage reform",
    "soil microbiome under drought",
    "teacher feedback in secondary schools",
    "antenna design for wearable devices",
    "post-stroke rehabilitation adherence",
    "graph neural networks for traffic",
    "trust in local government",
    "fatigue of welded joints",
    "reading comprehension in second language learners",
    "virtual staining in histopathology",
    "groundwater nitrate contamination",
    "lightweight cryptography",
    "sleep and memory consolidation",
    "supply chain resilience",
    "electric motor fault diagnosis",
    "urban heat islands",
    "vaccine hesitancy",
]
os.makedirs("data/gen", exist_ok=True)
ti = 0


def mk(name, lang, n):
    global ti
    o = []
    for i in range(n):
        if lang == "tr":
            topic = T[ti][1]
            tid = "dp" + T[ti][0]
            ti += 1
        else:
            L = extra_de if lang == "de" else extra_en
            topic = L[(i * 7 + hash(name) % 5) % len(L)]
            tid = lang + str(L.index(topic))
        s = random.choice(sec[lang])
        o.append(
            dict(
                id=f"{name}-{i}",
                lang=lang,
                topic_id=tid,
                topic=topic,
                section=s,
                request=random.choice(sty[lang]).format(s=s),
                words=random.choice([80, 100, 130, 160, 190]),
            )
        )
    json.dump(o, open(f"data/gen/{name}.tasks.json", "w"), ensure_ascii=False, indent=0)


os.environ["PYTHONHASHSEED"] = "0"
mk("tr-sonnet", "tr", 80)
mk("tr-haiku", "tr", 80)
mk("tr-opus", "tr", 40)
mk("de-sonnet", "de", 65)
mk("de-haiku", "de", 65)
mk("de-opus", "de", 35)
mk("en-sonnet", "en", 40)
