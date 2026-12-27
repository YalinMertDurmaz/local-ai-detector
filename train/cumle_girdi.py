"""Inputs for training and measuring on sentence level: T training paragraphs, X mixed paragraphs (AI sentences in a human paragraph and the other way round), B passages by Claude, D test documents, K tuning documents."""

import os, sys, json, random, collections

sys.path.insert(0, "train")
from feat import norm, sents
from core import ACA, AIA, SETS

random.seed(77)
R = []
for n in SETS:
    for i, r in enumerate(json.load(open(f"data/{n}.json"))):
        R.append(dict(r, k0=n, i0=i))
R = [dict(r, row=j) for j, r in enumerate(R) if r["label"] in ("human", "ai")]


def spans(m, lab):
    o = []
    p = 0
    for s, y in zip(m, lab):
        o.append((p, p + len(s), y))
        p += len(s) + 1
    return " ".join(m), o


G = collections.defaultdict(list)
for r in R:
    G[(r["lang"], r["label"], r["src"])].append(r)
T = []
for (l, y, s), v in G.items():
    random.shuffle(v)
    cap = (420 if s in ACA else 150) if y == "human" else (480 if s in AIA else 220)
    c = collections.Counter()
    q = []
    for r in v:
        if y == "ai" and c[r["gen"]] >= max(45, cap // max(1, len({x["gen"] for x in v})) * 2):
            continue
        c[r["gen"]] += 1
        q.append(r)
        if len(q) >= cap:
            break
    T += q
print("T", len(T), collections.Counter((r["lang"], r["label"]) for r in T))
O = []
for r in T:
    n, sp = spans(sents(norm(r["text"])), [int(r["label"] == "ai")] * 999)
    O.append(dict(set="T", row=r["row"], lang=r["lang"], src=[r["src"]], gen=r["gen"], n=n, sp=sp, nw=r["n"]))
for l, N in (("tr", 2300), ("en", 1900), ("de", 2000)):
    h = [
        r
        for r in T
        if r["lang"] == l and r["label"] == "human" and r["src"] in ACA and len(sents(norm(r["text"]))) >= 4
    ]
    a = [r for r in T if r["lang"] == l and r["label"] == "ai" and r["src"] in AIA and len(sents(norm(r["text"]))) >= 3]

    # AI kaynakları ve insan kaynakları eşit sıklıkta seçilir
    def sec(v):
        g = collections.defaultdict(list)
        [g[r["src"]].append(r) for r in v]
        k = list(g)
        return lambda: random.choice(g[random.choice(k)])

    sh, sa = sec(h), sec(a)
    for i in range(N):
        x, y = sh(), sa()
        hs, as_ = sents(norm(x["text"])), sents(norm(y["text"]))
        ters = i % 5 == 4
        if ters:
            hs, as_ = as_, hs
        r = min(random.choice((1, 1, 2, 2, 3, 3, 4, 5)), len(as_), max(1, len(hs) - 1))
        j = random.randint(0, len(as_) - r)
        k = random.randint(0, len(hs))
        d = random.choice((0, r)) if k + r <= len(hs) - 1 else 0  # araya ekle ya da yerine koy
        m = hs[:k] + as_[j : j + r] + hs[k + d :]
        b = int(ters)
        lab = [b] * k + [1 - b] * r + [b] * (len(hs) - k - d)
        n, sp = spans(m, lab)
        O.append(
            dict(
                set="X",
                row=[x["row"], y["row"]],
                lang=l,
                src=[x["src"], y["src"]],
                gen=y["gen"],
                n=n,
                sp=sp,
                nw=len(n.split()),
                ters=ters,
                r=r,
            )
        )


def belge(ad, K, sec):
    d = collections.OrderedDict()
    for r in K:
        d.setdefault(r["doc"], []).append(r)
    n = 0
    for k, v in d.items():
        if not sec(k, v):
            continue
        n += 1
        for r in v:
            nn, sp = spans(sents(norm(r["text"])), [0] * 999)
            O.append(
                dict(
                    set=ad,
                    doc=k,
                    k=r.get("k") or r.get("dl"),
                    lang=r["lang"],
                    unit=r["unit"],
                    n=nn,
                    sp=sp,
                    nw=r["words"],
                    src=[str(r.get("disla"))],
                )
            )
    print(ad, n, "belge")


for r in json.load(open("data/bol4.json")):
    nn, sp = spans(sents(norm(r["text"])), [1] * 999)
    O.append(
        dict(
            set="B", doc=r["doc"], lang=r["lang"], unit=r["unit"], gen=r["gen"], n=nn, sp=sp, nw=r["words"], src=["b4"]
        )
    )
for i, r in enumerate(json.load(open("data/bag.json"))):
    nn, sp = spans(sents(norm(r["text"])), [1] * 999)
    O.append(dict(set="B", doc=f"bag{i}", lang=r["lang"], unit=0, gen=r["gen"], n=nn, sp=sp, nw=r["n"], src=["bag"]))
ORT = json.load(open("data/ortak.json"))
K4 = [r for r in json.load(open("data/docs4.json")) if r["k"].endswith("/old") and r["doc"] not in ORT["sinav"]]
ks = collections.defaultdict(list)
for r in K4:
    if r["doc"] not in ks[r["k"]]:
        ks[r["k"]].append(r["doc"])
al = set()
for k, v in ks.items():
    random.shuffle(v)
    al |= set(v[: {"dergi/tr/old": 104, "dergi/en/old": 45, "bilisim/en/old": 45, "oa/de/old": 24}[k]])
belge("D", K4, lambda k, v: k in al)
KK = [r for r in json.load(open("data/kal.json")) + json.load(open("data/kal_en.json")) if r["doc"] not in ORT["ayar"]]
g = collections.defaultdict(list)
for r in KK:
    a = (r["dl"], r["doc"].split(":")[0])
    if r["doc"] not in g[a]:
        g[a].append(r["doc"])
al2 = set()
for a, v in g.items():
    random.shuffle(v)
    al2 |= set(v[: {("tr", "pdf"): 70, ("en", "pdf"): 35, ("en", "peer"): 40, ("de", "oa_de"): 60}[a]])
    print(a, len(v))
belge("K", KK, lambda k, v: k in al2)
print(collections.Counter(o["set"] for o in O), "cümle", sum(len(o["sp"]) for o in O))
json.dump(O, open("data/cumle/girdi.json", "w"), ensure_ascii=False)
