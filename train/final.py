"""Final training and measuring.
final.py dene N   : choice of layers and C on the first N rows
final.py yaz      : measure, train, write data/final.json
final.py rapor [s]: write the report into app/model.json and the README tables (s: expected score of the self-test text)
Rule: the score of a text comes from a layer that has never seen the source of that text in any language, and the threshold is set without the human texts of that source.
"""

import sys, os, json, collections, time

sys.path.insert(0, "train")
from core import *

LAY = {"9": 0, "13": 1, "17": 2, "son": 3}
cols = lambda ls: np.concatenate([np.arange(768) + 768 * LAY[l] for l in ls])
MODERN = lambda r: r["gen"] not in (
    "gpt-3.5",
    "chatgpt-3.5",
    "semeval-chatGPT",
    "semeval-llama2-fine-tuned",
    "gpt",
    "semeval-davinci",
)


class Data:
    def __init__(s, R, F, ls):
        s.R = R
        s.F = np.asarray(F[: len(R)][:, cols(ls)], "f4")
        s.lg = np.array([r["lang"] for r in R])
        s.src = np.array([r["src"] for r in R])
        s.lab = np.array([r["label"] for r in R])
        s.y = (s.lab == "ai").astype(int)
        s.use = np.isin(s.lab, ["human", "ai"])
        s.H = (s.lab == "human") & np.isin(s.src, list(ACA))
        s.ek = np.array([bool(r.get("ek")) for r in R])
        s.A = (
            (s.lab == "ai") & np.isin(s.src, list(AIA)) & ~s.ek
        )  # ek: yalnız eğitime katılan fazladan örnek, ölçüme girmez
        s.wd = np.array([bk(r["n"]) for r in R])
        s.mod = np.array([MODERN(r) for r in R])


class Fit:
    """üç dil birlikte: her dil kendi akademik insan ortalamasına göre merkezlenir, tek doğrusal katman öğrenilir, dillerin toplam ağırlığı eşittir"""

    def __init__(s, D, m, C):
        m = m & D.use
        s.mu = {l: D.F[m & D.H & (D.lg == l)].mean(0) for l in ("tr", "en", "de")}
        I = np.where(m)[0]
        Xc = D.F[I].copy()
        w = np.zeros(len(I))
        for l in s.mu:
            k = D.lg[I] == l
            Xc[k] -= s.mu[l]
            w[k] = weights([D.R[i] for i in I[k]], D.y[I[k]])
            w[k] *= len(I) / 3 / w[k].sum()
        s.sd = Xc.std(0) + 1e-3
        Xc /= s.sd
        np.clip(Xc, -6, 6, out=Xc)
        s.m = LogisticRegression(C=C, max_iter=600).fit(Xc, D.y[I], sample_weight=w)
        s.w = s.m.coef_[0].astype("f4")
        s.b = float(s.m.intercept_[0])

    def __call__(s, D, I):
        if len(I) == 0:
            return np.zeros(0)
        M_ = np.stack([s.mu[l] for l in D.lg[I]])
        return np.clip((D.F[I] - M_) / s.sd, -6, 6) @ s.w + s.b


def oos(D, C, langs=("tr", "en", "de"), every=None):
    """kaynak dışı puanlar; aynı kaynak öteki dillerde de eğitimden çıkar"""
    o = np.full(len(D.R), np.nan)
    f = np.full(len(D.R), -1)
    for l in langs:
        done = set()
        for k, g in enumerate(FOLD[l]):
            te = (D.lg == l) & np.isin(D.src, g)
            done |= set(g)
            f[te] = k
            if not te.any():
                continue
            o[te] = Fit(D, ~np.isin(D.src, g), C)(D, np.where(te)[0])
        miss = set(D.src[(D.lg == l) & D.use]) - done
        if miss:
            raise SystemExit(f"katsız kaynak {l} {miss}")
    return o, f


def srcm(D, hit, sel):
    return float(np.mean([hit[sel & (D.src == x)].mean() for x in dict.fromkeys(D.src[sel])]))


def report(D, o, l, nm=""):
    H = D.H & (D.lg == l) & ~np.isnan(o)
    A = D.A & (D.lg == l) & ~np.isnan(o)
    r = []
    for q in (0.95, 0.98, 0.99):
        t = np.array(thr(o[H], D.wd[H], q))[D.wd]
        r.append(f"{(o>=t)[A].mean():.3f}({srcm(D,o>=t,A):.2f})")
    print(
        f'  {l} {nm:22s} AUC {roc_auc_score(np.r_[np.zeros(H.sum()),np.ones(A.sum())],np.r_[o[H],o[A]]):.3f}  @5/2/1%: {" ".join(r)}  n={H.sum()}/{A.sum()}',
        flush=True,
    )


def load_all():
    R = []
    F = []
    for n in SETS:
        if not os.path.exists(f"data/f_{n}.npy"):
            print("eksik küme", n)
            continue
        r = json.load(open(f"data/{n}.json"))
        f = np.load(f"data/f_{n}.npy", mmap_mode="r")
        assert len(r) == len(f), n
        R += r
        F.append(f)
    return R, np.concatenate(F)


if __name__ == "__main__" and sys.argv[1] == "dene":
    R, F = load_all()
    print("satır", len(R))
    for ls in [
        tuple(x.split("+"))
        for x in (
            sys.argv[4].split(",")
            if len(sys.argv) > 4
            else ("son", "17+son", "13+17+son", "13+17", "9+13+17", "9+13+17+son")
        )
    ]:
        D = Data(R, F, ls)
        for C in (1e-3,) if len(sys.argv) < 4 else tuple(map(float, sys.argv[3].split(","))):
            t0 = time.time()
            o, f = oos(D, C)
            for l in ("de", "tr", "en"):
                report(D, o, l, "+".join(ls) + f" C={C}")
            print("   ", round(time.time() - t0), "sn", flush=True)
