"""More texts: paragraphs written and polished by Claude, AI abstracts and PubMed abstracts from acmc/multi_domain_ai_human_text -> data/extra.json"""

import json, glob, random, pandas as pd, collections, sys

sys.path.insert(0, "train")
from feat import sents

random.seed(8)
o = []
T = {}
for f in glob.glob("data/gen/de2-*.tasks.json") + glob.glob("data/gen/pol-*.tasks.json"):
    for t in json.load(open(f)):
        T[t["id"]] = t
for f in glob.glob("data/gen/de2-*.part*.jsonl") + glob.glob("data/gen/pol-*.part*.jsonl"):
    for l in open(f):
        r = json.loads(l)
        t = T[r["id"]]
        pol = r["id"].startswith("pol")
        o.append(
            dict(
                lang=t["lang"],
                label="mixed" if pol else "ai",
                gen="claude-sonnet-polish" if pol else "claude-" + r["id"].split("-")[1],
                src="pol26" if pol else "gen26b",
                genre="body",
                group=t["group"],
                text=" ".join(r["text"].split()),
            )
        )
H = "raw/hf/m/ds/"
d = pd.concat([pd.read_parquet(H + f"acmc_{f}.parquet") for f in ("test", "validation", "small_train")])
for g, n in (
    ("gemini-3-flash-preview", 110),
    ("gpt-oss-120b", 110),
    ("claude-haiku-4.5", 110),
    ("gpt-5-nano", 60),
    ("gpt4", 40),
):
    x = d[
        (d.generator_model == g)
        & (d.label == 1)
        & d.domain.astype(str).str.contains("acad|sci|paper", case=False)
        & ~d.is_adversarial
    ]
    x = x.sample(min(n, len(x)), random_state=1)
    for i, t in enumerate(x.text):
        o.append(
            dict(
                lang="en",
                label="ai",
                gen=g,
                src="acmc",
                genre="abstract",
                group=f"acmc{g}{i}",
                text=" ".join(t.split()),
            )
        )
x = d[(d.label == 0) & d.source.astype(str).str.contains("PubMed Abstracts|NIH")].sample(260, random_state=1)
for i, t in enumerate(x.text):
    o.append(
        dict(
            lang="en",
            label="human",
            gen="human",
            src="pubmed",
            genre="abstract",
            group=f"pm{i}",
            text=" ".join(t.split()),
        )
    )
P = []
for r in o:
    L = random.choice([80, 110, 150, 200, 220])
    ss = sents(r["text"])
    seg = []
    for s in ss:
        seg.append(s)
        if len(" ".join(seg).split()) >= L:
            break
    r["text"] = " ".join(" ".join(seg).split()[:300])
    r["n"] = len(r["text"].split())
    if r["n"] >= 55:
        P.append(r)
json.dump(P, open("data/extra.json", "w"), ensure_ascii=False)
print(len(P), collections.Counter((r["lang"], r["label"], r["src"], r["gen"]) for r in P))
