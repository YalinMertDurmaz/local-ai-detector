"""More human texts: Turkish and English articles from DergiPark, German open-access articles -> data/extra3.json; test documents -> data/docs2.json"""

import json, re, random, collections, sys
import pyarrow.parquet as pq

sys.path.insert(0, "train")
from feat import sents

random.seed(41)
H = "raw/hf/m/ds/"
o = []
docs = []
used = {
    json.loads(json.dumps(r))["doc"].split(":")[1]
    for r in json.load(open("data/docs.json"))
    if r["doc"].startswith("tr_pdf")
}


def yr(m):
    x = re.search(r"(20\d\d)", m or "")
    return int(x.group(1)) if x else None


D = [
    d
    for d in json.load(open("data/tr_pdf2.json"))
    if d["f"] not in used and not d["scanned"] and d["lang"] in ("tr", "en") and (yr(d["made"]) or 9999) <= 2021
]
random.shuffle(D)
n = collections.Counter()
for d in D:
    U = [u for u in d["units"] if not u["short"] and u["lang"] in ("tr", "en")]
    if len(U) < 8:
        continue
    l = d["lang"]
    if n[("te", l)] < (40 if l == "tr" else 25):  # belge düzeyi sınav
        n[("te", l)] += 1
        V = U if len(U) <= 40 else sorted(random.sample(U, 40), key=lambda u: u["idx"][0])
        for ui, u in enumerate(V):
            for ci, c in enumerate(u["chunks"]):
                docs.append(
                    dict(
                        text=c,
                        lang=u["lang"],
                        doc="tr_pdf2:" + d["f"],
                        dl=l,
                        year=yr(d["made"]),
                        unit=ui,
                        chunk=ci,
                        words=u["words"],
                        full=u["text"] if ci == 0 else None,
                        split="te",
                        k=f"tr_pdf/{l}/old",
                    )
                )
    elif n[("tr", l)] < (230 if l == "tr" else 260):
        n[("tr", l)] += 1
        for u in random.sample(U, min(5 if l == "tr" else 3, len(U))):
            c = random.choice(u["chunks"])
            o.append(
                dict(
                    lang=u["lang"],
                    label="human",
                    gen="human",
                    src=f"pdf2_{l}",
                    genre="body",
                    group="tr_pdf2:" + d["f"],
                    text=c,
                    n=len(c.split()),
                )
            )
print(n)
SW = set("der die und in den von zu das mit sich des auf für ist im nicht ein eine".split())
k = 0
kd = 0
P = pq.ParquetFile(H + "oa_de.parquet")
rows = []
for b in P.iter_batches(batch_size=1000, columns=["id", "text", "ocr_score"]):
    for r in b.to_pylist():
        Y = [int(y) for y in re.findall(r"(?<!\d)((?:19|20)\d\d)(?!\d)", r["text"])]
        Y = [y for y in Y if 1900 <= y <= 2030]
        if len(Y) >= 5 and 2004 <= max(Y) <= 2021 and len(r["text"].split()) > 1500:
            rows.append(r)
print("Almanca uygun belge", len(rows))
random.shuffle(rows)


def paras(t):
    q = []
    for p in re.split(r"\n+", t):
        p = " ".join(p.split())
        w = p.split()
        if (
            len(w) >= 60
            and sum(x.lower().strip(".,") in SW for x in w) / len(w) > 0.17
            and p[-1:] in ".!?)"
            and p[:1].isupper()
            and sum(c.isalpha() or c == " " for c in p) / len(p) > 0.9
            and not re.search(r"(?:\w ){6,}|https?:|\bS\. \d+.*\bS\. \d+.*\bS\. \d+", p)
        ):
            q.append(p)
    return q


for r in rows:
    q = paras(r["text"])
    if len(q) >= 12 and kd < 40:
        kd += 1
        for ui, p in enumerate(q[:35]):
            S = sents(p)
            c = []
            if len(p.split()) > 230:
                m = max(2, -(-len(p.split()) // 190))
                t = len(p.split()) / m
                cur = ""
                for s in S:
                    cur = (cur + " " + s).strip()
                    if len(cur.split()) >= t * 0.97 and len(c) < m - 1:
                        c.append(cur)
                        cur = ""
                if cur:
                    c.append(cur)
            else:
                c = [p]
            for ci, x in enumerate(c):
                docs.append(
                    dict(
                        text=x,
                        lang="de",
                        doc="oa_de:" + r["id"],
                        dl="de",
                        year=2015,
                        unit=ui,
                        chunk=ci,
                        words=len(p.split()),
                        full=p if ci == 0 else None,
                        split="te",
                        k="oa/de/old",
                    )
                )
    elif q and k < 900:
        for p in random.sample(q, min(2, len(q))):
            S = sents(p)
            L = random.choice([75, 110, 150, 200, 230])
            seg = []
            for s in S:
                seg.append(s)
                if len(" ".join(seg).split()) >= L:
                    break
            t = " ".join(" ".join(seg).split()[:300])
            if len(t.split()) >= 55:
                k += 1
                o.append(
                    dict(
                        lang="de",
                        label="human",
                        gen="human",
                        src="openalex_de",
                        genre="body",
                        group="oa" + r["id"],
                        text=t,
                        n=len(t.split()),
                    )
                )
random.shuffle(o)
json.dump(o, open("data/extra3.json", "w"), ensure_ascii=False)
json.dump(docs, open("data/docs2.json", "w"), ensure_ascii=False)
print(len(o), collections.Counter((r["lang"], r["src"]) for r in o), "belge parçası", len(docs), "de belge", kd)
for r in random.sample([r for r in o if r["src"] == "openalex_de"], 4):
    print("DE", r["text"][:260])