# ---- son model
LN = {"tr": "Türkçe", "en": "İngilizce", "de": "Almanca"}
FAM = lambda g: next(
    (
        f
        for f, k in (
            ("Claude", ("claude",)),
            ("GPT", ("gpt", "openai", "o1-")),
            ("Gemini ve Gemma", ("gemini", "gemma")),
            ("DeepSeek", ("deepseek",)),
            ("Llama", ("llama",)),
            ("Mistral", ("mistral", "mixtral", "ministral")),
            ("Qwen", ("qwen",)),
            ("GLM", ("glm",)),
            ("Grok", ("grok",)),
        )
        if any(x in g.lower() for x in k)
    ),
    None,
)
# Türkçe ve Almancada insan metinlerinin %4'ü feda edilir: gerçek makalelerde yanlış alarm yine %2'nin altında kalıyor, yakalama belirgin artıyor. İngilizcede %98'in üstünde kazanç yok.
QA, QH = {"tr": 0.96, "en": 0.98, "de": 0.96}, 0.92


def nested(D, o, f, l, q):
    """eşik, sınanan kaynak katının insan metinleri olmadan konur: yeni bir kaynakta ne olacağının ölçümü"""
    H = D.H & (D.lg == l)
    t = np.full(len(D.R), np.nan)
    for k in np.unique(f[(D.lg == l) & (f >= 0)]):
        h = H & (f != k)
        te = (D.lg == l) & (f == k)
        t[te] = np.array(thr(o[h], D.wd[h], q))[D.wd[te]]
    return t


def hu_thr(D, o, l):
    """insana benziyor sınırı: insan metinlerinin %92'lik sınırı; AI metinlerinin %10'undan çoğu bunun altında kalıyorsa sınır, insanların en çok %15'i kararsız kalacak kadar indirilir"""
    H = D.H & (D.lg == l)
    A = D.A & D.mod & (D.lg == l)
    a = thr(o[H], D.wd[H], QH)
    b = thr(o[H], D.wd[H], 0.85)
    c = thr(o[A], D.wd[A], 0.10)
    return [max(y, min(x, z)) for x, y, z in zip(a, b, c)]


def olc(D, o, f, l):
    H = D.H & (D.lg == l)
    A = D.A & D.mod & (D.lg == l)
    ai = thr(o[H], D.wd[H], QA[l])
    hu = hu_thr(D, o, l)
    tn = nested(D, o, f, l, QA[l])
    hv_ = np.array(hu)[D.wd]
    hit = o >= tn
    un = ~hit & (o >= hv_)
    m = lambda x, s: float(x[s].mean()) if s.any() else 0.0
    per = {s: (round(m(hit, H & (D.src == s)), 3), int((H & (D.src == s)).sum())) for s in dict.fromkeys(D.src[H])}
    pa = {s: (round(m(hit, A & (D.src == s)), 3), int((A & (D.src == s)).sum())) for s in dict.fromkeys(D.src[A])}
    r = dict(
        fpr=[m(hit, H & (D.wd == b)) for b in range(3)],
        tpr=[m(hit, A & (D.wd == b)) for b in range(3)],
        miss=[m(o < hv_, A & (D.wd == b)) for b in range(3)],
        fprAll=m(hit, H),
        tprAll=m(hit, A),
        missAll=m(o < hv_, A),
        unH=m(un, H),
        unA=m(un, A),
        nH=int(H.sum()),
        nA=int(A.sum()),
        fprSrc=float(np.mean([v[0] for v in per.values()])),
        fprMax=max((v[0], s) for s, v in per.items() if v[1] >= 40),
        tprSrc=float(np.mean([v[0] for v in pa.values()])),
    )
    O = (D.lab == "human") & ~D.H & (D.lg == l)
    r["fprOther"] = m(hit, O)
    r["nOther"] = int(O.sum())
    print(f"\n### {l} eşik ai {np.round(ai,2)} hu {np.round(hu,2)}")
    print(
        "  ",
        {
            k: (np.round(v, 3).tolist() if isinstance(v, list) else v if isinstance(v, (int, tuple)) else round(v, 3))
            for k, v in r.items()
        },
    )
    print("   insan kaynakları", per)
    print("   AI kaynakları", pa, flush=True)
    return dict(ai=ai, hu=hu), r


def puan(m, l, X):
    return np.clip((X - m.mu[l]) / m.sd, -6, 6) @ m.w + m.b


def birim(m, T, kume, F):
    """eğitimde olmayan metinler: uzun metnin parçaları motor gibi kelimeyle ağırlıklı ortalanır -> [(satır, hüküm)]"""
    g = {}
    for r, x in zip(kume, F):
        q = g.setdefault(
            (r.get("id", r.get("row", id(r))), r["lang"], r["words"], r.get("set"), r.get("gen")), [0.0, 0]
        )
        n = len(r["text"].split())
        q[0] += float(puan(m, r["lang"], x[None])[0]) * n
        q[1] += n
    return [
        (k, 2 if a / n >= T[k[1]][0]["ai"][bk(k[2])] else 0 if a / n < T[k[1]][0]["hu"][bk(k[2])] else 1)
        for k, (a, n) in g.items()
    ]


DP = {
    "dergi",
    "dergipark_tr",
    "dergipark_en",
    "dergi_22",
    "dergi_muh",
    "dergi_fen",
    "pdf_tr_pdf_tr",
    "pdf_tr_pdf_en",
    "pdf2_tr",
    "pdf2_en",
}


