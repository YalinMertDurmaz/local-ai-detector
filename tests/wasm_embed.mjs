// Computes features with the runtime of the browser (WASM) and the model parts that ship; train/parity.py compares them with Python.
// node tests/wasm_embed.mjs texts.json out.f32 (Node runs a single thread only). Sentence means go to out.f32.cumle.f32, token counts to out.f32.sayi.json.
import * as ort from 'onnxruntime-web/wasm';
import fs from 'fs';
import { tokenizer } from '../app/tok.js';
import { norm } from '../app/engine.js';
import { ortala, kirp } from '../app/ortala.js';
const [inp, out, thr = '1'] = process.argv.slice(2),
  R = JSON.parse(fs.readFileSync(inp)),
  nn = JSON.parse(fs.readFileSync('app/model.json')).nn,
  F = nn.files.map((f) => fs.readFileSync('app/model/' + f.f));
ort.env.wasm.numThreads = +thr;
ort.env.wasm.wasmBinary = fs.readFileSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm');
const tok = tokenizer(new Uint8Array(F[0].buffer.slice(F[0].byteOffset, F[0].byteOffset + F[0].length))),
  s = await ort.InferenceSession.create(
    new Uint8Array(Buffer.concat([...F.slice(1), fs.readFileSync('data/m/yama.bin')])),
    { executionProviders: ['wasm'], enableCpuMemArena: false },
  );
const fd = fs.openSync(out, 'w'),
  fc = fs.openSync(out + '.cumle.f32', 'w'),
  N = [],
  t0 = Date.now();
let nt = 0;
for (let k = 0; k < R.length; k++) {
  const t = norm(R[k].text),
    { ids, T } = kirp(tok.encode(t)),
    n = ids.length;
  nt += n;
  const r = await s.run(
      {
        input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, n]),
        attention_mask: new ort.Tensor('int64', new BigInt64Array(n).fill(1n), [1, n]),
      },
      ['tok'],
    ),
    o = ortala(r.tok.data, T, t);
  fs.writeSync(fd, Buffer.from(o.x.buffer));
  if (!o.S) throw new Error('cümle yeri çıkmadı: ' + k);
  fs.writeSync(fc, Buffer.from(o.S.buffer));
  N.push([...o.K]);
  if (k % 50 === 49) console.log(k + 1, (Date.now() - t0) / 1000);
}
fs.writeFileSync(out + '.sayi.json', JSON.stringify(N));
console.log('bitti', R.length, 'metin', nt, 'parça', (Date.now() - t0) / 1000, 'sn');
process.exit(0);
