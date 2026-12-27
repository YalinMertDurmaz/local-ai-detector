"""Chooses the first training set from data/base.json and later sources, cuts the texts to different lengths -> data/set.json"""

import json, random, re, glob, collections, hashlib, sys
import pandas as pd

sys.path.insert(0, "train")
from feat import norm, sents

random.seed(5)
D = json.load(open("data/all1.json"))
H = "raw/hf/"


def add(lang, label, gen, src, genre, group, text, year=None):
    t = " ".join(str(text).split())
    n = len(t.split())
    if n >= 60:
        D.append(dict(lang=lang, label=label, gen=gen, src=src, genre=genre, group=group, text=t, n=n, year=year))


d = pd.concat(
    [
        pd.read_parquet(H + "m/ds/dergi_dev.parquet").assign(sp="dev"),
        pd.read_parquet(H + "m/ds/dergi_test.parquet").assign(sp="test"),
    ]
)
for r in d.itertuples():
    if r.year != r.year:
        continue
    y = int(r.year)
    lab = "human" if y <= 2021 else "wild"
    add("tr", lab, "human" if y <= 2021 else f"y{y}", "dergi", "abstract", f"dg{r.journal_code}", r.abstract_tr, y)
    add("en", lab, "human" if y <= 2021 else f"y{y}", "dergi", "abstract", f"dg{r.journal_code}", r.abstract_en, y)
for i, r in enumerate(pd.read_excel(H + "m/ds/data-tr.xlsx").itertuples()):
    add(
        "tr",
        "ai" if r.generated == 1 else "human",
        "ai-2024" if r.generated == 1 else "human",
        "aet",
        "body",
        f"aet{i//8}",
        r.text,
    )
T = {}
for f in glob.glob("data/gen/*.tasks.json"):
    for t in json.load(open(f)):
        T[t["id"]] = t
for f in glob.glob("data/gen/*.part*.jsonl"):
    for l in open(f):
        r = json.loads(l)
        t = T[r["id"]]
        add(t["lang"], "ai", "claude-" + r["id"].split("-")[1], "gen26", "body", "gen" + t["topic_id"], r["text"])
P = collections.defaultdict(list)
for r in D:
    if r["n"] >= 60:
        P[(r["lang"], r["src"], r["label"], r["gen"])].append(r)
Q = {
    ("tr", "dergi", "human"): 1000,
    ("tr", "dergi", "wild"): 90,
    ("en", "dergi", "wild"): 60,
    ("en", "dergi", "human"): 600,
    ("tr", "bilkent", "human"): 200,
    ("tr", "aet", "human"): 450,
    ("tr", "aet", "ai"): 450,
    ("tr", "dergipark_tr", "human"): 100,
    ("tr", "iz", "ai"): 99,
    ("en", "peerread", "human"): 800,
    ("en", "faid", "human"): 250,
    ("en", "faid", "ai"): 130,
    ("en", "cheat", "human"): 200,
    ("en", "cheat", "ai"): 120,
    ("en", "cheat", "mixed"): 60,
    ("en", "faid", "mixed"): 60,
    ("en", "textsight", "human"): 400,
    ("en", "textsight", "ai"): 99,
    ("en", "pratama", "human"): 99,
    ("en", "pratama", "ai"): 99,
    ("en", "pratama", "mixed"): 99,
    ("de", "m4_dewiki", "human"): 200,
    ("de", "m4_dewiki", "ai"): 300,
}
o = []
for (l, s, lab, g), v in P.items():
    random.shuffle(v)
    if s == "slop":
        aca = (
            [
                r
                for r in v
                if any(
                    k in r["genre"]
                    for k in ("academic", "wikipedia", "essay", "stackexchange", "news", "college", "explanation")
                )
            ]
            if l == "en"
            else v
        )
        n = 160 if g and l == "en" and lab == "ai" else 999
        aca = aca[:n] if lab == "ai" else aca[:700]
        o += aca
        continue
    if s == "gen26":
        o += v
        continue
    if s.startswith("vernsy"):
        sp = "springer" in s
        n = {"human": 900 if sp else 180}.get(
            lab, 260 if (sp and g == "llama") else 80 if g == "llama" else 120 if sp else 40
        )
        if g in ("snoozy", "wizard"):
            v = [r for r in v if len(re.findall(r"\b(?:der|die|und|ist|ein|nicht|zu|den|von)\b", r["text"])) >= 6]
        o += v[:n]
        continue
    o += v[: Q.get((l, s, lab), 0)]
for r in o:
    ss = sents(r["text"])
    L = random.choice([75, 100, 130, 170, 220])
    if r["n"] > L * 1.15 and len(ss) > 2:
        k = random.randrange(0, max(1, len(ss) - 2)) if random.random() < 0.5 else 0
        seg = []
        for s in ss[k:]:
            seg.append(s)
            if len(" ".join(seg).split()) >= L:
                break
        if len(" ".join(seg).split()) < 60:
            seg = ss[:]
            seg = " ".join(" ".join(seg).split()[:L]).split("\0")
        r["text"] = " ".join(seg)
    r["text"] = " ".join(r["text"].split()[:300])
    r["n"] = len(r["text"].split())
o = [r for r in o if r["n"] >= 55]
random.shuffle(o)
for i, r in enumerate(o):
    r["i"] = i
json.dump(o, open("data/set.json", "w"), ensure_ascii=False)
c = collections.Counter((r["lang"], r["label"], r["src"]) for r in o)
for k, v in sorted(c.items()):
    print(v, k)
print(len(o), collections.Counter((r["lang"], r["label"]) for r in o))
