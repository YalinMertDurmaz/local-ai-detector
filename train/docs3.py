"""Real documents never used in training (test on document level). 1) sec: choose files  2) node tests/batch.mjs runs the final extractor  3) kur: data/docs3.json"""

import json, re, random, sys, collections, os
import pyarrow.parquet as pq

sys.path.insert(0, "train")
from feat import sents

H = "raw/hf/m/ds/"
PR = "raw/repos/allenai_PeerRead/data/"


def yr(m):
    x = re.search(r"(20\d\d)", m or "")
    return int(x.group(1)) if x else None


R = json.load(open("data/all.json"))
trained = {str(r["group"]).split(":")[-1] for r in R if r["src"].startswith("pdf")}
if sys.argv[1] == "sec":
    random.seed(77)
    S = {}
    D = {d["f"]: d for d in json.load(open("data/tr_pdf2.json"))}
    D.update({d["f"]: d for d in json.load(open("data/tr_pdf.json"))})
    L = list(D.values())
    random.shuffle(L)
    n = collections.Counter()
    for d in L:
        y = yr(d["made"])
        if d["scanned"] or d["lang"] not in ("tr", "en") or d["f"] in trained or y is None or y in (2022, 2023):
            continue
        k = (d["lang"], "old" if y <= 2021 else "new")
        if n[k] >= (110 if k[1] == "old" else 45):
            continue
        n[k] += 1
        S[d["f"]] = dict(lang=d["lang"], year=y, k="/".join(("dergi",) + k), path=H + "pdftr/" + d["f"])
    print(n, "eğitimdeki belge", len(trained))
    json.dump(S, open("data/held.json", "w"))
    open("data/held.txt", "w").write("\n".join(v["path"] for v in S.values()))
else:
    random.seed(78)
    S = json.load(open("data/held.json"))
    o = []
    n = collections.Counter()
    for d in json.load(open("data/held_pdf.json")):
        m = S[d["f"]]
        U = [u for u in d["units"] if not u["short"] and u["lang"] in ("tr", "en", "de")]
        if len(U) < 5:
            n["kısa"] += 1
            continue
        n[m["k"]] += 1
        U = U if len(U) <= 50 else sorted(random.sample(U, 50), key=lambda u: u["idx"][0])
        for ui, u in enumerate(U):
            for ci, c in enumerate(u["chunks"]):
                o.append(
                    dict(
                        text=c,
                        lang=u["lang"],
                        doc="pdf:" + d["f"],
                        dl=m["lang"],
                        year=m["year"],
                        unit=ui,
                        chunk=ci,
                        words=u["words"],
                        full=u["text"] if ci == 0 else None,
                        k=m["k"],
                    )
                )
    # Almanca: OpenAlex/OA makaleleri (metin), 2004-2021; eğitimdeki belgeler dışarıda
    from importlib import util

    SW = set("der die und in den von zu das mit sich des auf für ist im nicht ein eine".split())
    tg = {str(r["group"]) for r in R if r["src"] == "openalex_de"}
    kd = 0
    rows = []
    for b in pq.ParquetFile(H + "oa_de.parquet").iter_batches(batch_size=1000, columns=["id", "text"]):
        for r in b.to_pylist():
            if "oa" + r["id"] in tg or str(r["id"]) in tg:
                continue
            Y = [int(y) for y in re.findall(r"(?<!\d)((?:19|20)\d\d)(?!\d)", r["text"])]
            Y = [y for y in Y if 1900 <= y <= 2030]
            if len(Y) >= 5 and 2004 <= max(Y) <= 2021 and len(r["text"].split()) > 1500:
                rows.append(r)

    def paras(t):
        q = []
        for p in re.split(r"\n+", t):
            p = " ".join(p.split())
            w = p.split()
            if (
                len(w) >= 25
                and sum(x.lower().strip(".,") in SW for x in w) / len(w) > 0.17
                and p[-1:] in ".!?)"
                and p[:1].isupper()
                and sum(c.isalpha() or c == " " for c in p) / len(p) > 0.9
                and not re.search(r"(?:\w ){6,}|https?:|\bS\. \d+.*\bS\. \d+.*\bS\. \d+", p)
            ):
                q.append(p)
        return q

    random.shuffle(rows)
    print("Almanca aday", len(rows))
    G = []
    for r in rows:
        q = paras(r["text"])
        if sum(len(p.split()) >= 60 for p in q) >= 10:
            G.append(dict(id=str(r["id"]), p=q))
        if len(G) >= 110:
            break
    json.dump(G, open("data/held_de.json", "w"), ensure_ascii=False)
    import subprocess

    subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            "import fs from 'fs';import {units} from './app/engine.js';const G=JSON.parse(fs.readFileSync('data/held_de.json'));fs.writeFileSync('data/held_de_u.json',JSON.stringify(G.map(g=>({id:g.id,u:units(g.p.map(t=>({kind:'body',text:t,page:1,endPage:1})),'de').filter(u=>!u.short&&u.lang==='de').map(u=>({c:u.chunks,w:u.words,t:u.text}))}))))",
        ],
        check=True,
    )
    for g in json.load(open("data/held_de_u.json")):
        U = g["u"] if len(g["u"]) <= 50 else random.sample(g["u"], 50)
        n["oa/de/old"] += 1
        for ui, u in enumerate(U):
            for ci, c in enumerate(u["c"]):
                o.append(
                    dict(
                        text=c,
                        lang="de",
                        doc="oa_de:" + g["id"],
                        dl="de",
                        year=2015,
                        unit=ui,
                        chunk=ci,
                        words=u["w"],
                        full=u["t"] if ci == 0 else None,
                        k="oa/de/old",
                    )
                )
    json.dump(o, open("data/docs3.json", "w"), ensure_ascii=False)
    print(n, len(o), collections.Counter(r["k"] for r in o))
