"""Complete human documents for setting the limit of the section marks. They share no document with the test articles (docs4).
If a few paragraphs of a document were used in training, its scores come from a layer that has never seen that collection ("disla").
sec: choose files -> node tests/batch.mjs data/kal_pdf.json $(cat data/kal.txt) -> kur: data/kal.json"""

import json, re, random, sys, collections
import pyarrow.parquet as pq

H = "raw/hf/m/ds/"


def yr(m):
    x = re.search(r"(20\d\d)", m or "")
    return int(x.group(1)) if x else None


R = json.load(open("data/all.json"))
src = {str(r["group"]).split(":")[-1]: r["src"] for r in R if r["src"].startswith("pdf")}
held = json.load(open("data/held.json"))
if sys.argv[1] == "sec":
    random.seed(909)
    L = {}
    for f in ("data/tr_pdf2.json", "data/tr_pdf.json"):
        for d in json.load(open(f)):
            L[d["f"]] = d
    P = [
        d
        for d in L.values()
        if not d["scanned"] and d["lang"] in ("tr", "en") and d["f"] not in held and (yr(d["made"]) or 9999) <= 2021
    ]
    random.shuffle(P)
    P.sort(key=lambda d: d["f"] in src)
    S = {}
    n = collections.Counter()
    for d in P:
        if n[d["lang"]] >= 150:
            continue
        n[d["lang"]] += 1
        S[d["f"]] = dict(lang=d["lang"], disla=src.get(d["f"]))
    print(n, collections.Counter((v["lang"], v["disla"]) for v in S.values()))
    json.dump(S, open("data/kal_sec.json", "w"))
    open("data/kal.txt", "w").write("\n".join(H + "pdftr/" + f for f in S))
elif sys.argv[1] == "kur":
    import subprocess

    random.seed(910)
    S = json.load(open("data/kal_sec.json"))
    o = []
    n = collections.Counter()
    for d in json.load(open("data/kal_pdf.json")):
        U = [u for u in d["units"] if not u["short"] and u["lang"] in ("tr", "en", "de")]
        if len(U) < 5:
            continue
        n[S[d["f"]]["lang"]] += 1
        for ui, u in enumerate(U[:120]):
            for c in u["chunks"]:
                o.append(
                    dict(
                        text=c,
                        lang=u["lang"],
                        doc="pdf:" + d["f"],
                        dl=S[d["f"]]["lang"],
                        unit=ui,
                        words=u["words"],
                        disla=S[d["f"]]["disla"],
                    )
                )
    t = open("train/docs3.py").read()
    a = t.index("    SW = set(")
    b = t.index("rows = []", a)
    exec("\n".join(x[4:] for x in t[a:b].split("\n")[:1]))
    i = t.index("    def paras(t):")
    j = t.index("    random.shuffle(rows)")
    exec("\n".join(x[4:] for x in t[i:j].split("\n")))
    tg = {str(r["group"]) for r in R if r["src"] == "openalex_de"}
    hd = {g["id"] for g in json.load(open("data/held_de.json"))}
    rows = []
    for bt in pq.ParquetFile(H + "oa_de.parquet").iter_batches(batch_size=1000, columns=["id", "text"]):
        for r in bt.to_pylist():
            if str(r["id"]) in hd or not ("oa" + r["id"] in tg or str(r["id"]) in tg):
                continue
            q = paras(r["text"])
            if sum(len(p.split()) >= 60 for p in q) >= 8:
                rows.append(dict(id=str(r["id"]), p=q))
    random.shuffle(rows)
    print("Almanca aday", len(rows))
    json.dump(rows[:160], open("data/kal_de.json", "w"), ensure_ascii=False)
    subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            "import fs from 'fs';import {units} from './app/engine.js';const G=JSON.parse(fs.readFileSync('data/kal_de.json'));fs.writeFileSync('data/kal_de_u.json',JSON.stringify(G.map(g=>({id:g.id,u:units(g.p.map(t=>({kind:'body',text:t,page:1,endPage:1})),'de').filter(u=>!u.short&&u.lang==='de').map(u=>({c:u.chunks,w:u.words}))}))))",
        ],
        check=True,
    )
    for g in json.load(open("data/kal_de_u.json")):
        if len(g["u"]) < 5:
            continue
        n["de"] += 1
        for ui, u in enumerate(g["u"][:90]):
            for c in u["c"]:
                o.append(
                    dict(text=c, lang="de", doc="oa_de:" + g["id"], dl="de", unit=ui, words=u["w"], disla="openalex_de")
                )
    ds = {r["doc"] for r in json.load(open("data/docs4.json"))}
    assert not ds & {r["doc"] for r in o}
    json.dump(o, open("data/kal.json", "w"), ensure_ascii=False)
    print(n, len(o), collections.Counter(r["dl"] for r in o))
if (
    sys.argv[1] == "en"
):  # İngilizce için bilgisayar bilimi makaleleri: node tests/batch.mjs data/kal_en_pdf.json $(cat data/kal_en.txt); eşik bunlardan konur, çünkü yanlış alarm bu türde daha sık
    ds = {r["doc"].split(":", 1)[1] for r in json.load(open("data/docs_peer.json"))}
    o = []
    yol = open("data/kal_en.txt").read().split("\n")
    X = json.load(open("data/kal_en_pdf.json"))
    assert [y.split("/")[-1] for y in yol] == [d["f"] for d in X] and not ds & set(yol)
    for d, y in zip(X, yol):  # dosya adları klasörler arasında yinelenir, tam yol kullanılır
        U = [u for u in d["units"] if not u["short"] and u["lang"] in ("tr", "en", "de")]
        if len(U) < 5:
            continue
        for ui, u in enumerate(U[:120]):
            for c in u["chunks"]:
                o.append(
                    dict(text=c, lang=u["lang"], doc="peer:" + y, dl="en", unit=ui, words=u["words"], disla="peer")
                )
    json.dump(o, open("data/kal_en.json", "w"), ensure_ascii=False)
    print(len({r["doc"] for r in o}), len(o))
