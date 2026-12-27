// The neural network: download (cached, resumes after a lost connection), verification, scoring. The text never leaves this worker.
// Built twice (build.sh): worker.js runs on the CPU, worker-gpu.js on the graphics card (WebGPU). The build sets the constant GPU.
import * as ort from 'onnxruntime-web/wasm';
import { tokenizer } from './tok.js';
import { ortala, kirp } from './ortala.js';
const STALL = 45000,
  nap = (ms) => new Promise((r) => setTimeout(r, ms));
let sess = null,
  tok = null,
  CACHE = 'ai-dedektor-model-v2';
self.addEventListener('unhandledrejection', (e) =>
  postMessage({ type: 'error', on: 'crash', msg: String((e.reason && e.reason.message) || e.reason) }),
);

// Writes the file into the given array (into) and resumes after a lost connection.
// If the connection keeps dropping without progress, it tries to resume for about a minute, then asks for the whole file once more, then gives up. A finished file is checked against its hash before it is stored.
async function get({ url, sha, into: out }, say = () => {}) {
  let c = null,
    n = 0;
  const size = out.length;
  try {
    c = await caches.open(CACHE);
  } catch {}
  const read = async (r, hit, tick) => {
    const rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      tick?.();
      if (done) return n === size;
      if (n + value.length > size) throw Object.assign(new Error('File is larger than expected'), { last: true });
      out.set(value, n);
      n += value.length;
      say(n, hit);
    }
  };
  if (c)
    try {
      const hit = await c.match(url);
      if (hit) {
        if (await read(hit, true)) return true;
        await c.delete(url);
      }
    } catch {
      try {
        await c.delete(url);
      } catch {}
    }
  n = 0;
  for (let tries = 0, mark = 0; ;) {
    const ab = new AbortController();
    let t;
    const tick = () => {
      clearTimeout(t);
      t = setTimeout(() => ab.abort(), STALL);
    };
    try {
      tick();
      const r = await fetch(url, {
        cache: c ? 'no-store' : 'default',
        signal: ab.signal,
        headers: n && tries < 5 ? { Range: `bytes=${n}-` } : {},
      });
      if (!r.ok)
        throw Object.assign(new Error('HTTP ' + r.status), {
          http: r.status,
          last: r.status < 500 && r.status !== 408 && r.status !== 429,
        });
      if (n && r.status !== 206) n = mark = 0;
      if (await read(r, false, tick)) break;
      throw new Error('File is incomplete');
    } catch (e) {
      if (n > mark + 2 ** 20) {
        mark = n;
        tries = 0;
      }
      if (e.last || ++tries >= (n ? 6 : 3)) throw e;
      say(n, false, true);
      await nap(Math.min(30000, 1000 * 2 ** tries));
    } finally {
      clearTimeout(t);
    }
  }
  if (self.crypto?.subtle) {
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', out))]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
    if (h !== sha) throw new Error('File failed verification');
  }
  if (c)
    try {
      let i = 0;
      const step = 2 ** 22;
      await c.put(
        url,
        new Response(
          new ReadableStream({
            pull(k) {
              k.enqueue(out.slice(i, i + step));
              i += step;
              if (i >= size) k.close();
            },
          }),
          { headers: { 'content-type': 'application/octet-stream' } },
        ),
      );
      return true;
    } catch {}
  return false;
}

async function load({ files, wasmBase, threads, cache, test, yama }) {
  if (cache) CACHE = cache;
  const total = files.reduce((a, f) => a + f.n, 0);
  let base = 0,
    at = 0,
    saved = true;
  const say = (n, cached, wait) => {
    const t = performance.now();
    if (!wait && t - at < 120 && base + n < total) return;
    at = t;
    postMessage({ type: 'load', stage: 'model', done: base + n, total, cached: !!cached, wait: !!wait });
  };
  const [tk, ...parts] = files,
    T = new Uint8Array(tk.n);
  saved = (await get({ ...tk, into: T }, say)) && saved;
  base = tk.n;
  tok = tokenizer(T);
  const Y = Uint8Array.from(atob(yama), (c) => c.charCodeAt(0));
  let m = new Uint8Array(total - tk.n + Y.length),
    o = 0;
  m.set(Y, total - tk.n); // yama: 148 bytes that add a token-level output to the model (train/yama.py); the weight files stay the same
  for (const p of parts) {
    saved = (await get({ ...p, into: m.subarray(o, o + p.n) }, say)) && saved;
    o += p.n;
    base += p.n;
  }
  if (saved)
    try {
      const c = await caches.open(CACHE),
        keep = new Set(files.map((f) => f.url));
      for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
      for (const k of await caches.keys())
        if (k !== CACHE && k.startsWith('ai-dedektor-model-')) await caches.delete(k);
    } catch {} // remove older versions
  postMessage({ type: 'load', stage: 'init' });
  ort.env.wasm.wasmPaths = wasmBase;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? threads : 1;
  ort.env.logLevel = 'error';
  if (GPU) ort.env.webgpu.powerPreference = 'high-performance';
  sess = await ort.InferenceSession.create(
    m,
    GPU
      ? { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' }
      : { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: false },
  );
  m = null;
  const R = [];
  for (const t of test || []) R.push(await score(t));
  let ms = 0;
  if (GPU && R.length) {
    const t0 = performance.now();
    await score(test[test.length - 1]);
    ms = performance.now() - t0;
  }
  postMessage({ type: 'ready', threads: ort.env.wasm.numThreads, gpu: GPU, saved, test: R, ms });
} // test: features of known texts, which the page compares with the expected scores

async function score(text) {
  const { ids, T } = kirp(tok.encode(text)),
    n = ids.length,
    t = (a) => new ort.Tensor('int64', a, [1, n]);
  const r = await sess.run(
      { input_ids: t(BigInt64Array.from(ids, BigInt)), attention_mask: t(new BigInt64Array(n).fill(1n)) },
      ['tok'],
    ),
    o = ortala(r.tok.data, T, text);
  r.tok.dispose?.();
  return { ...o, n };
}
let job = 0;
onmessage = async ({ data: d }) => {
  try {
    if (d.type === 'load') await load(d);
    else if (d.type === 'stop') job++;
    else if (d.type === 'score') {
      const j = ++job;
      for (let i = 0; i < d.texts.length; i++) {
        if (j !== job) {
          postMessage({ type: 'stopped', id: d.id });
          return;
        }
        const t0 = performance.now(),
          r = await score(d.texts[i]);
        postMessage(
          { type: 'one', id: d.id, i, ...r, ms: performance.now() - t0 },
          r.S ? [r.S.buffer, r.x.buffer] : [],
        );
        await nap(0);
      }
      postMessage({ type: 'done', id: d.id });
    }
  } catch (e) {
    postMessage({
      type: 'error',
      on: d.type,
      id: d.id,
      msg: String((e && e.message) || e),
      http: e && e.http,
      mem: e instanceof RangeError,
    });
  }
};
