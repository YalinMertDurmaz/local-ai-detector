// Adds the version of this build to every address inside the page, so that an old cached file never meets a new one.
// Usage: node version.mjs <built folder>
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const out = process.argv[2];
const hash = createHash('sha256');
for (const f of fs.readdirSync('app').sort()) {
  if (/\.js$/.test(f) || f === 'index.html' || f === 'model.json') hash.update(fs.readFileSync(`app/${f}`));
}
const v = hash.digest('hex').slice(0, 8);

function edit(file, pattern, replacement) {
  const text = fs.readFileSync(`${out}/${file}`, 'utf8');
  if (!pattern.test(text)) throw new Error(`${file}: ${pattern} not found`);
  fs.writeFileSync(`${out}/${file}`, text.replace(pattern, replacement));
}
edit('app.js', /from '\.\/([a-z]+)\.js'/g, `from './$1.js?v=${v}'`);
edit('app.js', /fetch\('model\.json'\)/g, `fetch('model.json?v=${v}')`);
edit('app.js', /'lib\/(worker|worker-gpu)\.js'/g, `'lib/$1.js?v=${v}'`);
edit('olcum.js', /from '\.\/([a-z]+)\.js'/g, `from './$1.js?v=${v}'`);
edit('index.html', /src="app\.js"/g, `src="app.js?v=${v}"`);
