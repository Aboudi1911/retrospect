// Between the first screen and your games: the first screen shrinks into the header, and grows back out of it. Your games unfold below, like an accordion.
// Every part goes from where it is on one screen to where it is on the other, so it can also turn round half way.
const TIME = 640, EASE = 'cubic-bezier(.4,0,.1,1)', lerp = (a, b, t) => a + (b - a) * t;
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, words = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
let running = null; // the move going on now: how far it is (0 is the first screen, 1 your games), and how to stop it

// Puts `now` on the page in place of `old`. True if it moved there.
export function change(app, old, now) {
  const to = now.matches('.games') ? 1 : 0, was = running?.at() ?? 1 - to; running?.stop();
  const pair = old && (to ? old.matches('.home') : old.matches('.games') && now.matches('.home'));
  if (!pair || still() || !old.isConnected) { app.replaceChildren(now); return false; }
  const home = to ? old : now, games = to ? now : old; home.classList.remove('opening', 'in'); home.querySelector('.scene')?.remove(); const art = home.querySelector('.art'); art.style.visibility = '';
  app.replaceChildren(games, home); home.classList.add('moving');
  const H = home.offsetHeight, B = games.querySelector('.band').offsetHeight, name = games.querySelector('.name'), parts = [];
  const fit = (n, from, goal) => { if (!n || !from.width) return; const box = n.getBoundingClientRect(), s = goal.width / from.width; parts.push([n, goal.left - box.left - s * (from.left - box.left), goal.top - box.top - s * (from.top - box.top), s]); };
  const box = n => n.getBoundingClientRect(), title = home.querySelector('.brand h1'), user = home.querySelector('.me b');
  fit(art, box(art), box(games.querySelector('.band .art'))); fit(home.querySelector('.logo'), box(home.querySelector('.logo')), box(name.querySelector('.logo'))); fit(title, words(title), words(name.lastChild)); if (user) fit(user, words(user), words(games.querySelector('.band h1')));
  art.style.top = art.offsetTop + 'px'; art.style.bottom = 'auto'; // it hangs from the bottom edge, which is about to move
  const rest = [...home.querySelectorAll('.brand p,.me button,form')].concat([...home.children].filter(n => !n.matches('.art,.brand,.me,form'))), set = { duration: TIME * Math.max(.45, Math.abs(to - was)), easing: EASE, fill: 'both' };
  const tall = q => ({ height: lerp(H, B, q) + 'px', borderRadius: `0 0 ${22 * q}px ${22 * q}px` }), put = (x, y, s) => q => ({ transform: `translate(${x * q}px,${y * q}px) scale(${lerp(1, s, q)})` });
  const plays = [home.animate([tall(was), tall(to)], set)]; for (const [n, x, y, s] of parts) { n.style.transformOrigin = '0 0'; const f = put(x, y, s); plays.push(n.animate([f(was), f(to)], set)); }
  for (const n of rest) plays.push(n.animate(to ? [{ opacity: Math.max(0, 1 - was * 2) }, { opacity: 0, offset: .3 }, { opacity: 0 }] : [{ opacity: Math.max(0, 1 - was * 2) }, { opacity: 0, offset: .45 }, { opacity: 1 }], { ...set, easing: 'linear' }));
  const stop = () => { running = null; plays.forEach(p => p.cancel()); home.classList.remove('moving'); art.style.top = art.style.bottom = ''; for (const [n] of parts) n.style.transformOrigin = ''; };
  const me = running = { at: () => (H - home.offsetHeight) / (H - B), stop };
  plays[0].finished.then(() => { if (running !== me) return; stop(); old.remove(); if (to) games.querySelectorAll('.cog,.band>.plain').forEach(n => n.animate([{ opacity: 0 }, { opacity: 1 }], 200)); }, () => {});
  if (!to) fold(games.querySelector('.list')); return true;
}
change.stop = () => running?.stop();
const shown = list => { const a = list.getBoundingClientRect(); return [...list.querySelectorAll('.game')].filter(n => { const b = n.getBoundingClientRect(); return b.bottom > a.top && b.top < a.bottom + 60; }); };
const tucked = (list, n, i) => ({ transform: `translateY(${list.getBoundingClientRect().top + 14 + i * 7 - n.getBoundingClientRect().top}px)` });
export function unfold(list, wait) {
  if (still()) return; const cards = shown(list), from = cards.map((n, i) => tucked(list, n, i));
  cards.forEach((n, i) => { n.style.zIndex = cards.length - i; n.animate([{ ...from[i], opacity: i < 4 ? 1 : 0 }, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: wait + i * 28, easing: 'cubic-bezier(.3,.7,.1,1)', fill: 'backwards' }).finished.then(() => { n.style.zIndex = ''; }, () => {}); });
}
function fold(list) { if (!list) return; const cards = shown(list), to = cards.map((n, i) => tucked(list, n, i)); cards.forEach((n, i) => { n.style.zIndex = cards.length - i; n.animate([{ transform: 'none' }, to[i]], { duration: 380, easing: EASE, fill: 'forwards' }); }); }
