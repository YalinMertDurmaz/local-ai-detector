"""Section marks: tuning and measuring. Runs after "final.py yaz".
puan : scores of the tuning documents (data/kal.json) and of the AI passages (data/bol4.json) -> data/bolum_puan.json
ayar : compares variants of the rule on the tuning documents (the rule is the same as sections() in engine.js)
koy  : sets the limit of the chosen rule from the tuning documents only -> data/bolum.json, data/model_py.json
oran : how close the displayed percentage is to the true AI share of a text -> data/oran.json
olc  : wrong sections in the test articles (docs4), and how many inserted AI passages are found -> data/bolum_olcum.json
"""

import sys

KOMUT = sys.argv[1]
sys.argv = ["final.py", "yok"]
sys.path.insert(0, "train")
from final import *
from kural import taban_ham, bolumler
import base64

f32 = lambda s: np.frombuffer(base64.b64decode(s), "<f4")
if KOMUT == "puan":
    R, F = load_all()
    ls = ("13", "17")
    D = Data(R, F, ls)
    del F
    c0 = cols(ls)
    C = 0.002
    N = len(R)
    K = json.load(open("data/kal.json")) + json.load(open("data/kal_en.json"))
    FK = np.concatenate(
        [np.load("data/f_kal.npy", mmap_mode="r")[:, c0], np.load("data/f_kal_en.npy", mmap_mode="r")[:, c0]]
    )
    s = np.full(len(K), np.nan)
    dis = np.array([str(r["disla"]) for r in K])
    out = {}
    fin = Fit(D, np.ones(N, bool), C)
    for ad, cik in (
        ("None", ()),
        ("pdf2", ("pdf2_tr", "pdf2_en")),
        ("pdf_tr", ("pdf_tr_pdf_tr", "pdf_tr_pdf_en")),
        ("openalex", ("openalex_de",)),
        ("peer", ("peerread", "pdf_peer_en")),
    ):
        I = np.where([d.startswith(ad) for d in dis])[0]
        m = fin if not cik else Fit(D, ~np.isin(D.src, cik), C)
        for i in I:
            s[i] = puan(m, K[i]["lang"], FK[i][None])[0]
        print(ad, len(I), round(float(np.nanmean(s[I])), 2), flush=True)
    assert not np.isnan(s).any()
    out["kal"] = s.round(4).tolist()
    B = json.load(open("data/bol4.json"))
    FB = np.load("data/f_bol4.npy")[:, c0]
    fa = np.array([(FAM(r["gen"]) or "") if y else "" for r, y in zip(R, D.y)])
    m = Fit(D, fa != "Claude", C)
    out["bol4"] = [round(float(puan(m, r["lang"], x[None])[0]), 4) for r, x in zip(B, FB)]
    out["bol4_son"] = [round(float(puan(fin, r["lang"], x[None])[0]), 4) for r, x in zip(B, FB)]
    # sınav belgeleri, geldikleri derlemeyi hiç görmemiş katmanla: yanlış alarmın en kötü hâli
    K = json.load(open("data/docs4.json"))
    F4 = np.fromfile("data/f_docs4.f32", "<f4").reshape(len(K), -1)
    s = np.full(len(K), np.nan)
    kk = np.array([r["k"].split("/")[0] for r in K])
    for ad, cik in (("dergi", list(DP)), ("bilisim", ["peerread", "pdf_peer_en"]), ("oa", ["openalex_de"])):
        m = Fit(D, ~np.isin(D.src, cik), C)
        for i in np.where(kk == ad)[0]:
            s[i] = puan(m, K[i]["lang"], F4[i][None])[0]
    assert not np.isnan(s).any()
    out["sinav_disi"] = s.round(4).tolist()
    json.dump(out, open("data/bolum_puan.json", "w"))
    sys.exit()
J = json.load(open("data/final.json"))
THR = {l: J["T"][l][0]["ai"] for l in ("tr", "en", "de")}


def belgeler(K, s, ek=()):
    """parçalar -> birim -> belge: [(eşik fazlası, dil)] sıralı"""
    U = {}
    for r, x in zip(K, s):
        q = U.setdefault(
            (r["doc"], r["unit"]), [0.0, 0, r["lang"], r["words"], r.get("k") or r.get("gen") or r["dl"], r.get("dl")]
        )
        n = len(r["text"].split())
        q[0] += x * n
        q[1] += n
    G = collections.OrderedDict()
    for (d, u), v in sorted(U.items(), key=lambda t: (t[0][0], t[0][1])):
        G.setdefault((d, v[4], v[5]), []).append((v[0] / v[1] - THR[v[2]][bk(v[3])], v[2]))
    return G


