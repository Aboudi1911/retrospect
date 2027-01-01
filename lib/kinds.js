// The ten kinds of move, each with its own colour (in themes.css) and symbol, so none depends on colour alone.
import { Chess } from './chess.js';
import { inBook } from './openings.js';
const kind = (id, name) => ({ name, color: `var(--${id})`, ink: `var(--${id}-ink)`, arrow: `var(--${id}-arrow)` });
export const KINDS = {
  brilliant: kind('brilliant', 'Brilliant'), great: kind('great', 'Great'), best: kind('best', 'Best'), excellent: kind('excellent', 'Excellent'), good: kind('good', 'Good'), book: kind('book', 'Opening'),
  only: kind('only', 'Only move'), inaccuracy: kind('inaccuracy', 'Inaccuracy'), mistake: kind('mistake', 'Mistake'), blunder: kind('blunder', 'Blunder'),
};
// The symbols, drawn for Retrospect on a 24 by 24 square: lines unless they have a fill.
const SYMBOLS = {
  brilliant: [{ d: 'M8.6 6.6v7 M8.6 17.6v.01 M15.4 6.6v7 M15.4 17.6v.01' }],
  great: [{ d: 'M12 6.2v7.200 M12 17.6v.01', 'stroke-width': 3 }],
  best: [{ d: 'M12.00 6.20L13.70 10.05L17.90 10.48L14.76 13.30L15.64 17.42L12.00 15.30L8.36 17.42L9.24 13.30L6.10 10.48L10.30 10.05Z', 'stroke-width': 1.6, fill: true }],
  excellent: [{ d: 'M11 11.6L13 6.9c1.5-.1 2.2 1 1.9 2.4l-.4 1.8h2.4a1.3 1.3 0 0 1 1.3 1.6l-.8 3.7a1.6 1.6 0 0 1-1.6 1.2H11Z', 'stroke-width': 1, fill: true }, { d: 'M7.4 12v5.2', 'stroke-width': 2.8 }],
  good: [{ d: 'M7 12.6l3.5 3.5L17.2 9' }],
  book: [{ d: 'M12 8.4C10.300 7.200 8.400 6.900 6.400 7v9.300c2-.1 3.900.2 5.600 1.400c1.700-1.200 3.600-1.500 5.600-1.400V7c-2-.1-3.900.2-5.600 1.400Zv9', 'stroke-width': 2 }],
  only: [{ d: 'M6.800 12h10M12.800 7.800l4.200 4.200-4.200 4.200' }],
  inaccuracy: [{ d: 'M5.6 9.3a2.9 2.9 0 1 1 4.5 2.5c-1.3.8-1.7 1.3-1.7 2.3 M8.4 17.6v.01 M15.8 6.6v7 M15.8 17.6v.01' }],
  mistake: [{ d: 'M9.2 9.3a2.9 2.9 0 1 1 4.5 2.5c-1.3.8-1.7 1.3-1.7 2.3 M12 17.6v.01' }],
  blunder: [{ d: 'M4.6 9.3a2.9 2.9 0 1 1 4.5 2.5c-1.3.8-1.7 1.3-1.7 2.3 M7.4 17.6v.01 M13.8 9.3a2.9 2.9 0 1 1 4.5 2.5c-1.3.8-1.7 1.3-1.7 2.3 M16.6 17.6v.01' }],
};
const NS = 'http://www.w3.org/2000/svg', make = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); for (const a in attrs) n.setAttribute(a, attrs[a]); n.append(...kids); return n; };
// A symbol on its rounded tile. `edge` puts a light line around it, for on the board.
export function label(k, attrs = {}, edge = false) {
  const { color, ink } = KINDS[k], tile = (at, size, rx, fill) => make('rect', { x: at, y: at, width: size, height: size, rx, fill });
  return make('svg', { viewBox: '0 0 24 24', class: 'label', 'aria-hidden': 'true', ...attrs }, ...(edge ? [tile(0, 24, 9, 'var(--label-edge)'), tile(1.5, 21, 7.5, color)] : [tile(0, 24, 8, color)]),
    make('g', { fill: 'none', stroke: ink, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(k === 'blunder' ? { transform: 'translate(12 12) scale(.86) translate(-12 -12)' } : {}) }, ...SYMBOLS[k].map(s => make('path', { ...s, fill: s.fill ? ink : 'none' }))));
}
export const isBad = k => k === 'inaccuracy' || k === 'mistake' || k === 'blunder';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
// What the other side wins by taking on a square, when both keep taking back with the cheapest piece and stop when it no longer pays.
function swap(c, sq, deep = 0) { const r = c.moves({ verbose: true }).filter(r => r.to === sq && r.captured).sort((a, b) => V[a.piece] - V[b.piece])[0]; if (!r || deep > 6) return 0; c.move(r); const won = V[r.captured] - swap(c, sq, deep + 1); c.undo(); return Math.max(0, won); }
// The square of a piece that the other side can win after this move, for more than the move itself took: the piece that moved, or another one left where it stands.
function gives(m) {
  const c = new Chess(m.after), gain = (m.captured ? V[m.captured] : 0) + (m.promotion ? V[m.promotion] - 1 : 0), at = [...new Set(c.moves({ verbose: true }).filter(r => r.captured && r.captured !== 'p').map(r => r.to))];
  const made = m.piece !== 'k' && !new Chess(m.before).inCheck(); // leaving a piece behind is only an idea when nothing forced it
  return at.filter(sq => sq === m.to || made).map(sq => [swap(c, sq) - gain, sq]).filter(x => x[0] >= 2).sort((a, b) => b[0] - a[0])[0]?.[1];
}
// What the mover has won or lost in pieces once the engine's line calms down. A trade cut off halfway doesn't count.
function balance(m, line) {
  const c = new Chess(m.after), all = [m]; for (const u of line) { try { all.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch { break; } }
  let sum = 0, calm = 0; all.forEach((x, k) => { sum += (x.color === m.color ? 1 : -1) * ((x.captured ? V[x.captured] : 0) + (x.promotion ? V[x.promotion] - 1 : 0)); if (all[k + 1] ? !all[k + 1].captured : !x.captured || !c.moves({ verbose: true }).some(r => r.to === x.to)) calm = sum; }); return calm;
}
// A piece offered is brilliant when it is the best move or as good as that. Otherwise it has to take something or give check as it goes, cost little, and come back for all but a pawn:
// walking onto a square where it is simply taken, in a game that is won anyway, is not.
const pays = (g, m) => g.top || g.cost < 60 || (m.captured || /[+#]/.test(m.san)) && g.loss < .07 && balance(m, g.next) >= -1;
// A piece simply there to be taken: it can't be taken back, or is worth more than the piece that takes it. Anyone would play that, so it isn't great.
const plain = m => m.captured && V[m.captured] >= 3 && (V[m.captured] > V[m.piece] || !new Chess(m.after).moves({ verbose: true }).some(r => r.to === m.to));
const WON = .85, PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
// What a brilliant move does, in words.
export const gift = (k, m) => { const sq = k === 'brilliant' && gives(m); return sq ? `You offer your ${PIECE[new Chess(m.after).get(sq).type]}, and it works` : ''; };
export function kindOf(game, grades, i) {
  if (game.moves[i].san.includes('#')) return 'best';
  if (new Chess(game.fens[i]).moves().length === 1) return 'only'; // there was no choice
  const g = grades[i]; if (g.grade === 'mistake' || g.grade === 'blunder') return g.grade;
  if (game.fens.slice(1, i + 2).every(inBook)) return 'book'; // known opening moves, for as long as the game stays in them
  const full = () => game.full?.[i] || new Chess(game.fens[i]).move(game.moves[i].san);
  if (g.loss >= .02 && g.after >= WON && g.before < .97 && gives(full()) && pays(g, full())) return 'brilliant'; // not the very best move, but a piece offered in a game that stays won
  if (g.grade === 'inaccuracy') return 'inaccuracy';
  if (g.loss < .02 && g.after >= .5 && (g.before < .97 || g.grade === 'only') && gives(full()) && pays(g, full())) return 'brilliant';
  return g.grade === 'fine' ? (g.loss < .02 && g.cost < 50 ? 'excellent' : 'good') : g.grade === 'only' ? (plain(full()) ? 'best' : 'great') : g.grade; // great: every other move was clearly worse
}