def yaz(ls, C):
    import base64, datetime

    b64 = lambda a: base64.b64encode(np.asarray(a).tobytes()).decode()
    R, F = load_all()
    D = Data(R, F, ls)
    o, f = oos(D, C)
    np.savez("data/oos.npz", o=o, f=f)
    M = dict(version=datetime.date.today().isoformat(), langs={}, report={})
    N = len(R)
    c0 = cols(ls)
    fin = Fit(D, np.ones(N, bool), C)
    M["probe"] = dict(w=b64(fin.w), sd=b64(fin.sd.astype("f4")), b=fin.b, layers=list(ls))
    T = {}
    O = {}
    for l in ("tr", "en", "de"):
        T[l] = olc(D, o, f, l)
    ait = lambda l, I: np.array(T[l][0]["ai"])[D.wd[I]]
    hut = lambda l, I: np.array(T[l][0]["hu"])[D.wd[I]]
    ort = lambda x: float(np.mean(x)) if len(x) else 0.0
    # tanıdık derlemeden yeni metin: 5 kat, aynı belge ya da makale hep aynı katta
    gr = np.array(
        [str(r["group"]).replace("w4", "wc", 1) if r["src"].startswith("wild48") else str(r["group"]) for r in R]
    )  # aynı WildChat konuşması iki kümede de olabilir
    u = np.unique(gr)
    kt = dict(zip(u, np.random.default_rng(4).integers(0, 5, len(u))))
    fo = np.array([kt[g] for g in gr])
    v = np.full(N, np.nan)
    for q in range(5):
        I = np.where(fo == q)[0]
        v[I] = Fit(D, fo != q, C)(D, I)
    O["tanidik"] = {
        l: dict(
            fpr=ort((v >= ait(l, slice(None)))[D.H & (D.lg == l)]),
            tpr=ort((v >= ait(l, slice(None)))[D.A & D.mod & (D.lg == l)]),
        )
        for l in T
    }
    print("tanıdık", O["tanidik"], flush=True)
    # bir model ailesi üç dilde de eğitimden çıkarılır
    fa = np.array([(FAM(r["gen"]) or "") if y else "" for r, y in zip(R, D.y)])
    O["aile"] = []
    for fam in [x for x in dict.fromkeys(fa) if x]:
        m = Fit(
            D, (fa != fam) & ~((D.src == "uunan") & (fam in ("GPT", "Gemini ve Gemma"))), C
        )  # uunan iki ailenin açık modellerinden karışık
        for l in T:
            for tur, sec in (("akademik", D.A), ("sohbet yanıtı", (D.y == 1) & ~D.A & ~D.ek)):
                I = np.where((fa == fam) & (D.lg == l) & D.mod & sec)[0]
                if len(I) >= 20:
                    s = m(D, I)
                    O["aile"].append((fam, l, tur, len(I), ort(s >= ait(l, I)), ort(s < hut(l, I))))
                    print("   görülmemiş aile", O["aile"][-1], flush=True)
    O["mixed"] = []
    for l in T:  # insan yazısı, AI ile düzeltilmiş
        for s in dict.fromkeys(D.src[(D.lab == "mixed") & (D.lg == l)]):
            I = np.where((D.lab == "mixed") & (D.lg == l) & (D.src == s))[0]
            x = Fit(D, D.src != s, C)(D, I)
            O["mixed"].append((l, s, len(I), ort(x >= ait(l, I)), ort((x < ait(l, I)) & (x >= hut(l, I)))))
            print("   AI ile düzeltilmiş", O["mixed"][-1], flush=True)
    # akademik olmayan insan metni, tür tür (kaynak dışı puan)
    O["diger"] = {}
    for l in T:
        for k in dict.fromkeys(
            zip(
                D.src[(D.lab == "human") & ~D.H & (D.lg == l)],
                [R[i]["gen"] for i in np.where((D.lab == "human") & ~D.H & (D.lg == l))[0]],
            )
        ):
            I = np.array(
                [
                    i
                    for i in np.where((D.lab == "human") & ~D.H & (D.lg == l) & (D.src == k[0]))[0]
                    if R[i]["gen"] == k[1]
                ]
            )
            O["diger"][f"{l}/{k[0]}/{k[1]}"] = (len(I), ort(o[I] >= ait(l, I)))
    print("diğer", O["diger"])
    I = np.where((D.lg == "tr") & D.H & np.isin(D.src, list(DP)))[0]
    s = Fit(D, ~np.isin(D.src, list(DP)), C)(D, I)
    O["dergiparksiz"] = (len(I), ort(s >= ait("tr", I)))
    print("DergiPark bütünüyle dışarıda", O["dergiparksiz"])
    X = json.load(open("data/taze.json"))
    q = birim(fin, T, X, np.load("data/f_taze.npy")[:, c0])
    O["taze"] = {}
    for k in sorted({(a[1], a[3]) for a, _ in q}):
        h = [x for a, x in q if (a[1], a[3]) == k]
        O["taze"]["/".join(k)] = (len(h), ort([x == 2 for x in h]))
    print("taze", O["taze"])
    X = [dict(r, words=r["n"], id=i) for i, r in enumerate(json.load(open("data/bag.json")))]
    q = birim(fin, T, X, np.load("data/f_bag.npy")[:, c0])
    O["bag"] = {l: (sum(a[1] == l for a, _ in q), sum(a[1] == l and x == 2 for a, x in q)) for l in ("tr", "de")}
    print("bağımsız Claude paragrafları", O["bag"])
    A = "raw/undated/"
    X = [dict(r, id=i) for i, r in enumerate(json.load(open(A + "faidh_c.json")))]
    q = birim(fin, T, X, np.load(A + "faidh_f.npy")[:, c0])
    O["faid"] = (len(q), ort([x == 2 for _, x in q]))
    print("tarihsiz İngilizce tezler", O["faid"])
    for l in T:
        L_ = [i for i, r in enumerate(R) if r["lang"] == l and D.use[i]]
        rr = [R[i] for i in L_]
        prep(rr)
        y = D.y[L_]
        vo, lr = fit_ng(rr, y, weights(rr, y))
        w = lr.coef_[0]
        sc = np.quantile(np.abs(w), 0.9999) / 127
        hs = np.array([r["st"] for r, i in zip(rr, L_) if D.H[i]])
        qn = lambda n: np.quantile(hs[:, STY.index(n)], [0.2, 0.5, 0.85]).round(3).tolist()
        M["langs"][l] = dict(
            mu=b64(fin.mu[l].astype("f4")),
            thr=T[l][0],
            rate={k: T[l][1][k] for k in ("fpr", "tpr", "miss", "fprAll", "tprAll", "missAll")},
            vocab=" ".join(sorted(vo)),
            w=b64(np.clip(np.round(w / sc), -127, 127).astype("i1")),
            ws=float(sc),
            b=float(lr.intercept_[0]),
            ref={k: qn(k) for k in ("scv", "longw", "comma")},
            docLim=0.1,
            docRate=0.02,
        )
    json.dump(dict(M=M, T=T, O=O, C=C, ls=ls, n=int(D.use.sum())), open("data/final.json", "w"), ensure_ascii=False)
    print("yazıldı data/final.json")


