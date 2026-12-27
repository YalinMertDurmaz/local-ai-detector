"""Turkish and German texts by ChatGPT and Gemini from open data sets (27 December 2026) -> data/extra7.json; test-only texts -> data/sinav7.json
Sources: WildChat-4.8M, CulTURLU-Corpus, InstructPapers-TR, Uunan/turkish-synthetic-corpus, DetectRL-X, IdeaShift-X; for testing: LensCT, WasItAIGenerated benchmark. Licences are in DATA.md.
"""

import json, re, random, collections, sys

sys.path.insert(0, "train")
src = open("train/extra2.py").read().split('A = json.load(open(H + "arena_trde.json"))')[0]
exec(src)
random.seed(707)
Y = "raw/yeni/"
L = lambda f: [json.loads(l) for l in open(Y + f, encoding="utf-8")]
W = lambda t: len(t.split())
say = collections.Counter
# --- gerçek ChatGPT konuşmaları. Kesin akademik istek ile genel açıklama ayrılır; aynı kalıpla sorulmuş dizi istekler (çoğu reklam sayfası) sınırlanır
AK = {
    "tr": re.compile(
        r"akademik|\btez(?:i|im|in|imin|inin|de|den|ler)?\b|literatür|ödev|bilimsel|hakemli|dergi|bildiri|araştırma (?:raporu|makale|öner|konusu|yöntem)|yöntem bölüm|giriş (?:bölüm|kısm|yaz|paragraf)|sonuç (?:bölüm|kısm|yaz|paragraf)|tartışma (?:bölüm|kısm)|özet (?:yaz|bölüm|kısm|çıkar)|özetle|kaynakça|atıf|makale(?:nin|yi|m|si|de)|proje (?:raporu|öner)|yüksek lisans|doktora|üniversite|ders notu|sunum|yeniden yaz|düzenle|paragraf|tarihçe|kavram",
        re.I,
    ),
    "de": re.compile(
        r"hausarbeit|bachelor|master(?:arbeit|thesis)|seminararbeit|abschlussarbeit|dissertation|facharbeit|wissenschaftlich|akademisch|einleitung|fazit|abstract|zusammenfass|fasse .{0,40}zusammen|forschung|theorie|aufsatz|abschnitt|essay|literatur|studie|kapitel|formulier|schreib .{0,30}um|referat|fließtext|erkläre|erläuter|analys",
        re.I,
    ),
}
RK = re.compile(
    r"\bseo\b|h2|anahtar kelime|firma|fiyat|tamir|servis|satın al|0\d{3} ?\d{3}|\bbahis|casino|escort|blog|instagram|e-?ticaret|ürün açıklama|keyword|meta ?description|produktbeschreib|amazon|etsy|ficken|sex|cinsel|erotik|porn",
    re.I,
)
D = L("wild48_trde.jsonl")
random.shuffle(D)
D.sort(key=lambda r: not AK[r["lang"]].search(r["soru"]))
c = say()
kal = say()
h = set()
for r in D:
    l = r["lang"]
    a = bool(AK[l].search(r["soru"]))
    k = (l, re.sub(r"\W+", " ", r["soru"].lower())[:28])
    if (
        r["hash"] in h
        or RK.search(r["soru"])
        or RK.search(r["yanit"][:600])
        or kal[k] >= 3
        or c[(l, a)] >= (620 if a else 330)
        or c[(l, a, r["model"])] >= (130 if a else 50)
    ):
        continue
    t = prose(r["yanit"], l)
    if not t:
        continue
    n0 = len(o)
    add(l, "ai", r["model"], "wild48", "academic" if a else "qa", "w4" + r["hash"], t)
    if len(o) > n0:
        h.add(r["hash"])
        kal[k] += 1
        c[(l, a)] += 1
        c[(l, a, r["model"])] += 1
        o[-1]["soru"] = r["soru"][:160]
print("wild48", {k: v for k, v in c.items() if len(k) == 2})
# --- Gemini, Türkçe: ansiklopedik metinler ve DergiPark makaleleri üzerine yanıtlar
F = collections.defaultdict(list)
for r in L("culturlu/cpt.jsonl"):
    F[r["alan"]].append(r)
AL = dict(
    tarih=95,
    sanat_mimari=80,
    dil_edebiyat=80,
    bilim_dusunce=80,
    cografya_mekan=45,
    halk_kulturu=45,
    genel_kultur=30,
    muzik=25,
    sinema_sahne=15,
    gundelik_yasam=15,
    mutfak=15,
    spor=15,
)
for a, k in AL.items():
    n = 0
    v = F[a]
    random.shuffle(v)
    for r in v:
        P = [p for p in r["text"].split("\n\n") if W(p) >= 12]
        t = " ".join(" ".join(P).split())
        if n >= k:
            break
        if W(t) < 60 or not lang_ok(t, "tr"):
            continue
        add("tr", "ai", "gemini-2026", "kultur", "encyclopedia", "ku" + r["id"], t)
        n += 1
print("kultur", {a: len(v) for a, v in F.items()})
n = 0
Q = L("papers/qa.jsonl")
random.shuffle(Q)
b = set()
for r in Q:
    t = " ".join(r["output"].split())
    if n >= 420:
        break
    if W(t) < 56 or r["source"] in b or re.search(r"^\s*(?:\d+\.|\*|-)", r["output"], re.M):
        continue
    b.add(r["source"])
    add("tr", "ai", "gemini-1.5-flash", "dpsoru", "academic", "dq" + r["source"][-9:], t)
    n += 1
