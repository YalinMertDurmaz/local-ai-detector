// The tokenizer in the browser must produce the same ids as the one used in training (Python).
import fs from 'fs';
import { tokenizer } from '../app/tok.js';
import { norm } from '../app/engine.js';
const b = fs.readFileSync('data/m/tok.bin'),
  t0 = Date.now(),
  t = tokenizer(new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
console.log('kuruldu', Date.now() - t0, 'ms');
const R = JSON.parse(fs.readFileSync('data/tokref.json'));
let bad = 0;
const t1 = Date.now();
for (const r of R) {
  const a = [...t.encode(norm(r.t)).ids];
  if (a.length !== r.i.length || a.some((x, k) => x !== r.i[k])) {
    bad++;
    if (bad < 4) console.log('FARK', r.t.slice(0, 100), a.length, r.i.length);
  }
}
console.log(R.length, 'metin, farklı:', bad, Date.now() - t1, 'ms');
process.exit(bad ? 1 : 0);
