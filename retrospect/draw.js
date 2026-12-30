// Boards, pieces, rings and arrows, drawn the way the extension draws them.
import { crisp } from './lib/paint.js';
import { label as sign } from './lib/kinds.js';
import { icon } from './lib/icons.js';
import { Chess } from './lib/chess.js';
const NS = 'http://www.w3.org/2000/svg';
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v != null) k in n && k !== 'style' ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null)); return n; };
export const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
export const btn = (text, onclick, cls = '', label) => { const b = el('button', { type: 'button', onclick, className: cls }, text); if (label) b.setAttribute('aria-label', label); return b; };
export const man = (id, cls = '') => crisp(svg('svg', { viewBox: '0 0 40 40', class: cls, 'aria-hidden': 'true' }, svg('use', { href: '#' + id })));
// An arrow between two squares. A knight's goes along the long side of its L first, then turns.
function arrow(start, end, color, { from = 0, to = 0, half = 4.2, head = 15, wide = 10.5 } = {}) {
  const [a, b] = [start, end].map(p => p.map(v => v + 20)), [dx, dy] = [b[0] - a[0], b[1] - a[1]].map(v => Math.abs(v)), knight = Math.min(dx, dy) === 40 && Math.max(dx, dy) === 80;
  const turn = knight ? (dx > dy ? [b[0], a[1]] : [a[0], b[1]]) : a, next = knight ? turn : b, D = Math.hypot(next[0] - a[0], next[1] - a[1]), tail = [0, 1].map(i => a[i] + (next[i] - a[i]) / D * from);
  const n = Math.hypot(b[0] - turn[0], b[1] - turn[1]), u = (b[0] - turn[0]) / n, v = (b[1] - turn[1]) / n, at = (back, side) => `${b[0] - u * back - v * side} ${b[1] - v * back + u * side}`;
  return svg('g', { opacity: .82 },
    svg('path', { fill: 'none', stroke: color, 'stroke-width': half * 2, 'stroke-linejoin': 'round', d: `M${tail.join(' ')}${knight ? `L${turn.join(' ')}` : ''}L${at(to + head - 1, 0)}` }),
    svg('path', { fill: color, stroke: color, 'stroke-width': 3, 'stroke-linejoin': 'round', d: `M${at(to + 1.5, 0)}L${at(to + head, wide)}L${at(to + head, -wide)}Z` }));
}
const men = fen => fen.split(' ')[0].split('/').flatMap((row, y) => { let x = 0; return [...row].flatMap(ch => { if (+ch) { x += +ch; return []; } const type = ch.toLowerCase(); return [{ square: 'abcdefgh'[x++] + (8 - y), type, color: ch === type ? 'b' : 'w' }]; }); });
export function board(fen, { flip = false, marks = {}, arrows = [], badge, turned, letters = true, label = 'Chess board' } = {}) {
  const s = svg('svg', { viewBox: '0 0 320 320', class: 'board', role: 'img', 'aria-label': label }), xy = q => { const f = q.charCodeAt(0) - 97, r = 8 - q[1]; return flip ? [(7 - f) * 40, (7 - r) * 40] : [f * 40, r * 40]; };
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) s.append(svg('rect', { x: f * 40, y: r * 40, width: 40, height: 40, fill: (r + f) % 2 ? 'var(--board-dark)' : 'var(--board-light)' }));
  if (letters) for (let i = 0; i < 8; i++) { const t = (x, y, w, dark) => { const n = svg('text', { x, y, 'font-size': 9, 'font-weight': 700, fill: dark ? 'var(--on-dark)' : 'var(--on-light)' }); n.textContent = w; s.append(n); }; t(i * 40 + 32, 317, 'abcdefgh'[flip ? 7 - i : i], i % 2 === 0); t(2, i * 40 + 10, flip ? i + 1 : 8 - i, i % 2 === 1); }
  for (const q in marks) { const [x, y] = xy(q); s.append(svg('rect', { x, y, width: 40, height: 40, fill: marks[q], opacity: /hint/.test(marks[q]) ? .7 : .36 })); }
  for (const p of men(fen)) { const [x, y] = xy(p.square); s.append(svg('use', { href: '#' + p.color + p.type, x, y })); }
  for (const [a, b, color] of arrows) s.append(arrow(xy(a), xy(b), color, { from: 12, to: 3 }));
  if (badge) { const [x, y] = xy(badge[0]), [ox, oy] = turned ? xy(turned) : [x, y], z = 19, left = ox > x && (oy <= y || ox - x === 40 && oy - y === 80); // not on top of an arrow's head
    s.append(sign(badge[1], { x: left ? Math.max(x - 6.4, .8) : Math.min(x + 28, 319.2 - z), y: Math.max(y - 6.4, .8), width: z, height: z }, true)); }
  return crisp(s);
}
export const path = (m, color) => { const row = m.from[1], side = m.san.startsWith('O-O-O') ? ['a', 'd'] : m.san.startsWith('O-O') ? ['h', 'f'] : null; return [[m.from, m.to, color], ...(side ? [[side[0] + row, side[1] + row, color]] : [])]; };
// What a board needs to slide move m, or to take it back: the position without the pieces on the move, and where they go.
export function gliding(m, marks, back) {
  const c = new Chess(m.before), men = path(m).map(([a, b]) => { const p = c.get(a); return back ? [b, a, p.color + p.type] : [a, b, p.color + p.type]; });
  const rows = m.before.split(' '), taken = new Set(path(m).map(s => s[0])), grid = c.board().map((row, y) => { let out = '', gap = 0; row.forEach((p, x) => { if (p && !taken.has('abcdefgh'[x] + (8 - y))) { out += (gap || '') + (p.color === 'w' ? p.type.toUpperCase() : p.type); gap = 0; } else gap++; }); return out + (gap || ''); });
  return { fen: [grid.join('/'), ...rows.slice(1)].join(' '), men, marks };
}
const SLIDE = 420;
// The big board. `set` shows a picture, sliding a piece into place first when it is given one.
export function stage(flip) {
  const box = el('div', { className: 'stage' }); let halt = () => {};
  box.set = (pic, glide) => {
    halt(); halt = () => {}; if (!glide || calm.matches) return box.replaceChildren(pic);
    const over = el('div', { className: 'over' }, glide.men.map(([from, to, id]) => {
      const at = q => { const x = q.charCodeAt(0) - 97, y = 8 - q[1]; return (flip ? [7 - x, 7 - y] : [x, y]).map(v => v * 100 + '%').join(','); }, n = man(id);
      n.animate([{ transform: `translate(${at(from)})` }, { transform: `translate(${at(to)})` }], { duration: SLIDE, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }); return n;
    }));
    box.replaceChildren(board(glide.fen, { flip, marks: glide.marks, label: pic.getAttribute('aria-label') }), over);
    const timer = setTimeout(() => box.replaceChildren(pic), SLIDE + 20); halt = () => clearTimeout(timer);
  };
  return box;
}
export function ring(n, name, color, under) {
  const L = 2 * Math.PI * 50, t = svg('text', { x: 60, y: 71, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: 'var(--on-field)' }); t.textContent = n === null ? '–' : Math.round(n);
  const pic = svg('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': n === null ? `${name}: accuracy not known` : `${name}: accuracy ${Math.round(n)} out of 100` },
    svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: 'var(--trough)', 'stroke-width': 13 }), svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: color, 'stroke-width': 13, 'stroke-dasharray': `${L * (n ?? 0) / 100} ${L}`, transform: 'rotate(-90 60 60)', class: 'arc', style: `--to:${L * (n ?? 0) / 100}` }), t);
  return el('div', {}, pic, el('b', { textContent: name }), under ? el('small', { textContent: under }) : null);
}
export { icon, sign };
