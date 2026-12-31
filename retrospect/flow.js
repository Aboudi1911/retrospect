// One board, all the way through: it lifts out of the game you tap, plays that game while it is analysed, sits between the two scores, and lies flat to become the board you step through.
// The dark area behind it is one sheet, which grows and shrinks from one screen to the next. This also moves every other pair of screens, except the first screen and your games (morph.js).
import { board3d, FINAL } from './lib/board3d.js';
import { Chess } from './lib/chess.js';
const RAD = Math.PI / 180, FLY = 950, EACH = 420, lerp = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t)), ease = t => t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
const quiet = matchMedia('(prefers-reduced-motion:reduce)'), box = n => n.getBoundingClientRect(), canvas = Object.assign(document.createElement('canvas'), { className: 'fly' }); canvas.setAttribute('aria-hidden', 'true');
export const now3d = { ply: 0 }; // the move on the review screen
let sprite = null, scene = null, making = null, game = null, where = '', last = null, from = null, began = 0, since = 0, goal = null, raf = 0, ended = null, X0 = 0, Y0 = 0, stamp = 0, follow = null, going = 0;

export function prepare(text) { sprite = text; document.body.append(canvas); canvas.hidden = true; if (!quiet.matches) return make(); }
const make = () => making = board3d(canvas, sprite).then(s => { scene = s; size(); }, e => { console.warn(e); });
// As sharp as the screen, one drawn pixel for each of its own. A phone that cannot keep up gets a little less while the board moves, never while it rests.
let share = 1, late = 0; const sharp = () => Math.min(3, devicePixelRatio || 1);
const size = (full) => { const v = document.querySelector('.view:last-of-type'); if (!v || !scene) return; const b = box(v), D = full ? sharp() : Math.max(Math.min(2.5, sharp()), sharp() * share), w = Math.round(b.width * D) / D, h = Math.round(innerHeight * D) / D; X0 = b.left; Y0 = 0; canvas.style.left = X0 + 'px'; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; scene.size(w, h, D); };
// New colours: the board is made again and drawn where it is.
export async function recolour() { if (!sprite || quiet.matches) return; await make(); if (!canvas.hidden) return; const mid = document.querySelector('.results .mid'); if (mid && where === 'results') rest(mid); }

// Where all the pieces are after every move. A piece keeps its place in the list for the whole game, so it can travel between any two moves.
export function load(key, moves, start, black) {
  const men = new Chess(start).board().flat().filter(Boolean).map(p => ({ id: p.type, w: +(p.color === 'w'), x: 'abcdefgh'.indexOf(p.square[0]), y: p.square[1] - 1, on: true })), snap = () => men.map(m => [m.x, m.y, 0, +m.on, m.id]), at = s => ['abcdefgh'.indexOf(s[0]), s[1] - 1], find = (x, y) => men.find(m => m.on && m.x === x && m.y === y), all = [snap()];
  for (const m of moves) { const [x, y] = at(m.from), [u, v] = at(m.to), p = find(x, y), hit = find(u, v) || (m.flags.includes('e') ? find(u, y) : null); if (hit) hit.on = false; if (m.flags.includes('k') || m.flags.includes('q')) { const r = find(m.flags.includes('k') ? 7 : 0, y); if (r) r.x = m.flags.includes('k') ? 5 : 3; } p.x = u; p.y = v; if (m.promotion) p.id = m.promotion; all.push(snap()); }
  game = { key, black, white: men.map(m => m.w), all, n: moves.length }; last = null; now3d.ply = 0;
}
const travel = (a, b, t, hop) => a.map((p, i) => { const q = b[i], far = Math.hypot(q[0] - p[0], q[1] - p[1]), up = far > .01 ? Math.sin(Math.PI * t) * hop * (p[4] === 'n' ? 2.2 : 1) : 0; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t) + up, p[3] > q[3] ? 1 - clamp(t * 2 - 1) : lerp(p[3], q[3], t), t < .9 ? p[4] : q[4]]; });
// While it is analysed: the engine says how far it is, and the board and the graph go there at a steady pace.
export function analysing(draw) { follow = { to: 0, at: 0, draw }; return i => { if (follow) { follow.to = Math.max(follow.to, i); if (quiet.matches) draw(follow.to); } }; }

