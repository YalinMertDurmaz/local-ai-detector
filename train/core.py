"""Core of the training: sources, folds and cross-validation by SOURCE (the score of a text comes from a model that has never seen the source of that text)."""

import json, numpy as np, collections, sys, os, warnings

warnings.filterwarnings("ignore")
sys.path.insert(0, "train")
from feat import *
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.preprocessing import normalize
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score

NF = 2**17
B = [100, 160, 10**9]
bk = lambda w: next(i for i, b in enumerate(B) if w < b)
BAD = {"snoozy", "wizard", "llama", "mistral"}
ACA = {
    "pubmed",
    "dergi",
    "aet",
    "dergipark_tr",
    "dergipark_en",
    "peerread",
    "cheat",
    "textsight",
    "pratama",
    "vernsy_springernature",
    "pdf_tr_pdf_tr",
    "pdf_tr_pdf_en",
    "pdf_peer_en",
    "pdf2_tr",
    "pdf2_en",
    "openalex_de",
    "doab_de",
    "dergi_muh",
    "dergi_fen",
    "dergi_22",
    "drx_h",
}
# akademik AI kaynakları (hedef tür)
AIA = {
    "gen26",
    "gen26b",
    "gen3",
    "deuni",
    "aet",
    "pratama",
    "textsight",
    "acmc",
    "faid",
    "cheat",
    "slop",
    "dpsoru",
    "kultur",
    "uunan",
    "drx",
    "wild48",
}
SETS = ("all", "extra5", "gen3", "extra6", "extra7", "extra7b")
# Katlar. Kardeş kaynaklar (aynı isteklerle üretilen gen26, gen26b, gen3) tek kattadır; ayrı katlara konunca yakalama oranı olduğundan yüksek çıkıyordu (3. denetim).
FOLD = {
    "tr": [
        ("aet",),
        ("dergi", "dergipark_tr", "dergi_22"),
        ("pdf_tr_pdf_tr", "pdf_tr_pdf_en", "trsyn", "uunan"),
        ("pdf2_tr", "pdf2_en", "iz", "slop"),
        ("bilkent", "arena", "trgpt4o"),
        ("wikitr", "wild", "wild48", "wild48q"),
        ("kultur",),
        ("dpsoru",),
        ("c4tr",),
        ("dergi_muh", "dergi_fen"),
        ("gen26", "gen26b", "gen3"),
    ],
    "en": [
        ("textsight",),
        ("pratama",),
        ("pubmed", "acmc"),
        ("slop",),
        ("peerread", "pdf_peer_en", "faid"),
        ("dergi", "dergipark_en", "dergi_22", "pdf_tr_pdf_en", "pdf_tr_pdf_tr", "arena"),
        ("pdf2_en", "pdf2_tr"),
        ("cheat",),
        ("dergi_muh", "dergi_fen"),
        ("gen26", "gen26b", "gen3"),
        ("drx", "drx_h"),
    ],
    "de": [
        ("slop", "vernsy_wikimedia"),
        ("m4_dewiki",),
        ("vernsy_springernature", "arena"),
        ("openalex_de",),
        ("vernsy_taz", "vernsy_zeitonline"),
        ("vernsy_wikipedia", "deuni"),
        ("doab_de", "wild", "wild48", "wild48q"),
        ("gen26", "gen26b", "gen3"),
        ("drx", "drxg", "drx_h"),
        ("idea", "idea5", "idea_h"),
    ],
}


def load():
    R = json.load(open("data/set.json"))
    z = np.load("data/emb.npz")
    n = int(z["done"])
    R = R[:n]
    E = [z["E"][:n]]
    L = [z["L"][:n]]
    GL = json.load(open("data/gl_set.json"))[:n]
    for nm in ("extra", "extra2", "extra3", "extra4"):
        if os.path.exists(f"data/emb{nm}.npz"):
            zx = np.load(f"data/emb{nm}.npz")
            m = int(zx["done"])
            R += json.load(open(f"data/{nm}.json"))[:m]
            E.append(zx["E"][:m])
            L.append(zx["L"][:m])
            GL += [0] * m
    d = json.load(open("data/docs.json"))
    zz = np.load("data/embdocs.npz")
    add = [
        i
        for i, r in enumerate(d[: int(zz["done"])])
        if r["split"] == "tr" and r["year"] <= 2021 and len(r["text"].split()) >= 55
    ]
    R += [
        dict(
            lang=d[i]["lang"],
            label="human",
            gen="human",
            src="pdf_" + d[i]["k"].split("/")[0] + "_" + d[i]["lang"],
            genre="body",
            group=d[i]["doc"],
            text=d[i]["text"],
            n=len(d[i]["text"].split()),
        )
        for i in add
    ]
    E.append(zz["E"][add])
    L.append(zz["L"][add])
    GL += [0] * len(add)
    E = np.vstack(E)
    L = np.concatenate(L)
    K = [
        i
        for i, r in enumerate(R)
        if not (r["src"].startswith("vernsy") and r["gen"] in BAD)
        and not (r["src"] == "faid" and r["label"] == "human")
        and not (r["src"] in ("dergi", "dergipark_en", "dergipark_tr") and GL[i] >= 1)
        and r["label"] != "wild"
    ]
    return [R[i] for i in K], E[K], L[K]


