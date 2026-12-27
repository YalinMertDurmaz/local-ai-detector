"""More writing tasks for Claude in German, and human paragraphs to be polished."""

import json, random

random.seed(21)
S = json.load(open("data/set.json"))
D = [
    r for r in S if r["lang"] == "de" and r["src"] == "vernsy_springernature" and r["label"] == "human" and r["n"] >= 75
]
T = [r for r in S if r["lang"] == "tr" and r["src"] == "dergi" and r["label"] == "human" and r["n"] >= 80]
random.shuffle(D)
random.shuffle(T)
req = [
    "Schreib einen Absatz für meinen Artikel zu diesem Thema.",
    "Formuliere einen Absatz für meine Masterarbeit zu diesem Thema.",
    "Schreib einen natürlich klingenden Fachabsatz zu diesem Thema, wie ihn eine Forscherin schreiben würde.",
    "Fasse das Thema für ein Fachbuch in einem Absatz zusammen.",
    "Schreib den passenden Absatz für meine Hausarbeit, sachlich und nicht zu geschwollen.",
]


def new(name, rows):
    json.dump(
        [
            dict(
                id=f"{name}-{i}",
                lang="de",
                group=r["group"],
                request=random.choice(req),
                words=random.choice([80, 100, 130, 160, 190]),
                subject_of=r["text"],
            )
            for i, r in enumerate(rows)
        ],
        open(f"data/gen/{name}.tasks.json", "w"),
        ensure_ascii=False,
        indent=0,
    )


new("de2-opus", D[:65])
new("de2-sonnet", D[65:135])
P = [dict(id=f"pol-de-{i}", lang="de", group=r["group"], text=r["text"]) for i, r in enumerate(D[135:160])] + [
    dict(id=f"pol-tr-{i}", lang="tr", group=r["group"], text=r["text"]) for i, r in enumerate(T[:30])
]
json.dump(P, open("data/gen/pol-sonnet.tasks.json", "w"), ensure_ascii=False, indent=0)
