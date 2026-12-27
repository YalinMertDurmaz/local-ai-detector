"""Counts which tokens of the vocabulary occur in English, Turkish and German texts."""

import json, sys, numpy as np, collections, time, re
import pyarrow.parquet as pq

sys.path.insert(0, "train")
from feat import norm
from tokenizers import Tokenizer

M = "raw/hf/m/fast/"
H = "raw/hf/m/ds/"
tk = Tokenizer.from_file(M + "tokenizer.json")
C = np.zeros(256000, "i8")
N = 0
t0 = time.time()


def feed(T):
    global N
    for i in range(0, len(T), 2000):
        for e in tk.encode_batch(T[i : i + 2000], add_special_tokens=True):
            np.add.at(C, np.array(e.ids), 1)
            N += len(e.ids)


D = json.load(open("data/base.json"))
feed([norm(r["text"]) for r in D])
del D
print("taban", N, (C > 0).sum(), time.time() - t0, flush=True)
for f in ("set", "extra", "extra2", "extra3", "extra4", "docs", "docs2"):
    feed([norm(r["text"]) for r in json.load(open(f"data/{f}.json"))])
print("kümeler", N, (C > 0).sum(), flush=True)
T = []
for l in open(H + "c4tr.jsonl"):
    T.append(norm(json.loads(l)["text"][:3000]))
feed(T)
print("c4tr", N, (C > 0).sum(), time.time() - t0, flush=True)
W = pq.read_table(H + "wikitr.parquet", columns=["text"]).column("text").to_pylist()[:60000]
feed([norm(x[:2500]) for x in W])
del W
print("wikitr", N, (C > 0).sum(), time.time() - t0, flush=True)
for f in ("doab_de", "oa_de"):
    k = 0
    for b in pq.ParquetFile(H + f + ".parquet").iter_batches(batch_size=200, columns=["text"]):
        X = []
        for x in b.column("text").to_pylist():
            for j in range(0, min(len(x), 60000), 6000):
                X.append(norm(x[j : j + 3000]))
        feed(X)
        k += len(X)
        if k > 45000:
            break
    print(f, N, (C > 0).sum(), time.time() - t0, flush=True)
A = (
    json.load(open(H + "arena_trde.json"))
    + json.load(open(H + "arena_en.json"))
    + json.load(open(H + "wild_trde.json"))
)
feed([norm(x[3][:4000]) for x in A])
print("arena", N, (C > 0).sum(), time.time() - t0)
np.save("data/tokcount.npy", C)
s = np.sort(C)[::-1]
print(
    {k: int((C >= k).sum()) for k in (1, 2, 3, 5, 10)},
    "kapsama",
    {k: round(float(C[C >= k].sum() / C.sum()), 6) for k in (2, 3, 5, 10)},
)
