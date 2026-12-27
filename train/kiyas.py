"""Comparison with GPTZero and ZeroGPT on the same texts. Their results come from a published study; this tool was not run on their sites.
Source: A. R. Pratama, The Accuracy-Bias Trade-Offs in AI Text Detection Tools and Their Impact on Fairness in Scholarly Publication, PeerJ Computer Science 2025 (github.com/ahmadrpratama/ai-text-detection-bias, MIT).
kiyas.py folder-of-that-repository -> data/kiyas.json. The texts are scored uncut, as the two sites received them. Both layers are trained again without this source; the thresholds are the published ones.
"""

import sys, csv, subprocess

YOL = sys.argv[1]
sys.argv = ["cumle.py", "yok"]
exec(open("train/cumle.py").read().split('if KOMUT == "yaz":')[0])
from belirtec import belirtec

R0 = list(csv.DictReader(open(YOL + "/results.csv", encoding="utf-8-sig")))
K = {}
for t in ("ZeroGPT", "GPTZero"):
    K[t] = {
        a: (
            sum(x["label"] in ("ai", "mixed") for x in R0 if x["tool"] == t and x["text"] == b),
            sum(x["tool"] == t and x["text"] == b for x in R0),
        )
        for a, b in (("ai", "generated"), ("insan", "original"))
    }
AB = [a for a in csv.DictReader(open(YOL + "/abstracts.csv", encoding="utf-8-sig")) if (a["Abstract"] or "").strip()]
X = [
    dict(e=e, text=" ".join(a[k].split()))
    for a in AB
    for k, e in (
        ("Abstract", "insan"),
        ("AI-Generated ChatGPT", "ai"),
        ("AI-Generated Gemini", "ai"),
        ("AI-Assisted ChatGPT", "duzelti"),
        ("AI-Assisted Gemini", "duzelti"),
    )
]
json.dump(X, open(KL + "kiyas_metin.json", "w"), ensure_ascii=False)
U = json.loads(
    subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            f"import fs from 'fs';import {{units,spans}} from './app/engine.js';console.log(JSON.stringify(JSON.parse(fs.readFileSync('{KL}kiyas_metin.json')).map(x=>units([{{kind:'body',text:x.text}}],'en').map(u=>({{lang:u.lang,words:u.words,ch:u.chunks.map(c=>[c,spans(c)])}})))))",
        ],
        capture_output=True,
        text=True,
        check=True,
        cwd=".",
    ).stdout
)
R, F = load_all()
D = Data(R, F, ("13", "17"))
del F
b = Fit(D, D.src != "pratama", 0.002)
del D
w, cb = egit(TX[~np.array(["pratama" in src[j] for j in sj[TX]])])
B = json.load(open("data/cumle.json"))
n_ = collections.defaultdict(lambda: [0, 0])
for x, v in zip(X, U):
    f = False
    for u in v:
        l = u["lang"]
        p = 0.0
        W = 0
        s = []
        n = []
        for c, sp in u["ch"]:
            h, of = belirtec(c)
            k = len(c.split())
            p += float(puan(b, l, h.mean(0)[None])[0]) * k
            W += k
            m = np.array([(a + z) / 2 for a, z in of])
            g = np.array([z > a for a, z in of])
            for a, z in sp:
                q = g & (m >= a - 1) & (m <= z)
                n.append(int(q.sum()))
                s.append(float(np.clip(((h[q].mean(0) if q.any() else 0) - MU[l]) / sd0, -6, 6) @ w + cb))
        t = p / W >= THR[l][bk(u["words"])]
        f |= bool(t or isaretler(B, l, np.array(s), np.array(n), 0).any())
    n_[x["e"]][0] += f
    n_[x["e"]][1] += 1
K["bu"] = dict(n_)
json.dump(K, open("data/kiyas.json", "w"))
print(K)
