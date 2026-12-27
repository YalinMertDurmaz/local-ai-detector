// Splits the test-only texts into units with the tool's own code: node tests/sinav7.mjs data/sinav7.json data/sinav7_u.json
import fs from 'fs';
import { textToParas } from '../app/extract.js';
import { units, detectLang } from '../app/engine.js';
const [a, b] = process.argv.slice(2),
  R = JSON.parse(fs.readFileSync(a)),
  o = [];
let bos = 0;
R.forEach((r, i) => {
  const P = textToParas(r.text),
    t = P.filter((p) => p.kind === 'body')
      .map((p) => p.text)
      .join(' '),
    U = units(P, detectLang(t)).filter((u) => u.text && !u.short && u.lang);
  if (!U.length) bos++;
  U.forEach((u, j) =>
    u.chunks.forEach((c, k) =>
      o.push({ i, unit: j, chunk: k, lang: u.lang, words: u.words, text: c, full: k ? null : u.text }),
    ),
  );
});
fs.writeFileSync(b, JSON.stringify(o));
console.log(R.length, 'metin', o.length, 'parça, birimi olmayan', bos);