n = 0
U = json.load(open(Y + "uunan_ornek.json"))
random.shuffle(U)
for i, t in enumerate(U):
    t = prose(t, "tr")
    if n >= 420:
        break
    if t:
        add("tr", "ai", "gpt-oss-gemma", "uunan", "academic", f"uu{i}", t)
        n += 1
# --- Almanca ve İngilizce DetectRL-X. Akademik bölüm; insan yazısı karşılıkları gerçek dergi metni
kes = lambda t: " ".join(re.sub(r"(\w)- (?=[a-zäöüß])", r"\1", " ".join(t.split())).split())
D = L("detectrlx.jsonl")
random.shuffle(D)
c = say()
hs = set()
for r in D:
    l = {"german": "de", "english": "en"}[r["lang"]]
    m, d = r["model"], r["domain"]
    if d == "Academic":
        if c[(l, m)] < (230 if l == "de" else 80):
            t = prose(r["llm_generated_text"], l)
            if t:
                add(
                    l,
                    "ai",
                    {
                        "gpt-4o": "gpt-4o-2024",
                        "gemini-2.5-flash": "gemini-2.5-flash",
                        "deepseek-v3": "deepseek-v3",
                        "qwen-max": "qwen-max",
                    }[m],
                    "drx",
                    "academic",
                    "dx" + str(abs(hash(r["human_written_text"][:200])))[:12],
                    t,
                )
                c[(l, m)] += 1
        x = r["human_written_text"]
        k = x[:120]
        Yl = [int(y) for y in re.findall(r"(?<!\d)((?:19|20)\d\d)(?!\d)", x)]
        if (
            k in hs
            or c[(l, "h")] >= (620 if l == "de" else 260)
            or any(y >= 2022 for y in Yl)
            or (l == "de" and not Yl)
        ):
            continue
        x = kes(x) if l == "de" else x
        x = re.sub(r"^.*?(?:Attribution[^.]{0,40}License\.?|\(CC[^)]*\))", "", x) if l == "de" else x
        if lang_ok(x, l):
            hs.add(k)
            n0 = len(o)
            add(l, "human", "human", "drx_h", "body", "dh" + str(abs(hash(k)))[:12], x)
            c[(l, "h")] += len(o) - n0
    elif l == "de" and d in ("News", "Webtext", "Wiki") and m in ("gpt-4o", "gemini-2.5-flash") and c[(l, m, d)] < 45:
        t = prose(r["llm_generated_text"], l)
        if t:
            add(
                l,
                "ai",
                {"gpt-4o": "gpt-4o-2024"}.get(m, m),
                "drxg",
                "general",
                "dg" + str(abs(hash(r["human_written_text"][:200])))[:12],
                t,
            )
            c[(l, m, d)] += 1
print("drx", dict(c))
D = L("ideashift_de.jsonl")
random.shuffle(D)
c = say()
for r in D:
    if r["format"] in ("User Reviews", "Creative Writing", "Personal About Page"):
        continue
    if r["split"] == "source":
        if r["seed_crawl_date"][:7] <= "2022-10" and c["h"] < 260:
            t = " ".join(" ".join(p for p in r["text"].split("\n") if W(p) >= 9).split())
            if W(t) >= 60 and lang_ok(t, "de"):
                add("de", "human", "human", "idea_h", "general", "id" + r["seed_id"][-14:], t)
                c["h"] += 1
        continue
    if c[r["split"]] >= 260:
        continue
    t = prose(r["text"], "de")
    if t:
        add(
            "de",
            "ai",
            "gemini-3.7-flash",
            "idea" if r["split"] == "level_0" else "idea5",
            "general",
            "id" + r["seed_id"][-14:],
            t,
        )
        c[r["split"]] += 1
print("idea", dict(c))
random.shuffle(o)
json.dump(o, open("data/extra7.json", "w"), ensure_ascii=False)
T = say((r["lang"], r["label"], r["src"]) for r in o)
print(len(o))
[print("  ", k, v) for k, v in sorted(T.items())]
# --- yalnız sınav: en yeni modellerin İngilizce yazıları (öğrenci denemesi, hakem raporu) ve üç aracın aynı metinlerdeki hükümleri
S = []
D = L("lens_en.jsonl")
random.shuffle(D)
c = say()
for r in D:
    k = (r["domain"], r["generator"], r["class"])
    q = 300 if r["class"] == "Human" else {"AI-Generated": 100, "AI-Polished": 60}.get(r["class"], 0)
    if c[k] >= q or W(r["text"]) < 60:
        continue
    c[k] += 1
    S.append(
        dict(
            set="lens",
            lang="en",
            gen=r["generator"],
            sinif=r["class"],
            tur=r["domain"],
            id=f"{r['domain']}|{r['generator']}|{r['class']}|{r['id']}",
            text=r["text"],
        )
    )
import pandas as pd

d = pd.read_parquet(Y + "wasit/benchmark.parquet")
for r in d[d.text_available & d.lang.isin(["en", "de"])].itertuples():
    if W(r.text or "") >= 60:
        S.append(
            dict(
                set="wasit",
                lang=r.lang,
                gen=str(r.generator),
                vendor=str(r.vendor),
                sinif=r.label,
                tur=r.group,
                id=r.id,
                text=r.text,
                zerogpt=r.zerogpt_label,
                pangram=None if r.pangram_label != r.pangram_label else r.pangram_label,
                gptzero=None if r.gptzero_label != r.gptzero_label else r.gptzero_label,
            )
        )
json.dump(S, open("data/sinav7.json", "w"), ensure_ascii=False)
print("sınav", len(S), say((r["set"], r["sinif"]) for r in S))
