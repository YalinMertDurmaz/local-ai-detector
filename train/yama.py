"""Appends a small protobuf piece to site8.onnx: a second graph field is merged with the first, so a new output (layers 13 and 17 per token) becomes available without touching the weights."""

import onnx, numpy as np, onnxruntime as ort, time
from onnx import helper as oh, TensorProto as TP

m = onnx.load("data/m/site8.onnx", load_external_data=False)
print([(n.op_type, list(n.input), list(n.output)) for n in m.graph.node[-3:]], [o.name for o in m.graph.output])
w = [n.input[0] for n in m.graph.node if n.op_type == "ReduceMean"]
print(w)
g = onnx.GraphProto()
g.node.append(oh.make_node("Concat", w, ["tok"], axis=2))
g.output.append(oh.make_tensor_value_info("tok", TP.FLOAT, ["batch", "sequence", 1536]))
p = onnx.ModelProto()
p.graph.CopyFrom(g)
y = p.SerializeToString()
print("yama", len(y), y.hex())
b = open("data/m/site8.onnx", "rb").read() + y
so = ort.SessionOptions()
so.intra_op_num_threads = 1
s = ort.InferenceSession(b, so, providers=["CPUExecutionProvider"])
print([o.name for o in s.get_outputs()], [i.name for i in s.get_inputs()])
ids = np.array([[2] + list(range(500, 560)) + [1]], "i8")
f, t = s.run(None, {"input_ids": ids, "attention_mask": np.ones_like(ids)})
print(f.shape, t.shape, np.abs(t[0].mean(0) - f[0]).max())
open("data/m/yama.bin", "wb").write(y)