const thumbOf = v => [...v.querySelectorAll('[data-key]')].find(n => n.dataset.key === game?.key)?.querySelector('.board');
const flat = b => ({ x: 4, y: 4, z: 0, turn: game.black ? 180 : 0, pitch: 90, flat: 1, far: 1 / 60, size: b.width / 8, sx: b.left - X0 + b.width / 2, sy: b.top - Y0 + b.height / 2 });
// The camera for a screen, or null when the board has no place there.
function spot(v) {
  if (!game || v.matches('.drill')) return null; const stage = v.querySelector('.stage'), mid = v.querySelector('.mid'), art = v.matches('.working') && v.querySelector('.art');
  if (stage) return { c: flat(box(stage)), men: game.all[now3d.ply], hide: stage };
  if (mid || art) { const b = box(mid || art), s = b.width / 1200, P = 41 * RAD, up = 8 * Math.sin(45 * RAD), dist = FINAL.dist + up * Math.cos(P), zoom = 1937.4 * s, c = { x: 4, y: 4, z: 0, turn: game.black ? 225 : 45, pitch: 41, flat: 0, far: 1 / dist, size: zoom / dist, sx: b.left - X0 + 600.5 * s, sy: b.top - Y0 + 708 * s - up * Math.sin(P) * zoom / dist };
    return mid ? { c: { ...c, pitch: 44, size: b.width / 12.1, sx: b.left - X0 + b.width / 2, sy: b.top - Y0 + b.height * .5 }, men: game.all[game.n], mid } : { c, men: game.all[0], art }; }
  const set = v.querySelector('.setup.full'), last = v.querySelector('.final .board'); if (set) return { c: flat(box(set)), men: game.all[0], hide: set }; if (last) return { c: { ...flat(box(last)), turn: 0 }, men: game.all[game.n], hide: last };
  const t = thumbOf(v), l = t?.closest('.list'), b = t && box(t); if (!b || !b.width || l && (b.top < box(l).top - 20 || b.bottom > box(l).bottom + 20)) return null; return { c: flat(b), men: game.all[game.n], hide: t };
}
const slow = ms => { const t = clamp(ms / 2500); return ms - 2500 * (t - t * t / 2); };
function pose(now) {
  const c = { ...goal.c }; let men = goal.men;
  if (goal.art) { const s = slow(Math.max(0, now - since - 500)); c.turn += Math.sin(s / 4200) * 9; c.pitch += Math.sin(s / 5300) * 2;
    if (follow) { const gap = Math.min(80, now - stamp); if (now - since > FLY + 150 && follow.at < follow.to) follow.at = Math.min(follow.to, follow.at + gap * Math.max(1 / EACH, (follow.to - follow.at) / 1500)); follow.draw(follow.at); const k = Math.min(game.n, Math.floor(follow.at)); men = k < game.n && follow.at > k ? travel(game.all[k], game.all[k + 1], ease(clamp((follow.at - k) / .9)), .35) : game.all[k]; } }
  const t = clamp((now - began) / FLY); if (!from || t >= 1) return { c, men }; const e = ease(t), o = {};
  for (const k in c) o[k] = k === 'size' ? Math.exp(lerp(Math.log(from.c[k]), Math.log(c[k]), e)) : k === 'turn' ? c[k] + ((((from.c[k] - c[k]) % 360) + 540) % 360 - 180) * (1 - e) : lerp(from.c[k], c[k], e);
  return { c: o, men: travel(from.men, men, e, .3) };
}
function paint({ c, men }) { const dist = 1 / c.far; scene.draw({ ...c, dist, zoom: c.size * dist }, false, men.map(([x, y, z, a, id], i) => [id, x, y, game.white[i], z, a]).filter(m => m[5] > .01)); }
function frame(now) { raf = 0; if (!goal) return; const gap = now - stamp; last = pose(now); stamp = now; if (gap > 24 && gap < 200) late++; else late = Math.max(0, late - .5); if (late > 14 && share > .9) { share = .83; late = 0; size(); } paint(last); if (now - began < FLY || goal.art) raf = requestAnimationFrame(frame); else land(); }
function land() { // the page's own board takes over
  cancelAnimationFrame(raf); raf = 0; if (!goal) return; const { hide, mid } = goal; if (hide) hide.style.visibility = ''; if (mid) rest(mid); last = null; goal = null; mid ? canvas.hidden = true : fade();
}
// Between the scores the board stays as a still picture, so the live one can stop.
function rest(mid) {
  if (!scene || !game) return; let g = spot(mid.closest('.view')); if (!g) return; canvas.hidden = false; size(true); paint(g = spot(mid.closest('.view'))); canvas.hidden = true; const b = box(mid), D = sharp(), E = 10, x = Math.round((b.left - X0 - E) * D), y = Math.round((b.top - Y0 - E) * D), pic = document.createElement('canvas'); pic.width = Math.round((b.width + 2 * E) * D); pic.height = Math.round((b.height + 2 * E) * D); pic.style.cssText = `left:${x / D + X0 - b.left}px;top:${y / D + Y0 - b.top}px;width:${pic.width / D}px;height:${pic.height / D}px`;
  pic.getContext('2d').drawImage(canvas, -x, -y); mid.replaceChildren(pic);
}
function fade() { canvas.classList.add('gone'); clearTimeout(going); going = setTimeout(() => { if (!goal) canvas.hidden = true; }, 220); }
const wake = () => { clearTimeout(going); canvas.hidden = false; canvas.classList.remove('gone'); };

