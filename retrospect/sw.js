// Starts the site from the copy on the phone, and works without a connection. A new version is fetched in the background and used from the next visit. The marks and the list are filled in by build.sh.
const APP = 'retrospect-app-1196231114', ENGINE = 'retrospect-engine-2181383847', FILES = ['./','app.css','app.js','app.webmanifest','example.json','famous.json','fonts/fraunces.woff2','fonts/inter.woff2','icons/48.png','icons/touch.png','part-ATZZKDPO.js','part-BAV3CLAY.js','part-BYNIMQUX.js','part-CZM4VQ2C.js','part-JHA6LLKD.js','part-K3ULVUL6.js','part-KBTXUQVO.js','part-LP5UBF32.js','part-LS3EQREU.js','part-NRTXDK6H.js','part-OJGMPWPX.js','part-RNEPAUYU.js','part-S7AGLVDJ.js','part-VAD6KEOB.js','part-VLK27JMT.js','part-W34G3X5N.js','patterns.json','puzzles.json'];
addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => { const apps = all.filter(k => /^retrospect-app-/.test(k) && k !== APP); return Promise.all(all.filter(k => /^retrospect-engine-/.test(k) && k !== ENGINE || apps.slice(0, -1).includes(k)).map(k => caches.delete(k))); }).then(() => clients.claim()))); // the last version stays for a page that is still open
const keep = async (cache, q, r) => { if (r.ok && r.status === 200) await (await caches.open(cache)).put(q, r.clone()); return r; };
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return; // Chess.com's list is never kept
  const from = /\/engine\//.test(u.pathname) ? ENGINE : APP, q = { ignoreSearch: true };
  e.respondWith(caches.open(from).then(c => c.match(e.request, q)).then(had => had || caches.match(e.request, q)).then(had => had || fetch(e.request).then(r => keep(from, e.request, r))));
});
