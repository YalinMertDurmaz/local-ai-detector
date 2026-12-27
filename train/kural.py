"""The decision rules in Python: same results as sections, araliklar and isaretler in app/engine.js (tests/bolum.test.py, tests/cumle.test.py)."""

import collections, numpy as np

bk = lambda n: 0 if n < 100 else 1 if n < 160 else 2


def taban_ham(E, tb):
    r = sorted(e - tb[l] for e, l in E)[: max(1, len(E) // 2)]
    return sum(r) / len(r)


def bolumler(B, E, esik=None):
    """engine.js sections ile aynı; esik None ise n'ye göre hesaplanır"""
    n = len(E)
    if n < B["en"]:
        return []
    u = max(-B["sinir"], min(B["sinir"], n / (n + B["n0"]) * taban_ham(E, B["taban"])))
    X = [min(e, B["tavan"]) + B["d"] - B["g"] * u for e, _ in E]
    if esik is None:
        l = collections.Counter(l for _, l in E).most_common(1)[0][0]
        esik = B["esik"][l][0] + B["esik"][l][1] * np.log(max(n, B["nmin"]) / B["nmin"])
    O = []
    m = B["en"]

    def ara(p, q):
        # en yüksek toplam; bölüm yalnız katkısı artı olan paragrafla başlar ve biter, içinde toplam 'kopma'dan çok düşüş olursa orada kesilir
        best = esik
        bi = None
        for i in range(p, q - m + 1):
            if X[i] <= 0:
                continue
            t = 0.0
            mx = 0.0
            for j in range(i, q):
                t += X[j]
                if t <= 0 or mx - t > B["kopma"]:
                    break
                if t > mx:
                    mx = t
                if X[j] > 0 and j - i + 1 >= m and t > best:
                    best = t
                    bi = (i, j + 1)
        if bi:
            O.append((*bi, float(best)))
            ara(p, bi[0])
            ara(bi[1], q)

    ara(0, n)
    return sorted(O)


def araliklar(x, en, esik):
    """engine.js araliklar ile aynı"""
    O = []

    def ara(p, q):
        m = esik
        b = None
        for i in range(p, q - en + 1):
            if x[i] <= 0:
                continue
            t = 0.0
            for j in range(i, q):
                t += x[j]
                if t <= 0:
                    break
                if x[j] > 0 and j - i + 1 >= en and t > m:
                    m = t
                    b = (i, j)
        if b:
            O.append(b)
            ara(p, b[0])
            ara(b[1] + 1, q)

    ara(0, len(x))
    return O


def kat(B, s, n, ai):
    k = np.minimum(n, B["doy"]) / 30.0
    x = np.clip(s, -B["tavan"], B["tavan"])
    return ((-x - B["dA"]) if ai else (x - B["dH"])) * k


def isaretler(B, l, s, n, ai):
    """ai: 0 paragraf işaretsiz, 1 paragraf işaretli, 2 yalnız işaretli bölümün içinde"""
    m = np.full(len(s), bool(ai))
    for a, z in araliklar(
        kat(B, np.asarray(s, float), np.asarray(n), ai),
        B["en"],
        B["bol"] if ai == 2 else B["dil"][l]["hu" if ai else "ai"],
    ):
        m[a : z + 1] = not ai
    return m


def enyuksek(B, s, n, ai):
    """en güçlü aralığın toplamı (yoksa 0)"""
    x = kat(B, np.asarray(s, float), np.asarray(n), ai)
    b = 0.0
    en = B["en"]
    for i in range(len(x) - en + 1):
        if x[i] <= 0:
            continue
        t = 0.0
        for j in range(i, len(x)):
            t += x[j]
            if t <= 0:
                break
            if x[j] > 0 and j - i + 1 >= en:
                b = max(b, t)
    return b