if __name__ == "__main__" and sys.argv[1] == "yaz":
    yaz(tuple(sys.argv[2].split("+")), float(sys.argv[3]))


# ---- rapor: sayıları okunur hâle getirir, app/model.json yazar
def pct(x):
    """rounds like yuv() in app/dil.js"""
    k = 10 if x < 0.1 or x > 0.99 else 1
    v = int(x * 100 * k + 0.5) / k
    v = 0.1 if v <= 0 and x > 0 else 99.9 if v >= 100 and x < 1 else v
    return "%" + (f"{v:.1f}" if k == 10 and 0 < v < 100 else f"{v:.0f}").replace(".", ",")


TEST = dict(
    lang="tr",
    text="Bu metin yalnız modelin bu cihazda doğru çalışıp çalışmadığını sınamak için yazıldı. Araç açılırken metin puanlanır ve çıkan puan, geliştirme sırasında ölçülen puanla karşılaştırılır. İki puan birbirine yakın değilse tarayıcı ya da işlemci hesabı yanlış yapıyor demektir ve hiçbir paragrafa hüküm verilmez. Böylece bozuk bir kurulum, güvenilir bir sonuç gibi görünmez.",
)
# Tarayıcıda çalışan 8 bitlik model, eğitimde kullanılan tam duyarlıklı modele göre puanı ortalama bu kadar yüksek veriyor (train/parity.py, 192 metin, sapma 0,08). Sabit terimden düşülür.
KAYMA = 0.115


