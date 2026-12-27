"""False alarms on Turkish Wikipedia as it was in 2019/2020 (google/wiki40b), which is certain to be human text. The Wikipedia texts used for training are from the version of November 2023.
wiki_old.py al  : 290 paragraphs, chosen like the training sample -> data/wiki_eski.json (features: embed_ov.py)
wiki_old.py olc : share marked by a layer that has never seen Turkish Wikipedia -> data/wiki_eski_olcum.json"""

import sys

KOMUT = sys.argv[1]
YOL = sys.argv[2] if len(sys.argv) > 2 else "raw/wiki40b_tr_test.parquet"
sys.argv = ["final.py", "yok"]
sys.path.insert(0, "train")
from final import *

if KOMUT == "al":
    import re, random, ast
    import pandas as pd

    SW = set("ve bir bu için ile olarak olan daha çok gibi da de ise en".split())
    ok = lambda t: (lambda w: sum(x.strip(".,") in SW for x in w) / max(1, len(w)) > 0.035)(t.lower().split())
    cz = lambda x: (
        ast.literal_eval(x).decode()
        if isinstance(x, str) and x[:2] in ("b'", 'b"')
        else x.decode() if isinstance(x, bytes) else x
    )
    random.seed(3)
    W = pd.read_parquet(YOL, columns=["wikidata_id", "text"]).sample(frac=1, random_state=3)
    o = []
    yil = []
    for r in W.itertuples():
        t = cz(r.text)
        P = [
            p.strip()
            for b in re.findall(r"_START_PARAGRAPH_\n(.*)", t)
            for p in b.split("_NEWLINE_")
            if len(p.split()) >= 70 and ok(p)
        ]
        if P and len(o) < 290:
            p = random.choice(P)
            o.append(
                dict(
                    lang="tr",
                    label="human",
                    gen="human",
                    src="wiki_eski",
                    genre="wiki",
                    group=cz(r.wikidata_id),
                    text=p,
                    n=len(p.split()),
                )
            )
        yil += [int(x) for x in re.findall(r"(?<!\d)(20[12]\d)(?!\d)", t)]
    json.dump(o, open("data/wiki_eski.json", "w"), ensure_ascii=False)
    print(len(o), "paragraf; derlemede geçen yıllar", sorted(collections.Counter(yil).items()))
    print(o[0]["text"][:300])
if KOMUT == "olc":
    R, F = load_all()
    ls = ("13", "17")
    D = Data(R, F, ls)
    del F
    J = json.load(open("data/final.json"))
    T = J["T"]["tr"][0]["ai"]
    g = next(g for g in FOLD["tr"] if "wikitr" in g)
    m = Fit(D, ~np.isin(D.src, g), J["C"])
    K = json.load(open("data/wiki_eski.json"))
    X = np.load("data/f_wiki_eski.npy")[:, cols(ls)]
    hit = puan(m, "tr", X) >= np.array(T)[[bk(r["n"]) for r in K]]
    I = np.where((D.lg == "tr") & (D.src == "wikitr"))[0]
    yeni = m(D, I) >= np.array(T)[D.wd[I]]
    json.dump(dict(n=len(K), yanlis=float(hit.mean())), open("data/wiki_eski_olcum.json", "w"))
    print("2019/2020 sürümü %.3f (%d) | Kasım 2023 sürümü %.3f (%d)" % (hit.mean(), len(K), yeni.mean(), len(I)))
