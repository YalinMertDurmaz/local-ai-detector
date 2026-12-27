"""Token means of the sentences. Run with: python3 train/cumle.py cikar"""

import sys

sys.path.insert(0, "train")
from belirtec import *

O = json.load(open("data/cumle/girdi.json"))
N = sum(len(o["sp"]) for o in O)
D = "data/cumle/"
pos = D + "pos.txt"
st, k = map(int, open(pos).read().split()) if os.path.exists(pos) else (0, 0)
mode = "r+" if st else "w+"
S = np.lib.format.open_memmap(D + "S.npy", mode=mode, dtype="f2", shape=(N, 1536))
I = np.lib.format.open_memmap(D + "I.npy", mode=mode, dtype="i4", shape=(N, 4))
P = np.lib.format.open_memmap(D + "P.npy", mode=mode, dtype="f4", shape=(len(O), 1536))
t0 = time.time()
for j in range(st, len(O)):
    o = O[j]
    h, of = belirtec(o["n"])
    P[j] = h.mean(0)
    m = np.array([(a + z) / 2 for a, z in of])
    sp = np.array([z > a for a, z in of])
    for q, (a, z, y) in enumerate(o["sp"]):
        c = sp & (m >= a - 1) & (m <= z)
        n = int(c.sum())
        S[k] = h[c].mean(0) if n else 0
        I[k] = (j, q, y, n)
        k += 1
    if j % 500 == 499:
        S.flush()
        I.flush()
        P.flush()
        open(pos, "w").write(f"{j+1} {k}")
        print(j + 1, k, round(time.time() - t0), flush=True)
S.flush()
I.flush()
P.flush()
open(pos, "w").write(f"{len(O)} {k}")
print("bitti", len(O), k, N, round(time.time() - t0), flush=True)
