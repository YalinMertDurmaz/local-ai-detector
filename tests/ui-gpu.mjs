// Graphics card path, with a stand-in card: used if fast, its score offset is corrected; with a slow, inconsistent, failing or crashing card the processor takes over.
import { serve, open, settled, state, test, is, ok, end, long } from './ui-lib.mjs';
const s = await serve(),
  git = async (p, n = 12) => {
    if (await p.isVisible('#new')) await p.click('#new');
    await p.fill('#txt', long(n));
    await p.click('#run');
    await settled(p);
    return state(p);
  },
  acilan = (p) => p.evaluate(() => window.__fake.acilan),
  puan = (p) => p.evaluate(() => window.__d().U.map((u) => +u.r.s.toFixed(2)));
const kind = 't=>+/(\\d+)\\. örnek/.exec(t)[1]%4===1?"ai":"human"';
let beklenen = null;
const run = (ad, o, f) =>
  test(ad, async () => {
    const p = await open(s.url, o);
    try {
      await f(p);
      is(p.errors, [], 'page errors');
    } finally {
      await p.context().close();
    }
  });
await test('self-test: every text is in the form that the page sends to the network, and every sentence has a score', async () => {
  const p = await open(s.url, { fake: { kind } });
  const r = await p.evaluate(async () => {
    const src = document.querySelector('script[type=module]').src,
      E = await import(src.replace('app.js', 'engine.js')),
      M = await (await fetch('model.json')).json();
    return M.nn.testler.map((t) => [E.norm(t.text) === t.text, E.spans(t.text).length === t.c.length]);
  });
  ok(r.length >= 10 && r.flat().every(Boolean), JSON.stringify(r));
  await p.context().close();
});
await run('no card: processor', { fake: { kind } }, async (p) => {
  const S = await git(p);
  is([S.fail, await acilan(p)], [false, ['işlemci']]);
  beklenen = [S.v, await puan(p)];
});
await run(
  'suitable card: only the card is used, the offset is corrected, verdicts match the processor',
  { fake: { kind, kart: {} } },
  async (p) => {
    const S = await git(p);
    is([S.fail, await acilan(p), S.v], [false, ['kart'], beklenen[0]]);
    const P = await puan(p);
    ok(
      P.every((x, i) => Math.abs(x - beklenen[1][i]) < 0.02),
      JSON.stringify([P, beklenen[1]]),
    );
  },
);
await run('a slow card is dropped and not tried again next time', { fake: { kind, kart: { ms: 5000 } } }, async (p) => {
  const S = await git(p);
  is([S.fail, await acilan(p), S.v], [false, ['kart', 'işlemci'], beklenen[0]]);
  await p.reload();
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  const T = await git(p);
  is([T.fail, await acilan(p)], [false, ['işlemci']]);
});
await run('an inconsistent card is not used', { fake: { kind, kart: { bozuk: 1 } } }, async (p) => {
  const S = await git(p);
  is([S.fail, await acilan(p), S.v], [false, ['kart', 'işlemci'], beklenen[0]]);
});
await run('a card with a large offset is not used', { fake: { kind, kart: { kayma: -1.4 } } }, async (p) => {
  const S = await git(p);
  is([S.fail, await acilan(p), S.v], [false, ['kart', 'işlemci'], beklenen[0]]);
});
await run('a card that does not start: processor', { fake: { kind, kart: { acilmaz: 1 } } }, async (p) => {
  const S = await git(p);
  is([S.fail, await acilan(p), S.v], [false, ['kart', 'işlemci'], beklenen[0]]);
});
await run(
  'if the card stops halfway, the processor scores the rest and nothing is scored twice',
  { fake: { kind, kart: { cok: 5 } } },
  async (p) => {
    const S = await git(p);
    is([S.fail, S.done, await acilan(p), S.v], [false, true, ['kart', 'işlemci'], beklenen[0]]);
    const P = await puan(p);
    ok(
      P.every((x, i) => Math.abs(x - beklenen[1][i]) < 0.02),
      JSON.stringify([P, beklenen[1]]),
    );
    const T = await git(p);
    is([T.fail, await acilan(p)], [false, ['kart', 'işlemci']], 'ikinci belge aynı çalışanla');
  },
);
await test('?islemci switches the card off', async () => {
  const p = await open(s.url, { fake: { kind, kart: {} }, query: '?swsiz&islemci' });
  const S = await git(p);
  is([S.fail, await acilan(p)], [false, ['işlemci']]);
  await p.context().close();
});
await test('a silent card is dropped after 40 seconds', async () => {
  const b = await open(s.url, { fake: null }),
    c = b.context();
  await b.close();
  const p = await c.newPage();
  await p.clock.install();
  await p.addInitScript((await import('./ui-lib.mjs')).FAKE, { kind, kart: { acilmaz: 'susar' } });
  await p.goto(s.url + '?swsiz&lang=tr');
  await p.waitForFunction(() => document.querySelector('#v-olcum h2'));
  await p.fill('#txt', long(4));
  await p.click('#run');
  await p.clock.runFor(3000);
  await p.waitForFunction(() => window.__fake.acilan.length === 1);
  await p.clock.runFor(30e3);
  is(await acilan(p), ['kart'], 'süre dolmadan bırakıldı');
  for (let i = 0; i < 60 && !(await p.evaluate(() => window.__d()?.done)); i++) {
    await p.clock.runFor(1000);
    await new Promise((r) => setTimeout(r, 50));
  }
  is([(await state(p)).fail, await acilan(p)], [false, ['kart', 'işlemci']]);
  await c.close();
});
s.close();
await end();
