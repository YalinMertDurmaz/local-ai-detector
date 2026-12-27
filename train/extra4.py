"""More texts: further chat answers (arena, WildChat), German teaching material, German books and articles -> data/extra4.json"""

import json, re, random, collections, sys
import pandas as pd, pyarrow.parquet as pq

src = open("train/extra2.py").read().split('A = json.load(open(H + "arena_trde.json"))')[0]
exec(src)
random.seed(77)
used2 = set((r["group"], r["gen"]) for r in json.load(open("data/extra2.json")))
A = json.load(open(H + "arena_trde.json"))
random.shuffle(A)
c = collections.Counter()
seen = set()
for l, m, i, x in A:
    if (f"ar{i}", m) in used2 or (i, m) in seen or c[(l, m)] >= (40 if l == "de" else 60) or c[l] >= 1400:
        continue
    t = prose(x, l)
    if t:
        seen.add((i, m))
        c[(l, m)] += 1
        c[l] += 1
        add(l, "ai", m, "arena", "qa", f"ar{i}", t)
W = json.load(open(H + "wild_trde.json"))
random.shuffle(W)
w = collections.Counter()
for l, m, h, x in W:
    if w[(l, m)] >= 120:
        continue
    t = prose(x, l)
    if t:
        w[(l, m)] += 1
        add(l, "ai", m, "wild", "qa", "wc" + h, t)
g2 = {x[0] for x in used2}
d = pd.read_parquet(H + "deuni.parquet").sample(4000, random_state=9)
k = 0
for r in d.itertuples():
    if f"du{r.id}" in g2:
        continue
    t = prose(r.fulltext, "de")
    if t and k < 500:
        k += 1
        add("de", "ai", "claude-haiku-5-5", "deuni", "academic", f"du{r.id}", t)
k = 0
for l in open(H + "trsyn.part", encoding="utf-8", errors="ignore"):
    try:
        r = json.loads(l)
    except Exception:
        continue
    if "ts" + r["id"] in g2 or random.random() < 0.3:
        continue
    t = prose(r["text"], "tr")
    if t and k < 400:
        k += 1
        add("tr", "ai", "bilinmeyen-2026", "trsyn", "general", "ts" + r["id"], t)
s3 = open("train/extra3.py").read()
exec(s3[s3.index("SW = set(") : s3.index("k = 0\nkd = 0")])
exec(s3[s3.index("def paras(t):") : s3.index("for r in rows:")])
SWd = set("der die und in den von zu das mit sich des auf für ist im nicht ein eine".split())
SW = SWd


def years(t):
    Y = [int(y) for y in re.findall(r"(?<!\d)((?:19|20)\d\d)(?!\d)", t)]
    return [y for y in Y if 1900 <= y <= 2030]


done = {r["group"] for r in json.load(open("data/extra3.json"))} | {
    r["doc"].replace("oa_de:", "oa") for r in json.load(open("data/docs2.json")) if r["lang"] == "de"
}
for f, tag, cap_, per in (("doab_de", "doab_de", 600, 4), ("oa_de", "openalex_de", 500, 2)):
    k = 0
    for b in pq.ParquetFile(H + f + ".parquet").iter_batches(batch_size=400, columns=["id", "text"]):
        for r in b.to_pylist():
            if k >= cap_:
                break
            Y = years(r["text"])
            gid = ("oa" if tag == "openalex_de" else "db") + r["id"]
            if len(Y) < 5 or not 2003 <= max(Y) <= 2021 or gid in done:
                continue
            q = paras(r["text"])
            for p in random.sample(q, min(per, len(q))):
                k += 1
                add("de", "human", "human", tag, "body", gid, p)
o = [r for r in o]
random.shuffle(o)
json.dump(o, open("data/extra4.json", "w"), ensure_ascii=False)
print(len(o), collections.Counter((r["lang"], r["label"], r["src"]) for r in o))
for r in random.sample([r for r in o if r["src"] == "doab_de"], 3):
    print(">", r["text"][:220])
