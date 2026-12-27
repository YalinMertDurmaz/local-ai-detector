// Adds the two headers that multi-core WebAssembly needs (GitHub Pages does not let you set headers) and limits connections to this site. It stores nothing and sends nothing out.
const CSP =
  "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; base-uri 'none'; form-action 'none'"; // same as in index.html
const HEAD = {
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': CSP,
};
const ROOT = new URL(self.registration.scope).pathname,
  OURS = /^(?:|index\.html|[\w-]+\.(?:js|json)|lib\/.+)$/; // leaves other sites on the same host alone
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    u.origin !== location.origin ||
    !u.pathname.startsWith(ROOT) ||
    !OURS.test(u.pathname.slice(ROOT.length)) ||
    (r.cache === 'only-if-cached' && r.mode !== 'same-origin')
  )
    return;
  e.respondWith(
    fetch(r).then((x) => {
      if (x.status === 0) return x;
      const h = new Headers(x.headers);
      for (const k in HEAD) h.set(k, HEAD[k]);
      return new Response([204, 205, 304].includes(x.status) ? null : x.body, {
        status: x.status,
        statusText: x.statusText,
        headers: h,
      });
    }),
  );
});
