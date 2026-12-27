// End-to-end check on a test-only benchmark: pastes each text into the real page with the real model and records the percentage it shows.
// node tests/benchmark.mjs texts.json out.json   (texts: [{id,text,...}], resumes if out.json exists)
import { serve, open, settled } from './ui-lib.mjs';
import fs from 'fs';
const [inp, out] = process.argv.slice(2),
  R = JSON.parse(fs.readFileSync(inp)),
  O = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {},
  s = await serve(),
  t0 = Date.now();
let p = null,
  k = 0;
for (const r of R) {
  if (r.id in O) continue;
  p ??= await open(s.url, { fake: null, query: '?swsiz&islemci&lang=en' });
  if (await p.isVisible('#new')) await p.click('#new');
  await p.fill('#txt', r.text);
  await p.click('#run');
  await settled(p, 600000);
  O[r.id] = await p.evaluate(() => {
    const D = window.__d(),
      e = document.getElementById('err');
    if (!e.hidden) return { err: e.innerText.slice(0, 80) };
    if (D.fail) return { err: 'fail' };
    return {
      share: +(
        /(\d+) percent/.exec(
          document.querySelector('#sum [aria-label*="percent"]')?.getAttribute('aria-label') || '',
        )?.[1] ?? NaN
      ),
      v: D.U.map((u) => u.v),
      sec: D.S.length,
    };
  });
  if (O[r.id].err === 'fail') {
    await p.context().close();
    p = null;
  }
  if (++k % 20 === 0) {
    fs.writeFileSync(out, JSON.stringify(O));
    console.log(k, Math.round((Date.now() - t0) / 1000) + ' s');
  }
}
fs.writeFileSync(out, JSON.stringify(O));
console.log('done', Object.keys(O).length);
s.close();
process.exit(0);
