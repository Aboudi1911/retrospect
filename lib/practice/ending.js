// How a game you play here ends, for the eye alone: the loser's king falls over, its colour floods the screen and a ribbon says what happened.
// Only positions, sizes and see-throughness move, so a slow phone keeps up. With reduced motion everything is simply there, and the ribbon fades.
import { el, man, board, lifted, icon, calm } from './draw.js';
import { sound } from '../sound.js';
const OUT = 'cubic-bezier(.22,1,.36,1)', BOUNCE = 'cubic-bezier(.34,1.5,.64,1)', HOLD = 2300, shows = new WeakMap();
export const PIC = { win: 'crown', resign: 'flag', draw: 'handshake' };
const layer = (cls, ...kids) => { const n = el('div', { className: cls }, ...kids); n.setAttribute('aria-hidden', 'true'); return n; };
// Chips in the colours of the board fly up from the fallen king and rain down.
function rain(x, y, w, h) {
  return Array.from({ length: 30 }, (_, i) => { const n = el('i', { className: `chip-${i % 4}` }), far = (i / 29 - .5) * 2, side = far * w * .62 + (Math.random() - .5) * 40, top = -h * (.22 + Math.random() * .34), turn = (Math.random() - .5) * 900; n.style.cssText = `left:${x}px;top:${y}px`;
    n.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' }, { transform: `translate(${side * .8}px,${top}px) rotate(${turn / 2}deg)`, opacity: 1, offset: .32, easing: 'cubic-bezier(.5,.05,.8,.6)' }, { transform: `translate(${side}px,${h - y + 40}px) rotate(${turn}deg)`, opacity: 1 }], { duration: 1900 + Math.random() * 900, delay: 380 + Math.random() * 120, fill: 'both' }); return n; });
}
export function reset(view) { shows.get(view)?.(); shows.delete(view); view.classList.remove('ended'); delete view.dataset.end; view.querySelectorAll(':scope>.sky,:scope>.fx').forEach(n => n.remove()); }
// `kind`: win, resign, mate or draw. `loser`: whose king falls. `quiet`: this game was over before the screen opened, so only how it looks afterwards.
export function finale({ view, stage, flip, fen, kind, loser, title, text, quiet }) {
  reset(view); const kings = fen.split(' ')[0].split('/').flatMap((row, y) => { let x = 0; return [...row].flatMap(c => { if (+c) { x += +c; return []; } const q = 'abcdefgh'[x++] + (8 - y); return /k/i.test(c) ? [{ q, color: c === 'k' ? 'b' : 'w' }] : []; }); }), down = kings.find(k => k.color === loser), lit = down ? [down] : kings;
  const cell = q => { const x = q.charCodeAt(0) - 97, y = 8 - q[1]; return flip ? [7 - x, 7 - y] : [x, y]; }, marks = Object.fromEntries(lit.map(k => [k.q, 'var(--end)'])), still = calm.matches || quiet;
  view.dataset.end = kind; view.classList.add('ended'); stage.fade(board(down ? lifted(fen, down.q) : fen, { flip, marks, label: title }));
  // The king that falls, on its own square.
  let king = null; if (down) { const [x, y] = cell(down.q), pic = man(down.color + 'k'); king = el('div', { className: 'fallen', style: `left:${x * 12.5}%;top:${y * 12.5}%` }, pic); stage.append(king); }
  const a = view.getBoundingClientRect(), b = stage.getBoundingClientRect(), W = view.clientWidth, H = view.clientHeight, size = b.width / 8, mid = [b.left - a.left + b.width / 2, b.top - a.top + b.height / 2], spot = k => { const [x, y] = cell(k.q); return [b.left - a.left + (x + .5) * size, b.top - a.top + (y + .5) * size]; }, [x, y] = down ? spot(down) : mid;
  const sky = layer('sky', el('div', { className: 'air' }, kind === 'win' ? el('i', { className: 'rays' }) : null)), air = sky.firstChild; view.prepend(sky);
  const aim = () => { const v = view.getBoundingClientRect(), s = stage.getBoundingClientRect(); sky.style.cssText = `--x:${s.left - v.left + s.width / 2}px;--y:${s.top - v.top + s.height / 2}px;--h:${Math.max(view.clientWidth, view.clientHeight) * 1.1}px`; }, eye = new ResizeObserver(aim); aim(); eye.observe(view); shows.set(view, () => eye.disconnect()); if (quiet) return; // the light stays behind the board when the panel changes size
  const ribbon = el('div', { className: 'ribbon' }, el('div', { className: 'words', style: `left:${mid[0]}px;width:${Math.min(W, b.width)}px` }, el('div', { className: 'medal' }, PIC[kind] ? icon(PIC[kind]) : man((loser === 'w' ? 'b' : 'w') + 'k')), el('b', { textContent: title }), el('span', { textContent: text }))), fx = layer('fx', ribbon); ribbon.style.top = mid[1] + 'px'; view.append(fx);
  const words = [...ribbon.firstChild.children], live = [], go = (n, frames, o) => { const m = n.animate(frames, { fill: 'both', ...o }); live.push(m); return m; }; let timer = 0, thud = 0;
  const end = now => { clearTimeout(timer); clearTimeout(thud); view.removeEventListener('pointerdown', skip); if (now) { live.forEach(m => m.finish()); fx.remove(); return; } ribbon.animate({ opacity: [1, 0] }, { duration: 260, fill: 'forwards' }).finished.then(() => { ribbon.remove(); setTimeout(() => fx.remove(), 900); }, () => {}); }, skip = () => end(false);
  shows.set(view, () => { eye.disconnect(); end(true); }); view.addEventListener('pointerdown', skip); timer = setTimeout(end, HOLD);
  if (still) { ribbon.animate({ opacity: [0, 1] }, { duration: 200 }); return; }
  // First the colour: from the fallen king outwards, or from both sides when nobody won.
  go(air, { opacity: [0, 1] }, { duration: 420, delay: 480 });
  if (down) { const r = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), flood = el('i', { className: 'flood', style: `left:${x - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px` }); sky.prepend(flood); go(flood, { transform: ['scale(0)', 'scale(1)'] }, { duration: 620, delay: 120, easing: 'cubic-bezier(.5,0,.2,1)' }); }
  else for (const d of [-1, 1]) { const half = el('i', { className: 'flood half', style: d < 0 ? 'left:0' : 'right:0' }); sky.prepend(half); go(half, { transform: [`translateX(${d * 100}%)`, 'none'] }, { duration: 620, delay: 80, easing: 'cubic-bezier(.5,0,.2,1)' }); }
  if (king) { const s = kind === 'resign' ? 1.25 : 1; go(king, [{ transform: 'none', easing: 'ease-out' }, { transform: 'rotate(-12deg)', offset: .28, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'rotate(97deg)', offset: .7, easing: 'ease-out' }, { transform: 'rotate(84deg)', offset: .84, easing: 'ease-in' }, { transform: 'rotate(90deg)' }], { duration: 640 * s }); thud = setTimeout(() => sound('move'), 450 * s);
    go(stage, { transform: ['none', 'translateY(5px)', 'translateY(-2px)', 'none'] }, { duration: 260, delay: 450 * s, fill: 'none' }); }
  lit.forEach(k => { const [cx, cy] = spot(k); [0, 130].forEach(wait => { const ring = el('i', { className: 'wave', style: `left:${cx}px;top:${cy}px;width:${size * 6}px;height:${size * 6}px` }); fx.prepend(ring); go(ring, [{ transform: 'translate(-50%,-50%) scale(.12)', opacity: 0 }, { opacity: .95, offset: .15 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 760, delay: (down ? 430 : 300) + wait, easing: 'cubic-bezier(.2,.7,.4,1)' }); }); });
  if (kind === 'win') { fx.append(...rain(x, y, W, H)); go(air.firstChild, { transform: ['translate(-50%,-50%) rotate(-50deg)', 'translate(-50%,-50%) rotate(0deg)'] }, { duration: 2600, delay: 480, easing: OUT }); }
  // Then the ribbon.
  go(ribbon, { transform: ['translateY(-50%) scaleY(0)', 'translateY(-50%) scaleY(1)'] }, { duration: 340, delay: 560, easing: OUT });
  go(words[0], [{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'none' }], { duration: 460, delay: 680, easing: BOUNCE }); go(words[1], [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 700, easing: OUT }); go(words[2], [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 860, easing: OUT });
}
