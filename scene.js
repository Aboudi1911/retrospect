// One live board in 3D for the whole panel. It sits tilted between the two scores, grows while a game is analysed and plays that
// game, and lies flat to become the board you step through. It is one canvas over the panel, so it can travel between any two
// screens and sizes. When it lies still and flat, the page's own board (sharper, with labels and arrows) takes its place.
import { board3d } from './lib/board3d.js';
import { Chess } from './lib/chess.js';
export const FLY = 950; // milliseconds from one place to the next; overlay.css moves the panel and the green in the same time
const EACH = 330, TURN = .38, TILT = .22, lerp = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t)), curve = (s, a, b) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;
// The same curve as in overlay.css, cubic-bezier(.65,0,.35,1), so the board keeps step with the panel around it.
function ease(t) { let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const s = (lo + hi) / 2; curve(s, .65, .35) < t ? lo = s : hi = s; } return curve((lo + hi) / 2, 0, 1); }
const calm = matchMedia('(prefers-reduced-motion: reduce)'), canvas = document.getElementById('scene'), app = document.getElementById('app'), panel = document.getElementById('panel');
const shown = n => n && n.getBoundingClientRect().width > 0 && n;
let sprite = null, draw = null, game = null, goal = null, from = null, last = null, began = 0, since = 0, long = 0, raf = 0, stamp = 0, held = false, asleep = false, following = null, hand = null, size = '';
const spin = { turn: 0, pitch: 0, vt: 0, vp: 0, on: false };

// Where every piece is after each move, worked out from the squares alone, because not every list of moves says which ones are castling, en passant or a promotion. A piece keeps its place in the list for the whole game, so it can glide between any two moves.
export function places(moves, start) {
  const men = new Chess(start).board().flat().filter(Boolean).map(p => ({ id: p.type, w: +(p.color === 'w'), ...spotOf(p.square), on: true })), snap = () => men.map(m => [m.x, m.y, 0, +m.on, m.id]), find = (x, y) => men.find(m => m.on && m.x === x && m.y === y), all = [snap()];
  for (const m of moves) {
    const a = spotOf(m.from), b = spotOf(m.to), p = find(a.x, a.y), hit = find(b.x, b.y) || (p?.id === 'p' && a.x !== b.x ? find(b.x, a.y) : null); if (hit) hit.on = false;
    if (p?.id === 'k' && Math.abs(b.x - a.x) === 2) { const short = b.x > a.x, r = find(short ? 7 : 0, a.y); if (r) r.x = short ? 5 : 3; }
    if (p) { Object.assign(p, b); const up = m.promotion || m.uci?.[4]; if (up) p.id = up; } all.push(snap());
  }
  return { all, white: men.map(m => m.w) };
}
export function load(moves = [], start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', black = false) {
  const now = places(moves, start), same = game && game.white.length === now.white.length && game.white.every((w, i) => w === now.white[i]); game = { black, ...now, n: moves.length }; if (!same) last = null;
}
const spotOf = q => ({ x: 'abcdefgh'.indexOf(q[0]), y: q[1] - 1 });
// The board on the screen now shows the game after move `ply`.
let ply = 0; export const at = p => { ply = p; };

// The game is played while it is analysed. `tell` hears how far it has got; `reach` says how far it may go.
export function follow(tell, quick) { const f = following = { to: 0, at: 0, tell, each: quick || EACH, done: null }; if (goal) wake(); return { reach(i) { f.to = Math.max(f.to, i); if (calm.matches || asleep) { f.at = f.to; tell(f.at); } else wake(); }, end: () => new Promise(ok => { if (f.at >= f.to || calm.matches || asleep || !goal) return ok(); f.hurry = true; f.done = ok; setTimeout(ok, 4000); }) }; }
export const unfollow = () => { following?.done?.(); following = null; };

export async function make(text) { sprite = text ?? sprite; if (!sprite) return; draw = await board3d(canvas, sprite); size = ''; if (goal) wake(); }
function sharp() { const w = innerWidth, h = innerHeight, d = Math.min(3, devicePixelRatio || 1), now = [w, h, d].join(); if (now !== size) { size = now; draw.size(w, h, d); } }
export const travel = (a, b, t, hop) => a.length !== b.length ? b : a.map((p, i) => { const q = b[i], far = Math.hypot(q[0] - p[0], q[1] - p[1]) > .01; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t) + (far ? Math.sin(Math.PI * t) * hop * (p[4] === 'n' ? 2.2 : 1) : 0), p[3] > q[3] ? 1 - clamp(t * 2 - 1) : lerp(p[3], q[3], t), t < .9 ? p[4] : q[4]]; });

