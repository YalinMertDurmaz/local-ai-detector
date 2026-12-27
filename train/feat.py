"""Text -> features. Must behave exactly like app/engine.js."""

import re, unicodedata, math

CIT = re.compile(r"\[[0-9][0-9,;\s\-]*\]|\((?:[^()]{0,120}?\b(?:19|20)[0-9]{2}[a-z]?[^()]{0,40}?)\)")
URL = re.compile(r"(?:https?://|www\.)\S+|doi:\S+", re.I)


def posta(
    m,
):  # içinde "a@b.c" geçen sözcük tümüyle atılır (düzenli ifadeyle yazılınca boşluksuz uzun metinde karesel yavaşlıyordu)
    x = m.group()
    i = x.find("@", 1)
    return " " if i > 0 and x.rfind(".", 0, len(x) - 1) > i + 1 else x


def norm(t):
    t = unicodedata.normalize("NFKC", t).replace("\u00ad", "").replace("\ufeff", "").replace("\u200b", "")
    t = re.sub("[\u2018\u2019\u201a\u201b\u2032\u00b4`]", "'", t)
    t = re.sub("[\u201c\u201d\u201e\u201f\u00ab\u00bb\u2033]", '"', t)
    t = re.sub("[\u2010-\u2015\u2212]", "-", t)
    t = re.sub("[\ue000-\uf8ff\u2022\u25aa\u25cf\u25e6]", " ", t)
    t = re.sub(r"\S+", posta, t) if "@" in t else t
    t = URL.sub(" ", t)
    t = CIT.sub(" ", t)
    t = re.sub(r"[*#_~^|<>{}\\$=+]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return re.sub(r"\( ", "(", re.sub(r" ([.,;:!?)])", r"\1", t))


def low(t, lang):
    if lang == "tr":
        t = t.replace("I", "ı").replace("İ", "i")
    return t.lower().replace("i\u0307", "i")


TOK = re.compile(r"[^\W\d_]+|\d+(?:[.,]\d+)*|[.,;:!?()\"'\-%/]")


def toks(n, lang):
    return ["0" if x[0].isdigit() else x for x in TOK.findall(low(n, lang))]


def mask(tk, vocab):
    return [w if (len(w) == 1 or w in vocab) else "~" + w[-3:] for w in tk]


def grams(m):
    o = []
    L = len(m)
    for i in range(L):
        o.append(m[i])
        if i + 1 < L:
            o.append(m[i] + " " + m[i + 1])
        if i + 2 < L:
            o.append(m[i] + " " + m[i + 1] + " " + m[i + 2])
    return o


SENT = re.compile(r'(?<=[.!?])["\')]*\s+(?=[^\W\d_a-zçğıöşüäß]|["\'(]|\d)')


def sents(n):
    p = [s for s in SENT.split(n) if s.strip()]
    o = []
    for s in p:
        if o and (
            len(o[-1].split()) < 4
            or re.search(
                r"\b(?:vb|vd|bkz|Dr|Prof|bzw|usw|ca|vgl|Abb|Tab|Nr|Fig|Eq|et al|al|e\.g|i\.e|z\.B|d\.h|No|Şek|Bd|S|Hrsg)\.$",
                o[-1],
            )
        ):
            o[-1] += " " + s
        else:
            o.append(s)
    return o


STY = [
    "slen",
    "scv",
    "ttr",
    "wlen",
    "comma",
    "semi",
    "colon",
    "paren",
    "dash",
    "quote",
    "digit",
    "longw",
    "smin",
    "smax",
]


def style(n, lang):
    tk = toks(n, lang)
    w = [x for x in tk if x[0].isalpha()]
    W = max(1, len(w))
    sl = [max(1, len([x for x in toks(s, lang) if x[0].isalpha()])) for s in sents(n)] or [W]
    mu = sum(sl) / len(sl)
    sd = math.sqrt(sum((x - mu) ** 2 for x in sl) / len(sl))
    f = w[:100]
    c = lambda ch: 100 * sum(1 for x in tk if x in ch) / W
    return [
        mu,
        sd / mu,
        len(set(f)) / max(1, len(f)),
        sum(map(len, w)) / W,
        c(","),
        c(";"),
        c(":"),
        c("("),
        c("-"),
        c('"'),
        c("0"),
        100 * sum(len(x) > 9 for x in w) / W,
        min(sl) / mu,
        max(sl) / mu,
    ]
