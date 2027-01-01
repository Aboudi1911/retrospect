// Starts the site from the copy on the phone, and works without a connection. A new version is fetched in the background and used from the next visit. The marks and the list are filled in by build.sh.
const APP = 'retrospect-app-1692159775', ENGINE = 'retrospect-engine-2181383847', FILES = ['./','app.css','app.js','app.webmanifest','example.json','famous.json','fonts/fraunces.woff2','fonts/inter.woff2','icons/48.png','icons/touch.png','part-23J7L3L2.js','part-3DLJBPJK.js','part-3IFEXOFG.js','part-6EKSBARR.js','part-7MKOHKC3.js','part-C3GOLNP7.js','part-HYZHHBAW.js','part-LIFCNKFH.js','part-MPRT46U6.js','part-P7GP6PI5.js','part-QPGIS7CC.js','part-R5G2KA7O.js','part-RHHP2PWL.js','part-W7XGOUHP.js','part-WCXQZ76Z.js','part-YX6FEHO3.js','patterns.json','puzzles.json'];
addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => { const apps = all.filter(k => /^retrospect-app-/.test(k) && k !== APP); return Promise.all(all.filter(k => /^retrospect-engine-/.test(k) && k !== ENGINE || apps.slice(0, -1).includes(k)).map(k => caches.delete(k))); }).then(() => clients.claim()))); // the last version stays for a page that is still open
const keep = async (cache, q, r) => { if (r.ok && r.status === 200) await (await caches.open(cache)).put(q, r.clone()); return r; };
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return; // Chess.com's list is never kept
  const from = /\/engine\//.test(u.pathname) ? ENGINE : APP, q = { ignoreSearch: true };
  e.respondWith(caches.open(from).then(c => c.match(e.request, q)).then(had => had || caches.match(e.request, q)).then(had => had || fetch(e.request).then(r => keep(from, e.request, r))));
});