// Where the board goes on this screen: tilted in the room kept for it (.slot), or flat where the page's own board is.
function spot() {
  if (app.hidden || !draw || !game) return null; const slot = [...app.querySelectorAll('.slot')].find(shown), flat = !slot && shown(app.querySelector('.two>.b .board')); if (!slot && !flat) return null;
  const n = slot || flat, b = n.getBoundingClientRect(), c = { x: 4, y: 4, z: 0, sx: b.left + b.width / 2, sy: b.top + b.height / 2 };
  if (flat) return { flat, c: { ...c, turn: game.black ? 180 : 0, pitch: 90, flat: 1, far: 1 / 60, size: (b.width - 2 * parseFloat(getComputedStyle(flat).paddingLeft)) / 8 } };
  return { slot, c: { ...c, sy: c.sy - 3, turn: game.black ? 225 : 45, pitch: 42, flat: 0, far: 1 / 18.3, size: Math.min(b.width * (b.width > 600 ? 1.02 : 1.07), b.height * 1.36) / 12.2 } };
}
const men = () => game.all[Math.min(ply, game.n)];
function target(now) {
  const c = { ...goal.c }; let set = men();
  if (following && goal.slot) {
    const f = following, gap = Math.min(80, now - stamp), left = f.to - f.at; if (!held && now - since > (long ? FLY + 100 : 0) && left > 0) f.at = Math.min(f.to, f.at + gap * Math.max(1 / f.each, left / (f.hurry ? 500 : 1500)));
    f.tell(f.at); if (f.at >= f.to && f.done) { const ok = f.done; f.done = null; ok(); }
    const k = Math.min(game.n, Math.floor(f.at)); set = k < game.n && f.at > k ? travel(game.all[k], game.all[k + 1], ease(clamp((f.at - k) / .85)), .35) : game.all[k];
    if (!calm.matches) { const s = Math.max(0, now - since); c.turn += Math.sin(s / 4200) * 9; c.pitch += Math.sin(s / 5300) * 2; }
  }
  if (goal.slot) { c.turn += spin.turn; c.pitch = Math.max(16, Math.min(82, c.pitch + spin.pitch)); } return { c, men: set };
}
function pose(now) {
  const to = target(now), t = !long ? 1 : held ? 0 : clamp((clock ? clock() : now - began) / long); if (!from || t >= 1) return to; const e = ease(t), c = {};
  for (const k in to.c) c[k] = k === 'size' ? Math.exp(lerp(Math.log(from.c[k]), Math.log(to.c[k]), e)) : k === 'turn' ? to.c[k] + ((((from.c[k] - to.c[k]) % 360) + 540) % 360 - 180) * (1 - e) : lerp(from.c[k], to.c[k], e);
  if (from.c.flat !== to.c.flat) c.size *= 1 - .12 * Math.sin(Math.PI * e); // lifted a little while it turns, so its corners stay clear
  return { c, men: travel(from.men, to.men, e, .3), edge: walls && walls.map((v, i) => lerp(v, wallsNow()[i], e)) };
}
// The panel's own edges, which grow or shrink together with the board. Nothing is drawn outside them.
const wallsNow = () => { const b = document.getElementById('shell').getBoundingClientRect(); return [b.left, b.top, b.bottom]; }; let walls = null;
function paint({ c, men, edge }) { sharp(); const dist = 1 / c.far; draw.draw({ ...c, dist, zoom: c.size * dist }, false, men.map(([x, y, z, a, id], i) => [id, x, y, game.white[i], z, a]).filter(m => m[5] > .01));
  if (edge) { const g = canvas.getContext('2d'), [l, t, b] = edge; g.clearRect(0, 0, l, innerHeight); g.clearRect(0, 0, innerWidth, t); g.clearRect(0, b, innerWidth, innerHeight); } }
const off = n => app.querySelectorAll('.unseen').forEach(o => { if (o !== n) o.classList.remove('unseen'); });