from scipy.stats import norm as N01

AGIRLIK = "esit"  # her kaynak ve model eşit sayılır; 'boy' ile Türkçede yakalama, örneklerin yarısını veren tek kaynağa göre çıkar


class YZ:
    """yapay AI bölümleri: kaynağını görmemiş katmanın akademik AI puanlarından, tek modelin paragrafları, belge içi benzerlik ölçülen kadar (rho=.35)"""

    def __init__(s):
        R = []
        for n in SETS:
            R += json.load(open(f"data/{n}.json"))
        s.R = R
        s.o = np.load("data/oos.npz")["o"]
        s.G = {}
        for l in THR:
            g = collections.defaultdict(list)
            for i, r in enumerate(R):
                if (
                    r["lang"] == l
                    and r["label"] == "ai"
                    and not r.get("ek")
                    and r["src"] in AIA
                    and MODERN(r)
                    and not np.isnan(s.o[i])
                ):
                    g[(r["src"], r["gen"])].append(s.o[i] - THR[l][bk(r["n"])])
            g = [np.sort(v) for v in g.values() if len(v) >= 15]
            w = np.array([len(v) for v in g], float)
            s.G[l] = (g, w / w.sum() if AGIRLIK == "boy" else np.full(len(g), 1 / len(g)))

    def al(s, rng, l, k, rho=0.35):
        g, w = s.G[l]
        v = g[rng.choice(len(g), p=w)]
        z = np.sqrt(rho) * rng.normal() + np.sqrt(1 - rho) * rng.normal(size=k)
        return [(float(x), l) for x in np.quantile(v, N01.cdf(z))]

    def gercek(s, en=3):
        """gerçekten birlikte yazılmış AI paragrafları: aynı belge, aynı model"""
        g = collections.defaultdict(list)
        for i, r in enumerate(s.R):
            if r["label"] == "ai" and r["src"] in ("aet", "gen26") and not np.isnan(s.o[i]):
                g[(r["lang"], r["src"], r["gen"], str(r["group"]))].append(
                    (float(s.o[i] - THR[r["lang"]][bk(r["n"])]), r["lang"])
                )
        return {k: v for k, v in g.items() if len(v) >= en}


def yerlestir(rng, H, A):
    p = rng.integers(0, len(H) + 1)
    return H[:p] + A + H[p:], p


def kapsam(B, E, p, k):
    h = np.zeros(len(E), bool)
    for a, z, _ in bolumler(B, E):
        h[a:z] = 1
    t = np.array([e >= 0 for e, _ in E])
    return t[p : p + k].mean(), (h | t)[p : p + k].mean(), h[p : p + k].any(), h.sum() - h[p : p + k].sum()


def esik_koy(B, Kd, alfa):
    """en yüksek toplam ~ Gumbel: P(M<=t|n)=exp(-n*A*exp(-th*t)). Eğim kuyruktan, sabit gözlenen yanlış belge payından."""
    for l in THR:
        D_ = [E for (d, k, dl), E in Kd.items() if dl == l and len(E) >= 5]
        mx = np.array([max([s for *_, s in bolumler(B, E, 0.0)], default=0.0) for E in D_])
        n = np.array([max(len(E), B["nmin"]) for E in D_])
        u = np.quantile(mx, 0.7)
        th = 1 / max(0.3, (mx[mx > u] - u).mean())
        r = mx - np.log(n / B["nmin"]) / th
        B["esik"][l] = [round(float(np.quantile(r, 1 - alfa)), 3), round(float(1 / th), 3)]
        B.setdefault("_", {})[l] = (
            len(D_),
            int(n.sum()),
            {
                f"{a}-{z}": (
                    int(((n >= a) & (n < z)).sum()),
                    round(float((r[(n >= a) & (n < z)] > B["esik"][l][0]).mean()), 3),
                )
                for a, z in ((20, 21), (21, 40), (40, 80), (80, 500))
                if ((n >= a) & (n < z)).any()
            },
        )


