"""First set of complete documents for testing: Turkish PDFs from DergiPark and computer science papers from PeerRead -> data/docs.json"""

import json, re, random

random.seed(9)
o = []


def yr(m):
    x = re.search(r"(20\d\d)", m or "")
    return int(x.group(1)) if x else None


A = [("tr_pdf", json.load(open("data/tr_pdf.json"))), ("peer", json.load(open("data/peer_pdf.json")))]
n = 0
seen = {}
for src, D in A:
    random.shuffle(D)
    for d in D:
        if d["scanned"] or d["lang"] not in ("tr", "en", "de"):
            continue
        y = 2017 if src == "peer" else yr(d["made"])
        if y is None or y in (2022, 2023):
            continue
        k = (src, d["lang"], "old" if y <= 2021 else "new")
        lim = {
            ("tr_pdf", "tr", "old"): 100,
            ("tr_pdf", "en", "old"): 60,
            ("peer", "en", "old"): 40,
            ("tr_pdf", "tr", "new"): 19,
            ("tr_pdf", "en", "new"): 19,
        }[k]
        if seen.get(k, 0) >= lim:
            continue
        U = [u for u in d["units"] if not u["short"] and u["lang"] in ("tr", "en", "de")]
        if len(U) < 8:
            continue
        seen[k] = seen.get(k, 0) + 1
        U = U if len(U) <= 45 else sorted(random.sample(U, 45), key=lambda u: u["idx"][0])
        for ui, u in enumerate(U):
            for ci, c in enumerate(u["chunks"]):
                o.append(
                    dict(
                        text=c,
                        lang=u["lang"],
                        doc=f"{src}:{d['f']}",
                        dl=d["lang"],
                        year=y,
                        unit=ui,
                        chunk=ci,
                        words=u["words"],
                        full=u["text"] if ci == 0 else None,
                        split="tr" if seen[k] % 2 else "te",
                        k="/".join(k),
                    )
                )
json.dump(o, open("data/docs.json", "w"), ensure_ascii=False)
print(len(o), seen)
