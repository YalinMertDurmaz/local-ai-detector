"""List of the complete articles behind the false-alarm figures -> train/articles.csv
set "main": the 319 articles, read by the page itself (tests/doceval.mjs)
set "other": documents that played no part in choosing the paragraph thresholds. They set the limits of the section and sentence marks. Where their collection was used for training, they were scored without it.
All of them are from before ChatGPT, so every mark is a mistake of the tool. The articles from 2024 and later are left out on purpose: marks there would look like accusations against their authors.
"""

import sys

sys.argv = ["bolum.py", "liste"]
exec(open("train/bolum.py").read().split('if KOMUT == "ayar":')[0])
import csv


def yer(d):
    t, i = d.split(":", 1)
    if t == "pdf":
        n = i.replace(".pdf", "")
        return "DergiPark", n, f"https://dergipark.org.tr/tr/download/article-file/{n}"
    if t == "oa_de":
        return "OpenAlex", i, f"https://openalex.org/{i}"
    p = i.split("allenai_PeerRead/")[1]
    return (
        "PeerRead",
        p.replace("data/", "").replace("/pdfs/", "/").replace(".pdf", ""),
        f"https://github.com/allenai/PeerRead/blob/master/{p}",
    )


YIL = {r["doc"]: r["year"] for r in json.load(open("data/docs4.json"))}
E = json.load(open("data/doceval.json"))
o = []
for k, v in E.items():
    if not k.endswith("/old"):
        continue
    for d, n, ai, *_ in v["shares"]:
        b, i, u = yer(d)
        L = k.split("/")
        o.append(("main", L[1], b, i, "2021 or earlier" if b == "OpenAlex" else YIL[d], n, ai, u))
for (d, _, dl), P in ayar_belgeleri().items():
    b, i, u = yer(d)
    P = [e for e, l in P if l == dl]
    o.append(("other", dl, b, i, "2021 or earlier", len(P), sum(e >= 0 for e in P), u))
o.sort(key=lambda x: (x[0], x[1], x[2], str(x[3])))
w = csv.writer(open("train/articles.csv", "w", newline="", encoding="utf-8"), lineterminator="\n")
w.writerow(["set", "language", "source", "id", "year", "paragraphs", "marked", "address"])
w.writerows(o)
g = collections.defaultdict(lambda: [0, 0, 0])
for s, l, b, _, _, n, m, _ in o:
    q = g[(s, l, b)]
    q[0] += 1
    q[1] += n
    q[2] += m
for k, (a, n, m) in sorted(g.items()):
    print(k, a, n, m, round(m / n, 4))
