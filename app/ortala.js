// Averages the token output of the model (n x 1536) over the chunk and over each of its sentences.
import { spans } from './engine.js';
export const W = 1536;
// Midpoint of every token in the text. Joined together, the tokens give the text itself with one ▁ in front; <0x..> is a single byte, and the first byte of a letter carries its length.
function orta(T, uz) {
  let p = -1;
  const O = new Float32Array(T.length).fill(-9);
  for (let i = 1; i < T.length - 1; i++) {
    const h = /^<0x([0-9A-F]{2})>$/.exec(T[i]),
      b = h ? parseInt(h[1], 16) : 0,
      n = h ? (b >= 0xf0 ? 2 : b < 0x80 || b >= 0xc0 ? 1 : 0) : T[i].length;
    if (n) {
      O[i] = (Math.max(0, p) + p + n) / 2;
      p += n;
    }
  }
  return p === uz || T.length >= 512 ? O : null;
}
// x: mean of the chunk, S: means of the sentences (sentences x 1536), K: tokens per sentence. If the sentences cannot be located, S stays empty and the paragraph is still scored.
export function ortala(h, T, text) {
  const n = T.length;
  if (h.length !== n * W) throw new Error('unexpected output');
  const C = spans(text),
    O = orta(T, text.length),
    x = new Float64Array(W),
    S = new Float64Array(C.length * W),
    K = new Int32Array(C.length);
  for (let i = 0, q = 0; i < n; i++, q += W) {
    for (let j = 0; j < W; j++) x[j] += h[q + j];
    if (O)
      for (let c = 0; c < C.length; c++)
        if (O[i] >= C[c][0] - 1 && O[i] <= C[c][1]) {
          K[c]++;
          for (let j = 0, k = c * W; j < W; j++, k++) S[k] += h[q + j];
        }
  }
  for (let j = 0; j < W; j++) x[j] /= n;
  for (let c = 0; c < C.length; c++) for (let j = 0, k = c * W; j < W; j++, k++) S[k] /= K[c] || 1;
  return { x: new Float32Array(x), S: O ? new Float32Array(S) : null, K };
}
// At most 512 tokens are read; the last one is always the end mark.
export const kirp = (e) =>
  e.ids.length > 512
    ? {
        ids: [...e.ids.slice(0, 511), e.ids[e.ids.length - 1]],
        T: [...e.tokens.slice(0, 511), e.tokens[e.tokens.length - 1]],
      }
    : { ids: [...e.ids], T: [...e.tokens] };
