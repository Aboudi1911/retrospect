import { Chess } from './lib/chess.js';
import * as C from './lib/core.js';
import * as G from './lib/games.js';
import { explain } from './lib/captions.js';
import { KINDS, kindOf, isBad } from './lib/kinds.js';
import { say } from './lib/words.js';
import { icon } from './lib/icons.js';
import { crisp, repaint } from './lib/paint.js';
import { THEMES } from './lib/themes.js';
import { clockText } from './lib/times.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in n && k !== 'style' ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null)); return n; };
const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
const show = (...kids) => { $('app').replaceChildren(...kids); $('app').scrollTop = 0; };
const btn = (text, onclick, cls = '', label) => { const b = el('button', { onclick, className: cls }, text); if (label) b.setAttribute('aria-label', label); return b; };
const DARK = 'var(--reply)', BEST = 'var(--better-move)', LAST = 'var(--last)', MOVED = 'var(--arrow)', WORD = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const [, kind, pageGame, now] = /^#(live|daily|play)?-(\d*)(-now)?$/.exec(location.hash) || [];
document.querySelectorAll('[data-icon]').forEach(e => e.prepend(icon(e.dataset.icon)));
let R = null, player = null, busy = false, refresh = () => start(); // `refresh` is what the Refresh button does on this screen
// The toolbar icon has hidden the panel. Pulling it out again starts from here.
const hidden = () => { turn++; if (!R) { progress(); show(); refresh = start; } placed('small'); }; // emptying the screen also stops an analysis
$('back').onclick = () => overview();
$('refresh').onclick = () => refresh();
// ---------- The drawer: a tab on the right edge that pulls the panel out ----------
const alone = window.top === window; document.body.classList.add(alone ? 'alone' : 'peek'); $('small').hidden = alone;
let size = alone ? 'full' : 'small'; // or 'peek': only the numbers, beside the page
function placed(now) {
  if (!['full', 'peek', 'small'].includes(now)) return; const was = size; size = now;
  if (size === 'small') clearInterval(player); else document.body.classList.toggle('peek', size === 'peek');
  $('panel').inert = size === 'small'; $('turn').replaceChildren(icon(size === 'small' ? 'caret-left' : 'caret-right')); $('open').title = size === 'small' ? 'Pull out' : 'Push back in'; $('open').setAttribute('aria-expanded', size !== 'small');
  if (size === 'small') settings(false);
  if (size !== 'small' && was === 'small') { $('dot').hidden = true; if (!R && !busy) refresh(); }
}
let fit = () => {}; // makes the small panel as tall as what is in it
const move = size => chrome.runtime.sendMessage(size).then(placed);
if (!alone) {
  let home; new ResizeObserver(() => fit()).observe($('settings')); chrome.tabs.getCurrent().then(t => { home = t.id; });
  chrome.runtime.onMessage.addListener((msg, sender) => { if ((msg?.tabId ?? sender.tab?.id) !== home) return;
    if (msg.size === 'none') hidden(); else if (msg.size) placed(msg.size); else if (msg.over) gameOver(); else if (msg.begin && !R && !busy) start(); else if (msg.news && !R && size === 'small') $('dot').hidden = false;
  });
  // The small panel is fitted to its contents, on every screen.
  fit = () => { const inside = $($('app').hidden ? 'settings' : 'app').firstElementChild; if (inside && document.body.classList.contains('peek')) chrome.tabs.sendMessage(home, { fit: Math.ceil(document.querySelector('header').offsetHeight + inside.getBoundingClientRect().height + parseFloat(getComputedStyle(inside).marginTop) + 39) }).catch(() => {}); };
  const sized = new ResizeObserver(fit); new MutationObserver(() => { sized.disconnect(); if ($('app').firstElementChild) sized.observe($('app').firstElementChild); }).observe($('app'), { childList: true });
  // Dragging is worked out in the page, using screen positions because the frame moves under the pointer.
  const tab = $('open'), tell = msg => chrome.tabs.sendMessage(home, msg).catch(() => {}); let dragged = false;
  const drags = (part, edge) => {
    let from = null; const at = e => [e.screenX, e.screenY];
    part.onpointerdown = e => { if (e.button) return; from = at(e); dragged = false; part.setPointerCapture(e.pointerId); tell({ grab: from, edge }); };
    part.onpointermove = e => { if (!from) return; if (!e.buttons) { from = null; return; } dragged ||= at(e).some((v, i) => Math.abs(v - from[i]) > 5); if (dragged) tell({ pull: at(e) }); };
    part.onpointerup = part.onpointercancel = () => { from = null; tell({ drop: true }); };
  };
  drags(tab); for (const edge of ['left', 'bottom', 'corner']) { const part = document.querySelector('.edge.' + edge); drags(part, edge); part.ondblclick = () => tell({ reset: true }); }
  tab.onclick = () => { if (dragged) dragged = false; else move(size === 'small' ? 'open' : 'small'); }; // a plain click or Enter works too
  $('small').onclick = () => move('small');
}
// The tab always reads Retrospect. A bar along its edge shows progress, and a dot means there is something new to see.
const progress = part => { $('track').hidden = part === undefined; $('track').firstChild.style.height = (part ?? 0) * 100 + '%'; };
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('settings').hidden) settings(false); else if (!alone) move('small'); });