hv = HashingVectorizer(analyzer=grams, n_features=NF, alternate_sign=False, norm=None)


def X(ms):
    M = hv.transform(ms).astype("f4")
    M.data = 1 + np.log(M.data)
    return normalize(M)


def prep(R):
    for r in R:
        if "tk" not in r:
            r["nn"] = norm(r["text"])
            r["tk"] = toks(r["nn"], r["lang"])
            r["st"] = style(r["nn"], r["lang"])


def weights(rows, y):
    """kaynaklar eşitlenir, hedef tür (akademik) iki kat; iki sınıf eşit"""
    c = collections.Counter((r["src"], r["label"], r["gen"]) for r in rows)
    s = collections.Counter()
    w = np.array([c[(r["src"], r["label"], r["gen"])] ** -0.5 for r in rows])
    for r, v in zip(rows, w):
        s[(r["src"], r["label"])] += v
    w = np.array(
        [
            v
            * s[(r["src"], r["label"])] ** -0.5
            * (2 if (r["src"] in ACA if r["label"] == "human" else r["src"] in AIA) else 1)
            for r, v in zip(rows, w)
        ]
    )
    for k in (0, 1):
        w[y == k] *= len(rows) / 2 / w[y == k].sum()
    return w


def fit_ng(rows, y, w, V=3000, C=0.3):
    df = collections.Counter()
    sr = collections.defaultdict(set)
    for r in rows:
        for t in set(r["tk"]):
            df[t] += 1
            sr[t].add((r["src"], r["label"]))
    vo = set(sorted((t for t in df if len(sr[t]) >= 4 and len(t) > 1), key=lambda t: -df[t])[:V])
    return vo, LogisticRegression(C=C, max_iter=400).fit(X([mask(r["tk"], vo) for r in rows]), y, sample_weight=w)


def ng(m, rows):
    return m[1].decision_function(X([mask(r["tk"], m[0]) for r in rows]))


def fit_pr(e, y, w, C):
    mu, sd = e.mean(0), e.std(0) + 1e-3
    return mu, sd, LogisticRegression(C=C, max_iter=500).fit((e - mu) / sd, y, sample_weight=w)


def pr(m, e):
    return m[2].decision_function((e - m[0]) / m[1])


def zs(S, sm, ss):
    return np.clip((S - sm) / ss, -3, 3)


def fit_comb(F, y, w, C=0.05):
    return LogisticRegression(C=C, max_iter=500).fit(F, y, sample_weight=w)


def thr(s, wd, q, sw=60):
    g = np.quantile(s, q)
    return [
        (
            float((np.quantile(s[wd == b], q) * (wd == b).sum() + g * sw) / ((wd == b).sum() + sw))
            if (wd == b).sum() > 20
            else float(g)
        )
        for b in range(3)
    ]


class Lang:
    def __init__(s, lg, R, E, L):
        I = [i for i, r in enumerate(R) if r["lang"] == lg and r["label"] in ("human", "ai")]
        s.lg = lg
        s.rows = [R[i] for i in I]
        prep(s.rows)
        s.e = E[I]
        s.l = L[I]
        s.y = np.array([r["label"] == "ai" for r in s.rows]).astype(int)
        s.S = np.array([r["st"] for r in s.rows])
        s.w = weights(s.rows, s.y)
        s.wd = np.array([bk(r["n"]) for r in s.rows])
        s.src = np.array([r["src"] for r in s.rows])
        s.H = (s.y == 0) & np.isin(s.src, list(ACA))
        s.A = s.y == 1
        s.sm, s.ss = s.S[s.H].mean(0), s.S[s.H].std(0) + 1e-6
        s.Z = zs(s.S, s.sm, s.ss)
        s.f = np.full(len(I), -1)
        for k, g in enumerate(FOLD[lg]):
            s.f[np.isin(s.src, g)] = k
        miss = set(s.src[s.f < 0])
        if miss:
            print("katsız kaynak", lg, miss)
            s.f[s.f < 0] = 0
        s.nf = len(FOLD[lg])

    def oos(s, CP, CN=0.3):
        P = {c: np.zeros(len(s.y)) for c in CP}
        N = np.zeros(len(s.y))
        for k in range(s.nf):
            tr = np.where(s.f != k)[0]
            te = np.where(s.f == k)[0]
            if not len(te):
                continue
            rr = [s.rows[i] for i in tr]
            w = weights(rr, s.y[tr])
            m = fit_ng(rr, s.y[tr], w, C=CN)
            N[te] = ng(m, [s.rows[i] for i in te])
            for c in CP:
                P[c][te] = pr(fit_pr(s.e[tr], s.y[tr], w, c), s.e[te])
        return P, N

    def stack(s, F, C=0.05):
        o = np.zeros(len(s.y))
        for k in range(s.nf):
            a, b = s.f != k, s.f == k
            if b.any():
                o[b] = fit_comb(F[a], s.y[a], s.w[a], C).decision_function(F[b])
        return o

    def srcmean(s, hit, sel):
        return float(np.mean([hit[sel & (s.src == x)].mean() for x in dict.fromkeys(s.src[sel])]))
