"""Sentence marks: which sentences of a paragraph look AI-written. The paragraph layer (final.py) and the section marks (bolum.py) stay as they are; this second layer only separates sentences.
girdi : training paragraphs (T), mixed paragraphs with AI sentences inside human ones and the other way round (X), passages by Claude (B), test (D) and tuning (K) documents -> data/cumle/girdi.json
cikar : token mean of every sentence with the full-precision model -> data/cumle/S.npy, I.npy, P.npy (resumes if interrupted)
dene  : sentence scores for texts whose human and AI source are both unseen -> data/cumle/dene.json
yaz   : final layer; limits come from the tuning documents and from scores of unseen sources only -> data/cumle.json
kayma : offset between the 8-bit model in the browser and the full-precision model
olc   : wrong marks in human articles, AI sentences found, displayed percentage -> data/cumle_olcum.json, data/oran.json
"""

import sys, os

KOMUT = sys.argv[1] if len(sys.argv) > 1 else "yok"
_A = sys.argv
sys.argv = ["final.py", "yok"]
sys.path.insert(0, "train")
from final import *
from kural import *
import base64, random

KL = "data/cumle/"
LG = ("tr", "en", "de")
f32 = lambda s: np.frombuffer(base64.b64decode(s), "<f4")
CK = 1e-3
# d: cümle başına düşülen pay, tavan: tek cümlenin puanı en çok bu kadar sayılır, doy: bu kadar belirteçten sonra cümlenin ağırlığı artmaz, en: en az cümle
# bol: işaretli bölümün içinde kalan, tek başına işaretlenmemiş paragrafta insan cümlelerini dışarıda bırakma sınırı (yüksek: komşuları zaten AI'ye işaret ediyor)
KUR = dict(dH=1.0, dA=0.0, tavan=5.0, doy=45, en=2, bol=12.0)
if KOMUT in ("girdi", "cikar"):
    import runpy

    runpy.run_path(f"train/cumle_{KOMUT}.py")
    sys.exit()
O = json.load(open(KL + "girdi.json"))
S = np.load(KL + "S.npy", mmap_mode="r")
I = np.load(KL + "I.npy")
P = np.load(KL + "P.npy", mmap_mode="r")
sj, sq, sy, sn = I.T
tl = np.array([o["lang"] for o in O])
sl = tl[sj]
sset = np.array([o["set"] for o in O])[sj]
ok = sn >= 4
J = json.load(open("data/final.json"))
THR = {l: J["T"][l][0]["ai"] for l in LG}
f_ = J["M"]["probe"]
w0, sd0, b0 = f32(f_["w"]), f32(f_["sd"]), f_["b"]
MU = {l: f32(J["M"]["langs"][l]["mu"]) for l in LG}
ix_ = np.array([LG.index(x) for x in sl])
src = [set(o["src"]) for o in O]


def oz(k, mu=MU, sd=sd0):
    X = np.asarray(S[k], "f4")
    X -= np.stack([mu[l] for l in LG])[ix_[k]]
    X /= sd
    return np.clip(X, -6, 6, out=X)


def puanla(k, w, b, mu=MU, sd=sd0):
    return (
        np.concatenate([oz(k[a : a + 20000], mu, sd) @ w + b for a in range(0, len(k), 20000)])
        if len(k)
        else np.zeros(0)
    )


nw = lambda t: sum(any(c.isalpha() for c in x) for x in t.split())


def metin_agir():
    """kaynak-etiket öbekleri eşitlenir (kök), akademik iki kat"""
    c = collections.Counter()
    K_ = []
    for o in O:
        k = (o["set"], o["lang"], tuple(o["src"]), o["sp"][0][2] if o["set"] == "T" else o.get("ters"))
        K_.append(k)
        c[k] += 1
    ak = np.array(
        [(o["src"][0] in ACA if o["sp"][0][2] == 0 else o["src"][0] in AIA) if o["set"] == "T" else True for o in O]
    )
    return np.array([c[k] ** -0.5 for k in K_]) * np.where(ak, 2, 1)


MW = metin_agir()
TX = np.where(np.isin(sset, ["T", "X"]) & ok)[0]


