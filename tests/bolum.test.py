"""engine.js sections ile train/bolum.py bolumler aynı sonucu vermeli: python3 tests/bolum.test.py"""

import sys, json, subprocess, random

sys.argv = ["x", "yok"]
sys.path.insert(0, "train")
from bolum import *

B = json.load(open("data/bolum.json"))
random.seed(5)
V = []
for t in range(4000):
    n = random.choice([0, 1, 2, 3, 3, 4, 5, 8, 20, 21, 60, 300]) if t % 40 else 900
    tur = random.random()
    ls = ["tr", "en", "de"] if random.random() < 0.3 else [random.choice(["tr", "en", "de"])]
    E = []
    ai = tur < 0.15
    for i in range(n):
        if 0.15 <= tur < 0.8 and random.random() < 0.12:
            ai = not ai
        E.append((round(random.gauss(1.5 if ai else -4.2, 2.2), 4), random.choice(ls)))
    V.append(E)
open("/tmp/bolum_v.json", "w").write(json.dumps(V))
js = json.loads(
    subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            "import fs from 'fs';import {sections} from './app/engine.js';const B=JSON.parse(fs.readFileSync('data/bolum.json'));console.log(JSON.stringify(JSON.parse(fs.readFileSync('/tmp/bolum_v.json')).map(E=>sections(B,E.map(([e,lang])=>({e,lang}))).map(x=>[x.a,x.z+1]))))",
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
)
py = [[list(x[:2]) for x in bolumler(B, E)] for E in V]
f = sum(a != b for a, b in zip(js, py))
print(len(V), "girdi, ayrı sonuç", f, "; bölüm bulunan", sum(bool(x) for x in py))
assert f == 0
bos = subprocess.run(
    [
        "node",
        "--input-type=module",
        "-e",
        "import {sections} from './app/engine.js';import fs from 'fs';const B=JSON.parse(fs.readFileSync('data/bolum.json'));console.log(JSON.stringify([sections(B,[]),sections(null,[{e:9,lang:'tr'}]),sections(B,Array(5).fill({e:9,lang:'fr'})),sections(B,Array(5).fill({e:NaN,lang:'tr'}))]))",
    ],
    capture_output=True,
    text=True,
    check=True,
).stdout.strip()
assert bos == "[[],[],[],[]]", bos
print("boş ve bozuk girdi tamam")