def rapor(test_s=None, tol=0.25):
    """bütün ölçümleri sayı olarak app/model.json içine yazar; cümleleri app/olcum.js kurar. README tablolarını da yeniler"""
    J = json.load(open("data/final.json"))
    M = J["M"]
    T = J["T"]
    O = J["O"]
    M["bolum"] = json.load(open("data/bolum.json"))
    CU = json.load(open("data/cumle.json"))
    CO = json.load(open("data/cumle_olcum.json"))
    M["cumle"] = {k: v for k, v in CU.items() if k != "kayma"}
    BO = json.load(open("data/bolum_olcum.json"))
    json.dump(M, open("data/model_py.json", "w"))
    M["probe"]["b"] -= KAYMA
    M["cumle"]["b"] -= CU["kayma"]
    M["nn"] = json.load(open("data/nn.json"))
    import base64

    M["nn"]["yama"] = base64.b64encode(open("data/m/yama.bin", "rb").read()).decode()
    M["nn"]["test"] = dict(TEST, s=test_s, tol=tol) if test_s is not None else None
    M["nn"]["testler"] = json.load(open("data/testler.json"))
    assert (
        test_s is None or abs(M["nn"]["testler"][0]["s"] - test_s) < 0.02
    ), "sınama metninin puanı değişmiş, tests/wasm_embed.mjs ile yeniden ölç"
    E = json.load(open("data/doceval.json"))
    tz = O["taze"]
    rng = np.random.default_rng(1)
    r4 = lambda x: round(float(x), 6)
    LG = ("tr", "en", "de")

    def aralik(e):  # belgeler yeniden örneklenerek %95 aralığı
        S = np.array([[x[1], x[2]] for x in e["shares"]], float)
        B = [(lambda k: S[k, 1].sum() / S[k, 0].sum())(rng.integers(0, len(S), len(S))) for _ in range(4000)]
        return [r4(x) for x in np.quantile(B, [0.025, 0.975])]

    topla = lambda ks: (sum(tz[k][0] for k in ks), sum(round(tz[k][0] * tz[k][1]) for k in ks))
    oran_ = lambda a, b: [r4(b / a), a]
    old = [k for k in E if k.endswith("/old")]
    assert all(
        BO["insan"][k][:2] == [E[k]["docs"], E[k]["sec"]] for k in old
    ), "bolum.py ile engine.js ayrı sonuç veriyor"
    DK = ["dergi/tr/old", "dergi/en/old", "bilisim/en/old", "oa/de/old", "dergi/tr/new", "dergi/en/new"]
    dl_ = BO["derlemesiz"]
    YP = BO["yapay"]
    g = BO["gercek_par"]
    gn = BO["gercek"]
    KM = [("tr", "dergi/tr/old"), ("en", "bilisim/en/old"), ("en", "dergi/en/old"), ("de", "oa/de/old")]
    M["bolum"]["yanlis"] = {
        l: max(E[k]["sec"] / E[k]["docs"] for ll, k in KM if ll == l) for l in T
    }  # İngilizcede iki kümenin kötüsü
    OR = json.load(open("data/oran.json"))
    CI, CD, CK_ = CO["insan"], CO["derlemesiz"], CO["karma"]
    kk_ = {"tr": ["dergi/tr/old"], "en": ["bilisim/en/old", "dergi/en/old"], "de": ["oa/de/old"]}
    enk = lambda S, l, a: max(S[k][a] for k in kk_[l])
    tk = {"tr": ["tr/2021H2"], "en": ["en/2021H2"], "de": ["de/de_doab", "de/de_springer", "de/de_wikiversity"]}
    # belge düzeyi: en kötü insan belgesi kümesine göre sınır; beklenen yanlış işaret için belge kümelerinin ve taze insan metinlerinin yükseği
    for l in T:
        ks = [k for k in old if f"/{l}/" in k]
        a, b = topla(tk[l])
        M["langs"][l]["docLim"] = round(max(CI[k]["yuzde"][3] for k in ks), 3)
        M["langs"][l]["docLim2"] = round(max(CD[k]["yuzde"][3] for k in ks), 3)
        M["langs"][l]["kismi"] = dict(yanlis=max(enk(CI, l, "kismi"), enk(CD, l, "kismi")), yakala=CK_[l]["3"][2])
        M["langs"][l]["docRate"] = round(max([b / a] + [E[k]["ai"] for k in ks]), 4)
        M["langs"][l]["yanlis10"] = round(
            10 * 0.95 * T[l][1]["fprAll"] / (0.95 * T[l][1]["fprAll"] + 0.05 * T[l][1]["tprAll"])
        )
    A = {(a, l, t): (k, v, h) for a, l, t, k, v, h in O["aile"] if k >= 30}
    fam = ("GPT", "Gemini ve Gemma", "Claude", "DeepSeek", "Grok", "Llama", "Mistral", "Qwen", "GLM")
    hc = lambda x: [r4(x[1]), x[0]] if x else None
    mx = {(l, s): (k, a, b) for l, s, k, a, b in O["mixed"]}
    dg = O["diger"]
    em = [v[1] for k, v in mx.items() if k[0] == "en"]
    yil = lambda ks: oran_(*topla(ks)) if ks else None
    RR = [r for n in SETS for r in json.load(open(f"data/{n}.json"))]
    oo = np.load("data/oos.npz")["o"]
    GK = np.mean(
        [oo[i] >= T["tr"][0]["ai"][bk(r["n"])] for i, r in enumerate(RR) if r["src"] == "kultur" and not r.get("ek")]
    )  # CulTURLU bütünüyle eğitim dışındayken
    WE = json.load(open("data/wiki_eski_olcum.json"))
    TB = json.load(open("data/taban.json"))  # wiki_old.py, base_model.py
    # belge başlığı: "AI kullanılmış görünüyor" yalnız docLim2'nin üstünde (app.js summary, kesin)
    tam = lambda x: 0 if x <= 0 else 100 if x >= 1 else min(99, max(1, int(x * 100 + 0.5)))
    MB = lambda S: sum(
        tam(y) > tam(M["langs"][k.split("/")[1]]["docLim2"]) for k, v in S.items() for y, _, _ in v["belgeler"]
    )
    KY = json.load(open("data/kiyas.json"))
    Y7 = json.load(open("data/yeni7_once.json"))
    y7 = lambda f: (lambda v: (sum(x[0] for x in v), sum(x[0] * x[1] for x in v)))(
        [v for k, v in Y7.items() if f(*k.split("|"))]
    )
    b1, b2 = O["bag"]["tr"], O["bag"]["de"]
    eski = topla(["tr/old", "tr/eng_old"])
    YN = [
        ("tr/dpsoru", lambda l, y, s, ge, gn_: l == "tr" and s == "dpsoru"),
        ("tr/uunan", lambda l, y, s, ge, gn_: s == "uunan"),
        ("tr/wild48", lambda l, y, s, ge, gn_: l == "tr" and s == "wild48"),
        ("tr/kultur", lambda l, y, s, ge, gn_: s == "kultur"),
        ("de/drx", lambda l, y, s, ge, gn_: l == "de" and s == "drx" and gn_ in ("gpt-4o-2024", "gemini-2.5-flash")),
        ("de/wild48", lambda l, y, s, ge, gn_: l == "de" and s == "wild48"),
        ("de/idea", lambda l, y, s, ge, gn_: s in ("idea", "idea5")),
    ]
    R = dict(
        n=J["n"],
        main={
            l: dict(
                fk=r4(O["tanidik"][l]["fpr"]),
                fy=r4(T[l][1]["fprAll"]),
                yk=r4(O["tanidik"][l]["tpr"]),
                yy=r4(T[l][1]["tprAll"]),
                miss=r4(T[l][1]["missAll"]),
                nH=T[l][1]["nH"],
                nA=T[l][1]["nA"],
                esit=r4(BO["esit"][l]),
            )
            for l in LG
        },
        yeni=[dict(k=k, n=a, y=r4(b / a)) for k, (a, b) in ((k, y7(f)) for k, f in YN)],
        kiyas={k: {a: list(v) for a, v in KY[k].items()} for k in ("bu", "GPTZero", "ZeroGPT")},
        oran={l: {q: [r4(x) for x in v] for q, v in OR[l].items()} for l in LG},
        serpis={l: [r4(x) for x in CO["serpis"][l][:2]] for l in LG},
        manset=dict(n=sum(v["belge"] for v in CI.values()), tan=MB(CI), yeni=MB(CD)),
        taban={l: dict(n=TB[l]["n"], bu=r4(TB[l]["bu"]), taban=r4(TB[l]["taban"])) for l in LG},
        cumle={
            l: dict(
                y=r4(enk(CI, l, "kismi")),
                yd=r4(enk(CD, l, "kismi")),
                **{"k" + r: [r4(CK_[l][r][1]), r4(CK_[l][r][2])] for r in ("2", "3", "4")},
                tam=[r4(CO["butun"][l][1]), r4(CO["butun"][l][2])],
            )
            for l in LG
        },
        isabet=r4(np.mean([CK_[l][r][5] for l in LG for r in ("2", "3", "4", "5")])),
        bolum=[
            dict(k=k, l=l, n=v[0], y=v[1], lo=r4(v[2][0]), hi=r4(v[2][1]), dn=dl_[k][0], dy=dl_[k][1])
            for l, k in KM
            for v in [BO["insan"][k]]
        ],
        bolumYak={l: {str(k): [r4(x) for x in YP[f"{l}/{k}"][:2]] for k in (3, 5, 8)} for l in LG},
        ayarN=BO["ayar_n"],
        ara=r4(max(YP[f"{l}/ara"] for l in T)),
        bol4={
            l: dict(
                n=gn[f"{l}/bol4"][0],
                son=r4(g[f"{l}/bol4_son"][0]),
                bir=r4(g[f"{l}/bol4"][0]),
                iki=r4(g[f"{l}/bol4"][1]),
                lo=r4(g[f"{l}/bol4"][2]),
                hi=r4(g[f"{l}/bol4"][3]),
            )
            for l in ("tr", "de")
        },
        docs=[
            (
                lambda e, ar: dict(
                    k=k, docs=e["docs"], units=e["units"], ai=r4(e["ai"]), lo=ar[0], hi=ar[1], p95=r4(e["p95"])
                )
            )(E[k], aralik(E[k]))
            for k in DK
        ],
        ayar={k: [v[0], r4(v[1])] for k, v in BO["ayar"].items()},
        years=[
            dict(y="2021", tr=yil(["tr/old", "tr/eng_old", "tr/2021H2"]), en=yil(["en/old", "en/eng_old", "en/2021H2"]))
        ]
        + [
            dict(y=y, tr=yil([f"tr/y{y}"]), en=yil([f"en/y{y}"] if f"en/y{y}" in tz else []))
            for y in ("2022", "2023", "2024", "2025")
        ],
        gemini=r4(GK),
        gens=[
            dict(a=a, l=l, ak=hc(A.get((a, l, "akademik"))), so=hc(A.get((a, l, "sohbet yanıtı"))))
            for l in LG
            for a in fam
            if (a, l, "akademik") in A or (a, l, "sohbet yanıtı") in A
        ],
        claude=dict(hu=r4(A[("Claude", "tr", "akademik")][2]), bag=[b1[0] + b2[0], b1[1] + b2[1]]),
        sinir=dict(
            h2=[r4(tz["tr/2021H2"][1]), r4(eski[1] / eski[0])],
            dpsiz=[r4(O["dergiparksiz"][1]), r4(dl_["dergi/tr/old"][1] / dl_["dergi/tr/old"][0])],
            tez=BO["boy"]["80-999"][0],
            uzun={l: r4(BO["uzun"][l]) for l in LG},
            diger=dict(
                college=r4(dg["en/slop/essay-college"][1]),
                taz=r4(dg["de/vernsy_taz/human"][1]),
                web=r4(dg.get("de/idea_h/human", (0, 0))[1]),
                wiki=r4(WE["yanlis"]),
                wiki23=r4(dg["tr/wikitr/human"][1]),
                toefl=r4(dg["en/slop/essay-toefl"][1]),
            ),
            faid=[O["faid"][0], r4(O["faid"][1])],
            kacan={l: r4(1 - T[l][1]["tprAll"]) for l in LG},
            mixed=[r4(min(em)), r4(max(em))],
            pol={
                l: [n_, round(n_ * mx[(l, "pol26")][1])]
                for l, n_ in (("tr", mx[("tr", "pol26")][0]), ("de", mx[("de", "pol26")][0]))
            },
        ),
    )
    if os.path.exists(
        "data/bench4_sonuc.json"
    ):  # tests/benchmark.mjs: metinler sayfanın kendisine yapıştırıldı, gösterilen yüzde kaydedildi
        B4 = json.load(open("data/bench4_sonuc.json"))
        V = [
            dict(r, bu="ai" if B4[r["id"]]["share"] >= 50 else "mixed" if B4[r["id"]]["share"] > 0 else "human")
            for r in json.load(open("data/bench4.json"))
            if "share" in B4.get(r["id"], {})
        ]
        sec = lambda f: [r for r in V if f(r)]
        ham, ins, hz = (
            sec(lambda r: r["tur"] == "ai_raw"),
            sec(lambda r: r["sinif"] == "human"),
            sec(lambda r: r["sinif"] == "humanized"),
        )
        pa = sec(lambda r: r["tur"] == "ai_paraphrase")
        pay = lambda v, a, h: r4(np.mean([r[a] in h for r in v]))
        R["son"] = dict(
            n=[len(ham), len(ins)],
            pa=[sum(r["bu"] == "ai" for r in pa), len(pa)],
            hz=[pay(hz, "bu", ("ai",)), len(hz)],
            **{
                a: [
                    pay(ham, a, ("ai",)),
                    pay(ham, a, ("ai", "mixed")),
                    pay(ins, a, ("ai",)),
                    pay(ins, a, ("ai", "mixed")),
                ]
                for a in ("bu", "gptzero", "pangram", "zerogpt")
            },
        )
    M["report"] = R
    json.dump(M, open("app/model.json", "w"), ensure_ascii=False)
    # README tabloları
    nd = sum(E[k]["docs"] for k in old)
    ns = sum(E[k]["sec"] for k in old)
    m = R["main"]
    ye = {y["k"]: y for y in R["yeni"]}
    sn = R["sinir"]
    e = E
    bi, de_, dt, oa = e["bilisim/en/old"], e["dergi/en/old"], e["dergi/tr/old"], e["oa/de/old"]
    claude = A[("Claude", "tr", "akademik")][1]
    gem = R.get("gemini")
    for dosya, dl in (("README.md", "en"), ("README.tr.md", "tr")):
        q = (lambda x: pct(x)[1:].replace(",", ".") + "%") if dl == "en" else pct
        b5 = lambda l: q(R["bolumYak"][l]["5"][1])
        L3 = ("en", "tr", "de") if dl == "en" else ("tr", "en", "de")
        sat = lambda ad, f: "| " + ad + " | " + " | ".join(f(l) for l in L3) + " |"
        mak = {
            "en": f"{q(bi['ai'])} and {q(de_['ai'])}" if dl == "en" else f"{q(bi['ai'])} ve {q(de_['ai'])}",
            "tr": q(dt["ai"]),
            "de": q(oa["ai"]),
        }
        so = R.get("son")
        ay = R["ayar"]
        tbn = R["taban"]
        ayr = {
            "en": q(ay["en_bilisim"][1]) + (" and " if dl == "en" else " ve ") + q(ay["en_dergi"][1]),
            "tr": q(ay["tr"][1]),
            "de": q(ay["de"][1]),
        }
        if dl == "en":
            tb = [
                "| | English | Turkish | German |",
                "|---|---|---|---|",
                sat("Human paragraphs marked by mistake, in complete articles from before ChatGPT", lambda l: mak[l]),
                sat("The same in other documents that played no part in choosing the thresholds", lambda l: ayr[l]),
                sat(
                    "Human paragraphs marked by mistake, average over sources the tool has never seen",
                    lambda l: q(m[l]["fy"]),
                ),
                sat("AI paragraphs found, familiar kind of text", lambda l: q(m[l]["yk"])),
                sat("AI paragraphs found, source never seen", lambda l: q(m[l]["yy"])),
                sat("AI paragraphs found when five stand in a row, source never seen (simulation)", b5),
                "",
                f"The first row was measured on {nd} articles read from start to finish, none of them used for training: {bi['docs']} computer science papers and {de_['docs']} articles in journals from Türkiye for English, {dt['docs']} for Turkish and {oa['docs']} for German. In {ns} of the {nd} articles, a whole section was marked by mistake. The thresholds were chosen with these articles in view, so the second row is the stricter test: {ay['en_bilisim'][0]} computer science papers from a collection the tool had never seen and {ay['en_dergi'][0]} journal articles for English, {ay['tr'][0]} documents for Turkish and {ay['de'][0]} for German.",
                "",
                "“Never seen” refers to the two layers trained for this project. The network underneath is an AI detector itself, and its authors do not name the sources it was trained on. It may know some of these texts.",
                "",
                "**Where it is weak**",
                "",
                f"- **Turkish by recent Gemini models.** Without such texts in its training data, the tool finds {q(gem)} of the paragraphs.",
                f"- **Models it does not know.** Without texts by Claude in the training data, it finds {q(claude)} of Claude's academic paragraphs in Turkish. A new model can behave like this.",
                f"- **Text that is not academic.** It wrongly marks {q(sn['diger']['college'])} of American college application essays, {q(sn['diger']['taz'])} of paragraphs from the German newspaper taz and {q(sn['diger']['wiki'])} of those from Turkish Wikipedia.",
                f"- **English by non-native writers.** It wrongly marks {q(sn['diger']['toefl'])} of TOEFL essays.",
                f"- **Human text polished with AI.** Between {q(sn['mixed'][0])} and {q(sn['mixed'][1])} of such English texts are marked as a whole, depending on the collection. Counting partial marks, it was {q(R['kiyas']['bu']['duzelti'][0]/R['kiyas']['bu']['duzelti'][1])} in one of them.",
                "- **Short texts.** A verdict needs at least 60 words of running text. Shorter paragraphs are read together with their neighbours.",
                "- **Theses.** They can be checked, but the error rates were measured on articles, not on whole theses.",
            ]
            if so:
                hi, hk = round(so["bu"][2] * so["n"][1]), round((so["bu"][3] - so["bu"][2]) * so["n"][1])
                tb += [
                    "",
                    f"**Compared with GPTZero and Pangram.** For English, those two are safer for human authors. In a public benchmark from September 2026, neither marked any of {so['n'][1]} human texts, while this tool marked {hi} as AI and {hk} more in part. On {so['n'][0]} AI texts, mostly by the newest models, this tool marked {q(so['bu'][0])} ({q(so['bu'][1])} with partial marks), GPTZero {q(so['gptzero'][0])} ({q(so['gptzero'][1])}) and Pangram {q(so['pangram'][0])} ({q(so['pangram'][1])}). The benchmark comes from another detector company, and [other tests](https://epoch.ai/data-insights/ai-text-detection-challenges) rate both tools higher. No independent test of the two on Turkish or German academic text was found, so it is open which tool is better there. Use this one when a text must not be uploaded or when you want to see how a verdict comes about.",
                ]
        else:
            tb = [
                "| | Türkçe | İngilizce | Almanca |",
                "|---|---|---|---|",
                sat("Yanlış işaretlenen insan paragrafı, ChatGPT öncesinden tam makalelerde", lambda l: mak[l]),
                sat("Aynısı, eşikler seçilirken hiç bakılmayan başka belgelerde", lambda l: ayr[l]),
                sat(
                    "Yanlış işaretlenen insan paragrafı, aracın hiç görmediği kaynakların ortalaması",
                    lambda l: q(m[l]["fy"]),
                ),
                sat("Bulunan AI paragrafı, tanıdık türden metin", lambda l: q(m[l]["yk"])),
                sat("Bulunan AI paragrafı, hiç görülmemiş kaynak", lambda l: q(m[l]["yy"])),
                sat("Beşi art arda geldiğinde bulunan AI paragrafı, hiç görülmemiş kaynak (benzetim)", b5),
                "",
                f"İlk satır, baştan sona okunan ve hiçbiri eğitimde kullanılmayan {nd} makalede ölçüldü: Türkçede {dt['docs']} makale, İngilizcede {bi['docs']} bilgisayar bilimi makalesi ile Türkiye'deki dergilerden {de_['docs']} makale, Almancada {oa['docs']} makale. {nd} makalenin {ns} tanesinde bütün bir bölüm yanlışlıkla işaretlendi. Eşikler seçilirken bu makalelere de bakıldı, bu yüzden ikinci satır daha sıkı bir sınav: Türkçede {ay['tr'][0]} belge, İngilizcede aracın hiç görmediği bir derlemeden {ay['en_bilisim'][0]} bilgisayar bilimi makalesi ile {ay['en_dergi'][0]} dergi makalesi, Almancada {ay['de'][0]} belge.",
                "",
                "“Hiç görülmemiş”, bu proje için eğitilen iki katman için geçerli. Altındaki sinir ağının kendisi de bir AI dedektörü ve yapanlar hangi kaynaklarla eğittiklerini yazmıyor. Bu metinlerin bir kısmını tanıyor olabilir.",
                "",
                "**Zayıf olduğu yerler**",
                "",
                f"- **Yeni Gemini modellerinin Türkçesi.** Eğitimde böyle metin olmadığında araç paragrafların {q(gem)} kadarını buluyor.",
                f"- **Tanımadığı modeller.** Eğitimde Claude metni olmadığında, Claude'un Türkçe akademik paragraflarının {q(claude)} kadarını buluyor. Yeni çıkan bir model de böyle davranabilir.",
                f"- **Akademik olmayan metin.** Amerikan üniversite başvuru yazılarının {q(sn['diger']['college'])}, Almanca taz gazetesinin {q(sn['diger']['taz'])}, Türkçe Vikipedi paragraflarının {q(sn['diger']['wiki'])} kadarını yanlış işaretliyor.",
                f"- **Anadili İngilizce olmayanların İngilizcesi.** TOEFL denemelerinin {q(sn['diger']['toefl'])} kadarını yanlış işaretliyor.",
                f"- **AI'ye düzelttirilmiş insan yazısı.** Bu tür İngilizce metinlerin, derlemeye göre {q(sn['mixed'][0])} ile {q(sn['mixed'][1])} arası bütünüyle işaretleniyor. Kısmi işaretler de sayılınca derlemelerden birinde bu pay {q(R['kiyas']['bu']['duzelti'][0]/R['kiyas']['bu']['duzelti'][1])} oldu.",
                "- **Kısa metinler.** Hüküm için en az 60 sözcüklük düz yazı gerekiyor. Daha kısa paragraflar komşularıyla birlikte okunuyor.",
                "- **Tezler.** İncelenebiliyor, ama hata oranları bütün tezlerde değil makalelerde ölçüldü.",
            ]
            if so:
                hi, hk = round(so["bu"][2] * so["n"][1]), round((so["bu"][3] - so["bu"][2]) * so["n"][1])
                tb += [
                    "",
                    f"**GPTZero ve Pangram ile karşılaştırma.** İngilizcede insan yazarlar için o ikisi daha güvenli. Eylül 2026 tarihli açık bir karşılaştırmada {so['n'][1]} insan metninin hiçbirini işaretlemediler, bu araç {hi} tanesini AI diye, {hk} tanesini de kısmen işaretledi. Çoğu en yeni modellerden {so['n'][0]} AI metninde bu aracın işaretlediği pay {q(so['bu'][0])} (kısmi işaretlerle {q(so['bu'][1])}), GPTZero'nunki {q(so['gptzero'][0])} ({q(so['gptzero'][1])}), Pangram'ınki {q(so['pangram'][0])} ({q(so['pangram'][1])}). Karşılaştırmayı başka bir dedektör şirketi hazırladı, [başka ölçümlerde](https://epoch.ai/data-insights/ai-text-detection-challenges) ikisi de daha yüksek çıkıyor. İkisi için Türkçe ya da Almanca akademik metinde bağımsız bir ölçüm bulunamadı, orada hangisinin daha iyi olduğu belli değil. Metin bir siteye yüklenmeyecekse ya da hükmün nereden çıktığını görmek istiyorsan bu aracı kullan.",
                ]
        t_ = lambda l, k: q(tbn[l][k])
        tc = (
            f"For Turkish and German, this layer makes the difference: at the same rate of false alarms, the original network alone finds {t_('tr','taban')} and {t_('de','taban')} of the AI paragraphs, with the layer it is {t_('tr','bu')} and {t_('de','bu')}. For English, the original alone does at least as well ({t_('en','taban')} against {t_('en','bu')}), although it may have seen some of the texts before."
            if dl == "en"
            else f"Türkçe ve Almancada farkı bu katman yaratıyor: aynı yanlış alarm oranıyla özgün ağ tek başına AI paragraflarının {t_('tr','taban')} ve {t_('de','taban')} kadarını, bu katmanla {t_('tr','bu')} ve {t_('de','bu')} kadarını buluyor. İngilizcede özgün ağ tek başına da en az bu kadar iyi ({t_('en','taban')}, katmanla {t_('en','bu')}), ama bu metinlerin bir kısmını daha önce görmüş olabilir."
        )
        rd = open(dosya, encoding="utf-8").read()
        for ad, ic in (("TABLO", "\n" + "\n".join(tb) + "\n"), ("TABAN", tc)):
            x, y = rd.index(f"<!--{ad}-->"), rd.index(f"<!--/{ad}-->")
            rd = rd[:x] + f"<!--{ad}-->" + ic + rd[y:]
        open(dosya, "w", encoding="utf-8").write(rd)
    print("app/model.json", os.path.getsize("app/model.json") // 1024, "KB")
    print(json.dumps(R, ensure_ascii=False))
    print(
        M["bolum"],
        {
            l: (M["langs"][l]["docLim"], M["langs"][l]["docLim2"], M["langs"][l]["docRate"], M["langs"][l]["yanlis10"])
            for l in M["langs"]
        },
    )


if __name__ == "__main__" and sys.argv[1] == "rapor":
    rapor(float(sys.argv[2]) if len(sys.argv) > 2 else None, float(sys.argv[3]) if len(sys.argv) > 3 else 0.25)