const dark = v => v.matches('.dark') ? innerHeight : v.querySelector('.band')?.offsetHeight || 0, lineOf = v => v.querySelector('.live,.graph');
// Puts `now` on the page in place of `old`.
export function pass(app, old, now) {
  const name = now.classList[1], sheet = app.querySelector('.under i'), tall = sheet ? sheet.offsetHeight : old ? dark(old) : 0, line = old && lineOf(old) ? box(lineOf(old)) : null, seeThrough = old ? getComputedStyle(old).opacity : 1; ended?.(); if (name !== 'working') follow = null;
  if (quiet.matches || !old) { goal = null; app.replaceChildren(now); return; }
  // Where the board is now: in the air, or in its place on the old screen.
  const here = goal && last ? last : (size(), old.isConnected && spot(old)), start = here && { c: here.c, men: here.men }; if (goal?.hide) goal.hide.style.visibility = ''; goal = null; cancelAnimationFrame(raf); raf = 0; where = name;
  old.classList.remove('opening', 'in', 'arrive', 'fresh'); const under = document.createElement('div'), field = document.createElement('i'); under.className = 'under'; under.append(field); field.style.height = tall + 'px';
  app.replaceChildren(under, old, now); old.inert = true; old.classList.add('leave'); now.classList.add('flowing'); if (here?.hide) here.hide.style.visibility = 'hidden'; else if (here?.mid) here.mid.style.visibility = 'hidden';
  if (start && scene) { last = start; wake(); paint(start); }
  let live = true, timer = 0; const plays = []; ended = () => { if (!live) return; live = false; ended = null; clearTimeout(timer); plays.forEach(p => p.cancel()); under.remove(); old.remove(); now.classList.remove('flowing', 'arrive'); };
  // The rest waits until just before the next picture, when the new screen has been filled in.
  requestAnimationFrame(async () => {
    if (!live) return; const set = { duration: 750, easing: 'cubic-bezier(.3,.75,.1,1)', fill: 'both' }, to = dark(now), r = h => h && h < innerHeight ? '0 0 22px 22px' : '0';
    plays.push(field.animate([{ height: tall + 'px', borderRadius: r(tall) }, { height: to + 'px', borderRadius: r(to) }], set)); const g = lineOf(now); if (g && line) { const b = box(g); g.style.transformOrigin = '0 0'; plays.push(g.animate([{ transform: `translateY(${line.top - b.top}px) scaleY(${line.height / b.height})` }, { transform: 'none' }], set)); }
    if (g && line) now.classList.add('lined'); const next = spot(now); now.classList.add('arrive'); timer = setTimeout(() => ended?.(), FLY + 60);
    if (!next) { last = null; if (!canvas.hidden) fade(); return; }
    if (!scene) { await making; if (!live && where !== name || !scene || !now.isConnected) return; }
    size(); goal = next; since = began = stamp = performance.now(); from = start || { c: { ...next.c, size: next.c.size * .6 }, men: next.men }; if (next.hide) next.hide.style.visibility = 'hidden'; if (next.mid) next.mid.replaceChildren(); if (next.art) now.classList.add('flown'); wake(); frame(began);
  });
}
// A tap on the review screen while the board is still on its way puts it in place at once.
addEventListener('pointerdown', () => { if (goal?.hide && where === 'review') { ended?.(); land(); } }, true);
addEventListener('resize', () => { if (quiet.matches || !scene) return; size(); if (!goal) return; const v = document.querySelector('.view:last-of-type'), g = v && spot(v); if (g) { goal = { ...goal, ...g, men: goal.men }; } });
export const leave = () => { ended?.(); if (goal?.hide) goal.hide.style.visibility = ''; goal = null; last = null; follow = null; canvas.hidden = true; where = ''; };