def kur(d, g, Kd, kopma=6.0, alfa=0.05, en=3, tavan=2.0, n0=8, sinir=1.5, nmin=20):
    B = dict(en=en, d=d, kopma=kopma, tavan=tavan, g=g, n0=n0, sinir=sinir, nmin=nmin, taban={}, esik={})
    for l in THR:
        B["taban"][l] = round(
            float(
                np.mean(
                    [taban_ham(E, {x: 0.0 for x in THR}) for (_, k, dl), E in Kd.items() if dl == l and len(E) >= 8]
                )
            ),
            3,
        )
    esik_koy(B, Kd, alfa)
    return B


ORT = json.load(open("data/ortak.json"))


def ayar_belgeleri():
    return {
        k: v
        for k, v in belgeler(
            json.load(open("data/kal.json")) + json.load(open("data/kal_en.json")),
            json.load(open("data/bolum_puan.json"))["kal"],
        ).items()
        if k[0] not in ORT["ayar"]
    }


if KOMUT == "ayar":
    Kd = ayar_belgeleri()
    Y = YZ()
    for l in THR:
        x = [e for (d, k, dl), E in Kd.items() if dl == l for e, L in E if L == l]
        print(
            l,
            "ayar belgesi",
            sum(k[2] == l for k in Kd),
            "paragraf",
            len(x),
            "tek tek yanlış",
            round(np.mean(np.array(x) >= 0), 4),
        )
    for d, g, ko in (
        (2, 0.5, 99),
        (2, 0.5, 10),
        (2, 0.5, 8),
        (2, 0.5, 6),
        (2, 0.5, 4),
        (2.5, 0.5, 8),
        (2.5, 0.5, 6),
        (2.5, 0.5, 4),
    ):
        B = kur(d, g, Kd, ko)
        print(f"d={d} g={g} kopma={ko}")
        for l in THR:
            H = [E for (dd, k, dl), E in Kd.items() if dl == l and len(E) >= 15]
            rng = np.random.default_rng(5)
            o = []
            for k in (3, 4, 5, 8, 20):
                v = [kapsam(B, *yerlestir(rng, H[rng.integers(len(H))], Y.al(rng, l, k)), k) for _ in range(300)]
                o.append(f"{k}: %.2f>%.2f +%.1f" % (*np.mean([x[:2] for x in v], 0), np.mean([x[3] for x in v])))
            for k in (5, 10, 40):
                v = [kapsam(B, Y.al(rng, l, k), 0, k) for _ in range(300)]
                o.append(f"tümü {k}: %.2f>%.2f" % tuple(np.mean([x[:2] for x in v], 0)))
            v = []
            for _ in range(300):  # iki AI bölümü arasında 5 insan paragrafı: kaçı içeride kalıyor
                h = H[rng.integers(len(H))]
                a, c = Y.al(rng, l, 6), Y.al(rng, l, 6)
                p = rng.integers(0, len(h) - 5)
                E = h[:p] + a + h[p : p + 5] + c + h[p + 5 :]
                t = np.zeros(len(E), bool)
                for y, z, _ in bolumler(B, E):
                    t[y:z] = 1
                v.append(t[p + 6 : p + 11].mean())
            print("  ", l, B["esik"][l], " | ".join(o), "arada %.2f" % np.mean(v), B["_"][l][2], flush=True)

SEC = dict(
    d=2, g=0.5
)  # ayar belgelerinde: kısa bölümde kayıp yok, komşu insan paragrafına taşma ortalama bir paragrafın altında
if KOMUT == "koy":
    B = kur(Kd=ayar_belgeleri(), **SEC)
    print(B)
    B.pop("_")
    json.dump(B, open("data/bolum.json", "w"))
    M = J["M"]
    M["bolum"] = B
    json.dump(M, open("data/model_py.json", "w"))
