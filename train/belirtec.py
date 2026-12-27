"""Output of layers 13 and 17 for every token, computed with the full-precision model (OpenVINO, bf16)."""

import os, sys, json, time, numpy as np, openvino as ov

sys.path.insert(0, "train")
from tokenizers import Tokenizer
from feat import norm, sents

tk = Tokenizer.from_file("data/m/tok.json")
core = ov.Core()
core.set_property({"CACHE_DIR": "data/cumle/cache"})
m = core.read_model("data/m/af32.onnx")
w = []
for op in m.get_ordered_ops():
    if op.get_type_name() == "ReduceMean":
        w.append(op.input_value(0))
print("ortalama düğümü", len(w), [x.get_any_name() for x in w], flush=True)
want = [x for x in w if any(f"layers.{i}/Add_1" in x.get_any_name() for i in (13, 17))]
mm = ov.Model(want, m.get_parameters(), "belirtec")
q = core.compile_model(
    mm, "CPU", {"INFERENCE_PRECISION_HINT": "bf16", "INFERENCE_NUM_THREADS": 2, "PERFORMANCE_HINT": "LATENCY"}
).create_infer_request()


def belirtec(n):
    """n: norm edilmiş metin -> (h [T,1536], ofsetler)"""
    e = tk.encode(n)
    ids, of = e.ids, e.offsets
    if len(ids) > 512:
        ids, of = ids[:511] + ids[-1:], of[:511] + of[-1:]
    a = np.array([ids], "i8")
    q.infer({"input_ids": a, "attention_mask": np.ones_like(a)})
    return np.concatenate([q.get_output_tensor(0).data[0], q.get_output_tensor(1).data[0]], 1), of
