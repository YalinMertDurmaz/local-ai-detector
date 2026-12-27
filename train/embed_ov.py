"""Computes features with the trimmed full-precision model (data/m/af32.onnx): token means of layers 9, 13, 17 and the last one.
Uses OpenVINO with bf16 (AMX); the difference from full precision is a cosine of at least .9999 per layer. Resumes if interrupted.
Usage: embed_ov.py in.json out.npy [in2 out2 ...]"""

import json, numpy as np, openvino as ov, time, sys, os
from tokenizers import Tokenizer

sys.path.insert(0, "train")
from feat import norm

MD = os.environ.get("MODEL", "data/m/af32.onnx")
D = int(os.environ.get("DIM", 4 * 768))
tk = Tokenizer.from_file("data/m/tok.json")
core = ov.Core()
q = core.compile_model(
    core.read_model(MD),
    "CPU",
    {"INFERENCE_PRECISION_HINT": "bf16", "INFERENCE_NUM_THREADS": 2, "PERFORMANCE_HINT": "LATENCY"},
).create_infer_request()
for inp, out in zip(sys.argv[1::2], sys.argv[2::2]):
    if os.path.exists(out):
        print(out, "hazır", flush=True)
        continue
    R = json.load(open(inp))
    N = len(R)
    F = np.lib.format.open_memmap(
        out + ".tmp.npy", mode="r+" if os.path.exists(out + ".tmp.npy") else "w+", dtype="f4", shape=(N, D)
    )
    st = int(open(out + ".pos").read()) if os.path.exists(out + ".pos") else 0
    t0 = time.time()
    print(out, "başla", st, "/", N, flush=True)
    for j in range(st, N):
        ids = tk.encode(norm(R[j]["text"])).ids
        ids = ids if len(ids) <= 512 else ids[:511] + ids[-1:]
        a = np.array([ids], "i8")
        q.infer({"input_ids": a, "attention_mask": np.ones_like(a)})
        F[j] = q.get_output_tensor(0).data[0]
        if j % 250 == 249:
            F.flush()
            open(out + ".pos", "w").write(str(j + 1))
        if j % 1000 == 999:
            print(j + 1, round(time.time() - t0, 1), flush=True)
    F.flush()
    np.save(out, np.array(F))
    os.remove(out + ".tmp.npy")
    if os.path.exists(out + ".pos"):
        os.remove(out + ".pos")
    print(out, "bitti", round(time.time() - t0, 1), flush=True)
