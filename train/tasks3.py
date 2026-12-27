"""More writing tasks for Claude: topics from the titles of real articles, requests as a researcher would phrase them."""

import pyarrow.parquet as pq, random, json, re

random.seed(303)
R = []
for f in ("dergi_dev", "dergi_test"):
    R += pq.read_table(
        f"raw/hf/m/ds/{f}.parquet", columns=["id", "year", "title_tr", "title_en", "areas_tr"]
    ).to_pylist()
M = re.compile("mühendis|bilgisayar|elektr|yazılım|enerji|malzeme|radyoloji|istatistik|fizik|klinik", re.I)
ok = lambda t: t and 6 <= len(t.split()) <= 20 and not t.isupper()
A = [r for r in R if ok(r["title_tr"]) and ok(r["title_en"]) and M.search(" ".join(r["areas_tr"] or []))]
B = [
    r for r in R if ok(r["title_tr"]) and ok(r["title_en"]) and r["areas_tr"] and not M.search(" ".join(r["areas_tr"]))
]
random.shuffle(A)
random.shuffle(B)
T = [x for p in zip(A, B) for x in p]
S = {
    "tr": [
        "Giriş",
        "Literatür taraması",
        "Problem tanımı",
        "Yöntem",
        "Deneysel kurulum",
        "Veri seti",
        "Bulgular",
        "Tartışma",
        "Sınırlılıklar",
        "Sonuç",
        "Öneriler",
        "Özet",
    ],
    "de": [
        "Einleitung",
        "Forschungsstand",
        "Problemstellung",
        "Methodik",
        "Versuchsaufbau",
        "Datengrundlage",
        "Ergebnisse",
        "Diskussion",
        "Grenzen der Arbeit",
        "Fazit",
        "Ausblick",
        "Zusammenfassung",
    ],
    "en": [
        "Introduction",
        "Literature review",
        "Problem statement",
        "Methods",
        "Experimental setup",
        "Dataset",
        "Results",
        "Discussion",
        "Limitations",
        "Conclusion",
        "Future work",
        "Abstract",
    ],
}
Q = {
    "tr": [
        "Bu konudaki makalemin {s} bölümüne bir paragraf yaz.",
        "Yüksek lisans tezimde {s} başlığı altına girecek bir paragraf hazırla, gerekli yerlere (Yazar, yıl) biçiminde atıf koy.",
        "Hocama vereceğim rapor için {s} kısmını yaz.",
        "{s} bölümü için elimde yalnız başlık var, sen makul ayrıntılarla bir paragraf oluştur.",
        "Konferans bildirim için kısa ve net bir {s} paragrafı yaz.",
        "{s} kısmını doktora düzeyinde, teknik bir dille yaz.",
    ],
    "de": [
        "Schreib einen Absatz für den Abschnitt {s} meines Artikels zu diesem Thema.",
        "Bereite für meine Masterarbeit einen Absatz unter der Überschrift {s} vor, mit Verweisen im Format (Autor, Jahr).",
        "Schreib den Teil {s} für den Bericht an meinen Betreuer.",
        "Für {s} habe ich nur den Titel, erstelle einen Absatz mit plausiblen Einzelheiten.",
        "Schreib einen kurzen, klaren Absatz {s} für meinen Konferenzbeitrag.",
        "Formuliere {s} auf Promotionsniveau in technischer Sprache.",
    ],
    "en": [
        "Write a paragraph for the {s} section of my paper on this topic.",
        "Prepare a paragraph under the heading {s} for my MSc thesis, with citations in (Author, year) format.",
        "Write the {s} part of the report for my supervisor.",
        "I only have the title for {s}; draft a paragraph with plausible details.",
        "Write a short, clear {s} paragraph for my conference paper.",
        "Write the {s} paragraph at PhD level, in technical language.",
    ],
}
k = 0


def mk(name, parts):
    global k
    o = []
    for lang, n in parts:
        for i in range(n):
            r = T[k]
            k += 1
            s = random.choice(S[lang])
            o.append(
                dict(
                    id=f"{name}-{lang}-{i}",
                    lang=lang,
                    topic=r["title_tr"] if lang == "tr" else r["title_en"],
                    section=s,
                    request=random.choice(Q[lang]).format(s=s),
                    words=random.choice([75, 95, 120, 150, 185]),
                    group="t3" + str(r["id"]),
                )
            )
    json.dump(o, open(f"data/gen/{name}.tasks.json", "w"), ensure_ascii=False, indent=0)
    print(name, len(o))


mk("g3-opus-a", [("tr", 70)])
mk("g3-sonnet-a", [("tr", 85)])
mk("g3-haiku-a", [("tr", 50), ("en", 30)])
mk("g3-opus-b", [("de", 45), ("en", 35)])
mk("g3-sonnet-b", [("de", 55), ("en", 30)])
