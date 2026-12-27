"""Result of the current version on new texts it has never seen (paragraph score, no sentence marks). yeni7.py [model.json]"""

import sys, json, base64, collections, numpy as np

sys.path.insert(0, "train")
from core import bk

M = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "data/model_py.json"))
f = lambda x: np.frombuffer(base64.b64decode(x), "<f4")
w, sd, b = f(M["probe"]["w"]), f(M["probe"]["sd"]), M["probe"]["b"]
c = np.r_[768:1536, 1536:2304]
R = json.load(open("data/extra7.json"))
F = np.load("data/f_extra7.npy", mmap_mode="r")[:, c]
mu = np.stack([f(M["langs"][r["lang"]]["mu"]) for r in R])
s = np.clip((F - mu) / sd, -6, 6) @ w + b
t = np.array([M["langs"][r["lang"]]["thr"]["ai"][bk(r["n"])] for r in R])
h = np.array([M["langs"][r["lang"]]["thr"]["hu"][bk(r["n"])] for r in R])
ai = s >= t
hu = s < h
if __name__ == "__main__":
    g = collections.defaultdict(list)
    for i, r in enumerate(R):
        g[(r["lang"], r["label"], r["src"], r["genre"], r["gen"])].append(i)
        g[(r["lang"], r["label"], r["src"], "", "HEPSİ")].append(i)
    for k, I in sorted(g.items()):
        print(
            f"{k[0]} {k[1]:6s}{k[2]:8s}{k[3]:13s}{k[4]:26s} n={len(I):4d}  işaretli %{100*ai[I].mean():5.1f}  insan sanılan %{100*hu[I].mean():5.1f}"
        )
