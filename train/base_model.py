"""What the added layer brings: the original network (sloptotal/multilingual-fast-ai-detector, all 22 layers, its own output) against this tool on the same academic paragraphs.
base_model.py puan : scores of the original network for a random sample -> data/taban_puan.json
base_model.py olc  : AI paragraphs found at the same share of false alarms -> data/taban.json
The original network may have seen some of these texts in its own training, so the comparison is not in favour of this tool.
"""

import sys

KOMUT = sys.argv[1]
MODEL = sys.argv[2] if len(sys.argv) > 2 else "raw/fast"
sys.argv = ["final.py", "yok"]
sys.path.insert(0, "train")
from final import *
from feat import norm

N = 600
if KOMUT == "puan":
    import openvino as ov
    from tokenizers import Tokenizer

    R = [r for n in SETS for r in json.load(open(f"data/{n}.json"))]
    rng = np.random.default_rng(22)
    S = []
    for l in ("tr", "en", "de"):
        for y, K in (
            (0, [i for i, r in enumerate(R) if r["lang"] == l and r["label"] == "human" and r["src"] in ACA]),
            (
                1,
                [
                    i
                    for i, r in enumerate(R)
                    if r["lang"] == l and r["label"] == "ai" and r["src"] in AIA and not r.get("ek") and MODERN(r)
                ],
            ),
        ):
            S += [(int(i), l, y) for i in rng.choice(K, N, replace=False)]
    c = ov.Core()
    q = c.compile_model(
        c.read_model(MODEL + "/model_fp32.onnx"),
        "CPU",
        {"INFERENCE_PRECISION_HINT": "bf16", "INFERENCE_NUM_THREADS": 2, "PERFORMANCE_HINT": "LATENCY"},
    ).create_infer_request()
    tk = Tokenizer.from_file(MODEL + "/tokenizer.json")
    o = []
    t0 = time.time()
    for k, (i, l, y) in enumerate(S):
        a = np.array([tk.encode(norm(R[i]["text"])).ids[:2048]], "i8")
        q.infer({"input_ids": a, "attention_mask": np.ones_like(a)})
        o.append(float(q.get_output_tensor(0).data[0]))
        if k % 600 == 599:
            print(k + 1, round(time.time() - t0), "s", flush=True)
    json.dump(dict(S=S, logit=o), open("data/taban_puan.json", "w"))
if KOMUT == "olc":
    R, F = load_all()
    D = Data(R, F, ("13", "17"))
    del F
    z = np.load("data/oos.npz")
    o, f = z["o"], z["f"]
    P = json.load(open("data/taban_puan.json"))
    x = np.array(P["logit"])
    cik = {}
    for l in ("tr", "en", "de"):
        t = nested(D, o, f, l, QA[l])
        i = np.array([a for a, k, _ in P["S"] if k == l])
        y = np.array([b for _, k, b in P["S"] if k == l])
        s = x[[k == l for _, k, _ in P["S"]]]
        hit = o[i] >= t[i]
        fa = hit[y == 0].mean()
        q = np.quantile(s[y == 0], 1 - fa)
        hazir = s >= 1.2109  # 55 puan: modelin kendi "ai_generated" sınırı
        cik[l] = dict(
            n=int((y == 0).sum()),
            fa=float(fa),
            bu=float(hit[y == 1].mean()),
            taban=float((s[y == 1] > q).mean()),
            hazir=[float(hazir[y == 0].mean()), float(hazir[y == 1].mean())],
            auc=[float(roc_auc_score(y, o[i])), float(roc_auc_score(y, s))],
        )
        print(l, {k: (np.round(v, 3).tolist() if isinstance(v, list) else round(v, 3)) for k, v in cik[l].items()})
    json.dump(cik, open("data/taban.json", "w"))