def egit(k, C=CK):
    X = oz(k)
    y = sy[k]
    n = np.minimum(sn[k], 45) / 30.0
    t = np.bincount(sj[k], weights=n, minlength=len(O))
    w = n / t[sj[k]] * MW[sj[k]]
    for l in LG:
        for v in (0, 1):
            m = (sl[k] == l) & (y == v)
            w[m] *= len(k) / 6 / w[m].sum()
    m = LogisticRegression(C=C, max_iter=400).fit(X, y, sample_weight=w)
    return m.coef_[0].astype("f4"), float(m.intercept_[0])


# Sınama kümeleri: her biri hem insan hem AI kaynağı içerir, karma paragraf ancak iki kaynağı da dışarıdaysa puanlanır
GR = {
    "tr": [
        ("aet", "pdf_tr_pdf_tr", "pdf_tr_pdf_en", "trsyn", "uunan"),
        ("dergi", "dergipark_tr", "dergi_22", "gen26", "gen26b", "gen3", "bilkent", "arena", "trgpt4o", "dpsoru"),
        (
            "pdf2_tr",
            "pdf2_en",
            "dergi_muh",
            "dergi_fen",
            "iz",
            "slop",
            "wikitr",
            "c4tr",
            "wild",
            "wild48",
            "wild48q",
            "kultur",
        ),
    ],
    "en": [
        ("textsight", "pratama", "pubmed", "acmc", "drx", "drx_h"),
        ("slop", "peerread", "pdf_peer_en", "faid", "cheat"),
        (
            "dergi",
            "dergipark_en",
            "dergi_22",
            "pdf_tr_pdf_en",
            "pdf_tr_pdf_tr",
            "pdf2_en",
            "pdf2_tr",
            "dergi_muh",
            "dergi_fen",
            "gen26",
            "gen26b",
            "gen3",
            "arena",
        ),
    ],
    "de": [
        ("openalex_de", "deuni", "vernsy_wikipedia", "drx", "drxg", "drx_h"),
        ("vernsy_springernature", "gen26", "gen26b", "gen3", "arena", "vernsy_taz", "vernsy_zeitonline"),
        ("doab_de", "slop", "m4_dewiki", "vernsy_wikimedia", "wild", "wild48", "wild48q", "idea", "idea5", "idea_h"),
    ],
}
if KOMUT == "dene":
    from sklearn.metrics import roc_auc_score as auc

    R, F = load_all()
    D = Data(R, F, ("13", "17"))
    del F
    Q = {}
    for l in LG:
        for gi, g in enumerate(GR[l]):
            gs = set(g)
            ic = np.array([s <= gs for s in src])
            her = np.array([bool(s & gs) for s in src])
            tr = TX[~her[sj[TX]]]
            te = TX[ic[sj[TX]] & (sl[TX] == l)]
            b = Fit(D, ~np.isin(D.src, g), 0.002)
            s0 = puanla(te, b.w, b.b, b.mu, b.sd)
            s = puanla(te, *egit(tr))
            Q[f"{l}{gi}"] = dict(
                te=te.tolist(),
                taban=s0.round(3).tolist(),
                s=s.round(3).tolist(),
                p={
                    int(j): round(float(puan(b, l, np.asarray(P[j])[None])[0]), 4)
                    for j in np.unique(sj[te])
                    if O[j]["set"] == "X"
                },
            )
            m = (sset[te] == "X") & (sn[te] >= 8)
            print(
                l,
                gi,
                "karma metinde cümle AUC: paragraf katmanı %.3f, cümle katmanı %.3f"
                % (auc(sy[te[m]], s0[m]), auc(sy[te[m]], s[m])),
                flush=True,
            )
    json.dump(Q, open(KL + "dene.json", "w"))
    sys.exit()


def metinler(k, s):
    """cümle sırası ve puanı -> metin başına dizi"""
    u, a = np.unique(sj[k], return_index=True)
    z = np.r_[a[1:], len(k)]
    return {int(j): (s[p:q], sn[k[p:q]], sy[k[p:q]]) for j, p, q in zip(u, a, z)}


def dis():
    """kaynağı görülmemiş puanlar: metin -> (cümle puanı, belirteç, etiket, paragraf puanı)"""
    Q = json.load(open(KL + "dene.json"))
    o = np.load("data/oos.npz")["o"]
    Z = {}
    for q in Q.values():
        k = np.array(q["te"])
        a = metinler(k, np.array(q["s"]))
        for j in a:
            Z[j] = (
                *a[j],
                float(o[O[j]["row"]]) if O[j]["set"] == "T" else q["p"][str(j)],
            )  # paragraf puanı: aynı kümeyi görmemiş paragraf katmanından
    return Z


