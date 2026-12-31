// Keeps the site working without a connection. The newest files win whenever there is one. The two marks and the list are filled in by build.sh.
const APP = 'retrospect-app-2430171655', ENGINE = 'retrospect-engine-2181383847', FILES = ['./','analyse.js','app.css','app.js','app.webmanifest','art/gold-dark.webp','art/gold.webp','art/green-dark.webp','art/green.webp','art/purple-dark.webp','art/purple.webp','art/standard.webp','card.js','count.js','draw.js','flow.js','fonts/fraunces.woff2','fonts/inter.woff2','habits.js','icons/48.png','icons/512.png','icons/touch.png','index.html','lib/board3d.js','lib/captions.js','lib/chess.js','lib/core.js','lib/games.js','lib/icons.js','lib/kinds.js','lib/openings.js','lib/paint.js','lib/reel.js','lib/swap.js','lib/themes.js','lib/times.js','lib/words.js','morph.js','opening.js','pieces.svg','play.js','practice.js','puzzles.json','store.js','style.js','themes.css','today.js'];
addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => /^retrospect-/.test(k) && k !== APP && k !== ENGINE).map(k => caches.delete(k)))).then(() => clients.claim())));
const keep = async (cache, q, r) => { if (r.ok && r.status === 200) await (await caches.open(cache)).put(q, r.clone()); return r; };
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Chess.com's list is never kept
  if (/\/engine\//.test(u.pathname)) return e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(had => had || fetch(e.request).then(r => keep(ENGINE, e.request, r))));
  const had = () => caches.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(r => keep(APP, e.request, r));
  e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => await had() || net));
});