// Before a screen changes: remember where the board is.
export function hold() { if (!draw || !game) return; const was = goal && last ? pose(performance.now()) : null; clock = null; cancelAnimationFrame(raf); raf = 0; const now = performance.now(); if (was) last = was; else { const s = spot(); last = s && { c: s.c, men: men() }; } held = true; walls = wallsNow(); began = now; from = last; long = 0; }
// After it has changed: send it to its new place. Returns whether it has to travel in 3D. It waits for `go` when `later`.
export function aim(later) {
  held = false; if (hand) drop(); const next = spot(), was = from ?? last, still = !goal; // it lay flat, as part of the page
  from = null; if (!next) { goal = last = null; off(); canvas.hidden = true; return false; }
  Object.assign(spin, { turn: 0, pitch: 0, vt: 0, vp: 0, on: false }); if (!following || !goal?.slot) since = performance.now();
  if (next.flat && (!was || still)) { goal = null; last = null; off(); canvas.hidden = true; return false; }
  goal = next; from = was; began = stamp = performance.now(); long = was && !calm.matches ? FLY : 0; held = !!later; canvas.hidden = false; off(next.flat); next.flat?.classList.add('unseen'); if (next.flat && !long) { land(); return false; } wake(); return true;
}
let clock = null; // the browser's own movement of the panel, while there is one
export const free = () => { if (clock) { began = performance.now() - long; clock = null; if (goal) wake(); } };
export const go = follow => { if (!held) return; held = false; clock = follow || null; const now = performance.now(); since += now - began; began = stamp = now; wake(); };
function land() { off(); canvas.hidden = true; goal = last = from = null; }
function wake() { if (raf || asleep) return; stamp = performance.now(); raf = requestAnimationFrame(frame); if (goal && draw) paint(last = pose(stamp)); }
function frame(now) {
  raf = 0; if (!goal || !draw) return; now = Math.max(now, stamp); const next = spot(); if (!next) return; if (!!next.flat !== !!goal.flat) { if (held) return; if (next.flat) return land(); from = null; long = 0; } goal = next; // dragging an edge can turn one layout into the other if (next.flat) next.flat.classList.add('unseen'); // the panel may be changing size
  const gap = Math.min(40, now - stamp); if (!spin.on && (spin.vt || spin.vp)) { push(spin.vt * gap, spin.vp * gap); const k = Math.exp(-gap / 320); spin.vt *= k; spin.vp *= k; if (Math.hypot(spin.vt, spin.vp) < .004) spin.vt = spin.vp = 0; }
  paint(last = pose(now)); stamp = now; if (held) { raf = requestAnimationFrame(frame); return; }
  if ((clock ? clock() : now - began) < long || spin.on || spin.vt || spin.vp || following && goal.slot && !(calm.matches && following.at >= following.to)) raf = requestAnimationFrame(frame); else if (goal.flat) land();
}
// The panel has a new size, or has been put away or pulled out again.
export const touch = () => { if (goal) wake(); else if (!held && spot()?.slot) aim(); };
export const sleep = on => { asleep = on; if (on) { cancelAnimationFrame(raf); raf = 0; } else touch(); };
new ResizeObserver(touch).observe(panel); addEventListener('resize', touch); calm.addEventListener('change', touch);

// ---------- Turning it by hand: the near side of the board follows the pointer sideways, and a flick keeps it turning ----------
function push(t, p) { spin.turn += t; const base = goal.c.pitch; spin.pitch = Math.max(16 - base, Math.min(82 - base, spin.pitch + p)); }
const over = e => { if (!goal?.slot || e.target.closest('button,a,input,.side')) return false; const c = goal.c; return Math.abs(e.clientX - c.sx) < c.size * 5.8 && Math.abs(e.clientY - c.sy) < c.size * 4.6; };
panel.addEventListener('pointerdown', e => { if (e.button || !over(e)) return; e.preventDefault(); hand = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; panel.setPointerCapture(e.pointerId); Object.assign(spin, { on: true, vt: 0, vp: 0 }); panel.style.cursor = 'grabbing'; wake(); });
panel.addEventListener('pointermove', e => {
  if (!hand) { panel.style.cursor = over(e) ? 'grab' : ''; return; } if (e.pointerId !== hand.id) return;
  const dx = (hand.x - e.clientX) * TURN, dy = (e.clientY - hand.y) * TILT, dt = Math.max(1, e.timeStamp - hand.t); push(dx, dy); spin.vt = lerp(spin.vt, dx / dt, .5); spin.vp = lerp(spin.vp, dy / dt, .5); hand = { id: hand.id, x: e.clientX, y: e.clientY, t: e.timeStamp }; wake();
});
function drop(e) { if (!hand || e && e.pointerId !== hand.id) return; if (!e || calm.matches || e.timeStamp - hand.t > 80) spin.vt = spin.vp = 0; spin.on = false; hand = null; panel.style.cursor = ''; }
panel.addEventListener('pointerup', drop); panel.addEventListener('pointercancel', drop);