def birimler(ad, s, pp=None):
    """belgeler -> {(belge, küme): [(paragraf puanı fazlası, dil, cümle puanı, belirteç, kelime)]}, parçalar birimde birleşir. pp: metin sırası -> paragraf puanı; verilmezse son katman"""
    k = np.where(sset == ad)[0]
    M_ = metinler(k, s)
    U = collections.OrderedDict()
    for j, (a, n, y) in M_.items():
        o = O[j]
        q = U.setdefault((o["doc"], o["k"], o["unit"]), [0.0, 0, o["lang"], o["nw"], [], [], []])
        t = o["n"]
        c = len(t.split())
        q[0] += (pp[j] if pp else float(np.clip((P[j] - MU[o["lang"]]) / sd0, -6, 6) @ w0 + b0)) * c
        q[1] += c
        q[4] += list(a)
        q[5] += list(n)
        q[6] += [nw(t[x:z]) for x, z, _ in o["sp"]]
    G = collections.OrderedDict()
    for (d, kk, u), v in sorted(U.items(), key=lambda t: (t[0][0], t[0][2])):
        G.setdefault((d, kk), []).append(
            (v[0] / v[1] - THR[v[2]][bk(v[3])], v[2], np.array(v[4]), np.array(v[5]), np.array(v[6]), v[3])
        )
    return G


def bolumlu(BB, U):
    """belge -> her paragraf için (tek başına işaretli mi, bölümde mi)"""
    t = np.array([u[0] >= 0 for u in U])
    h = np.zeros(len(U), bool)
    for a, z, _ in bolumler(BB, [(u[0], u[1]) for u in U]):
        h[a:z] = 1
    return t, h


if KOMUT == "yaz":
    t0 = time.time()
    w, b = egit(TX)
    print("son katman", len(TX), "cümle", round(time.time() - t0), "sn", flush=True)
    B = dict(KUR, b=b, dil={l: {} for l in LG})
    BB = json.load(open("data/bolum.json"))
    # ayar belgeleri: puanı, geldikleri derlemeyi görmemiş katman verir
    k = np.where(sset == "K")[0]
    s = np.full(len(S), np.nan, "f4")
    ds = np.array([o["src"][0] for o in O])
    for ad, c in (
        ("None", ()),
        ("pdf2", ("pdf2_tr", "pdf2_en")),
        ("pdf_tr", ("pdf_tr_pdf_tr", "pdf_tr_pdf_en")),
        ("openalex", ("openalex_de",)),
        ("peer", ("peerread", "pdf_peer_en")),
    ):
        q = k[np.array([d.startswith(ad) for d in ds[sj[k]]])]
        if len(q):
            m = (w, b) if not c else egit(TX[~np.array([bool(src[j] & set(c)) for j in sj[TX]])])
            s[q] = puanla(q, *m)
            print("  ayar", ad, len(q), flush=True)
    assert not np.isnan(s[k]).any()
    np.save(KL + "kpuan.npy", s[k])
    B["w"] = base64.b64encode(w.tobytes()).decode()
    json.dump(B, open("data/cumle.json", "w"))
