"""Looks for shared text between the test articles (docs4) and the training or tuning documents: ten identical words in a row. Two versions of the same article can have different file names.
Output data/ortak.json: sinav = test articles with a relative in training (left out of the test), ayar = tuning documents with a relative in the test (left out of tuning)
"""

import json, re, collections, zlib

W = re.compile(r"\w+")
g = lambda t: (lambda w: {zlib.crc32(" ".join(w[i : i + 10]).encode()) for i in range(len(w) - 9)})(
    W.findall(t.lower())
)
S = collections.defaultdict(set)
for r in json.load(open("data/docs4.json")):
    S[r["doc"]] |= g(r["text"])
yer = collections.defaultdict(list)
for d, h in S.items():
    for x in h:
        yer[x].append(d)


def tara(sat, ad, anahtar):
    """anahtar -> metin kümesi; her sınav belgesiyle ortak parça payı (küçük olanın payı)"""
    K = collections.defaultdict(set)
    for k, t in sat:
        K[k] |= g(t)
    o = []
    for k, h in K.items():
        c = collections.Counter(d for x in h for d in yer.get(x, ()))
        for d, n in c.items():
            p = n / max(1, min(len(h), len(S[d])))
            if n >= 15 and p >= 0.1:
                o.append((round(p, 2), n, k, d))
    o.sort(reverse=True)
    print(ad, len(K), "belge; ortak metin:", *o[:20], sep="\n   ")
    return o


E_ = []
for n in ("all", "extra5", "gen3", "extra6", "extra7", "extra7b"):
    E_ += [(f"{r['src']}|{r['group']}", r["text"]) for r in json.load(open(f"data/{n}.json"))]
a = tara(E_, "eğitim", 0)
b = tara(
    [(r["doc"], r["text"]) for r in json.load(open("data/kal.json")) + json.load(open("data/kal_en.json"))], "ayar", 0
)
json.dump(dict(sinav=sorted({x[3] for x in a}), ayar=sorted({x[2] for x in b})), open("data/ortak.json", "w"), indent=0)
print(open("data/ortak.json").read())
