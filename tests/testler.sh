# Measures the expected scores of the self-test texts with the runtime the browser uses (WASM) and writes data/testler.json.
# Run it after changing the model or the last layers, then train/final.py rapor.
# The page sends normalised text to the network, so the texts are stored in that form.
set -e
cd "$(dirname "$0")/.."
node tests/wasm_embed.mjs data/testler_m.json data/f_testler.f32
python3 - <<'P'
import base64, json, sys
import numpy as np

sys.path.insert(0, "train")
from feat import norm

T = json.load(open("data/testler_m.json"))
M = json.load(open("app/model.json"))
f = lambda x: np.frombuffer(base64.b64decode(x), "<f4")
w, sd, b = f(M["probe"]["w"]), f(M["probe"]["sd"]), M["probe"]["b"]
F = np.fromfile("data/f_testler.f32", "<f4").reshape(len(T), -1)
S = np.fromfile("data/f_testler.f32.cumle.f32", "<f4").reshape(-1, 1536)
N = json.load(open("data/f_testler.f32.sayi.json"))
p = 0
for t, x, n in zip(T, F, N):
    mu = f(M["langs"][t["lang"]]["mu"])
    t["text"] = norm(t["text"])
    t["s"] = round(float(np.clip((x - mu) / sd, -6, 6) @ w + b), 4)
    c = np.clip((S[p : p + len(n)] - mu) / sd, -6, 6) @ f(M["cumle"]["w"]) + M["cumle"]["b"]
    t["c"] = [round(float(v), 3) for v in c]
    p += len(n)
    print(t["lang"], len(t["text"].split()), t["s"])
json.dump(T, open("data/testler.json", "w"), ensure_ascii=False)
P
