"""Passages of seven paragraphs that an AI wrote in one go (data/gen/b4-*) -> units of the engine: data/bol4.json. Used for measuring only."""

import json, glob, subprocess, re

T = {t["id"]: t for f in glob.glob("data/gen/b4-*.tasks.json") for t in json.load(open(f))}
G = []
for f in sorted(glob.glob("data/gen/b4-*.part*.jsonl")):
    for l in open(f):
        if l.strip():
            r = json.loads(l)
            G.append(
                dict(
                    id=r["id"],
                    lang=T[r["id"]]["lang"],
                    gen="claude-" + r["id"].split("-")[1],
                    p=[re.sub(r"\s+", " ", p).strip() for p in r["paras"]],
                )
            )
json.dump(G, open("data/bol4_p.json", "w"), ensure_ascii=False)
subprocess.run(
    [
        "node",
        "--input-type=module",
        "-e",
        "import fs from 'fs';import {units} from './app/engine.js';const G=JSON.parse(fs.readFileSync('data/bol4_p.json')),o=[];for(const g of G)units(g.p.map(t=>({kind:'body',text:t,page:1,endPage:1})),g.lang).filter(u=>!u.short).forEach((u,i)=>u.chunks.forEach(c=>o.push({text:c,lang:g.lang,doc:g.id,gen:g.gen,unit:i,words:u.words})));fs.writeFileSync('data/bol4.json',JSON.stringify(o))",
    ],
    check=True,
)
o = json.load(open("data/bol4.json"))
import collections

c = collections.defaultdict(set)
[c[r["doc"]].add(r["unit"]) for r in o]
print(len(G), "bölüm", len(o), "parça", {k: len(v) for k, v in c.items()})