// ---------- Settings: a page over the current one, which stays as it is behind it ----------
const wear = id => { document.documentElement.dataset.theme = THEMES.some(t => t.id === id) ? id : THEMES[0].id; repaint(); };
chrome.storage.local.get('theme').then(s => wear(s.theme));
chrome.storage.onChanged.addListener(c => { if (c.theme) wear(c.theme.newValue); });
async function settings(open) {
  document.body.classList.toggle('settings', open); $('app').hidden = open; $('settings').hidden = !open; if (!open) { $('settings').replaceChildren(); return fit(); }
  const user = await savedName(), part = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), ...kids);
  const themes = el('div', { className: 'themes', role: 'radiogroup' }, THEMES.map(t => {
    const b = el('button', { role: 'radio', onclick: () => { chrome.storage.local.set({ theme: t.id }); wear(t.id); mark(); } }, el('i', {}, [1, 2, 3, 4].map(() => el('u'))), el('span')); b.dataset.theme = t.id; return b;
  })), mark = () => [...themes.children].forEach((b, i) => { const on = b.dataset.theme === document.documentElement.dataset.theme; b.setAttribute('aria-checked', on); b.lastChild.replaceChildren(...(on ? [icon('check-fat')] : []), THEMES[i].name); });
  themes.setAttribute('aria-label', 'Theme'); mark();
  $('settings').replaceChildren(el('div', { className: 'set' }, el('h1', { textContent: 'Settings' }), part('Theme', themes),
    el('section', { className: 'who' }, el('span', {}, el('small', { textContent: 'Your Chess.com username' }), user || 'Not set yet'), btn(user ? 'Change' : 'Set', () => { settings(false); R = null; view = null; askName(); })),
    el('div', { className: 'by' }, `Version ${chrome.runtime.getManifest().version}. `, document.querySelector('footer span').dataset.full)));
  fit(); $('done').focus({ preventScroll: true });
}
$('cog').onclick = () => settings(true); $('done').onclick = () => { settings(false); $('cog').focus(); };

// ---------- Drawing ----------
// An arrow between two squares. A knight's goes along the long side of its L first, then turns.
function arrow(from, to, color, { half, head, wide, short, opacity = 1 }) {
  const [a, b] = [from, to].map(p => p.map(v => v + 20)), [dx, dy] = [b[0] - a[0], b[1] - a[1]].map(v => Math.abs(v)), knight = Math.min(dx, dy) === 40 && Math.max(dx, dy) === 80;
  const turn = knight ? (dx > dy ? [b[0], a[1]] : [a[0], b[1]]) : a, L = Math.hypot(b[0] - turn[0], b[1] - turn[1]), u = (b[0] - turn[0]) / L, v = (b[1] - turn[1]) / L;
  const at = (back, side) => `${b[0] - u * back - v * side} ${b[1] - v * back + u * side}`;
  const line = `M${a.join(' ')}${knight ? `L${turn.join(' ')}` : ''}L${at(short + head - 1, 0)}`, tip = `M${at(short, 0)}L${at(short + head, wide)}L${at(short + head, -wide)}Z`;
  // Drawn twice: first a little larger in the edge colour, so it stands out from every square, then in its own.
  const layer = (ink, more) => [svg('circle', { cx: a[0], cy: a[1], r: half + 2 + more, fill: ink }), svg('path', { fill: 'none', stroke: ink, 'stroke-width': (half + more) * 2, 'stroke-linejoin': 'round', d: line }), svg('path', { fill: ink, ...(more ? { stroke: ink, 'stroke-width': more * 2, 'stroke-linejoin': 'round' } : {}), d: tip })];
  return svg('g', { class: 'arrow', opacity, 'pointer-events': 'none' }, ...layer('var(--arrow-edge)', 1.3), ...layer(color, 0));
}
function board(fen, { flip = false, marks = {}, arrows = [], moved = [], rings = [], badge, letters = true, label = 'Chess board' } = {}) {
  const s = svg('svg', { viewBox: '0 0 320 320', class: 'board', role: 'img', 'aria-label': label }), xy = q => { const f = q.charCodeAt(0) - 97, r = 8 - q[1]; return flip ? [(7 - f) * 40, (7 - r) * 40] : [f * 40, r * 40]; };
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) s.append(svg('rect', { x: f * 40, y: r * 40, width: 40, height: 40, fill: (r + f) % 2 ? 'var(--board-dark)' : 'var(--board-light)' }));
  if (letters) for (let i = 0; i < 8; i++) { const t = (x, y, w, dark) => { const n = svg('text', { x, y, 'font-size': 9, 'font-weight': 700, fill: dark ? 'var(--on-dark)' : 'var(--on-light)' }); n.textContent = w; s.append(n); }; t(i * 40 + 32, 317, 'abcdefgh'[flip ? 7 - i : i], i % 2 === 0); t(2, i * 40 + 10, flip ? i + 1 : 8 - i, i % 2 === 1); }
  for (const q in marks) { const [x, y] = xy(q); s.append(svg('rect', { x, y, width: 40, height: 40, fill: marks[q], opacity: /last|good|better/.test(marks[q]) ? .8 : .62 })); }
  // Where the last move came from and went to. It lies under the pieces and stops short of the one that moved.
  for (const [a, b, color] of moved) s.append(arrow(xy(a), xy(b), color, { half: 3, head: 11, wide: 9, short: 13 }));
  for (const p of new Chess(fen).board().flat()) if (p) { const [x, y] = xy(p.square); s.append(svg('use', { href: '#' + p.color + p.type, x, y })); }
  for (const q of rings) { const [x, y] = xy(q); s.append(svg('circle', { cx: x + 20, cy: y + 20, r: 18, fill: 'none', stroke: DARK, 'stroke-width': 3, 'stroke-dasharray': '7 4' })); }
  for (const [a, b, color] of arrows) { const w = letters ? 3.5 : 5; s.append(arrow(xy(a), xy(b), color, { half: w, head: 15, wide: w * 2.7, short: 0, opacity: .86 })); }
  if (badge) { const [x, y] = xy(badge[0]), [ox, oy] = moved.length ? xy(moved[0][0]) : [x, y], cx = ox > x && (oy <= y || ox - x === 40 && oy - y === 80) ? Math.max(x + 5, 12) : Math.min(x + 35, 308) /* not on top of the arrow's head */, cy = Math.max(y + 6, 12), t = icon(KINDS[badge[1]].mark, { x: cx - 7, y: cy - 7, width: 14, height: 14, fill: KINDS[badge[1]].ink }); s.append(svg('circle', { cx, cy, r: 11.5, fill: KINDS[badge[1]].color, stroke: 'var(--paper)', 'stroke-width': 1.5 }), t); }
  return crisp(s);
}
// A piece on its own.
const man = (id, cls = '') => crisp(svg('svg', { viewBox: '0 0 40 40', class: cls, 'aria-hidden': 'true' }, svg('use', { href: '#' + id })));
function ring(n, name, color, under) { const L = 2 * Math.PI * 50, t = svg('text', { x: 60, y: 71, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: 'var(--ink)' }); t.textContent = n === undefined ? '??' : n === null ? '–' : Math.round(n);
  return el('div', {}, crisp(svg('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': n == null ? `${name}: accuracy not known` : `${name}: accuracy ${Math.round(n)} out of 100` }, svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: 'var(--ring)', 'stroke-width': 13 }), svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: color, 'stroke-width': 13, 'stroke-dasharray': `${L * (n ?? 0) / 100} ${L}`, transform: 'rotate(-90 60 60)' }), t)), name, under ? el('small', { textContent: under }) : null); }