if KOMUT == "olc":
    from scipy.stats import beta

    B = json.load(open("data/bolum.json"))
    M = J["M"]
    w, sd, b = f32(M["probe"]["w"]), f32(M["probe"]["sd"]), M["probe"]["b"]
    mu = {l: f32(M["langs"][l]["mu"]) for l in THR}
    K = json.load(open("data/docs4.json"))
    F = np.fromfile("data/f_docs4.f32", "<f4").reshape(len(K), -1)
    PB = json.load(open("data/bolum_puan.json"))
    at = lambda G: {k: v for k, v in G.items() if k[0] not in ORT["sinav"]}
    G = at(belgeler(K, [float(np.clip((x - mu[r["lang"]]) / sd, -6, 6) @ w + b) for r, x in zip(K, F)]))
    O = dict(insan={}, yeni={}, boy={}, gercek={}, yapay={})
    ci = lambda a, n: (
        round(float(beta.ppf(0.025, a, n - a + 1)) if a else 0.0, 4),
        round(float(beta.ppf(0.975, a + 1, n - a)) if a < n else 1.0, 4),
    )
    X = {k: [(E, bolumler(B, E)) for (d, kk, dl), E in G.items() if kk == k] for k in dict.fromkeys(x[1] for x in G)}
    for k, v in X.items():
        a = sum(bool(S) for E, S in v)
        O["insan" if k.endswith("old") else "yeni"][k] = (
            len(v),
            a,
            ci(a, len(v)),
            sum(len(E) for E, S in v),
            sum(z - y for E, S in v for y, z, _ in S),
        )
        print(k, O["insan" if k.endswith("old") else "yeni"][k])
    # derlemesi hiç görülmemiş olsaydı: (belge, yanlış bölüm çıkan, aralık, yanlış işaretlenen paragraf payı)
    O["derlemesiz"] = {}
    Gd = at(belgeler(K, PB["sinav_disi"]))
    for k in [k for k in X if k.endswith("old")]:
        v = [E for (d, kk, dl), E in Gd.items() if kk == k]
        a = sum(bool(bolumler(B, E)) for E in v)
        L = k.split("/")[1]
        O["derlemesiz"][k] = (len(v), a, ci(a, len(v)), float(np.mean([e >= 0 for E in v for e, l in E if l == L])))
        print("derlemesiz", k, O["derlemesiz"][k])
    # ayar belgeleri: eşik seçilirken bakılmayan, derlemesi görülmemiş belgelerde paragraf yanlış alarmı
    O["ayar"] = {}
    KD = ayar_belgeleri()
    for ad, sec in (
        ("tr", lambda k: k[2] == "tr"),
        ("en_dergi", lambda k: k[2] == "en" and k[0].startswith("pdf:")),
        ("en_bilisim", lambda k: k[0].startswith("peer:")),
        ("de", lambda k: k[2] == "de"),
    ):
        v = [E for k, E in KD.items() if sec(k)]
        L = ad[:2]
        O["ayar"][ad] = (
            len(v),
            float(np.mean([e >= 0 for E in v for e, l in E if l == L])),
            sum(bool(bolumler(B, E)) for E in v),
        )
        print("ayar", ad, O["ayar"][ad])
    # tez uzunluğu: aynı dildeki insan yazısı makaleler uç uca eklenir
    rng = np.random.default_rng(8)
    O["uzun"] = {}
    for l in THR:
        v = [E for k, z in X.items() if k.endswith(f"/{l}/old") for E, S in z]
        n = 0
        for _ in range(2000):
            E = []
            while len(E) < 130:
                E = E + v[rng.integers(len(v))]
            n += bool(bolumler(B, E[:130]))
        O["uzun"][l] = n / 2000
    print("130 paragraf", O["uzun"])
    ins = [(E, S) for k, v in X.items() if k.endswith("old") for E, S in v]
    for a, z in ((5, 20), (20, 40), (40, 80), (80, 999)):
        q = [bool(S) for E, S in ins if a <= len(E) < z]
        O["boy"][f"{a}-{z}"] = (len(q), sum(q))
        print("  uzunluk", a, z, len(q), sum(q))
    H = {l: [E for k, v in X.items() if k.endswith(f"/{l}/old") for E, S in v if len(E) >= 15] for l in THR}
    Y = YZ()

    def yer(l, secen, k=None, N=600):
        rng = np.random.default_rng(12)
        v = []
        for t in range(N):
            A = secen(rng, t)
            v.append(kapsam(B, *yerlestir(rng, H[l][rng.integers(len(H[l]))], A), len(A)))
        return [round(float(x), 3) for x in np.mean([list(map(float, x)) for x in v], 0)]

    O["esit"] = {l: float(np.mean([(v >= 0).mean() for v in Y.G[l][0]])) for l in THR}
    print("her kaynak ve model eşit, tek paragraf yakalama", O["esit"])
    O["ayar_n"] = len(KD)
    for l in THR:
        for k in (2, 3, 5, 8, 15):
            O["yapay"][f"{l}/{k}"] = yer(l, lambda rng, t: Y.al(rng, l, k), N=1500)
            print(l, k, "paragraf: tek tek, birlikte, bölüm bulundu, taşan", O["yapay"][f"{l}/{k}"], flush=True)
        v = []
        rng = np.random.default_rng(13)
        for _ in range(1000):  # iki AI bölümü arasında 5 insan paragrafı
            h = [E for E in H[l] if len(E) >= 20]
            h = h[rng.integers(len(h))]
            p = rng.integers(0, len(h) - 5)
            E = h[:p] + Y.al(rng, l, 6) + h[p : p + 5] + Y.al(rng, l, 6) + h[p + 5 :]
            t = np.zeros(len(E), bool)
            for y, z, _ in bolumler(B, E):
                t[y:z] = 1
            v.append(t[p + 6 : p + 11].mean())
        O["yapay"][f"{l}/ara"] = float(np.mean(v))
        print(l, "iki bölüm arasında içeride kalan insan paragrafı", round(np.mean(v), 3))
    g = Y.gercek()
    KB = json.load(open("data/bol4.json"))
    dizi = {}
    for (l, s_, gen, gr), v in g.items():
        dizi.setdefault(f"{l}/{s_}", []).append(v)
    for ad in ("bol4", "bol4_son"):
        for (d, gen, _), E in belgeler(KB, PB[ad]).items():
            dizi.setdefault(f"{E[0][1]}/{ad}", []).append(E)
    for k, v in sorted(dizi.items()):
        l = k[:2]
        O["gercek"][k] = (
            len(v),
            sum(map(len, v)),
            *yer(l, lambda rng, t: list(v[t % len(v)]), N=len(v) * max(8, 600 // len(v))),
        )
        print("gerçek bölümler", k, O["gercek"][k], flush=True)
        # paragraf başına pay; aralık, bölümler yeniden örneklenerek
        rng = np.random.default_rng(14)
        q = np.array(
            [
                (
                    len(A),
                    np.mean(
                        [
                            kapsam(B, *yerlestir(rng, H[l][rng.integers(len(H[l]))], list(A)), len(A))[1]
                            for _ in range(40)
                        ]
                    ),
                    np.mean([e >= 0 for e, _ in A]),
                )
                for A in v
            ]
        )
        pay = lambda q, c: float(np.sum(q[:, 0] * q[:, c]) / q[:, 0].sum())
        bt = [pay(q[rng.integers(0, len(q), len(q))], 1) for _ in range(3000)]
        O.setdefault("gercek_par", {})[k] = (pay(q, 2), pay(q, 1), *map(float, np.quantile(bt, [0.025, 0.975])))
        print("   paragraf başına: tek tek, birlikte, aralık", np.round(O["gercek_par"][k], 3), flush=True)
    json.dump(O, open("data/bolum_olcum.json", "w"))

if KOMUT == "oran":
    B = json.load(open("data/bolum.json"))
    M = J["M"]
    w, sd, b = f32(M["probe"]["w"]), f32(M["probe"]["sd"]), M["probe"]["b"]
    mu = {l: f32(M["langs"][l]["mu"]) for l in THR}
    K = json.load(open("data/docs4.json"))
    F = np.fromfile("data/f_docs4.f32", "<f4").reshape(len(K), -1)
    G = {
        k: v
        for k, v in belgeler(K, [float(np.clip((x - mu[r["lang"]]) / sd, -6, 6) @ w + b) for r, x in zip(K, F)]).items()
        if k[0] not in ORT["sinav"] and k[1].endswith("/old")
    }
    Y = YZ()
    O = {}

    def pay(E):
        t = np.array([e >= 0 for e, _ in E])
        for a, z, _ in bolumler(B, E):
            t[a:z] = 1
        return float(t.mean())

    for l in THR:
        H = [E for (d, k, dl), E in G.items() if k.split("/")[1] == l and len(E) >= 10]
        rng = np.random.default_rng(21)
        O[l] = {}
        for q in (0, 0.25, 0.5, 0.75, 1.0):
            g = []
            for t in range(len(H) if q == 0 else 1500):
                h = H[t] if q == 0 else H[rng.integers(len(H))][:40]
                n = len(h)
                k = round(q * n)
                if q == 0:
                    E = h
                elif q == 1:
                    E = Y.al(rng, l, n)
                else:
                    p = rng.integers(0, n - k + 1)
                    E = h[:p] + Y.al(rng, l, k) + h[p + k :]
                g.append(pay(E))
            O[l][str(q)] = [round(float(x), 4) for x in (np.mean(g), *np.quantile(g, [0.1, 0.5, 0.9]))]
        print(l, O[l])
    json.dump(O, open("data/oran.json", "w"))
