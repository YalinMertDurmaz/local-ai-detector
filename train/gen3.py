"""Collects the AI paragraphs written by Claude (data/gen/g3-*) -> data/gen3.json"""

import json, glob, re, collections

T = {}
for f in glob.glob("data/gen/g3-*.tasks.json"):
    for t in json.load(open(f)):
        T[t["id"]] = t
o = []
seen = set()
bad = []
for f in sorted(glob.glob("data/gen/g3-*.part*.jsonl")):
    g = "claude-" + re.search(r"g3-(\w+)-", f).group(1)
    for l in open(f):
        if not l.strip():
            continue
        r = json.loads(l)
        t = T.get(r["id"])
        x = re.sub(r"\s+", " ", r["text"]).strip()
        if not t or r["id"] in seen:
            bad.append(r["id"])
            continue
        seen.add(r["id"])
        n = len(x.split())
        if n >= 50:
            o.append(dict(lang=t["lang"], label="ai", gen=g, src="gen3", genre="body", group=t["group"], text=x, n=n))
json.dump(o, open("data/gen3.json", "w"), ensure_ascii=False)
print(
    len(o),
    collections.Counter((r["lang"], r["gen"]) for r in o),
    "eksik",
    len(T) - len(seen),
    "sorunlu",
    bad[:5],
    "ort",
    sum(r["n"] for r in o) / max(1, len(o)),
)
