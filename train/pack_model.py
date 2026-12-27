"""Splits the chosen model and its vocabulary into parts for the page: app/model/.  pack_model.py data/m/x.onnx -> data/nn.json (list of files, sizes, hashes)"""

import sys, os, json, hashlib, shutil

src = sys.argv[1]
out = "app/model"
shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)
P = 24 * 10**6
L = []


def put(n, b):
    open(f"{out}/{n}", "wb").write(b)
    L.append(dict(f=n, n=len(b), sha=hashlib.sha256(b).hexdigest()))


put("tok.bin", open("data/m/tok.bin", "rb").read())
b = open(src, "rb").read()
k = 0
for i in range(0, len(b), P):
    put(f"p{k:02d}.bin", b[i : i + P])
    k += 1
json.dump(dict(files=L), open("data/nn.json", "w"))
print(k, "parça", round(sum(x["n"] for x in L) / 1e6, 1), "MB")
