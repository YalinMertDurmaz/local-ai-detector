"""Test-only texts: the verdicts of three other tools come from a published benchmark (WasItAIGenerated, September 2026), this tool is run here on the same texts. LensCT: English essays and peer reviews by the newest models.
Verdict for a document: "ai" if at least half of the words are marked, "mixed" if any are. sinav7.py -> data/sinav7_sonuc.json
"""

import sys, json, base64, collections, numpy as np

sys.path.insert(0, "train")
from core import bk
from kural import bolumler

J = json.load(open("data/final.json"))
M = J["M"]
f = lambda x: np.frombuffer(base64.b64decode(x), "<f4")
w, sd, b = f(M["probe"]["w"]), f(M["probe"]["sd"]), M["probe"]["b"]
MU = {l: f(M["langs"][l]["mu"]) for l in M["langs"]}
T = {l: J["T"][l][0]["ai"] for l in J["T"]}
BB = json.load(open("data/bolum.json"))
S = json.load(open("data/sinav7.json"))
U = json.load(open("data/sinav7_u.json"))
F = np.load("data/f_sinav7.npy", mmap_mode="r")
G = collections.OrderedDict()
for u, x in zip(U, F):
    n = len(u["text"].split())
    g = G.setdefault((u["i"], u["unit"]), [0.0, 0, u["lang"], u["words"]])
    g[0] += float(np.clip((x[768:2304] - MU[u["lang"]]) / sd, -6, 6) @ w + b) * n
    g[1] += n
D = collections.defaultdict(list)
for (i, _), (a, n, l, k) in G.items():
    D[i].append((a / n - T[l][bk(k)], l, k))
R = []
for i, r in enumerate(S):
    v = D.get(i)
    if not v:
        continue
    h = np.array([e >= 0 for e, _, _ in v])
    for a, z, _ in bolumler(BB, [(e, l) for e, l, _ in v]):
        h[a:z] = True
    k = np.array([x[2] for x in v], float)
    p = float((k * h).sum() / k.sum())
    R.append(
        dict(
            r, pay=p, bu="ai" if p >= 0.5 else "mixed" if p > 0 else "human", birim=len(v), paragraf=[int(x) for x in h]
        )
    )
    R[-1].pop("text")
json.dump(R, open("data/sinav7_sonuc.json", "w"))
if __name__ == "__main__":
    o = lambda v, a, h: f"%{100*np.mean([x[a] in h for x in v]):.0f}" if v else "-"
    print("--- WasItAIGenerated, üç aracın da puanladığı metinler")
    W = [r for r in R if r["set"] == "wasit"]
    Y = lambda r: r["tur"].split("/")[0] if r["sinif"] != "ai" else r["tur"]
    for ad, sec in (
        ("GPTZero ile ortak", lambda r: r["gptzero"]),
        ("Pangram ile ortak", lambda r: r["pangram"] and r["gptzero"]),
        ("hepsi", lambda r: True),
    ):
        print("##", ad)
        for t in ("human", "ai_raw", "ai_paraphrase", "humanized"):
            v = [r for r in W if sec(r) and Y(r) == t]
            print(
                f'  {t:14s} n={len(v):4d} | ai:  bu {o(v,"bu",("ai",)):>5s}  zerogpt {o(v,"zerogpt",("ai",)):>5s}  gptzero {o(v,"gptzero",("ai",)):>5s}  pangram {o(v,"pangram",("ai",)):>5s} | ai+mixed: bu {o(v,"bu",("ai","mixed")):>5s}  zerogpt {o(v,"zerogpt",("ai","mixed")):>5s}  gptzero {o(v,"gptzero",("ai","mixed")):>5s}  pangram {o(v,"pangram",("ai","mixed")):>5s}'
            )
    print("## insan türleri")
    for t in dict.fromkeys(r["tur"] for r in W if r["sinif"] == "human"):
        v = [r for r in W if r["tur"] == t]
        print(
            f'  {t:20s} n={len(v)} bu ai {o(v,"bu",("ai",))} ai+mixed {o(v,"bu",("ai","mixed"))} zerogpt {o(v,"zerogpt",("ai","mixed"))}'
        )
    print("## modeller (ai_raw)")
    for m, _ in collections.Counter(r["vendor"] for r in W if r["tur"] == "ai_raw").most_common():
        v = [r for r in W if r["tur"] == "ai_raw" and r["vendor"] == m]
        print(
            f'  {m:12s} n={len(v)} bu ai {o(v,"bu",("ai",))}, ai+mixed {o(v,"bu",("ai","mixed"))} | zerogpt ai {o(v,"zerogpt",("ai",))}',
            sorted({r["gen"] for r in v})[:7],
        )
    print("--- LensCT")
    for t in ("Student_Essay", "Peer_Review"):
        for g in dict.fromkeys(r["gen"] for r in R if r["set"] == "lens" and r["tur"] == t):
            v = [r for r in R if r["set"] == "lens" and r["tur"] == t and r["gen"] == g]
            print(f'  {t:14s}{g:14s} n={len(v)} ai {o(v,"bu",("ai",))} ai+mixed {o(v,"bu",("ai","mixed"))}')
