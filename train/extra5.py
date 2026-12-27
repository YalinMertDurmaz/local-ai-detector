"""Abstracts from DergiPark up to 2021 in engineering, computer science, natural sciences and medicine (Turkish and English). These fields were rare in the training data."""

import html, pyarrow.parquet as pq, collections, re, json, random, sys

sys.path.insert(0, "train")
from glitch import build, W
from feat import low

random.seed(55)
R = []
for f in ("dergi_dev", "dergi_test"):
    R += pq.read_table(f"raw/hf/m/ds/{f}.parquet").to_pylist()
E_ = re.compile(
    "mühendis|bilgisayar|elektr|yazılım|enerji|fizik|kimya|matematik|malzeme|biyomedikal|istatistik|radyoloji|nükleer|klinik tıp|otomasyon|robot|yapısal biyoloji|hastalık|cerrahi",
    re.I,
)
all_ = json.load(open("data/all.json"))
used = {re.sub(r"\W", "", r["text"])[:80].lower() for r in all_} | {
    re.sub(r"\W", "", r["text"])[:80].lower() for r in json.load(open("data/set.json"))
}
V = build([r for r in all_ if r["lang"] in ("tr", "en")], json.load(open("data/docs.json")))
o = []
n = collections.Counter()
random.shuffle(R)
TR = set("ve bir bu için ile olarak olan da de".split())
EN = set("the of and in to a is for with".split())
GLUE = ("ve", "bir", "bu", "ile", "için", "olarak", "and", "of", "the", "in", "with", "for")


def yapisik(t, l):
    """satır sonunda yapışmış sözcük izi: bağlaç yapışması, noktalama yapışması, sözcük içinde büyük harf. Nadir bileşik teknik terimler (mikrodenetleyici) iz sayılmaz."""
    c = V[l]
    n = len(re.findall(r"[^\W\d_]{3,}[.;:,][^\W\d_]{3,}", t)) + len(
        re.findall(r"[a-zçğıöşü]{4,}[A-ZÇĞİÖŞÜ][a-zçğıöşü]{3,}", t)
    )
    for x in W.findall(low(t, l)):
        if len(x) >= 7 and c[x] <= 2:
            for g in GLUE:
                if (x.endswith(g) and len(x) - len(g) >= 5 and c[x[: -len(g)]] >= 8) or (
                    x.startswith(g) and len(x) - len(g) >= 5 and c[x[len(g) :]] >= 8
                ):
                    n += 1
                    break
    return n


for r in R:
    y = int(r["year"] or 0)
    if not 2005 <= y <= 2021:
        continue
    A = " ".join(r["areas_tr"] or [])
    if not E_.search(A):
        continue
    f = "muh" if re.search("mühendis|bilgisayar|elektr|yazılım|enerji|otomasyon|robot|malzeme", A, re.I) else "fen"
    for l, S, cap in (("tr", TR, {"muh": 900, "fen": 350}), ("en", EN, {"muh": 350, "fen": 120})):
        t = re.sub(r"\s+", " ", html.unescape(html.unescape(r["abstract_" + l] or ""))).strip()
        t = re.sub(r"<[^>]{1,20}>", " ", t)
        w = t.split()
        if len(w) < 55 or n[(l, f)] >= cap[f] or re.sub(r"\W", "", t)[:80].lower() in used:
            continue
        if sum(x.lower().strip(".,") in S for x in w) / len(w) < (0.05 if l == "tr" else 0.12) or yapisik(t, l) >= 1:
            continue
        n[(l, f)] += 1
        o.append(
            dict(
                lang=l,
                label="human",
                gen="human",
                src="dergi_" + f,
                genre="abstract",
                group="d5" + str(r["id"]),
                text=t,
                n=len(w),
                year=y,
            )
        )
random.shuffle(o)
json.dump(o, open("data/extra5.json", "w"), ensure_ascii=False)
print(n, len(o), "ort kelime", sum(r["n"] for r in o) / len(o))
print([r["text"][:140] for r in random.sample(o, 4)])
