"""Some DergiPark abstracts have words glued together at line ends ("Dokumave"). This only happens in human texts and would teach a shortcut, so these texts are removed."""

import json, re, collections, sys

sys.path.insert(0, "train")
from feat import low

W = re.compile(r"[^\W\d_]+")


def build(S, DOC):
    V = {}
    for lg in ("tr", "en"):
        c = collections.Counter()
        for r in S + DOC:
            if r["lang"] == lg:
                c.update(set(W.findall(low(r["text"], lg))))
        V[lg] = c
    return V


def score(t, lg, V):
    c = V[lg]
    n = 0
    w = W.findall(low(t, lg))
    for x in w:
        if len(x) >= 8 and c[x] <= 2:
            for i in range(2, len(x) - 1):
                a, b = x[:i], x[i:]
                if (
                    min(len(a), len(b)) >= (4 if lg == "tr" else 3)
                    and c[a] >= 12
                    and c[b] >= 12
                    or (
                        b in ("ve", "bir", "bu", "ile", "için", "olarak", "and", "of", "the", "in")
                        and c[a] >= 6
                        and len(a) > 4
                    )
                    or (a in ("ve", "bir", "bu", "and", "of", "the") and c[b] >= 12 and len(b) > 4)
                ):
                    n += 1
                    break
    n += len(re.findall(r"[^\W\d_]{3,}[.;:,][^\W\d_]{3,}", t))
    return n


if __name__ == "__main__":
    S = json.load(open("data/set.json"))
    D = json.load(open("data/docs.json"))
    V = build(S, D)
    g = collections.defaultdict(list)
    for r in S:
        if r["lang"] in V:
            r["gl"] = score(r["text"], r["lang"], V)
            g[(r["lang"], r["label"], r["src"])].append(r["gl"])
    for r in D:
        if r["lang"] in V:
            r["gl"] = score(r["text"], r["lang"], V)
            g[(r["lang"], "belge", r["k"])].append(r["gl"])
    for k, v in sorted(g.items()):
        print(
            k, len(v), "temiz %.2f" % (sum(x == 0 for x in v) / len(v)), ">=2 %.2f" % (sum(x >= 2 for x in v) / len(v))
        )
    json.dump([r.get("gl", 0) for r in S], open("data/gl_set.json", "w"))
    json.dump([r.get("gl", 0) for r in D], open("data/gl_docs.json", "w"))
    import random

    random.seed(1)
    for r in random.sample([r for r in D if r.get("gl", 0) >= 2 and r["lang"] == "tr"], 4):
        print(">", r["text"][:300])
