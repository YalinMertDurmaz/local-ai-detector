"""Is the score in the browser the same as in training?  parity.py texts.json wasm.f32 python.npy"""

import sys, json, base64, numpy as np

R = json.load(open(sys.argv[1]))
A = np.fromfile(sys.argv[2], "<f4").reshape(len(R), -1)
B = np.load(sys.argv[3])[: len(R)]
B = B[:, 768:2304] if B.shape[1] == 3072 else B
M = json.load(open("app/model.json"))
f = lambda s: np.frombuffer(base64.b64decode(s), "<f4")
w, sd, b = f(M["probe"]["w"]), f(M["probe"]["sd"]), M["probe"]["b"]
bk = lambda n: 0 if n < 100 else 1 if n < 160 else 2


def sc(X):
    return np.array([np.clip((x - f(M["langs"][r["lang"]]["mu"])) / sd, -6, 6) @ w + b for x, r in zip(X, R)])


a, c = sc(A), sc(B)
d = a - c
T = [M["langs"][r["lang"]]["thr"] for r in R]
v = lambda s: np.array(
    [2 if x >= t["ai"][bk(r["n"])] else 0 if x < t["hu"][bk(r["n"])] else 1 for x, t, r in zip(s, T, R)]
)
print(
    "metin",
    len(R),
    "puan farkı ort %.3f sapma %.3f en büyük %.3f bağıntı %.5f"
    % (d.mean(), d.std(), np.abs(d).max(), np.corrcoef(a, c)[0, 1]),
    "aynı hüküm %.3f" % np.mean(v(a) == v(c)),
    "ters hüküm",
    int(np.sum(np.abs(v(a) - v(c)) == 2)),
)
cos = (A * B).sum(1) / np.linalg.norm(A, axis=1) / np.linalg.norm(B, axis=1)
print("kosinüs ort %.6f en küçük %.6f" % (cos.mean(), cos.min()))
for l in ("tr", "en", "de"):
    I = [i for i, r in enumerate(R) if r["lang"] == l]
    print(l, len(I), "fark ort %.3f sapma %.3f" % (d[I].mean(), d[I].std()))