if KOMUT in ("yaz", "sinir"):
    # ai sınırı: ayar paragraflarının en çok %1'i kısmen işaretlenir; kaynağı görülmemiş insan paragraflarında toplam yanlış alarm %4,9'u geçmez
    # hu sınırı: bütünüyle AI olan işaretli paragraflarda sözcüklerin en çok %2,5'i yanlışlıkla dışarıda kalır
    B = dict(json.load(open("data/cumle.json")), **KUR)
    BB = json.load(open("data/bolum.json"))
    G = birimler("K", np.load(KL + "kpuan.npy"))
    Z = dis()
    es = lambda g: float(np.mean([np.mean(v) for v in g.values()]))
    B["dil"] = {l: {} for l in LG}
    for l in LG:
        r = []
        N = 0
        tek = 0
        for U in G.values():
            for u, a, c in zip(U, *bolumlu(BB, U)):
                if u[1] == l:
                    N += 1
                    tek += a | c
                    r += [enyuksek(B, u[2], u[3], False)] if not (a | c) else []
        r = np.sort(r)[::-1]
        t1 = float(r[int(round(0.01 * N))])
        g = collections.defaultdict(list)
        A = []
        for j, (a, n, y, p) in Z.items():
            o = O[j]
            t = p >= THR[l][bk(o["nw"])]
            if o["lang"] != l or o["set"] != "T":
                continue
            if y[0] == 0 and o["src"][0] in ACA:
                g[o["src"][0]].append(99.0 if t else enyuksek(B, a, n, False))
            elif y[0] == 1 and o["src"][0] in AIA and t:
                A.append((o["src"][0], a, n))
        t2 = next(
            (x for x in np.arange(0, 12, 0.05) if es({k_: [v > x for v in q] for k_, q in g.items()}) <= 0.049), 12.0
        )
        B["dil"][l]["ai"] = round(max(t1, float(t2)), 2)

        def yanlis(h):
            C = dict(B, dil={l: dict(hu=h)})
            q = collections.defaultdict(list)
            [q[s_].append(float((n * ~isaretler(C, l, a, n, True)).sum() / n.sum())) for s_, a, n in A]
            return es(q)

        B["dil"][l]["hu"] = float(next(h for h in np.arange(1, 9, 0.25) if yanlis(h) <= 0.025))
        print(
            l,
            "ayar paragrafı",
            N,
            "tek başına ya da bölümde",
            tek,
            "| ayar %1 sınırı",
            round(t1, 2),
            "toplam yanlış sınırı",
            round(float(t2), 2),
            "|",
            B["dil"][l],
            "toplam yanlış, görülmemiş kaynak %.4f"
            % es({k_: [v > B["dil"][l]["ai"] for v in q] for k_, q in g.items()}),
            "yanlış çıkarılan %.4f" % yanlis(B["dil"][l]["hu"]),
        )
    json.dump(B, open("data/cumle.json", "w"))
    print({k: v for k, v in B.items() if k != "w"})
if KOMUT == "kayma":
    # tarayıcı modeli (tests/wasm_embed.mjs) ile tam duyarlıklı model aynı cümlelere ne puan veriyor
    import subprocess

    rng = random.Random(9)
    J_ = []
    bas = np.r_[np.where(np.r_[True, sj[1:] != sj[:-1]])[0], len(sj)]
    yer = {int(sj[a]): (a, z) for a, z in zip(bas[:-1], bas[1:])}
    for l in LG:
        for ad in ("T", "X", "D"):
            v = [j for j, o in enumerate(O) if o["set"] == ad and o["lang"] == l and 50 <= len(o["n"].split()) <= 230]
            J_ += rng.sample(v, 13)
    json.dump([dict(text=O[j]["n"]) for j in J_], open(KL + "kayma_metin.json", "w"), ensure_ascii=False)
    if "hazir" not in _A:
        subprocess.run(["node", "tests/wasm_embed.mjs", KL + "kayma_metin.json", KL + "kayma.f32"], check=True)
    F = np.fromfile(KL + "kayma.f32.cumle.f32", "<f4").reshape(-1, 1536)
    N_ = json.load(open(KL + "kayma.f32.sayi.json"))
    B = json.load(open("data/cumle.json"))
    w = f32(B["w"])
    d = []
    p = 0
    L = []
    fark = 0
    atla = 0
    for j, n in zip(J_, N_):
        a, z = yer[j]
        mu = MU[O[j]["lang"]]
        if z - a != len(n):
            atla += 1
            p += len(n)
            continue  # karma metinde iki kaynağın cümleleri yeniden bölününce sayı değişebilir
        for i, c in enumerate(n):
            fark += c != sn[a + i]
            if c >= 8:
                d.append(
                    float(
                        (np.clip((F[p + i] - mu) / sd0, -6, 6) - np.clip((S[a + i].astype("f4") - mu) / sd0, -6, 6)) @ w
                    )
                )
                L.append((O[j]["lang"], c))
        p += len(n)
    d = np.array(d)
    la = np.array([x[0] for x in L])
    print(
        "atlanan metin",
        atla,
        "cümle",
        len(d),
        "belirteç sayısı ayrı",
        fark,
        "kayma ort %.3f sapma %.3f en büyük %.2f" % (d.mean(), d.std(), np.abs(d).max()),
        {l: round(float(d[la == l].mean()), 3) for l in LG},
    )
    B["kayma"] = round(float(d.mean()), 3)
    json.dump(B, open("data/cumle.json", "w"))


