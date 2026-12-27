"""More texts: chat answers (arena), German teaching material by Claude Haiku, Turkish synthetic text, Turkish Wikipedia and web pages -> data/extra2.json"""

import json, re, random, collections, sys
import pandas as pd

sys.path.insert(0, "train")
from feat import sents

random.seed(31)
H = "raw/hf/m/ds/"
o = []
SW = {
    "tr": set("ve bir bu için ile olarak olan daha çok gibi da de ise en".split()),
    "de": set("der die und in den von zu das mit sich des auf für ist im nicht ein eine".split()),
    "en": set("the of and to in is that for with as are this by on be".split()),
}


def lang_ok(t, l):
    w = t.lower().split()
    return sum(x.strip(".,") in SW[l] for x in w) / max(1, len(w)) > (0.035 if l == "tr" else 0.14)


def prose(x, l):
    x = re.sub(r"```.*?```", " ", x, flags=re.S)
    P = []
    best = []
    for p in re.split(r"\n\s*\n", x):
        q = p.strip()
        bad = (
            bool(re.search(r"^\s*(?:[#|>*•\-–]|\d+[.)]\s|\*\*[^*]+\*\*\s*:?\s*$)", q, flags=re.M))
            or "|" in q
            or len(q.split()) < (11 if l == "tr" else 18)
            or q.endswith(":")
            or "\\(" in q
            or "$$" in q
        )
        if bad:
            if len(" ".join(P).split()) > len(" ".join(best).split()):
                best = P
            P = []
        else:
            P.append(q)
    if len(" ".join(P).split()) > len(" ".join(best).split()):
        best = P
    if len(best) > 1 and re.search(
        r"!|^(?:Elbette|Tabii|Tabi|Harika|Merhaba|Hier ist|Hier sind|Klar|Gerne|Natürlich|Sure|Certainly|Of course|Here|Okay|Absolutely|İşte|Great)",
        best[0],
    ):
        best = best[1:]
    t = re.sub(r"\*\*|__|(?<!\w)[*_](?=\w)|(?<=\w)[*_](?!\w)|`", "", " ".join(best))
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    t = " ".join(t.split())
    return t if len(t.split()) >= (55 if l == "tr" else 60) and lang_ok(t, l) else None


def add(lang, label, gen, src, genre, group, t):
    L = random.choice([70, 100, 140, 190, 220])
    ss = sents(t)
    seg = []
    k = random.randrange(0, max(1, len(ss) - 3)) if len(ss) > 5 and random.random() < 0.5 else 0
    for s in ss[k:]:
        seg.append(s)
        if len(" ".join(seg).split()) >= L:
            break
    t = " ".join(" ".join(seg).split()[:300])
    n = len(t.split())
    if n >= 55:
        o.append(dict(lang=lang, label=label, gen=gen, src=src, genre=genre, group=group, text=t, n=n))


A = json.load(open(H + "arena_trde.json")) + json.load(open(H + "arena_en.json"))
random.shuffle(A)
cap = {"tr": (40, 700), "de": (16, 620), "en": (12, 450)}
c = collections.Counter()
seen = set()
for l, m, i, x in A:
    if c[(l, m)] >= cap[l][0] or c[l] >= cap[l][1] or (i, m) in seen:
        continue
    t = prose(x, l)
    if t:
        seen.add((i, m))
        c[(l, m)] += 1
        c[l] += 1
        add(l, "ai", m, "arena", "qa", f"ar{i}", t)
print(c["tr"], c["de"], c["en"])
d = pd.read_parquet(H + "deuni.parquet").sample(1500, random_state=2)
k = 0
for r in d.itertuples():
    t = prose(r.fulltext, "de")
    if t and k < 260:
        k += 1
        add("de", "ai", "claude-haiku-5-5", "deuni", "academic", f"du{r.id}", t)
k = 0
for l in open(H + "trsyn.part", encoding="utf-8", errors="ignore"):
    try:
        r = json.loads(l)
    except Exception:
        continue
    t = prose(r["text"], "tr")
    if t and k < 300:
        k += 1
        add("tr", "ai", "bilinmeyen-2026", "trsyn", "general", "ts" + r["id"], t)
k = 0
for l in open(H + "trgpt4o.part", encoding="utf-8", errors="ignore"):
    try:
        r = json.loads(l)
    except Exception:
        continue
    for v in r.values():
        if isinstance(v, str) and len(v) > 500:
            t = prose(v.split("Sistem Mesajı")[-1], "tr")
            if t and k < 120:
                k += 1
                add("tr", "ai", "gpt-4o-2024", "trgpt4o", "qa", "tg" + r["id"], t)
                break
W = pd.read_parquet(H + "wikitr.parquet", columns=["id", "text"]).sample(6000, random_state=3)
k = 0
for r in W.itertuples():
    P = [p for p in r.text.split("\n") if len(p.split()) >= 70 and lang_ok(p, "tr")]
    if P and k < 300:
        k += 1
        add("tr", "human", "human", "wikitr", "wiki", f"wt{r.id}", random.choice(P))
C = [json.loads(l) for l in open(H + "c4tr.jsonl")]
random.shuffle(C)
k = 0
BAD = re.compile(
    r"çerez|cookie|whatsapp|\+90|http|www\.|©|tıkla|abone ol|yorum yap|üye ol|şifre|kredi|bahis|casino|escort|sepet|kargo|fiyat",
    re.I,
)
for r in C:
    P = [
        p
        for p in r["text"].split("\n")
        if len(p.split()) >= 75
        and lang_ok(p, "tr")
        and not BAD.search(p)
        and len(sents(p)) >= 3
        and p.strip()[-1:] in ".!?"
    ]
    if P and k < 350:
        k += 1
        add("tr", "human", "human", "c4tr", "web", "c4" + r["url"].split("/")[2], random.choice(P))
random.shuffle(o)
json.dump(o, open("data/extra2.json", "w"), ensure_ascii=False)
print(len(o), collections.Counter((r["lang"], r["label"], r["src"]) for r in o))
for r in random.sample([r for r in o if r["src"] in ("arena", "trsyn", "deuni")], 6):
    print(r["src"], r["gen"], "|", r["text"][:230])
