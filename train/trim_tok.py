"""Reduces the vocabulary to the tokens that occur in English, Turkish and German texts. Dropped tokens are split into smaller known ones; the splitting of the kept ones never changes.
Output: data/m/tok.json (Python), data/m/tok.bin (browser), data/m/keep.npy (old ids)."""

import json, numpy as np, sys, struct
from tokenizers import Tokenizer

SRC = "raw/hf/m/fast/tokenizer.json"
MINC = int(sys.argv[1]) if len(sys.argv) > 1 else 5
j = json.load(open(SRC))
v = j["model"]["vocab"]
inv = {i: t for t, i in v.items()}
ME = [tuple(x) for x in j["model"]["merges"]]
rk = {p: i for i, p in enumerate(ME)}
C = np.load("data/tokcount.npy")


def steps(t):
    p = [c for c in t]
    out = set(p)
    while len(p) > 1:
        b = min(((rk.get((p[i], p[i + 1]), 10**9), i) for i in range(len(p) - 1)))
        if b[0] == 10**9:
            break
        a, c = p[b[1]], p[b[1] + 1]
        q = []
        i = 0
        while i < len(p):
            if i + 1 < len(p) and p[i] == a and p[i + 1] == c:
                q.append(a + c)
                i += 2
            else:
                q.append(p[i])
                i += 1
        p = q
        out |= set(p)
    return out


K = {inv[i] for i in range(5)} | {t for t in v if t.startswith("<0x") and len(t) == 6}
base = [inv[i] for i in np.where(C >= MINC)[0] if i >= 5]
base = [t for t in base if "\n" not in t and not (t.startswith("<unused") or t in ("<2mass>", "[@BOS@]"))]
n0 = len(base)
K |= set(base)
for t in base:
    K |= steps(t)
K = {t for t in K if t in v}
print("taban", n0, "kapanışla", len(K))
ids = sorted(v[t] for t in K)
T = [inv[i] for i in ids]
new = {t: i for i, t in enumerate(T)}
assert T[:5] == ["<pad>", "<eos>", "<bos>", "<unk>", "<mask>"] and not any("\n" in t for t in T)
M = [(a, b) for a, b in ME if a in new and b in new and a + b in new]
print("birleştirme", len(M), "/", len(ME))
np.save("data/m/keep.npy", np.array(ids))
j["model"]["vocab"] = new
j["model"]["merges"] = [list(x) for x in M]
j["added_tokens"] = [a for a in j["added_tokens"] if a["id"] < 5]
j["truncation"] = None
j["padding"] = None
json.dump(j, open("data/m/tok.json", "w"), ensure_ascii=False)
tx = "\n".join(T).encode()
open("data/m/tok.bin", "wb").write(
    struct.pack("<III", len(tx), len(T), len(M))
    + tx
    + b"\0" * (-len(tx) % 4)
    + np.array([[new[a], new[b]] for a, b in M], "<u4").tobytes()
)
import os

print("tok.bin", os.path.getsize("data/m/tok.bin") / 1e6, "MB; tok.json", os.path.getsize("data/m/tok.json") / 1e6)
# denetim: tüm parçaları tutulan metinlerde bölünme birebir aynı mı?
a, b = Tokenizer.from_file(SRC), Tokenizer.from_file("data/m/tok.json")
a.no_truncation()
a.no_padding()
sys.path.insert(0, "train")
from feat import norm
import random

random.seed(1)
X = []
for f in ("set", "extra2", "extra3", "extra4", "docs2"):
    X += random.sample(json.load(open(f"data/{f}.json")), 1500 if f == "set" else 600)
S = [norm(r["text"]) for r in X]
kp = set(ids)
same = bad = chg = 0
ntok = nrem = 0
mp = {o: n for n, o in enumerate(ids)}
ex = []
for s, p, q in zip(S, a.encode_batch(S), b.encode_batch(S)):
    ntok += len(p.ids)
    r = [i for i in p.ids if i not in kp]
    nrem += len(r)
    if not r:
        if [mp[i] for i in p.ids] == q.ids:
            same += 1
        else:
            bad += 1
            ex.append(s[:80])
    else:
        chg += 1
print("aynı", same, "BOZUK", bad, "atılan parça içeren", chg, "parça oranı %.5f" % (nrem / ntok), ex[:3])
print(b.encode("Göz merceği ﷽ 漢字 test.").tokens)
