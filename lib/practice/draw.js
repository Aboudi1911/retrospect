// Boards, pieces, rings and arrows, drawn the way the extension draws them.
import { crisp } from '../paint.js';
import { label as sign } from '../kinds.js';
import { icon } from '../icons.js';
import { Chess } from '../chess.js';
const NS = 'http://www.w3.org/2000/svg';
import { sound, tone } from '../sound.js';
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v != null) k in n && k !== 'style' ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null)); return n; };
export const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
export const btn = (text, onclick, cls = '', label) => { const b = el('button', { type: 'button', onclick, className: cls }, text); if (label) b.setAttribute('aria-label', label); return b; };
// A list opens where you left it.
const places = {}; export const place = (name, box) => { box.scrollTop = places[name] || 0; box.onscroll = () => { places[name] = box.scrollTop; }; };
export const man = (id, cls = '') => crisp(svg('svg', { viewBox: '0 0 40 40', class: cls, 'aria-hidden': 'true' }, svg('use', { href: '#' + id })));
// An arrow between two squares. A knight's goes along the long side of its L first, then turns.
function arrow(start, end, color, { from = 0, to = 0, half = 4.2, head = 15, wide = 10.5 } = {}) {
  const [a, b] = [start, end].map(p => p.map(v => v + 20)), [dx, dy] = [b[0] - a[0], b[1] - a[1]].map(v => Math.abs(v)), knight = Math.min(dx, dy) === 40 && Math.max(dx, dy) === 80;
  const turn = knight ? (dx > dy ? [b[0], a[1]] : [a[0], b[1]]) : a, next = knight ? turn : b, D = Math.hypot(next[0] - a[0], next[1] - a[1]), tail = [0, 1].map(i => a[i] + (next[i] - a[i]) / D * from);
  const n = Math.hypot(b[0] - turn[0], b[1] - turn[1]), u = (b[0] - turn[0]) / n, v = (b[1] - turn[1]) / n, at = (back, side) => `${b[0] - u * back - v * side} ${b[1] - v * back + u * side}`;
  return svg('g', { opacity: .9 },
    svg('path', { fill: 'none', stroke: color, 'stroke-width': half * 2, 'stroke-linejoin': 'round', d: `M${tail.join(' ')}${knight ? `L${turn.join(' ')}` : ''}L${at(to + head - 1, 0)}` }),
    svg('path', { fill: color, stroke: color, 'stroke-width': 3, 'stroke-linejoin': 'round', d: `M${at(to + 1.5, 0)}L${at(to + head, wide)}L${at(to + head, -wide)}Z` }));
}
const men = fen => fen.split(' ')[0].split('/').flatMap((row, y) => { let x = 0; return [...row].flatMap(ch => { if (+ch) { x += +ch; return []; } const type = ch.toLowerCase(); return [{ square: 'abcdefgh'[x++] + (8 - y), type, color: ch === type ? 'b' : 'w' }]; }); });
export function board(fen, { flip = false, marks = {}, arrows = [], badge, turned, letters = true, label = 'Chess board' } = {}) {
  const s = svg('svg', { viewBox: '0 0 320 320', class: 'board', role: 'img', 'aria-label': label }), xy = q => { const f = q.charCodeAt(0) - 97, r = 8 - q[1]; return flip ? [(7 - f) * 40, (7 - r) * 40] : [f * 40, r * 40]; };
  s.append(svg('g', { squares: 40, dark: 'var(--board-dark)', light: 'var(--board-light)' }));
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
  return { fen: [grid.join('/'), ...rows.slice(1)].join(' '), men, marks, tone: back ? '' : tone(m.san) };
}
// The same position without the piece on `q`, for while it is in your hand.
const lifted = (fen, q) => { const c = new Chess(fen), rows = fen.split(' '); rows[0] = c.board().map((row, y) => row.map((p, x) => p && 'abcdefgh'[x] + (8 - y) !== q ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '1').join('').replace(/1+/g, r => r.length)).join('/'); return rows.join(' '); };
const SLIDE = 420, EASE = 'cubic-bezier(.45,.05,.3,1)', SNAP = 'cubic-bezier(.2,.8,.3,1)';
// The big board. `set` shows a picture, sliding a piece into place first when it is given one, and answers when it is there.
export function stage(flip) {
  const box = el('div', { className: 'stage' }); let halt = () => {}, at = 0, pad = null;
  const lay = (...kids) => box.replaceChildren(...kids, ...(pad ? [pad.box] : [])); // what you have drawn stays on top
  box.oncontextmenu = e => e.preventDefault(); // a right click is for drawing, not for saving the picture
  const cell = q => { const x = q.charCodeAt(0) - 97, y = 8 - q[1]; return flip ? [7 - x, 7 - y] : [x, y]; }, place = ([x, y]) => `translate(${x * 100}%,${y * 100}%)`;
  // Half a turn round the middle of the board, standing upright, and drawn in a little so that the corners stay on it.
  const around = ([x, y]) => Array.from({ length: 13 }, (_, i) => { const t = Math.PI * i / 12, k = 1 - .28 * Math.sin(t), a = (x - 3.5) * k, b = (y - 3.5) * k; return { transform: place([3.5 + a * Math.cos(t) - b * Math.sin(t), 3.5 + a * Math.sin(t) + b * Math.cos(t)]) }; });
  box.set = (pic, glide) => {
    halt(); halt = () => {}; pad?.clear(); const soon = performance.now() - at < 260, old = box.querySelector(':scope>.board'); at = performance.now(); if (!glide || calm.matches) { if (glide) sound(glide.tone); lay(pic); if (!soon && old && box.isConnected && !box.closest('.flowing')) under(old, pic); return Promise.resolve(); }
    const ms = glide.ms || SLIDE, knock = setTimeout(() => sound(glide.tone), ms - 50), over = el('div', { className: 'over' }, glide.men.map(([from, to, id], i) => { const n = man(id); n.animate(glide.round ? around(cell(from)) : [{ transform: place(!i && glide.start || cell(from)) }, { transform: place(cell(to)) }], { duration: ms, easing: glide.ms ? SNAP : EASE, fill: 'both' }); return n; }));
    lay(board(glide.fen, { flip, marks: glide.marks, label: pic.getAttribute('aria-label') }), over);
    return new Promise(done => { const timer = setTimeout(() => { lay(pic); done(); }, ms + 20); halt = () => { clearTimeout(timer); clearTimeout(knock); done(); }; });
  };
  // Swaps the picture softly, for when only its colours change.
  const under = (old, pic) => { if (calm.matches || old === pic) return; box.prepend(old); pic.classList.add('fresh'); const end = () => { old.remove(); pic.classList.remove('fresh'); }, timer = setTimeout(end, 220); halt = () => { clearTimeout(timer); end(); }; };
  box.fade = pic => { const old = box.firstChild; at = performance.now(); box.set(pic); if (old) under(old, pic); };
  // Arrows and rings of your own: drag with the right button, or with a finger while `pen()` says you are drawing.
  // The same one again takes it away, and a click or a move clears them all.
  box.notes = pen => {
    const marks = new Set(), top = el('div', { className: 'over notes' }); let from = null, to = null, id = null;
    const square = e => { const r = box.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? null : 'abcdefgh'[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y); };
    const paint = extra => {
      const all = new Set(marks); if (extra && !all.delete(extra)) all.add(extra); if (!all.size) return top.replaceChildren();
      const xy = q => cell(q).map(v => v * 40);
      top.replaceChildren(crisp(svg('svg', { viewBox: '0 0 320 320', class: 'board', 'aria-hidden': 'true' }, ...[...all].map(k => { const a = k.slice(0, 2), b = k.slice(2), [x, y] = xy(a); return a === b ? svg('g', { opacity: .9 }, svg('circle', { cx: x + 20, cy: y + 20, r: 17.5, fill: 'none', stroke: 'var(--last)', 'stroke-width': 4 })) : arrow([x, y], xy(b), 'var(--last)', { from: 12, to: 3 }); }))));
    };
    const drop = () => { from = to = id = null; };
    pad = { box: top, clear: () => { drop(); marks.clear(); paint(); } }; box.append(top);
    box.addEventListener('pointerdown', e => {
      if (e.button === 2 || !e.button && pen()) { e.preventDefault(); e.stopPropagation(); from = to = square(e); id = e.pointerId; try { box.setPointerCapture(id); } catch {} paint(from && from + to); }
      else if (!e.button && marks.size) pad.clear();
    }, true);
    box.addEventListener('pointermove', e => { if (e.pointerId !== id || !from) return; const q = square(e); if (q === to) return; to = q; paint(q && from + q); });
    box.addEventListener('pointerup', e => { if (e.pointerId !== id) return; const q = from && square(e); if (q && !marks.delete(from + q)) marks.add(from + q); drop(); paint(); });
    box.addEventListener('pointercancel', e => { if (e.pointerId === id) { drop(); paint(); } });
  };
  // Lets `me` make one move, by tapping or by dragging. `done` gets the move, and what `set` needs to finish it from where the piece is.
  box.play = (fen, me, done, after, arrows) => { // `after` is their move, which stays marked
    const c = new Chess(fen), all = c.moves({ verbose: true }), last = after ? { [after.from]: 'var(--last)', [after.to]: 'var(--last)' } : {}, plain = board(fen, { flip, marks: last, arrows }), layer = el('div', { className: 'over hand', tabIndex: 0, role: 'application' }), told = el('span', { className: 'told', role: 'status' }); layer.setAttribute('aria-label', 'Board. Arrow keys move, Enter picks up and puts down.'); let base = plain, from = null, piece = null, held = null, over = null, back = null;
    const at = e => { const r = layer.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 8, (e.clientY - r.top) / r.height * 8]; }, name = ([x, y]) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x > 7 || y > 7) return null; if (flip) { x = 7 - x; y = 7 - y; } return 'abcdefgh'[x] + (8 - y); };
    const show = pic => { base.replaceWith(pic); base = pic; }, on = (q, cls) => { const [x, y] = cell(q); return el('i', { className: cls, style: `left:${x * 12.5}%;top:${y * 12.5}%` }); };
    const put = () => { back?.cancel(); back = null; layer.replaceChildren(told); show(plain); from = piece = over = null; };
    const pick = q => {
      back?.cancel(); back = null; from = q; const p = c.get(q); show(board(lifted(fen, q), { flip, marks: { ...last, [q]: 'var(--better-move)' } })); piece = el('div', { className: 'man' }, man(p.color + p.type)); piece.style.transform = place(cell(q)); over = on(q, 'aim'); over.hidden = true;
      layer.replaceChildren(told, over, ...[...new Map(all.filter(m => m.from === q).map(m => [m.to, m])).values()].map(m => on(m.to, c.get(m.to) ? 'take' : 'dot')), piece);
    };
    const go = (to, start, up) => {
      const many = all.filter(m => m.from === from && m.to === to && m.promotion); if (many.length && !up) return choose(to, start);
      layer.onpointerdown = layer.onpointermove = layer.onpointerup = layer.onpointercancel = layer.onkeydown = null; const m = c.move({ from, to, promotion: up }), marks = { [m.from]: 'var(--last)', [m.to]: 'var(--last)' }; done(m, { ...gliding(m, marks), start, ms: start ? 120 : 260 }); };
    // A pawn that gets to the end: you choose what it becomes.
    const choose = (to, start) => {
      held = null; let pressed = false; // on a phone, the tap that opens this menu also clicks what appears under the finger
      const [x, y] = cell(to), list = ['q', 'n', 'r', 'b'].map(t => { const b = btn(man(me + t), e => { e.stopPropagation(); if (pressed || !e.detail) go(to, start, t); }, '', { q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[t]); b.onpointerdown = e => { e.stopPropagation(); pressed = true; }; return b; }), menu = el('div', { className: 'promo', style: `left:${x * 12.5}%;${y ? 'bottom' : 'top'}:0` }, y ? list.reverse() : list); menu.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); }; layer.append(menu); piece.style.transform = place([x, y]); piece.classList.remove('up'); list.at(y ? -1 : 0).focus({ preventScroll: true });
    };
    let spot = null, ringed = null; const say = q => { const p = c.get(q); told.textContent = `${q}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[p.type]}` : ''}${from && legal(q) ? ', you can go here' : ''}`; };
    layer.onkeydown = e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d && !/^(Enter| |Escape)$/.test(e.key) || e.key === 'Escape' && !from) return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') return put();
      const [x, y] = spot || [3, 5], q = name([x + .5, y + .5]); if (!d) { if (from && legal(q)) return go(q); if (c.get(q)?.color === me && from !== q) pick(q); else put(); } else if (spot) spot = [Math.max(0, Math.min(7, x + d[0])), Math.max(0, Math.min(7, y + d[1]))]; spot ||= [x, y]; ringed = on(name([spot[0] + .5, spot[1] + .5]), 'spot'); layer.querySelector('.spot')?.remove(); layer.append(ringed); say(name([spot[0] + .5, spot[1] + .5]));
    };
    const legal = q => q && all.some(m => m.from === from && m.to === q);
    layer.onpointerdown = e => {
      if (held || e.button || layer.querySelector('.promo') && (put(), true)) return; const p = at(e), q = name(p); if (from && legal(q)) return go(q); if (!q || c.get(q)?.color !== me) return put();
      held = { id: e.pointerId, p, again: from === q, moved: false }; if (from !== q) pick(q); try { layer.setPointerCapture(e.pointerId); } catch {}
    };
    layer.onpointermove = e => {
      if (e.pointerId !== held?.id) return; const p = at(e); if (!held.moved && Math.hypot(p[0] - held.p[0], p[1] - held.p[1]) < .25) return;
      if (!held.moved) { held.moved = true; held.lift = e.pointerType === 'touch' ? .9 : .5; piece.classList.add('up'); } held.at = [p[0] - .5, p[1] - held.lift]; piece.style.transform = place(held.at); const q = name(p); over.hidden = !legal(q); if (!over.hidden) { const [x, y] = cell(q); over.style.left = x * 12.5 + '%'; over.style.top = y * 12.5 + '%'; }
    };
    const end = e => {
      if (e.pointerId !== held?.id) return; const h = held, q = name(at(e)); held = null; if (!h.moved) { if (h.again) put(); return; }
      if (e.type === 'pointerup' && legal(q)) return go(q, h.at); over.hidden = true; piece.classList.remove('up'); piece.style.transform = place(cell(from)); if (!calm.matches) back = piece.animate([{ transform: place(h.at) }, { transform: place(cell(from)) }], { duration: 220, easing: SNAP });
    };
    box.pick = q => { if (c.get(q)?.color === me) pick(q); };
    box.hint = q => { put(); layer.append(on(q, 'spot')); };
    layer.onpointerup = layer.onpointercancel = end; box.set(plain); layer.append(told); box.append(layer);
  };
  return box;
}
export function ring(n, name, color, under) {
  const L = 2 * Math.PI * 50, t = svg('text', { x: 60, y: 71, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: 'var(--on-field)' }); t.textContent = n === null ? '–' : Math.round(n);
  const pic = svg('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': n === null ? `${name}: accuracy not known` : `${name}: accuracy ${Math.round(n)} out of 100` },
    svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: 'var(--trough)', 'stroke-width': 13 }), svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: color, 'stroke-width': 13, 'stroke-dasharray': `${L * (n ?? 0) / 100} ${L}`, transform: 'rotate(-90 60 60)', class: 'arc', style: `--to:${L * (n ?? 0) / 100}` }), t);
  return el('div', {}, el('div', { className: 'dial' }, pic), el('b', { textContent: name }), under ? el('small', { textContent: under }) : null);
}
export { icon, sign };