// The graph is also a slider: press or drag anywhere on it to move through the game. Dots mark the moves worth a look.
function graph(at, onMove) {
  const n = R.positions.length - 1, H = 60, X = i => 8 + i / n * 384, Y = i => 6 + (1 - mine(R.positions[i][0])) * (H - 12);
  const s = svg('svg', { viewBox: `0 0 400 ${H}`, class: 'graph', role: 'slider', tabindex: 0, 'aria-label': 'Move', 'aria-valuemin': 0, 'aria-valuemax': n }, svg('rect', { width: 400, height: H, fill: 'var(--graph-foe)' }), svg('path', { fill: 'var(--graph-you)', d: `M0 ${H}L0 ${Y(0)}L${R.positions.map((_, i) => `${X(i)} ${Y(i)}`).join('L')}L400 ${Y(n)}L400 ${H}Z` }), svg('path', { fill: 'none', stroke: 'var(--graph-edge)', 'stroke-width': 1.5, 'stroke-linejoin': 'round', d: `M${R.positions.map((_, i) => `${X(i)} ${Y(i)}`).join('L')}` }), svg('rect', { y: H / 2 - .5, width: 400, height: 1, fill: 'var(--graph-line)', opacity: .7 }));
  const bar = svg('g', { 'pointer-events': 'none' }, svg('rect', { x: -.75, y: 0, width: 1.5, height: H, fill: 'var(--slider)' }), svg('rect', { x: -3, y: H / 2 - 7, width: 6, height: 14, rx: 3, fill: 'var(--slider)' }));
  const dots = (which, r) => R.kinds.forEach((k, i) => { if (which(k)) s.append(svg('circle', { cx: X(i + 1), cy: Y(i + 1), r, fill: KINDS[k].color, 'pointer-events': 'none' })); });
  dots(k => k === 'best', 2.3); s.append(bar); dots(marked, 3.6); // best moves are many, so they are smaller and sit underneath
  s.set = p => { bar.style.display = p == null ? 'none' : ''; bar.setAttribute('transform', `translate(${X(p ?? 0)} 0)`); s.setAttribute('aria-valuenow', p ?? 0); s.setAttribute('aria-valuetext', p ? say(R.full[p - 1]) : 'Start'); }; s.set(at);
  const to = e => { const b = s.getBoundingClientRect(); onMove(Math.max(0, Math.min(n, Math.round(((e.clientX - b.left) / b.width * 400 - 8) / 384 * n)))); };
  s.onpointerdown = e => { e.preventDefault(); s.focus(); try { s.setPointerCapture(e.pointerId); } catch {} s.drag = true; to(e); };
  s.onpointermove = e => { if (s.drag) to(e); }; s.onpointerup = s.onpointercancel = () => { s.drag = false; };
  return s;
}
const marked = k => k === 'superb' || k === 'shaky' || isBad(k);
const mine = s => R.me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s), flip = () => R.me === 'b';
const note = (title, text, ...more) => { progress(); $('back').hidden = true; $('refresh').hidden = busy; show(el('div', { className: 'mid' }, el('h1', { textContent: title }), text ? el('div', { textContent: text }) : null, ...more)); };

// ---------- Engine (only started for a game that has ended) ----------
let engine = null;
function getEngine() {
  return engine ??= (async () => {
    const worker = new Worker('engine/stockfish.js'), port = { send: s => worker.postMessage(s), onLine: null }, e = new C.Engine(port);
    worker.onmessage = m => typeof m.data === 'string' && m.data.split('\n').forEach(l => port.onLine?.(l));
    await Promise.race([e.init(), new Promise((_, no) => { worker.onerror = () => no(new Error('The engine could not start.')); setTimeout(() => no(new Error('The engine took too long to start.')), 30000); })]);
    return e;
  })().catch(e => { engine = null; throw e; });
}
// One analysis at a time: a new one waits until the one before has stopped.
let last = Promise.resolve();
function look(pgn, me) { const mineNow = turn; return last = last.then(() => turn === mineNow ? review(pgn, me) : null); }
async function review(pgn, me) {
  busy = true;
  try {
    const game = C.loadGame(pgn);
    if (!G.hasEnded(game.tags)) return busy = false, note('This game is not over', 'Come back when it has finished.');
    const key = 'look:' + C.gameId(game); let positions = (await chrome.storage.local.get(key))[key]?.positions;
    if (!positions) {
      const { fill, label } = working('Starting', me === 'w' ? game.tags.Black : game.tags.White);
      const e = await getEngine();
      positions = await C.analyse(game, e, C.DEPTHS.standard, (i, n, again) => { fill.style.width = i / n * 100 + '%'; progress(i / n); label.textContent = again ? 'Double-checking' : `Move ${i} of ${n}`; }, () => !label.isConnected);
      if (!positions) { busy = false; return; }
      const old = Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith('look:')).sort((a, b) => a[1].at - b[1].at);
      if (old.length > 59) await chrome.storage.local.remove(old.slice(0, old.length - 59).map(o => o[0]));
      await chrome.storage.local.set({ [key]: { positions, at: Date.now() } });
    }
    const grades = C.grade(game, positions);
    const kinds = grades.map((_, i) => kindOf(game, grades, i));
    R = { game, positions, me, grades, kinds, full: game.moves.map((m, i) => new Chess(game.fens[i]).move(m.san)), precision: C.accuracy(game, positions), errors: kinds.map((_, i) => i).filter(i => isBad(kinds[i]) && game.moves[i].color === me) };
    busy = false; overview(); if (size === 'small') { $('dot').hidden = false; move('peek'); }
  } catch (e) { busy = false; note('That did not work', /game|engine|moves/i.test(e.message) ? e.message : 'This game could not be read.', btn('Back', start, 'go')); }
}