def isle(B, BB, U, parca=True):
    """belge -> her paragraf için (hüküm: 2 işaretli, 1 kısmen, 0 değil; bölümde mi; cümle maskesi). app.js cumle ve bolumle ile aynı"""
    t, h = bolumlu(BB, U)
    O_ = []
    for u, a, c in zip(U, t, h):
        m = isaretler(B, u[1], u[2], u[3], 1 if a else 2 if c else 0) if parca else np.full(len(u[2]), bool(a or c))
        if a and not m.any():
            m[:] = True
        O_.append((2 if a else 1 if not c and m.any() else 0, bool(c), m))
    return O_


def yuzde(U, O_):
    W = np.array([u[5] for u in U], float)
    return float(sum(x * (m * u[4]).sum() / max(1, u[4].sum()) for x, u, (_, _, m) in zip(W, U, O_)) / W.sum())


def son():
    B = json.load(open("data/cumle.json"))
    return B, f32(B["w"]), B["b"], json.load(open("data/bolum.json"))


if KOMUT == "olc":
    B, w, b, BB = son()
    R_ = {}
    k = np.where(sset == "D")[0]
    s = puanla(k, w, b)
    G = birimler("D", s)
    Z = dis()
    rng = np.random.default_rng(31)

    pencere = lambda U, a: [U[i : i + a] for i in range(len(U) - a + 1)]

    # sınav makaleleri, belge eğitimde yok
    def insan(G, ad):
        for kk in dict.fromkeys(x[1] for x in G):
            L = kk.split("/")[1]
            v = [(U, isle(B, BB, U), isle(B, BB, U, False)) for (d, k_), U in G.items() if k_ == kk]
            n = sum(u[1] == L for U, _, _ in v for u in U)
            par = sum(o[0] == 1 and u[1] == L for U, o, _ in v for u, o in zip(U, o))
            tam_ = sum(o[0] == 2 and u[1] == L for U, o, _ in v for u, o in zip(U, o))
            y = [yuzde(U, o) for U, o, _ in v]
            y0 = [yuzde(U, o) for U, _, o in v]
            R_.setdefault(ad, {})[kk] = dict(
                belge=len(v),
                paragraf=n,
                tam=tam_ / n,
                kismi=par / n,
                kismi_belge=float(np.mean([any(o[0] == 1 for o in O_) for _, O_, _ in v])),
                yuzde=[round(float(x), 4) for x in (np.mean(y), *np.quantile(y, [0.5, 0.9, 0.95]), max(y))],
                yuzde_eski=[round(float(x), 4) for x in (np.mean(y0), *np.quantile(y0, [0.5, 0.9, 0.95]), max(y0))],
                belgeler=[[round(x, 4), len(U), int(any(c for _, c, _ in o))] for x, (U, o, _) in zip(y, v)],
                # kısa metin: makalelerden art arda 1-4 paragraf; metnin yarısından çoğu işaretli çıkanların payı
                kisa=[
                    round(float(np.mean([np.mean([yuzde(W, isle(B, BB, W)) > 0.5 for W in pencere(U, a)]) for U, _, _ in v if len(U) >= a])), 4)
                    for a in (1, 2, 3, 4)
                ],
            )
            print(ad, kk, {a: b for a, b in R_[ad][kk].items() if a != "belgeler"}, flush=True)

    insan(G, "insan")
    s2 = np.full(len(k), np.nan, "f4")
    kb = np.array([O[j]["k"].split("/")[0] for j in sj[k]])
    for ad, c in (("dergi", DP), ("bilisim", {"peerread", "pdf_peer_en"}), ("oa", {"openalex_de"})):
        q = np.where(kb == ad)[0]
        s2[q] = puanla(k[q], *egit(TX[~np.array([bool(src[j] & set(c)) for j in sj[TX]])]))
        print("   derlemesiz katman", ad, flush=True)
    # paragraf puanı da derlemeyi görmemiş katmandan (bolum.py puan: sinav_disi)
    K4 = json.load(open("data/docs4.json"))
    sd4 = json.load(open("data/bolum_puan.json"))["sinav_disi"]
    sira = collections.defaultdict(list)
    pp = {}
    for r, x in zip(K4, sd4):
        sira[(r["doc"], r["unit"])].append((x, len(r["text"].split())))
    for j in np.unique(sj[k]):
        x, n_ = sira[(O[j]["doc"], O[j]["unit"])].pop(0)
        assert abs(n_ - len(O[j]["n"].split())) <= 3, (j, n_)
        pp[int(j)] = x
    G2 = birimler("D", s2, pp)
    insan(G2, "derlemesiz")
    # karma paragraflar, iki kaynağı da görülmemiş
    esit = lambda L: float(np.mean([np.mean(v) for v in L.values()])) if L else 0.0
    for l in LG:
        g = {}
        for j, (a, n, y, p) in Z.items():
            o = O[j]
            if o["lang"] != l or o["set"] != "X":
                continue
            t = p >= THR[l][bk(o["nw"])]
            m = isaretler(B, l, a, n, t)
            m = np.ones(len(m), bool) if t and not m.any() else m
            q = g.setdefault("ters" if o["ters"] else o["r"], [])
            q.append(
                (
                    tuple(o["src"]),
                    t,
                    m.any(),
                    (n * (y == 1) * m).sum() / max(1, (n * (y == 1)).sum()),
                    (n * (y == 0) * m).sum() / max(1, (n * (y == 0)).sum()),
                    (n * (y == 1) * m).sum() / max(1, (n * m).sum()),
                )
            )
        R_.setdefault("karma", {})[l] = {}
        for r in (1, 2, 3, 4, 5, "ters"):
            v = g.get(r, [])
            D_ = lambda i, sec=None: esit(
                {
                    s_: [x[i] for x in v if x[0] == s_ and (sec is None or x[sec])]
                    for s_ in dict.fromkeys(x[0] for x in v if sec is None or x[sec])
                }
            )
            R_["karma"][l][str(r)] = [len(v), *(round(D_(*a), 3) for a in ((1,), (2,), (3, 2), (4, 2), (5, 2)))]
        print(
            l,
            "karma [sayı, tek başına, cümleyle, işaretlenince AI kapsama, insan taşması, isabet]",
            R_["karma"][l],
            flush=True,
        )
        A = [
            (tuple(O[j]["src"]), *Z[j], O[j]["nw"])
            for j in Z
            if O[j]["lang"] == l
            and O[j]["set"] == "T"
            and O[j]["sp"][0][2] == 1
            and O[j]["src"][0] in AIA
            and MODERN(O[j])
        ]
        h = collections.defaultdict(list)
        for s_, a, n, y, p, nw_ in A:
            t = p >= THR[l][bk(nw_)]
            m = isaretler(B, l, a, n, t)
            m = np.ones(len(m), bool) if t and not m.any() else m
            h[s_].append((t, m.any(), (n * m).sum() / n.sum()))
        R_.setdefault("butun", {})[l] = [len(A)] + [
            round(float(np.mean([np.mean([x[i] for x in v]) for v in h.values()])), 3) for i in range(3)
        ]
        print(l, "bütünü AI [sayı, tek başına, cümleyle, işaretli pay]", R_["butun"][l], flush=True)
    # eğitimde olmayan Claude bölümleri (bu sürüm Claude'u tanıyor)
    kb_ = np.where(sset == "B")[0]
    mb = metinler(kb_, puanla(kb_, w, b))
    q = collections.defaultdict(list)
    for j, (a, n, y) in mb.items():
        o = O[j]
        p = float(np.clip((P[j] - MU[o["lang"]]) / sd0, -6, 6) @ w0 + b0)
        t = p >= THR[o["lang"]][bk(o["nw"])]
        m = isaretler(B, o["lang"], a, n, t)
        m = np.ones(len(m), bool) if t and not m.any() else m
        q[(o["src"][0], o["lang"])].append((t, m.any(), (n * m).sum() / n.sum()))
    R_["claude"] = {"/".join(a): [len(v), *np.round(np.mean(v, 0), 3).tolist()] for a, v in q.items()}
    print("Claude", R_["claude"])
    # gösterilen yüzde ile gerçek AI payı: insan makalesine art arda AI paragrafları; ayrıca paragraflara serpiştirilmiş AI cümleleri
    from scipy.stats import norm as N01

    OR = {}
    for l in LG:
        H = [U for (d, kk), U in G.items() if kk.split("/")[1] == l and len(U) >= 10]
        g = collections.defaultdict(list)
        xg = collections.defaultdict(list)
        for j, (a, n, y, p) in Z.items():
            o = O[j]
            if o["lang"] != l:
                continue
            u = (
                p - THR[l][bk(o["nw"])],
                l,
                a,
                n,
                np.array([nw(o["n"][x:z]) for x, z, _ in o["sp"]][: len(a)]) if len(o["sp"]) == len(a) else n / 1.9,
                o["nw"],
                y,
            )
            if o["set"] == "T" and y[0] == 1 and o["src"][0] in AIA and MODERN(o):
                g[(o["src"][0], o["gen"])].append(u)
            elif o["set"] == "X" and not o["ters"] and o["r"] >= 2:
                xg[tuple(o["src"])].append(u)
        g = [sorted(v, key=lambda u: u[0]) for v in g.values() if len(v) >= 15]
        xg = [v for v in xg.values() if len(v) >= 5]

        def al(k, rho=0.35):
            v = g[rng.integers(len(g))]
            z = np.sqrt(rho) * rng.normal() + np.sqrt(1 - rho) * rng.normal(size=k)
            return [v[min(len(v) - 1, int(x * len(v)))] for x in N01.cdf(z)]

        OR[l] = {}
        for q in (0, 0.25, 0.5, 0.75, 1.0):
            v = []
            for t in range(len(H) if q == 0 else 1200):
                h = H[t] if q == 0 else H[rng.integers(len(H))][:40]
                n = len(h)
                kk = round(q * n)
                if q == 0:
                    E = h
                elif q == 1:
                    E = al(n)
                else:  # AI payı sözcükle ölçülür: yerine konan paragraf sayısı, payı q'ya en yakın yapacak kadar
                    A_ = al(n)
                    wa = np.cumsum([0] + [u[5] for u in A_])
                    wh = np.cumsum([0] + [u[5] for u in h])
                    p0 = rng.random()
                    kk = min(
                        range(1, n + 1),
                        key=lambda k_: abs(
                            wa[k_] / (wa[k_] + wh[-1] - (wh[int(p0 * (n - k_)) + k_] - wh[int(p0 * (n - k_))])) - q
                        ),
                    )
                    p = int(p0 * (n - kk))
                    E = h[:p] + A_[:kk] + h[p + kk :]
                v.append((yuzde(E, isle(B, BB, E)), yuzde(E, isle(B, BB, E, False))))
            v = np.array(v)
            OR[l][str(q)] = [
                round(float(x), 4) for x in (v[:, 0].mean(), *np.quantile(v[:, 0], [0.1, 0.5, 0.9]), v[:, 1].mean())
            ]
        v = np.array([yuzde(U, isle(B, BB, U)) for (d, kk), U in G2.items() if kk.split("/")[1] == l and len(U) >= 10])
        OR[l]["0d"] = [round(float(x), 4) for x in (v.mean(), *np.quantile(v, [0.1, 0.5, 0.9]))]
        # serpiştirme: paragrafların yarısına 2-5 AI cümlesi
        v = []
        for t in range(1200):
            h = list(H[rng.integers(len(H))][:40])
            T_ = 0.0
            W = 0.0
            for i in range(len(h)):
                if rng.random() < 0.5:
                    h[i] = (lambda c: c[rng.integers(len(c))])(xg[rng.integers(len(xg))])
                W += h[i][5]
                T_ += h[i][5] * (h[i][4] * h[i][6]).sum() / max(1, h[i][4].sum()) if len(h[i]) > 6 else 0
            v.append((T_ / W, yuzde(h, isle(B, BB, h)), yuzde(h, isle(B, BB, h, False))))
        v = np.array(v)
        R_.setdefault("serpis", {})[l] = [
            round(float(x), 4)
            for x in (v[:, 0].mean(), v[:, 1].mean(), v[:, 2].mean(), *np.quantile(v[:, 1], [0.1, 0.9]))
        ]
        print(
            l,
            "yüzde [ort, 10, 50, 90, eski ort]",
            OR[l],
            "\n    serpiştirilmiş [gerçek, yeni, eski, 10, 90]",
            R_["serpis"][l],
            flush=True,
        )
    json.dump(R_, open("data/cumle_olcum.json", "w"))
    json.dump(OR, open("data/oran.json", "w"))
