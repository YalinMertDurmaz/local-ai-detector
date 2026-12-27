"""engine.js isaretler ile train/kural.py isaretler aynı sonucu vermeli: python3 tests/cumle.test.py"""

import sys, json, subprocess, random

sys.path.insert(0, "train")
from kural import *

B = {k: v for k, v in json.load(open("data/cumle.json")).items() if k != "w"}
random.seed(6)
V = []
for t in range(6000):
    n = random.choice([0, 1, 2, 2, 3, 4, 5, 6, 8, 12, 30])
    ai = random.choice([0, 0, 1, 2])
    y = ai > 0
    C = []
    for i in range(n):
        if random.random() < 0.3:
            y = not y
        C.append([round(random.gauss(3 if y else -3, 2.5), 4), random.choice([0, 3, 9, 20, 33, 45, 70])])
    V.append(dict(l=random.choice(["tr", "en", "de"]), ai=ai, c=C, kay=random.choice([0, 0, 0.7])))
open("/tmp/cumle_v.json", "w").write(json.dumps(dict(B=B, V=V)))
js = json.loads(
    subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            "import fs from 'fs';import {isaretler} from './app/engine.js';const{B,V}=JSON.parse(fs.readFileSync('/tmp/cumle_v.json'));console.log(JSON.stringify(V.map(v=>isaretler({cumle:B},{lang:v.l},v.c.map(([s,n])=>({s,n})),v.ai,v.kay))))",
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
)
py = [
    isaretler(
        B, v["l"], np.array([c[0] - v["kay"] for c in v["c"]]), np.array([c[1] for c in v["c"]]), v["ai"]
    ).tolist()
    for v in V
]
f = [i for i, (a, b) in enumerate(zip(js, py)) if a != b]
print(len(V), "girdi, ayrı sonuç", len(f), "; karma çıkan", sum(len(set(x)) > 1 for x in py))
assert not f, (V[f[0]], js[f[0]], py[f[0]])