// ---------- Screens ----------
const badge = (k, big) => el('i', { className: big ? 'tag big' : 'tag', style: `background:${KINDS[k].color};color:${KINDS[k].ink}` }, icon(KINDS[k].mark));
let view = null; // the move-by-move screen, kept while you step or drag so nothing jumps
const what = () => el('div', { className: 'what' }, el('b', { textContent: 'Accuracy' }), ' out of 100, by Lichess\'s formula');
const line = (k, you, them, top) => el('div', { className: 'kind', role: 'img', 'aria-label': you === '??' ? `${KINDS[k].name}: not known yet` : `${KINDS[k].name}: you ${you}, opponent ${them}` }, el('b', { textContent: you }), el('span', { className: 'l' }, el('u', { style: `width:${you / top * 100 || 0}%;background:${KINDS[k].color}` })), badge(k), el('small', { textContent: KINDS[k].name }), el('span', {}, el('u', { style: `width:${them / top * 100 || 0}%;background:${KINDS[k].color}` })), el('b', { textContent: them }));
// The same numbers before anything is known. `foot` is a progress bar once it is working.
function blank(foe, foot) {
  clearInterval(player); view = null; $('back').hidden = $('refresh').hidden = true; if (!foot) { progress(); refresh = () => blank(); }
  show(el('div', { className: 'side blank' }, what(), el('div', { className: 'rings' }, ring(undefined, 'You', 'var(--you)'), ring(undefined, foe || 'Opponent', 'var(--foe)')), el('div', { className: 'kinds' }, Object.keys(KINDS).map(k => line(k, '??', '??', 1))),
    foot || el('div', { className: 'row' }, btn(pageGame ? 'Find this game' : 'Find my game', () => pageGame ? start() : pick(), 'go')), paste()));
}
function working(text, foe) { const fill = el('i'), label = el('div', { textContent: text }); blank(foe, el('div', { className: 'work' }, el('div', { className: 'bar' }, fill), label)); return { fill, label }; }
function overview() {
  clearInterval(player); view = null; $('back').hidden = true;
  progress(); $('refresh').hidden = true;
  const t = R.game.tags, foe = R.me === 'w' ? t.Black : t.White, last = R.game.moves.at(-1), n = (k, mineOnly) => R.kinds.filter((x, i) => x === k && (R.game.moves[i].color === R.me) === mineOnly).length;
  const top = Math.max(1, ...Object.keys(KINDS).flatMap(k => [n(k, true), n(k, false)]));
  const pace = c => { const all = R.game.spent.filter((t, i) => t !== null && R.game.moves[i].color === c); if (!all.length) return ''; const t = all.reduce((a, b) => a + b, 0) / all.length; return `${t < 1 ? t.toFixed(1) : t < 60 ? Math.round(t) : clockText(t)}${t < 60 ? 's' : ''}/move`; };
  show(el('div', { className: 'two' }, el('div', { className: 'b' }, board(R.game.fens.at(-1), { flip: flip(), marks: { [last.from]: LAST, [last.to]: LAST }, moved: path(last), label: 'Final position' })),
    el('div', { className: 'side' }, what(), el('div', { className: 'rings' }, ring(R.precision[R.me], 'You', 'var(--you)', pace(R.me)), ring(R.precision[flip() ? 'w' : 'b'], foe || 'Opponent', 'var(--foe)', pace(flip() ? 'w' : 'b'))),
      el('div', { className: 'kinds' }, Object.keys(KINDS).map(k => line(k, n(k, true), n(k, false), top))), graph(null, go),
      el('div', { className: 'row' }, btn(['From the start', icon('play')], () => go(1), 'go'), R.errors.length ? btn('My mistakes', () => go(R.errors[0] + 1)) : null), btn('Other games', () => pick()))));
}
const moment = i => { view = null; go(i + 1); };
// A move in the list: which piece, and where it goes.
const brief = m => [man(m.color + m.piece), m.san.startsWith('O-O') ? 'Castle' : `${m.captured ? 'takes ' : ''}${m.to}`];
const spent = i => R.game.spent[i] == null ? '' : clockText(R.game.spent[i]);
// Every move, White on the left and Black on the right. A mistake shows the better move on a line below it.
function moveList(onMove, onBetter) {
  const box = el('div', { className: 'list-moves', role: 'group' }), cells = []; box.setAttribute('aria-label', 'Moves'); let row, side;
  R.full.forEach((m, i) => {
    if (m.color === 'w' || !row) { row = el('div', { className: 'turn' }, el('small', { textContent: m.before.split(' ')[5] }), m.color === 'b' ? el('span') : null); box.append(row); }
    const k = R.kinds[i], c = el('button', { onclick: () => onMove(i + 1), tabIndex: -1 }, marked(k) ? badge(k) : el('i'), brief(m), spent(i) ? el('time', { textContent: spent(i) }) : null); c.setAttribute('aria-label', `${say(m)}. ${KINDS[k].name}${spent(i) ? `. ${spent(i)}` : ''}`); row.append(c); cells.push(c);
  });
  box.set = (p, better) => {
    side?.remove(); side = null; cells.forEach((c, i) => { const on = i === p - 1; c.tabIndex = on ? 0 : -1; on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); });
    if (!p) { box.scrollTop = 0; return; }
    const at = cells[p - 1].parentElement;
    if (better) { const b = el('button', { onclick: onBetter }, badge('best'), 'Better: ', brief(better)); b.setAttribute('aria-label', `Show the better move: ${say(better)}`); side = el('div', { className: 'better ' + better.color }, b); at.after(side); }
    keep();
  };
  // Keeps the row in view, with a little of what comes before and after, also when the list changes height.
  const keep = () => {
    const at = box.querySelector('[aria-current]')?.closest('.turn,.better'); if (!at || !box.clientHeight) return; if (at === side) return at.scrollIntoView({ block: 'nearest' });
    const top = at.offsetTop, end = top + at.offsetHeight + (side?.offsetHeight || 0), gap = Math.min(34, Math.max(0, (box.clientHeight - at.offsetHeight) / 2));
    if (top - gap < box.scrollTop) box.scrollTop = top - gap; else if (end + gap > box.scrollTop + box.clientHeight) box.scrollTop = Math.min(top, end + gap - box.clientHeight);
  };
  new ResizeObserver(keep).observe(box);
  box.better = on => { const [a, b] = [cells[view.p - 1], side?.firstChild]; if (!b) return; (on ? a : b).removeAttribute('aria-current'); (on ? b : a).setAttribute('aria-current', 'true'); };
  return box;
}
// The engine's score from your side: + is good for you.
function score(s) {
  const up = flip() ? -1 : 1; if (s.over) return s.over === 'mate' ? 'Checkmate' : 'Draw';
  if (s.mate !== undefined) return `${s.mate * up > 0 ? 'Mate' : 'Mated'} in ${Math.abs(s.mate)}`;
  const v = Math.round(s.cp * up / 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
}
// A bar of who is winning, your share on the left. The stripe is what this move gained or lost you.
// The score is written twice, dark for the light part and white for the rest, each cut where the bar changes.
function evaluation() {
  const was = el('i', { className: 'was' }), diff = el('i'), dark = el('b'), light = el('b', { className: 'light' }), box = el('div', { className: 'eval', role: 'img', title: 'Stockfish evaluation. + is good for you.' }, was, diff, dark, light);
  box.set = (a, b) => {
    const from = mine(a) * 100, to = mine(b) * 100, low = Math.min(from, to), up = to > from, cut = up ? to : low;
    was.style.width = low + '%'; diff.style.left = low + '%'; diff.style.width = Math.abs(from - to) + '%'; diff.className = 'diff ' + (up ? 'up' : 'down');
    dark.textContent = light.textContent = a === b || score(a) === score(b) ? score(b) : `${score(a)} → ${score(b)}`;
    dark.style.clipPath = `inset(0 ${100 - cut}% 0 0)`; light.style.clipPath = `inset(0 0 0 ${cut}%)`;
    box.setAttribute('aria-label', `Stockfish evaluation, plus is good for you: ${dark.textContent}`);
  };
  return box;
}
const pill = k => el('span', { className: 'pill', style: `background:${KINDS[k].color};color:${KINDS[k].ink}` }, icon(KINDS[k].mark), KINDS[k].name);
const heading = (k, over, text) => [el('div', { className: 'meta' }, over, pill(k)), el('h1', { textContent: text })];
// The arrow for a move. Castling also shows the rook's.
const path = (m, color = MOVED) => { const row = m.from[1], side = m.san.startsWith('O-O-O') ? ['a', 'd'] : m.san.startsWith('O-O') ? ['h', 'f'] : null; return [[m.from, m.to, color], ...(side ? [[side[0] + row, side[1] + row, color]] : [])]; };
// Show the game after move p (0 is the starting position).
function go(p) {
  if (size === 'peek') move('full'); // stepping through needs the board
  clearInterval(player); const n = R.game.moves.length; p = Math.max(0, Math.min(n, p));
  if (!view) {
    const big = el('div', { className: 'b' }), title = el('div', { className: 'head' }), level = evaluation(), detail = el('div', { className: 'detail' }), g = graph(p, go), moves = moveList(go, better);
    const b = { first: btn(icon('caret-line-left'), () => go(0), 'sq', 'Start of the game'), prev: btn(icon('caret-left'), () => go(view.p - 1), 'wide', 'Previous move'), next: btn(icon('caret-right'), () => go(view.p + 1), 'wide', 'Next move'), last: btn(icon('caret-line-right'), () => go(n), 'sq', 'End of the game') };
    view = { big, title, level, detail, moves, g, b, skip: btn('Next mistake', () => go((R.errors.find(i => i + 1 > view.p) ?? R.errors[0]) + 1), 'skip') }; view.skip.disabled = !R.errors.length;
    show(el('div', { className: 'two' }, big, el('div', { className: 'side panel' }, el('div', { className: 'card' }, el('div', { className: 'about' }, title, level, detail), moves), el('div', { className: 'steer' }, g, el('div', { className: 'row' }, b.first, b.prev, b.next, b.last, view.skip)))));
  } else if (view.p === p && !view.better) return;
  if (view.better) view.moves.better(false);
  $('back').hidden = false; view.p = p; view.better = null; view.g.set(p); view.b.first.disabled = view.b.prev.disabled = p === 0; view.b.next.disabled = view.b.last.disabled = p === n;
  if (!p) { view.big.replaceChildren(board(R.game.fens[0], { flip: flip(), label: 'Starting position' })); view.title.replaceChildren(el('h1', { textContent: 'Start' })); view.detail.replaceChildren(); view.level.set(R.positions[0][0], R.positions[0][0]); view.moves.set(0); return; }
  const i = p - 1, m = R.full[i], k = R.kinds[i], K = KINDS[k], x = explain(R.game, R.positions, i, R.me), f = flip(), bad = isBad(k), own = m.color === R.me;
  view.big.replaceChildren(board(m.after, { flip: f, marks: { [m.from]: K.square || K.color, [m.to]: K.square || K.color }, moved: path(m), rings: bad ? x.hot : [], badge: [m.to, k], label: `${say(m)}. ${K.name}` }));
  view.title.replaceChildren(...heading(k, el('span', { textContent: `Move ${m.before.split(' ')[5]}  |  ${own ? 'You' : 'Opponent'}${spent(i) ? `  |  ${spent(i)}` : ''}` }), say(m)));
  view.level.set(R.positions[i][0], R.positions[p][0]);
  const why = btn('Watch why', () => watch(i));
  if (!bad) view.detail.replaceChildren();
  else view.detail.replaceChildren(el('div', { className: 'cost', style: `border-color:${K.color}` }, el('b', { textContent: x.you }), why),
    x.best ? el('section', { className: 'could', ariaLabel: 'What could have been played' }, el('button', { className: 'more', onclick: expand, ariaExpanded: document.body.classList.contains('inline') }, el('span', { textContent: own ? 'What you could have played' : 'What they could have played' }), el('i', {}, icon('caret-down'))), el('h2', {}, own ? 'What you could have played' : 'What they could have played'),
      el('button', { className: 'mini', onclick: better, ariaLabel: `Show the better move: ${say(x.best)}` }, board(x.best.after, { flip: f, marks: { [x.best.to]: BEST }, arrows: [[x.best.from, x.best.to, BEST]], letters: false })),
      el('div', {}, el('b', { textContent: say(x.best) }), /^Checkmate$/.test(x.better) ? null : el('span', { textContent: x.better }), el('div', { className: 'row' }, btn('Show on board', better), own ? btn('Try it', () => attempt(i), 'go') : null))) : '');
  view.moves.set(p, bad ? x.best : null);
}
// The narrow panel has only a line about the better move, which opens in place.
const expand = e => { e.currentTarget.setAttribute('aria-expanded', document.body.classList.toggle('inline')); document.querySelector('.list-moves [aria-current]')?.scrollIntoView({ block: 'nearest' }); };
// Puts the better move on the big board. Any step goes back to the game.
function better() {
  const i = view.p - 1, x = explain(R.game, R.positions, i, R.me), m = x.best; if (!m) return; if (view.better) return go(view.p);
  view.better = m; view.moves.better(true); view.detail.firstChild.style.visibility = 'hidden'; view.level.set(R.positions[i][0], R.positions[i][0]);
  view.big.replaceChildren(board(m.after, { flip: flip(), marks: { [m.from]: BEST, [m.to]: BEST }, moved: path(m, BEST), badge: [m.to, 'best'], label: `Better: ${say(m)}` }));
  view.title.replaceChildren(...heading('best', el('span', { textContent: `Move ${m.before.split(' ')[5]}  |  Instead of ${say(R.full[i])}` }), say(m)));
}
addEventListener('keydown', e => {
  if (!view || $('app').hidden || e.target.closest?.('input,textarea') || !view.big.isConnected) return;
  const to = { ArrowLeft: view.p - 1, ArrowRight: view.p + 1, Home: 0, End: R.game.moves.length }[e.key]; if (to !== undefined) { e.preventDefault(); go(to); }
});
function watch(i) {
  clearInterval(player); $('back').hidden = false;
  const x = explain(R.game, R.positions, i, R.me), line = x.line, me = R.me, foe = me === 'w' ? 'b' : 'w', mineMove = R.game.moves[i].color === me, big = el('div', { className: 'b' }), now = el('div', { className: 'said' }); let at = 0;
  const pic = (m, letters) => board(m.after, { flip: flip(), letters, marks: { [m.from]: m.color === me ? BEST : LAST, [m.to]: m.color === me ? BEST : LAST }, arrows: [[m.from, m.to, m.color === me ? BEST : DARK]], label: say(m) });
  const frames = line.map((m, k) => { const b = el('button', { onclick: () => { clearInterval(player); set(k); } }, pic(m, false), el('em', { textContent: k + 1 })); b.setAttribute('aria-label', `Step ${k + 1}: ${say(m)}`); return b; });
  const set = k => { at = Math.max(0, Math.min(line.length - 1, k)); big.replaceChildren(pic(line[at], true)); now.textContent = `${line[at].color === me ? 'You' : 'Them'}: ${say(line[at])}`; now.style.color = line[at].color === me ? 'var(--won)' : 'var(--ink)'; frames.forEach((b, j) => j === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); };
  const run = () => { clearInterval(player); set(0); player = setInterval(() => { if (at >= line.length - 1) clearInterval(player); else set(at + 1); }, 1300); };
  const tally = (name, list, c) => el('div', { className: 'tally', role: 'img', 'aria-label': `${name}: ${list.map(p => WORD[p]).join(', ') || 'nothing'}` }, name, el('div', {}, list.length ? list.map(p => man(c + p)) : '–'));
  const step = d => () => { clearInterval(player); set(at + d); };
  show(el('div', { className: 'two' }, big, el('div', { className: 'side' }, el('h1', { textContent: x.you }), now, el('div', { className: 'frames' }, frames), el('div', { className: 'row' }, btn(icon('caret-left'), step(-1), 'sq', 'Step back'), btn('Replay', run, 'go'), btn(icon('caret-right'), step(1), 'sq', 'Step forward')), x.settled ? el('div', { className: 'row' }, tally('You take', mineMove ? x.took : x.lost, foe), tally('You lose', mineMove ? x.lost : x.took, me)) : null, btn('Done', () => moment(i)))));
  matchMedia('(prefers-reduced-motion: reduce)').matches ? set(0) : run();
}
// Only positions from the finished game can be tried, one move at a time.
function attempt(i) {
  clearInterval(player); $('back').hidden = false;
  const fen = R.game.fens[i], best = R.positions[i][0], box = el('div', { className: 'b' }), said = el('div', { className: 'said', textContent: 'Find a better move' }), again = btn('Again', () => attempt(i)); let from = null, done = false;
  const draw = (f, o = {}) => { const s = board(f, { flip: flip(), ...o }); s.style.cursor = done ? 'default' : 'pointer';
    s.onpointerdown = e => { if (done) return; const r = s.getBoundingClientRect(), edge = parseFloat(getComputedStyle(s).paddingLeft), part = v => Math.max(0, Math.min(7, Math.floor((v - edge) / (r.width - 2 * edge) * 8))); let x = part(e.clientX - r.left), y = part(e.clientY - r.top); if (flip()) { x = 7 - x; y = 7 - y; } const q = 'abcdefgh'[x] + (8 - y), c = new Chess(fen);
      if (from && from !== q) { let m; try { m = c.move({ from, to: q, promotion: 'q' }); } catch {} if (m) return judge(m); }
      from = new Chess(fen).get(q)?.color === R.me ? q : null; const marks = from ? { [from]: BEST } : {}; if (from) new Chess(fen).moves({ square: from, verbose: true }).forEach(v => marks[v.to] = 'var(--hint)'); draw(fen, { marks }); };
    box.replaceChildren(s); };
  async function judge(m) {
    done = true; from = null; draw(m.after, { marks: { [m.from]: LAST, [m.to]: LAST } }); said.textContent = '…';
    try {
      const c = new Chess(m.after), s = c.isCheckmate() ? { over: 'mate', mate: R.me === 'w' ? 1 : -1, pv: [] } : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : (await (await getEngine()).search(m.after, 15, 1, 1500))[0];
      const uci = m.from + m.to + (m.promotion || ''), lost = uci === best.pv[0] ? 0 : mine(best) - mine(s), ok = lost < .03, color = ok ? KINDS.best.color : KINDS.blunder.color, r = C.sanLine(m.after, s.pv, 1)[0];
      said.replaceChildren(icon(lost === 0 || ok ? 'check-fat' : 'x'), lost === 0 ? 'Best move!' : ok ? 'That works too' : lost < .1 ? 'Close, but not quite' : 'Not that one'); said.style.color = color;
      draw(m.after, { marks: { [m.from]: color, [m.to]: color }, arrows: !ok && r ? [[r.from, r.to, DARK]] : [] });
    } catch (e) { said.textContent = e.message; }
  }
  draw(fen); show(el('div', { className: 'two' }, box, el('div', { className: 'side' }, el('h1', { textContent: 'Your turn' }), said, again, btn('Done', () => moment(i), 'go'))));
}

// ---------- Choosing a game ----------
let turn = 0; // goes up whenever the screen moves on, so an older search cannot take it over
const wait = text => note(text, '', el('div', { className: 'bar' }));
const same = (a, b) => a?.toLowerCase() === b?.toLowerCase();
const savedName = async () => (await chrome.storage.local.get('user')).user;
const saveName = user => chrome.storage.local.set({ user });
function askName(problem) {
  turn++;
  const input = el('input', { autocomplete: 'off', spellcheck: false, id: 'user' }); input.setAttribute('aria-label', 'Your Chess.com username');
  const form = el('form', { className: 'row', onsubmit: async e => { e.preventDefault(); const u = input.value.trim(); if (!/^[\w-]{2,40}$/.test(u)) return askName('Check the spelling.'); wait('Checking'); try { if (!await G.playerExists(u)) return askName('No player with that name.'); } catch (x) { return askName(x.message); } await saveName(u); start(); } }, input, btn('Save', null, 'go'));
  note('Your Chess.com username', problem || 'Used only to ask Chess.com for your public games. It stays in this browser and goes nowhere else.', form); input.focus();
}
// One tap instead of typing. `then` gets the chosen name.
function askWhich(names, title, then) {
  turn++;
  note(title, 'Your name is kept in this browser and used only to ask Chess.com for your public games.', el('div', { className: 'row' }, names.map(n => btn(n, () => then(n), 'name'))));
}
const side = (g, user) => same(g.white?.username, user) ? 'w' : 'b';
// A finished game that you copied yourself, by pressing Ctrl+V (Cmd+V on a Mac).
async function pasted(pgn) {
  pgn = G.withResult(pgn); const t = C.readTags(pgn);
  if (!G.hasEnded(t) || !t.White || !t.Black) { turn++; return note('No finished game there', 'That game has not ended yet.', btn('Back', start, 'go')); }
  const names = [t.White, t.Black], user = await savedName();
  const open = async name => {
    const mineNow = ++turn; working('Opening your game');
    try { const daily = await G.runningGames(await savedName() || name); if (turn !== mineNow) return; if (daily.length) return paused(); } catch (e) { return turn === mineNow && note('That did not work', e.message, btn('Try again', () => pasted(pgn), 'go')); }
    const me = same(name, t.White) ? 'w' : 'b'; await keepGame(pgn, me).catch(() => {}); if (turn === mineNow) look(pgn, me);
  };
  if (!user) return askWhich(names, 'Which one is you?', async n => { await saveName(n); open(n); });
  const me = names.find(n => same(n, user)); me ? open(me) : askWhich(names, 'Whose side?', open);
}
// The end-of-game pop-up has appeared. The address may be the same as for the game before, so an old review makes way.
async function gameOver() {
  turn++; R = null; settings(false); blank(); move('peek');
  if (pageGame) start(); // waits until Chess.com lists the game, then opens it
}
// Imported games are kept here, because games against bots are never in the published data.
const keptGames = async () => Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith('game:')).sort((a, b) => b[1].at - a[1].at);
async function keepGame(pgn, me) {
  const game = C.loadGame(pgn), t = game.tags, key = 'game:' + C.gameId(game), old = await keptGames(), was = old.find(o => o[0] === key);
  const ended = /^(\d{4})\.(\d\d)\.(\d\d) (\d\d:\d\d:\d\d)/.exec(`${t.EndDate || t.UTCDate || ''} ${t.EndTime || t.UTCTime || ''}`), at = ended ? Date.parse(`${ended[1]}-${ended[2]}-${ended[3]}T${ended[4]}Z`) : NaN;
  if (old.length > 199) await chrome.storage.local.remove(old.slice(199).map(o => o[0]));
  await chrome.storage.local.set({ [key]: { pgn, me, white: t.White, black: t.Black, result: t.Result, fen: game.fens.at(-1), at: was?.[1].at || at || Date.now() } });
}
addEventListener('paste', e => { if (R || e.target.closest?.('input,textarea')) return; const text = e.clipboardData.getData('text'); if (text.trim()) { e.preventDefault(); pasted(text); } });
function paste() {
  const area = el('textarea', { rows: 5, spellcheck: false }); area.setAttribute('aria-label', 'Finished game as PGN');
  return el('details', {}, el('summary', { textContent: 'Paste a game instead' }), area, btn('Look', () => pasted(area.value), 'go'));
}
async function pick() {
  const user = await savedName(), mineNow = ++turn; if (!user) return askName(); R = null; refresh = pick; clearInterval(player); wait('Finding your games');
  try {
    if ((await G.runningGames(user)).length) return paused();
    const kept = (await keptGames()).map(([, g]) => g), listed = (await G.finishedGames(user)).filter(g => g.rules === 'chess').map(g => {
      const r = g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2'; return { pgn: g.pgn, me: side(g, user), white: g.white.username, black: g.black.username, result: r, fen: g.fen, at: g.end_time * 1000 };
    }); if (turn !== mineNow) return; $('back').hidden = true;
    const id = g => [g.white, g.black, g.fen.split(' ')[0]].join().toLowerCase(), known = new Set(listed.map(id));
    const games = [...listed.slice(0, 24), ...kept.filter(g => !known.has(id(g))).slice(0, 60)].sort((a, b) => b.at - a.at);
    const card = g => { const res = g.result === '1/2-1/2' ? ['Draw', ''] : (g.result === '1-0') === (g.me === 'w') ? ['Won', 'won'] : ['Lost', 'lost']; return el('button', { onclick: () => { turn++; look(g.pgn, g.me); } }, board(g.fen, { flip: g.me === 'b', letters: false }), el('div', {}, el('span', { className: res[1], textContent: res[0] }), el('small', { textContent: g.me === 'w' ? g.black : g.white }), el('small', { textContent: new Date(g.at).toLocaleDateString() }))); };
    show(el('div', { style: 'display:grid;gap:14px' }, el('h1', { textContent: 'Pick a finished game' }), games.length ? el('div', { className: 'list' }, games.map(card)) : el('div', { textContent: 'No finished games found.' }), paste(), btn(`Not ${user}?`, () => askName())));
  } catch (e) { if (turn === mineNow) note('That did not work', e.message, btn('Try again', () => pick(), 'go')); }
}
const paused = () => (refresh = start, note('Paused', 'You have a Daily game running. This stays off until it ends.', btn('Check again', start, 'go')));
// Game tabs are titled "Chess: one vs two - Chess.com". Like the address, the title comes from the browser, not from the page.
async function inTitle() { const t = alone ? null : await chrome.tabs.getCurrent(); return /([\w-]{2,40})(?: \(\d+\))? vs\.? ([\w-]{2,40})/.exec(t?.title || '')?.slice(1) || []; }
async function start() {
  if (kind === 'play' && !alone) return blank(); // the address does not say which game, so it waits for Analyse
  const user = await savedName(), players = await inTitle(); refresh = start;
  if (!user) return players.length ? askWhich(players, 'Which one is you?', async n => { await saveName(n); start(); }) : askName();
  if (!pageGame) return pick();
  if (players.length && !players.some(n => same(n, user))) return askWhich(players, 'Whose side?', n => find(n, user));
  find(user, user);
}
// Seconds between checks while the game reaches the published data: about twenty minutes in all.
const CHECKS = [5, 5, 10, 10, 10, 20, 20, 30, 30, 60, 60, 60, 90, 90, 90, 120, 120, 120, 120];
// Opens the game in this tab from the point of view of `name`, waiting for it if it has only just ended.
async function find(name, user) {
  const mineNow = ++turn, here = g => G.isGame(g, kind, pageGame), again = () => find(name, user); refresh = again; wait('Finding this game');
  try {
    if ((await G.runningGames(user)).length) return paused();
    for (let n = 0; ; n++) {
      const g = (await (n ? G.latestGames(name, here) : G.finishedGames(name, here))).find(here); if (turn !== mineNow) return;
      if (g) { turn++; return g.rules === 'chess' ? look(g.pgn, side(g, name)) : note('Standard chess only', 'Variants do not work yet.', btn('Other games', () => pick(), 'go')); }
      const others = btn('Other games', () => pick());
      if (n === CHECKS.length) return note('Still not there', 'Chess.com has not listed this game yet.', btn('Check again', again, 'go'), others, paste());
      if (!n) note('Waiting for this game', 'It opens by itself once Chess.com lists it, which can take several minutes.', el('div', { className: 'bar wait' }, el('i')), others, paste());
      await new Promise(ok => setTimeout(ok, CHECKS[n] * 1000)); if (turn !== mineNow) return;
    }
  } catch (e) { if (turn === mineNow) note('That did not work', e.message, btn('Try again', again, 'go')); }
}
fetch('pieces.svg').then(r => r.text()).then(t => { $('sprite').append(document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true)); document.querySelectorAll('.logo').forEach(l => l.replaceWith(man('wn', 'logo'))); if (alone || now) start(); if (!alone) move('where'); });
