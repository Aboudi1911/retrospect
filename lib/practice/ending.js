// How a game you play here ends: the flat board turns into the one in 3D, the camera goes up to the piece that decided it, and then backs off to the angle of the first screen.
import { el, calm } from './draw.js';
import { board3d } from '../board3d.js';
const lerp = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3, IN = 1150, STAY = 450, OUT = 1700, LENGTH = IN + STAY + OUT, shows = new WeakMap(), now = () => document.documentElement.dataset.theme;
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, k === 'size' || k === 'far' ? Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t)) : lerp(a[k], b[k], t)])), full = () => Math.min(3, devicePixelRatio || 1), moving = pace => pace?.sharpness() ?? Math.min(2, devicePixelRatio || 1);
const pieces = fen => fen.split(' ')[0].split('/').flatMap((row, y) => { let x = 0; return [...row].flatMap(c => { if (+c) { x += +c; return []; } return [[c.toLowerCase(), x++, 7 - y, c < 'a' ? 1 : 0]]; }); });
// One board for the whole visit, so that its pieces are drawn only once.
let kept = null; const studio = () => { if (kept?.theme !== now()) { const canvas = kept?.canvas || el('canvas', { className: 'turned3d crisp', 'aria-hidden': 'true' }); kept = { theme: now(), canvas, board: board3d(canvas, new XMLSerializer().serializeToString(document.getElementById('k').closest('svg'))) }; } return kept; };
const show = (board, c, end, men) => board.draw({ ...c, dist: 1 / c.far, zoom: c.size / c.far }, end, men);
// Lays the canvas over the screen, and answers with where the board can be on it. It fades out towards the words.
function lay(canvas, board, view, hold, sharp) {
  const v = view.getBoundingClientRect(), h = hold.getBoundingClientRect(), one = h.width > v.width * .8, top = h.top - v.top, W = one ? view.clientWidth : Math.min(view.clientWidth, h.right - v.left + 36), H = view.clientHeight; board.size(W, H, sharp);
  const fade = one ? `linear-gradient(transparent ${top - 8}px,#000 ${top + 26}px)` : `linear-gradient(to left,transparent,#000 36px)`; canvas.style.cssText = `left:0;top:0;width:${W}px;height:${H}px;-webkit-mask-image:${fade};mask-image:${fade}`;
  return { W, H, wide: h.width, tall: h.height, sx: h.left - v.left + h.width / 2, sy: top + h.height / 2 };
}
// The whole movement: from the flat board on the page, by way of the hero, to the last picture.
const last = (r, base) => ({ x: 4, y: 4, z: 0, turn: base + 45, pitch: 42, flat: 0, far: 1 / 18.3, size: Math.min(r.wide * 1.06, r.tall * 1.3) / 12.2, sx: r.sx, sy: r.sy - 3 });
function film(r, view, flat, flip, hero, men) {
  const v = view.getBoundingClientRect(), base = flip ? 180 : 0, A = { x: 4, y: 4, z: 0, turn: base, pitch: 90, flat: 1, far: 1 / 60, size: flat.width / 8, sx: flat.left - v.left + flat.width / 2, sy: flat.top - v.top + flat.height / 2 }, Z = last(r, base);
  if (!hero) return { length: OUT, at: ms => [mix(A, Z, ease(Math.min(1, ms / OUT))), men] };
  // Close up, from the side where the fewest pieces stand in the way. Whatever still does, steps aside.
  const hx = 'abcdefgh'.indexOf(hero[0]), hy = hero[1] - 1, ahead = (turn, x, y) => { const T = turn * Math.PI / 180, dx = hx - x, dy = y - hy; return [-(dx * Math.sin(T) + dy * Math.cos(T)), dx * Math.cos(T) - dy * Math.sin(T)]; }, blocks = turn => men.reduce((n, [, x, y]) => { const [d, s] = ahead(turn, x, y); return n + (d > .3 && d < 3.9 && Math.abs(s) < .75 ? 4.5 - d : 0); }, 0);
  const B = { x: hx + .5, y: hy + .5, z: .55, pitch: 24, flat: 0, far: 1 / 4.4, size: Math.min(r.wide, r.tall) * .46, sx: r.sx, sy: r.sy + r.tall * .05, turn: [20, 10, 30, 0, 40, -12, 52, -25, 65, -40].map(t => base + t).reduce((a, b) => blocks(b) < blocks(a) - .2 ? b : a) };
  const clear = near => near < .02 ? men : men.map(m => { const [d, s] = ahead(B.turn, m[1], m[2]); return [...m, 0, d > .3 && Math.abs(s) < .8 + d * .1 ? Math.max(0, 1 - near * 1.15) : 1]; });
  return { length: LENGTH, at: ms => { if (ms < IN) { const t = ease(ms / IN); return [mix(A, B, t), clear(t)]; } const near = { ...B, size: B.size * (1 + .05 * Math.min(1, (ms - IN) / STAY)) }; if (ms < IN + STAY) return [near, clear(1)]; const t = ease(Math.min(1, (ms - IN - STAY) / OUT)); return [mix(near, Z, t), clear(1 - t)]; } };
}
export function reset(view) { shows.get(view)?.(); shows.delete(view); view.classList.remove('ended'); view.querySelectorAll(':scope>.dusk,:scope>.turned3d').forEach(n => n.remove()); }
// During the game, a little at a time: draws the movement once out of sight, so that the real one starts at once and runs smoothly.
export function ready({ view, stage, flip, fen, pace }) {
  if (calm.matches) return; const men = pieces(fen), jobs = ['d1', 'e1', 'd8', 'e8'].flatMap(q => [300, 620, 800, 1300, 2300, 2700].map(ms => [q, ms])); let board, r;
  const next = () => { if (!view.isConnected || shows.has(view) || kept?.canvas.isConnected || !board || !stage.offsetWidth) return; const [q, ms] = jobs.shift(), f = film(r, view, stage.getBoundingClientRect(), flip, q, men); show(board, f.at(ms)[0], false, men); if (jobs.length) setTimeout(next, 60); };
  setTimeout(async () => { if (!view.isConnected || shows.has(view)) return; try { const s = studio(); board = await s.board; if (shows.has(view) || s.canvas.isConnected) return; r = lay(s.canvas, board, view, stage.parentElement, moving(pace)); next(); } catch (e) { console.warn(e); } }, 1500);
}
// `hero`: the square of the piece to look at, or null when nobody won. `quiet`: the game was over before the screen opened, so only the last picture. `pace` is how sharp a phone can draw while it moves.
export async function finale({ view, stage, flip, fen, hero, quiet, pace }) {
  reset(view); let over = false, raf = 0, board; const hold = stage.parentElement, dusk = el('div', { className: 'dusk', 'aria-hidden': 'true' }), men = pieces(fen), base = flip ? 180 : 0, flat = stage.getBoundingClientRect(), { canvas, board: made } = studio();
  const rest = () => { over = true; cancelAnimationFrame(raf); show(board, last(lay(canvas, board, view, hold, full()), base), true, men); }, eye = new ResizeObserver(() => { if (over) rest(); }), skip = () => { if (!over) rest(); };
  const gone = () => { over = true; cancelAnimationFrame(raf); eye.disconnect(); view.removeEventListener('pointerdown', skip); }; shows.set(view, gone);
  try { board = await made; } catch (e) { console.warn(e); return; } if (shows.get(view) !== gone || !view.isConnected) return; // without it the flat board simply stays
  canvas.paint = async () => { board = await studio().board; if (view.isConnected) rest(); }; // new colours
  view.classList.add('ended'); view.prepend(dusk); hold.after(canvas); eye.observe(hold);
  if (calm.matches || quiet) { rest(); if (!quiet) [canvas, dusk].forEach(n => n.animate({ opacity: [0, 1] }, { duration: 250 })); return; }
  const f = film(lay(canvas, board, view, hold, moving(pace)), view, flat, flip, hero, men); let first, before = 0, worst = 0;
  const frame = t => { if (over || !canvas.isConnected) return; first ??= t; if (before) { worst = Math.max(worst, t - before); if (pace?.late(t - before)) lay(canvas, board, view, hold, moving(pace)); } before = t; if (t - first >= f.length) { pace?.done(worst); return rest(); } const [c, set] = f.at(t - first); show(board, c, false, set); raf = requestAnimationFrame(frame); };
  show(board, f.at(0)[0], false, men); dusk.animate({ opacity: [0, 1] }, { duration: 700, easing: 'ease-out' }); setTimeout(() => view.addEventListener('pointerdown', skip), 200); raf = requestAnimationFrame(frame);
}
