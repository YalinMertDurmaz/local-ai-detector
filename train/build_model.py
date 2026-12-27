"""Turns the ready-made model (MIT) into a small feature model for the browser:
cut after the last layer that is needed, vocabulary reduced to data/m/keep.npy, embedding table with 8 bits per row, weights in 8-bit blocks (MatMulNBits); intermediate values stay at full precision.
Output: feat [1, 768*k] = token means of the chosen layers.  Usage: build_model.py out.onnx 9,13,17 bits(0|4|8|d8) [son]
"""

import onnx, numpy as np, sys, os, collections
from onnx import numpy_helper as nh, helper as oh, TensorProto as TP

SRC = "raw/hf/m/fast/model_fp32.onnx"
OUT = sys.argv[1]
LAY = [int(x) for x in sys.argv[2].split(",") if x]
BITS = sys.argv[3]
FINAL = "son" in sys.argv[4:]
m = onnx.load(SRC)
g = m.graph
prod = {o: n for n in g.node for o in n.output}
want = [f"/m/backbone/layers.{i}/Add_1_output_0" for i in LAY] + (
    ["/m/backbone/final_norm/LayerNormalization_output_0"] if FINAL else []
)
need = set()
st = list(want)
used = set()
while st:
    t = st.pop()
    if t in used:
        continue
    used.add(t)
    n = prod.get(t)
    if n is not None:
        need.add(id(n))
        st += [x for x in n.input if x]
nodes = [n for n in g.node if id(n) in need]
init = {i.name: i for i in g.initializer if i.name in used}
keep = np.load("data/m/keep.npy")
emb = "m.backbone.embeddings.tok_embeddings.weight"
W = nh.to_array(init[emb])[keep]
sc = np.abs(W).max(1, keepdims=True) / 127
sc[sc == 0] = 1
Q = np.clip(np.round(W / sc), -127, 127).astype("i1")
gn = [n for n in nodes if emb in n.input]
assert len(gn) == 1 and gn[0].op_type == "Gather"
gn = gn[0]
ids, out = gn.input[1], gn.output[0]
new = [
    oh.make_node("Gather", ["emb_q", ids], ["emb_g"], axis=0),
    oh.make_node("Gather", ["emb_s", ids], ["emb_sg"], axis=0),
    oh.make_node("Cast", ["emb_g"], ["emb_f"], to=TP.FLOAT),
    oh.make_node("Mul", ["emb_f", "emb_sg"], [out]),
]
k = [i for i, n in enumerate(nodes) if n is gn][0]
nodes = nodes[:k] + new + nodes[k + 1 :]
del init[emb]
init["emb_q"] = nh.from_array(Q, "emb_q")
init["emb_s"] = nh.from_array(sc.astype("f4"), "emb_s")
nodes += [oh.make_node("ReduceMean", [w], [f"p{i}"], axes=[1], keepdims=0) for i, w in enumerate(want)] + [
    oh.make_node("Concat", [f"p{i}" for i in range(len(want))], ["feat"], axis=1)
]
G = oh.make_graph(
    nodes,
    "aidet",
    [i for i in g.input if i.name in used],
    [oh.make_tensor_value_info("feat", TP.FLOAT, ["batch", 768 * len(want)])],
    list(init.values()),
)
mm = oh.make_model(G, opset_imports=[oh.make_opsetid("", 17)], producer_name="ai-dedektor")
mm.ir_version = 8
if BITS in ("4", "8"):
    from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer, DefaultWeightOnlyQuantConfig

    q = MatMulNBitsQuantizer(
        mm,
        algo_config=DefaultWeightOnlyQuantConfig(block_size=32, is_symmetric=False, accuracy_level=4, bits=int(BITS)),
    )
    q.process()
    mm = q.model.model if hasattr(q.model, "model") else q.model
onnx.save(mm, OUT)
if BITS == "d8":
    from onnxruntime.quantization import quantize_dynamic, QuantType

    quantize_dynamic(OUT, OUT, weight_type=QuantType.QInt8, per_channel=True, op_types_to_quantize=["MatMul"])
mm = onnx.load(OUT)
print(
    OUT,
    round(os.path.getsize(OUT) / 1e6, 1),
    "MB sözlük",
    len(keep),
    collections.Counter(n.op_type for n in mm.graph.node).most_common(6),
)
