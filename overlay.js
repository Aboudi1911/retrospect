import { Chess } from './lib/chess.js';
import * as C from './lib/core.js';
import * as G from './lib/games.js';
import { explain } from './lib/captions.js';
import { KINDS, kindOf, isBad, label as sign } from './lib/kinds.js';
import { say } from './lib/words.js';
import { icon } from './lib/icons.js';
import { crisp, repaint, snap } from './lib/paint.js';
import { THEMES } from './lib/themes.js';
import { clockText } from './lib/times.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in n && k !== 'style' ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null)); return n; };
const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
const show = (...kids) => { $('app').replaceChildren(...kids); $('app').scrollTop = 0; };
const btn = (text, onclick, cls = '', label) => { const b = el('button', { onclick, className: cls }, text); if (label) b.setAttribute('aria-label', label); return b; };
const DARK = 'var(--reply)', BEST = 'var(--better-move)', LAST = 'var(--last)', WORD = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const [, kind, pageGame, now] = /^#(live|daily|play)?-(\d*)(-now)?$/.exec(location.hash) || [];
document.querySelectorAll('[data-icon]').forEach(e => e.prepend(icon(e.dataset.icon)));
let R = null, player = null, busy = false, refresh = () => start(); // `refresh` is what the Refresh button does on this screen
// The toolbar icon has hidden the panel. Pulling it out again starts from here.
const hidden = () => { turn++; if (!R) { progress(); show(); refresh = start; } placed('small'); }; // emptying the screen also stops an analysis
$('back').onclick = () => flow(size, overview, true);
let can = false; // whether you have allowed taking games from the page
const allowed = chrome.storage.local.get('pageImport').then(s => { can = s.pageImport === true; });
$('refresh').onclick = () => refresh(); $('import').onclick = () => importCurrent();
// ---------- The drawer: a tab on the right edge that pulls the panel out ----------
const alone = window.top === window; document.body.classList.add(alone ? 'alone' : 'peek'); $('small').hidden = alone;
let size = alone ? 'full' : 'small'; // or 'peek': only the numbers, beside the page; or 'mid': one column with the board
let left = null; // the move you were on when the panel went back to the numbers
$('sizes').hidden = alone; $('grow').onclick = () => flow('bigger'); $('shrink').onclick = () => flow('smaller');
const ends = plan => { if (plan) { $('grow').disabled = !plan.more; $('shrink').disabled = !plan.less; } };
function placed(now) {
  if (!['max', 'full', 'mid', 'peek', 'small'].includes(now)) return; const was = size; size = now;
  if (size !== 'small') unfoldTab(false); if (size === 'small') clearInterval(player); else document.body.classList.toggle('peek', size === 'peek');
  $('panel').inert = size === 'small'; $('turn').replaceChildren(icon(size === 'small' ? 'caret-left' : 'caret-right')); $('open').title = size === 'small' ? 'Pull out' : 'Push back in'; $('open').setAttribute('aria-expanded', size !== 'small');
  if (size === 'small') settings(false);
  else {
    if (!alone && !flowing) chrome.runtime.sendMessage('plan:now').then(ends, () => {});
    // The small panel has no room for a board, so it shows the numbers. Making it bigger goes back to the move.
    if (size === 'peek' && R && !$('app').querySelector('.sum')) { const p = view?.p ?? null; overview(); left = p; }
    else if (size !== 'peek' && was === 'peek' && left !== null && R) go(left);
  }
  if (size !== 'small' && was === 'small') { $('dot').hidden = !$('tab').classList.contains('ready'); if (!R && !busy) refresh(); }
}
let fit = () => {}, tell = () => {}, quiet = 0; // makes the small panel as tall as what is in it
// The small panel eases to its new height when its contents change.
const HOME = 660; // the small panel is at least this tall: what the results need, so waiting and results are the same size
let tall = HOME, easing = null; const need = () => { const e = $($('app').hidden ? 'settings' : 'app').firstElementChild; return e ? Math.max(HOME, Math.ceil(document.querySelector('header').offsetHeight + e.getBoundingClientRect().height + parseFloat(getComputedStyle(e).marginTop) + 39)) : HOME; };
function stretch() {
  if (size !== 'peek' || flowing || calm.matches) return; const s = $('shell'), was = easing ? s.offsetHeight : tall; easing?.cancel(); easing = null; const now = need(); tall = now; if (Math.abs(was - now) < 4) return;
  if (now < was) { quiet = Date.now() + 420; setTimeout(fit, 440); } else { quiet = 0; fit(); } // the frame is always the larger of the two
  const mine = easing = s.animate([{ height: was + 'px' }, { height: now + 'px' }], { duration: 420, easing: EASE }); mine.onfinish = () => { if (easing === mine) easing = null; };
}
new ResizeObserver(() => { if (!easing && size === 'peek' && !flowing) tall = $('shell').offsetHeight; }).observe($('shell'));
// The panel is this large, tab included. It stands on the right side of a frame that is always as large as the panel can get.
let box = [492, 660]; const dims = (w, h) => { box = [w, h]; const s = document.documentElement.style; s.setProperty('--w', w + 'px'); s.setProperty('--h', h + 'px'); requestAnimationFrame(snap); };
// Comes out of the edge as the small panel, whatever size it had before.
const peep = async () => { const p = await chrome.runtime.sendMessage('plan:peek').catch(() => null); if (p) dims(p.w, p.h); return move('peek'); };
const move = size => chrome.runtime.sendMessage(size).then(placed);
if (!alone) {
  let home; new ResizeObserver(() => fit()).observe($('settings')); chrome.tabs.getCurrent().then(t => { home = t.id; chrome.storage.local.get('tab').then(s => wearTab(s.tab)); });
  chrome.runtime.onMessage.addListener((msg, sender) => { if ((msg?.tabId ?? sender.tab?.id) !== home) return;
    if (msg.away) unfoldTab(false); else if (msg.box) { if (!flowing && !moving) dims(...msg.box); } else if (msg.flow) flow(msg.flow); else if (msg.size === 'none') hidden(); else if (msg.size) placed(msg.size); else if (msg.over) gameOver(); else if (msg.begin && !R && !busy && !importing) start(); else if (msg.news && !R && size === 'small') $('dot').hidden = false;
  });
  // The small panel is fitted to its contents, on every screen.
  fit = () => { if (Date.now() < quiet) return; const inside = $($('app').hidden ? 'settings' : 'app').firstElementChild; if (inside && document.body.classList.contains('peek')) chrome.tabs.sendMessage(home, { fit: Math.ceil(document.querySelector('header').offsetHeight + inside.getBoundingClientRect().height + parseFloat(getComputedStyle(inside).marginTop) + 39) }).catch(() => {}); };
  const sized = new ResizeObserver(fit); new MutationObserver(() => { sized.disconnect(); if ($('app').firstElementChild) sized.observe($('app').firstElementChild); stretch(); }).observe($('app'), { childList: true });
  // Dragging is worked out in the page, using screen positions because the frame moves under the pointer.
  const tab = $('open'); tell = msg => chrome.tabs.sendMessage(home, msg).catch(() => {}); let dragged = false;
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
// ---------- Movement ----------
// Changes the screen, the size of the panel or both in one movement: what stays glides to its new place, what is new fades in.
// The page shows enough of the frame for both sizes first, and the panel then grows or shrinks inside it.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let flowing = false, moving = null, flows = Promise.resolve();
let backwards = false; // going back moves the other way
function flow(to, change = () => {}, back = false) { moving?.skipTransition(); return flows = flows.then(() => { backwards = back; return step(to, change); }).catch(e => { console.error(e); }); }
async function step(to, change) {
  let plan = null; if (!alone && to !== size) { plan = await chrome.runtime.sendMessage('plan:' + to).catch(() => null); if (!plan && /er$/.test(to)) return; }
  const target = plan && (plan.size !== size || Math.abs(plan.w - box[0]) + Math.abs(plan.h - box[1]) > 2) ? plan : null, run = async () => { flowing = true; try { if (target) placed(target.size); await change(); } finally { flowing = false; } ends(plan); };
  if (!document.startViewTransition || calm.matches || size === 'small' || document.hidden) { if (target) await chrome.runtime.sendMessage('still:' + target.size); return run(); }
  if (target) await tell({ hold: [Math.max(box[0], target.w), Math.max(box[1], target.h)] });
  document.documentElement.classList.add('flow'); document.documentElement.classList.toggle('back', backwards); document.documentElement.classList.toggle('sizing', !!target); document.documentElement.classList.toggle('same', !!target && size !== 'peek' && target.size !== 'peek'); document.documentElement.classList.toggle('morph', !!$('app').querySelector('.two>.b .board')?.checkVisibility()); // a board that was not there before comes in with the rest of the page
  moving = document.startViewTransition(() => { if (target) dims(target.w, target.h); return run(); });
  // The browser moves parts that keep their size on another clock than parts that change it, and the tab would come loose from the
  // panel. A hair's difference in width puts them all on the same one.
  moving.ready.then(() => document.getAnimations().forEach(a => {
    if (!a.effect?.pseudoElement?.startsWith('::view-transition-group')) return; const k = a.effect.getKeyframes();
    if (k[0]?.width && k[0].width === k.at(-1).width) { k[0].width = `${parseFloat(k[0].width) + .05}px`; a.effect.setKeyframes(k); }
  })).catch(() => {}); // cut short by the next press
  await moving.finished.catch(() => {}); moving = null; document.documentElement.classList.remove('flow', 'morph', 'back', 'sizing', 'same');
  if (!target) return;
  fit(); await chrome.runtime.sendMessage('still:' + target.size);
}

// The tab always reads Retrospect. A bar along its edge shows progress, and a dot means there is something new to see.
// The knight on the tab: a ring fills round it while a game is analysed, and it gets a tick when the review is ready.
const progress = part => { const on = part !== undefined; $('ring').classList.toggle('busy', on); $('ring').style.setProperty('--p', Math.max(.05, part ?? 0)); if (on) ready(false); };
const ready = on => { $('tab').classList.toggle('ready', on); $('dot').hidden = !on; };
addEventListener('pointerdown', () => { if (size !== 'small') ready(false); }, true); addEventListener('keydown', () => { if (size !== 'small') ready(false); }, true); // seen
// The tab comes in five shapes, chosen in Settings. The page shows only as much of the frame as the shape needs; background.js has the same sizes.
const SHAPES = { a: ['Classic', 52, 236], b: ['Knight only', 52, 52], c: ['Knight, name on hover', 52, 52], d: ['Slim', 34, 176], f: ['Light', 50, 210] };
let shape = 'c', tucking = 0;
const fitTab = out => { if (!alone) tell({ tab: out ? [160, 52] : SHAPES[shape].slice(1), out: !!out }); };
// Shape C: pointing at the knight slides the name out beside it.
const unfoldTab = out => {
  const tab = $('tab'), was = tab.classList.contains('out'); out &&= shape === 'c' && size === 'small';
  if (out) { clearTimeout(tucking); fitTab(true); tab.classList.add('out'); } else if (was) { clearTimeout(tucking); tab.classList.remove('out'); tucking = setTimeout(fitTab, 260); }
};
const wearTab = id => { shape = SHAPES[id] ? id : 'c'; document.documentElement.dataset.tab = shape; $('tab').classList.remove('out'); fitTab(); repaint(); snap(); };
$('open').addEventListener('pointerenter', () => unfoldTab(true));
// The name can be tucked in again without the pointer being seen to leave, so any movement over the knight counts too.
$('open').addEventListener('pointermove', e => { if (!e.buttons && !$('tab').classList.contains('out')) unfoldTab(true); }); $('open').addEventListener('pointerleave', () => unfoldTab(false));
// The knight in the header opens Retrospect as a page of its own, with the game you are looking at.
$('site').onclick = async () => { if (alone) return; if (R) await chrome.storage.local.set({ handoff: { pgn: R.pgn, me: R.me } }); chrome.tabs.create({ url: chrome.runtime.getURL('overlay.html') + (R ? '#open' : '') }); };
// Whether the panel slides out by itself when a game ends or a review is ready. On unless switched off.
const opensItself = async () => (await chrome.storage.local.get('autoOpen')).autoOpen !== false;
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('settings').hidden) settings(false); else if (!alone) move('small'); });

// Where the two buttons at the end of Settings go.
const LINKS = [['bug', 'Report a bug or suggest something', 'https://github.com/Aboudi1911/retrospect/issues/new'], ['github', 'Made by Aboudi on GitHub', 'https://github.com/Aboudi1911']];
// ---------- Settings: a page over the current one, which stays as it is behind it ----------
const wear = id => { document.documentElement.dataset.theme = THEMES.some(t => t.id === id) ? id : THEMES[0].id; repaint(); };
chrome.storage.local.get('theme').then(s => wear(s.theme));
chrome.storage.onChanged.addListener(c => { if (c.theme) wear(c.theme.newValue); if (c.tab) wearTab(c.tab.newValue); if (c.pageImport) { can = c.pageImport.newValue === true; if (!R && !busy && !importing) refresh(); } if (c.autoAnalyse) document.querySelectorAll('.after input').forEach(b => { b.checked = !!c.autoAnalyse.newValue; }); });
async function settings(open) {
  const user = open && await savedName(); document.body.classList.toggle('settings', open); $('app').hidden = open; $('settings').hidden = !open; if (!open) { $('settings').replaceChildren(); stretch(); return fit(); }
  const part = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), ...kids);
  const themes = el('div', { className: 'themes', role: 'radiogroup' }, THEMES.map(t => {
    const b = el('button', { role: 'radio', onclick: () => { chrome.storage.local.set({ theme: t.id }); wear(t.id); mark(); } }, el('i', {}, [1, 2, 3, 4].map(() => el('u'))), el('span')); b.dataset.theme = t.id; return b;
  })), mark = () => [...themes.children].forEach((b, i) => { const on = b.dataset.theme === document.documentElement.dataset.theme; b.setAttribute('aria-checked', on); b.lastChild.replaceChildren(...(on ? [icon('check-fat')] : []), THEMES[i].name); });
  themes.setAttribute('aria-label', 'Theme'); mark();
  $('settings').replaceChildren(el('div', { className: 'set' }, el('h1', { textContent: 'Settings' }), part('Theme', themes), alone ? null : part('Side tab', tabChoice()), alone ? null : part('After a game', openSwitch()), importChoice(part),
    el('section', { className: 'who' }, el('span', {}, el('small', { textContent: 'Your Chess.com username' }), user || 'Not set yet'), btn(user ? 'Change' : 'Set', () => { settings(false); R = null; view = null; askName(); })),
    el('div', { className: 'links' }, LINKS.map(([i, text, href]) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, icon(i), text))),
    el('div', { className: 'by' }, `Version ${chrome.runtime.getManifest().version}. `, document.querySelector('footer span').dataset.full)));
  stretch(); fit(); $('done').focus({ preventScroll: true });
}
const turnTo = open => size === 'peek' ? settings(open).then(() => appear($(open ? 'settings' : 'app'))) : flow(size, () => settings(open), !open);
$('cog').onclick = () => turnTo(true); $('done').onclick = async () => { await turnTo(false); $('cog').focus(); };

// ---------- Drawing ----------
// An arrow between two squares. A knight's goes along the long side of its L first, then turns. `from` and `to` are how far
// from the middle of each square it starts and ends: clear of a piece standing there.
function arrow(start, end, color, { from = 0, to = 0, half = 4.2, head = 15, wide = 10.5 } = {}) {
  const [a, b] = [start, end].map(p => p.map(v => v + 20)), [dx, dy] = [b[0] - a[0], b[1] - a[1]].map(v => Math.abs(v)), knight = Math.min(dx, dy) === 40 && Math.max(dx, dy) === 80;
  const turn = knight ? (dx > dy ? [b[0], a[1]] : [a[0], b[1]]) : a, next = knight ? turn : b, D = Math.hypot(next[0] - a[0], next[1] - a[1]), tail = [0, 1].map(i => a[i] + (next[i] - a[i]) / D * from);
  const n = Math.hypot(b[0] - turn[0], b[1] - turn[1]), u = (b[0] - turn[0]) / n, v = (b[1] - turn[1]) / n, at = (back, side) => `${b[0] - u * back - v * side} ${b[1] - v * back + u * side}`;
  return svg('g', { class: 'arrow', opacity: .82, 'pointer-events': 'none' },
    svg('path', { fill: 'none', stroke: color, 'stroke-width': half * 2, 'stroke-linejoin': 'round', d: `M${tail.join(' ')}${knight ? `L${turn.join(' ')}` : ''}L${at(to + head - 1, 0)}` }),
    svg('path', { fill: color, stroke: color, 'stroke-width': 3, 'stroke-linejoin': 'round', d: `M${at(to + 1.5, 0)}L${at(to + head, wide)}L${at(to + head, -wide)}Z` }));
}
// The pieces in a position. Read straight from the text, because a board in the middle of a slide can be short of a king.
const men = fen => fen.split(' ')[0].split('/').flatMap((row, y) => { let x = 0; return [...row].flatMap(ch => { if (+ch) { x += +ch; return []; } const type = ch.toLowerCase(); return [{ square: 'abcdefgh'[x++] + (8 - y), type, color: ch === type ? 'b' : 'w' }]; }); });
function board(fen, { flip = false, marks = {}, arrows = [], badge, turned, letters = true, label = 'Chess board' } = {}) {
  const s = svg('svg', { viewBox: '0 0 320 320', class: 'board', role: 'img', 'aria-label': label }), xy = q => { const f = q.charCodeAt(0) - 97, r = 8 - q[1]; return flip ? [(7 - f) * 40, (7 - r) * 40] : [f * 40, r * 40]; };
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) s.append(svg('rect', { x: f * 40, y: r * 40, width: 40, height: 40, fill: (r + f) % 2 ? 'var(--board-dark)' : 'var(--board-light)' }));
  if (letters) for (let i = 0; i < 8; i++) { const t = (x, y, w, dark) => { const n = svg('text', { x, y, 'font-size': 9, 'font-weight': 700, fill: dark ? 'var(--on-dark)' : 'var(--on-light)' }); n.textContent = w; s.append(n); }; t(i * 40 + 32, 317, 'abcdefgh'[flip ? 7 - i : i], i % 2 === 0); t(2, i * 40 + 10, flip ? i + 1 : 8 - i, i % 2 === 1); }
  for (const q in marks) { const [x, y] = xy(q); s.append(svg('rect', { x, y, width: 40, height: 40, fill: marks[q], opacity: /hint/.test(marks[q]) ? .7 : .36 })); }
  for (const p of men(fen)) { const [x, y] = xy(p.square); s.append(svg('use', { href: '#' + p.color + p.type, x, y })); }
  for (const [a, b, color] of arrows) s.append(arrow(xy(a), xy(b), color, letters ? { from: 12, to: 3 } : { from: 8, half: 5 }));
  if (badge) { const [x, y] = xy(badge[0]), [ox, oy] = turned ? xy(turned) : [x, y], z = 17.6, left = ox > x && (oy <= y || ox - x === 40 && oy - y === 80); // not on top of an arrow's head
    s.append(sign(badge[1], { x: left ? Math.max(x - 6.4, .8) : Math.min(x + 28.8, 319.2 - z), y: Math.max(y - 6.4, .8), width: z, height: z }, true)); }
  return crisp(s);
}
// A piece on its own.
const man = (id, cls = '') => crisp(svg('svg', { viewBox: '0 0 40 40', class: cls, 'aria-hidden': 'true' }, svg('use', { href: '#' + id })));
const EASE = 'cubic-bezier(.22,1,.36,1)';
function ring(n, name, color, under, fresh) { const L = 2 * Math.PI * 50, t = svg('text', { x: 60, y: 71, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: 'var(--ink)' }); t.textContent = n === undefined ? '??' : n === null ? '–' : Math.round(n);
  const arc = svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: color, 'stroke-width': 13, 'stroke-dasharray': `${L * (n ?? 0) / 100} ${L}`, transform: 'rotate(-90 60 60)' });
  const pic = crisp(svg('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': n == null ? `${name}: accuracy not known` : `${name}: accuracy ${Math.round(n)} out of 100` }, svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: 'var(--ring)', 'stroke-width': 13 }), arc, t));
  if (fresh && n != null && !calm.matches) { // the ring fills while the number counts up
    const from = performance.now() + 250, tick = now => { const k = Math.max(0, Math.min(1, (now - from) / 900)), v = n * (1 - (1 - k) ** 4); arc.setAttribute('stroke-dasharray', `${L * v / 100} ${L}`); t.textContent = Math.round(v); pic.paint(); if (k < 1 && !document.hidden) requestAnimationFrame(tick); else if (k < 1) { arc.setAttribute('stroke-dasharray', `${L * n / 100} ${L}`); t.textContent = Math.round(n); } };
    requestAnimationFrame(tick);
  }
  return el('div', {}, pic, name, under ? el('small', { textContent: under }) : null); }
// The graph is also a slider: press or drag anywhere on it to move through the game. Icons mark brilliant moves, mistakes and blunders; dots mark best moves and inaccuracies.
function graph(at, onMove) {
  const n = R.positions.length - 1, box = el('div', { className: 'graph', role: 'slider', tabIndex: 0, 'aria-label': 'Move', 'aria-valuemin': 0, 'aria-valuemax': n }); let W = 0, H = 0, bar, now = at;
  const IN = 8, X = i => IN + i / n * (W - 2 * IN), Y = i => IN + (1 - mine(R.positions[i][0])) * (H - 2 * IN);
  // Drawn again whenever its size changes, so the dots stay round in a panel of any shape.
  const paint = () => {
    const all = R.positions.map((_, i) => `${X(i)} ${Y(i)}`).join('L'), s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' }, svg('path', { fill: 'var(--graph-you)', d: `M0 ${H}L0 ${Y(0)}L${all}L${W} ${Y(n)}L${W} ${H}Z` }), svg('path', { fill: 'none', stroke: 'var(--graph-edge)', 'stroke-width': 1.75, 'stroke-linejoin': 'round', d: `M${all}` }), svg('rect', { y: H / 2 - .5, width: W, height: 1, fill: 'var(--graph-line)', opacity: .7 }));
    bar = svg('g', {}, svg('rect', { x: -1, y: 0, width: 2, height: H, fill: 'var(--slider)' }), svg('rect', { x: -3, y: H / 2 - 7, width: 6, height: 14, rx: 3, fill: 'var(--slider)' }));
    const dots = (which, r, color) => R.kinds.forEach((k, i) => { if (which(k)) s.append(svg('circle', { cx: X(i + 1), cy: Y(i + 1), r, fill: color ?? KINDS[k].color, ...(color ? {} : { stroke: 'var(--graph-foe)', 'stroke-width': .7 }) })); });
    dots(k => k === 'best' || k === 'great' || k === 'only', 2.3, 'var(--graph-best)'); s.append(bar); dots(k => k === 'inaccuracy', 3); // best moves are many, so they are smaller and sit underneath
    // An icon that would cover another one becomes a dot in the same colour. The worst moves come first, and yours before theirs.
    const size = H < 50 ? 11 : 13, placed = [], own = i => R.game.moves[i].color === R.me, rank = i => ['blunder', 'mistake', 'brilliant'].indexOf(R.kinds[i]) * 2 + !own(i);
    for (const i of R.kinds.map((_, i) => i).filter(i => rank(i) >= 0).sort((a, b) => rank(a) - rank(b))) {
      const x = X(i + 1), y = Math.max(size / 2 + 1, Math.min(H - size / 2 - 1, Y(i + 1))), k = R.kinds[i]; if (placed.some(([a, b]) => Math.abs(a - x) < size - 1 && Math.abs(b - y) < size - 1)) { s.insertBefore(svg('circle', { cx: x, cy: y, r: 3.2, fill: KINDS[k].color, stroke: 'var(--graph-foe)', 'stroke-width': .7 }), placed[0][2]); continue; }
      const e = sign(k, { x: x - size / 2, y: y - size / 2, width: size, height: size }, true); placed.push([x, y, e]); s.append(e);
    }
    box.replaceChildren(s); box.set(now);
  };
  box.set = p => { now = p; if (bar) { bar.style.display = p == null ? 'none' : ''; bar.setAttribute('transform', `translate(${X(p ?? 0)} 0)`); } box.setAttribute('aria-valuenow', p ?? 0); box.setAttribute('aria-valuetext', p ? say(R.full[p - 1]) : 'Start'); }; box.set(at);
  new ResizeObserver(([e]) => { const { width, height } = e.contentRect; if (width && height && (width !== W || height !== H)) { W = width; H = height; paint(); } }).observe(box);
  const to = (e, still) => { const b = box.getBoundingClientRect(); onMove(Math.max(0, Math.min(n, Math.round((e.clientX - b.left - IN) / (b.width - 2 * IN) * n))), still); };
  box.onpointerdown = e => { e.preventDefault(); box.focus(); try { box.setPointerCapture(e.pointerId); } catch {} box.drag = true; to(e); };
  box.onpointermove = e => { if (box.drag) to(e, true); }; box.onpointerup = box.onpointercancel = () => { box.drag = false; };
  return box;
}
const mine = s => R.me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s), flip = () => R.me === 'b';
const note = (title, text, ...more) => { progress(); $('back').hidden = true; $('refresh').hidden = busy; $('import').hidden = busy || alone || !can; show(el('div', { className: 'mid' }, el('h1', { textContent: title }), text ? el('div', { textContent: text }) : null, ...more)); };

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
    const key = 'look:' + C.gameId(game); let positions = (await chrome.storage.local.get(key))[key]?.positions; const fresh = !positions;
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
    R = { pgn, game, positions, me, grades, kinds, full: game.moves.map((m, i) => new Chess(game.fens[i]).move(m.san)), precision: C.accuracy(game, positions), errors: kinds.map((_, i) => i).filter(i => isBad(kinds[i]) && game.moves[i].color === me) };
    busy = false; overview(); if (fresh || size === 'small') ready(true); if (size === 'small') { if (await opensItself()) peep(); }
  } catch (e) { busy = false; note('That did not work', /game|engine|moves/i.test(e.message) ? e.message : 'This game could not be read.', btn('Back', start, 'go')); }
}

// ---------- Screens ----------
// A board with both players beside it, and what each has taken by move p with who is ahead. `level` is the evaluation bar.
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function strip(c, p) {
  const mineToo = c === R.me, foe = c === 'w' ? 'b' : 'w', name = mineToo ? 'You' : R.game.tags[c === 'w' ? 'White' : 'Black'] || 'Opponent'; if (p == null) return el('div', { className: 'strip' }, el('b', { textContent: name }));
  const took = R.game.moves.slice(0, p).filter(m => m.color === c && m.captured).map(m => m.captured).sort((a, b) => VALUE[a] - VALUE[b] || (a < b ? 1 : -1)), men = new Chess(R.game.fens[p]).board().flat().filter(Boolean), lead = men.reduce((n, m) => n + (m.color === c ? 1 : -1) * VALUE[m.type], 0);
  return el('div', { className: 'strip' }, el('b', { textContent: name }), took.length ? el('span', { role: 'img', 'aria-label': `Took ${took.map(t => WORD[t]).join(', ')}` }, took.map((t, i) => man(foe + t, t === took[i - 1] ? 'same' : ''))) : null, lead > 0 ? el('i', { textContent: `+${lead}`, title: 'Ahead by this much, counting a pawn as 1' }) : null);
}
function stage(level) { const col = el('div', { className: 'col' }), box = el('div', { className: 'b' }, level, col); let halt = () => {};
  box.set = (pic, p, glide) => { const wait = !flowing ? 0 : document.documentElement.classList.contains('sizing') ? 800 : 350; // after the screen has settled
    halt(); halt = () => {}; const put = (...pics) => col.replaceChildren(strip(R.me === 'w' ? 'b' : 'w', p), ...pics, strip(R.me, p));
    if (!glide || matchMedia('(prefers-reduced-motion: reduce)').matches) return put(pic);
    const field = el('div', { className: 'field' }, board(glide.fen, { flip: flip(), marks: glide.marks, label: pic.getAttribute('aria-label') }), el('div', { className: 'over' }, glide.men.map(([from, to, id]) => {
      const at = q => { const x = q.charCodeAt(0) - 97, y = 8 - q[1]; return (flip() ? [7 - x, 7 - y] : [x, y]).map(v => v * 100 + '%').join(','); }, n = man(id);
      n.animate([{ transform: `translate(${at(from)})` }, { transform: `translate(${at(to)})` }], { duration: SLIDE, delay: wait, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }); return n;
    })));
    put(field); const timer = setTimeout(() => field.isConnected && field.replaceWith(pic), SLIDE + wait + 30); halt = () => clearTimeout(timer);
  };
  return box;
}
const SLIDE = 600; // milliseconds for a piece to reach its square
// What the board needs to slide move m, or to take it back: the position without the pieces on the move, and where they go.
// A piece that is taken stays until the other one arrives.
function gliding(m, marks, back) {
  const c = new Chess(m.before), men = path(m).map(([a, b]) => { const p = c.get(a); return back ? [b, a, p.color + p.type] : [a, b, p.color + p.type]; });
  const rows = m.before.split(' '), taken = new Set(path(m).map(s => s[0])), grid = c.board().map((row, y) => { let out = '', gap = 0; row.forEach((p, x) => { if (p && !taken.has('abcdefgh'[x] + (8 - y))) { out += (gap || '') + (p.color === 'w' ? p.type.toUpperCase() : p.type); gap = 0; } else gap++; }); return out + (gap || ''); });
  return { fen: [grid.join('/'), ...rows.slice(1)].join(' '), men, marks };
}
let view = null; // the move-by-move screen, kept while you step or drag so nothing jumps
const what = () => el('div', { className: 'what' }, el('b', { textContent: 'Accuracy' }), ' out of 100, by Lichess\'s formula');
const line = (k, you, them, top) => el('div', { className: 'kind', role: 'img', 'aria-label': you === '??' ? `${KINDS[k].name}: not known yet` : `${KINDS[k].name}: you ${you}, opponent ${them}` }, el('b', { textContent: you }), el('span', { className: 'l' }, el('u', { style: `width:${you / top * 100 || 0}%;background:${KINDS[k].color}` })), sign(k), el('small', { textContent: KINDS[k].name }), el('span', {}, el('u', { style: `width:${them / top * 100 || 0}%;background:${KINDS[k].color}` })), el('b', { textContent: them }));
// Seven labels at a glance. The arrow under them brings out the other three.
const MAIN = ['brilliant', 'great', 'best', 'good', 'inaccuracy', 'mistake', 'blunder']; let every = false;
function numbers(row) {
  const list = el('div', { className: 'kinds' }, Object.keys(KINDS).map(k => { const n = row(k); if (!MAIN.includes(k)) n.classList.add('extra'); return n; })), extra = [...list.querySelectorAll('.extra')];
  const more = btn(icon('caret-down'), () => {
    every = !every; quiet = 0; // the frame of the small panel gets its room before the list opens, and closes in after the list has closed
    if (every && size === 'peek') { tell({ fit: Math.ceil($('shell').offsetHeight + extra.length * 27 + 8) }); quiet = Date.now() + 700; setTimeout(fit, 750); }
    box.parentNode.parentNode.classList.add('sliding'); setTimeout(() => box.parentNode?.parentNode.classList.remove('sliding'), 700); draw();
  }, 'more'), box = el('div', { className: 'numbers' }, list, more);
  const draw = () => { const text = every ? 'Show fewer labels' : 'Show all labels'; box.classList.toggle('open', every); more.title = text; more.setAttribute('aria-label', text); more.setAttribute('aria-expanded', every); extra.forEach(n => n.setAttribute('aria-hidden', !every)); };
  draw(); return box;
}
// The same numbers before anything is known. `foot` is a progress bar once it is working.
function blank(foe, foot) {
  clearInterval(player); view = null; $('back').hidden = $('refresh').hidden = $('import').hidden = true; if (!foot) { progress(); refresh = () => blank(); }
  show(el('div', { className: 'side blank' }, what(), el('div', { className: 'rings' }, ring(undefined, 'You', 'var(--you)'), ring(undefined, foe || 'Opponent', 'var(--foe)')), el('div', { className: 'kinds' }, MAIN.map(k => line(k, '??', '??', 1))),
    foot || el('div', { className: 'row' }, can ? btn('Analyse', () => importCurrent(), 'go') : btn(pageGame ? 'Find this game' : 'Find my game', () => pageGame ? start() : pick(), 'go'), can ? btn('Other games', () => pick()) : null), alone || !can ? null : autoSwitch(), foot || can ? null : paste()));
}
function working(text, foe) { const fill = el('i'), label = el('div', { textContent: text }); blank(foe, el('div', { className: 'work' }, el('div', { className: 'bar' }, fill), label)); return { fill, label }; }
// A small drawing of each tab shape, to choose between.
function tabChoice() {
  const box = el('div', { className: 'shapes', role: 'radiogroup' }, Object.entries(SHAPES).map(([id, [name]]) => {
    const b = el('button', { role: 'radio', onclick: () => { chrome.storage.local.set({ tab: id }); wearTab(id); mark(); } }, el('i', { className: 'mini mini-' + id }, el('u'), el('s')), el('span', { textContent: name })); b.dataset.shape = id; return b;
  })), mark = () => [...box.children].forEach(b => b.setAttribute('aria-checked', b.dataset.shape === shape));
  box.setAttribute('aria-label', 'Side tab'); mark(); return box;
}
function openSwitch() {
  const box = el('input', { type: 'checkbox', onchange: () => chrome.storage.local.set({ autoOpen: box.checked }) }); box.setAttribute('role', 'switch');
  opensItself().then(on => { box.checked = on; });
  return el('label', { className: 'auto' }, box, el('span', {}, 'Open by itself', el('small', { textContent: 'Slides out when a game ends or a review is ready. Off, a dot shows instead.' })));
}
// Off unless you turn it on, because then the page is read after every game without a press.
function autoSwitch() {
  const box = el('input', { type: 'checkbox', onchange: () => chrome.storage.local.set({ autoAnalyse: box.checked }) }); box.setAttribute('role', 'switch');
  chrome.storage.local.get('autoAnalyse').then(a => { box.checked = !!a.autoAnalyse; });
  return el('label', { className: 'auto after' }, box, el('span', {}, 'Analyse automatically', el('small', { textContent: 'Takes each finished game from the page, without a press' })));
}
// Which move decided the game. A press opens it.
function turned() {
  const i = C.turningPoint(R.game, R.positions, R.grades, R.kinds.map((_, i) => i).filter(i => isBad(R.kinds[i]))); if (i === null) return null;
  const b = btn([sign(R.kinds[i]), el('span', {}, el('small', { textContent: `Where it turned  ·  ${R.game.moves[i].color === R.me ? 'You' : 'Them'}` }), el('b', { textContent: say(R.full[i]) })), icon('caret-right')], () => go(i + 1), 'turned'); return b;
}
// Taking games from the page. Turning it on first shows what that means, and nothing changes until you accept.
function importChoice(part) {
  const box = el('input', { type: 'checkbox', checked: can }), more = el('div'); box.setAttribute('role', 'switch');
  const set = on => { can = box.checked = on; chrome.storage.local.set(on ? { pageImport: true } : { pageImport: false, autoAnalyse: false }); more.replaceChildren(...(on ? [autoSwitch()] : [])); fit(); };
  box.onchange = () => {
    if (!box.checked) return set(false);
    box.checked = false; const yes = btn('I accept the risk', () => { set(true); box.focus(); }, 'go');
    more.replaceChildren(el('div', { className: 'warning', role: 'alert' }, el('b', { textContent: 'Before you turn this on' }), el('ul', {}, [
      'It presses Share on the Chess.com page for you and copies the finished game.',
      'Chess.com\'s user agreement bans automated tools that copy from its site, so it could limit or close your account.',
      'It can stop working whenever Chess.com changes its page.',
      'You use it at your own risk. Without it, Retrospect uses only your public games.',
    ].map(s => el('li', { textContent: s }))), el('div', { className: 'row' }, yes, btn('Keep it off', () => { more.replaceChildren(); fit(); box.focus(); })))); fit(); more.scrollIntoView({ block: 'nearest' }); yes.focus({ preventScroll: true });
  };
  if (can) more.append(autoSwitch());
  return part('At your own risk', el('label', { className: 'auto' }, box, el('span', {}, 'Import from the page', el('small', { textContent: 'Reviews a game as soon as it ends, bots included. Carries a risk to your account.' }))), more);
}
function overview() {
  clearInterval(player); view = left = null; $('back').hidden = true;
  progress(); $('refresh').hidden = $('import').hidden = true;
  const t = R.game.tags, foe = R.me === 'w' ? t.Black : t.White, last = R.game.moves.at(-1), n = (k, mineOnly) => R.kinds.filter((x, i) => x === k && (R.game.moves[i].color === R.me) === mineOnly).length;
  const top = Math.max(1, ...Object.keys(KINDS).flatMap(k => [n(k, true), n(k, false)]));
  const pace = c => { const all = R.game.spent.filter((t, i) => t !== null && R.game.moves[i].color === c); if (!all.length) return ''; const t = all.reduce((a, b) => a + b, 0) / all.length; return `${t < 1 ? t.toFixed(1) : t < 60 ? Math.round(t) : clockText(t)}${t < 60 ? 's' : ''}/move`; };
  const level = evaluation(), big = stage(level), end = R.positions.at(-1)[0]; level.set(end, end);
  big.set(board(R.game.fens.at(-1), { flip: flip(), marks: { [last.from]: LAST, [last.to]: LAST }, label: 'Final position' }), R.game.moves.length);
  const fresh = !R.shown && !calm.matches; R.shown = true; // the first look at a game: the parts rise in turn and the bars grow
  if (fresh) setTimeout(() => document.querySelector('.fresh')?.classList.remove('fresh'), 1800);
  show(el('div', { className: `two sum${fresh ? ' fresh' : ''}` }, big,
    el('div', { className: 'side' }, what(), el('div', { className: 'rings' }, ring(R.precision[R.me], 'You', 'var(--you)', pace(R.me), fresh), ring(R.precision[flip() ? 'w' : 'b'], foe || 'Opponent', 'var(--foe)', pace(flip() ? 'w' : 'b'), fresh)), R.game.spent.some(t => t !== null) ? null : el('div', { className: 'untimed', textContent: 'This game came without move times' }),
      turned(), numbers(k => line(k, n(k, true), n(k, false), top)), graph(null, go),
      el('div', { className: 'row' }, btn(['From the start', icon('play')], () => go(1), 'go'), R.errors.length ? btn('My mistakes', () => go(R.errors[0] + 1)) : null), btn('Other games', () => pick()))));
}
const moment = i => { view = null; go(i + 1, false, true); };
// A move in the list: which piece, and where it goes.
const brief = m => [man(m.color + m.piece), m.san.startsWith('O-O') ? 'Castle' : `${m.captured ? 'takes ' : ''}${m.to}`];
const spent = i => R.game.spent[i] == null ? '' : clockText(R.game.spent[i]);
// Every move, White on the left and Black on the right. Only the moves that mattered carry their label; the card above names the rest.
const MATTERED = new Set(['brilliant', 'great', 'mistake', 'blunder']);
function moveList(onMove) {
  const rows = el('div', { className: 'rows' }), room = el('i'), box = el('div', { className: 'list-moves', role: 'group' }, room, rows), cells = []; box.setAttribute('aria-label', 'Moves'); let row;
  R.full.forEach((m, i) => {
    if (m.color === 'w' || !row) { row = el('div', { className: 'turn' }, el('small', { textContent: m.before.split(' ')[5] }), m.color === 'b' ? el('span') : null); rows.append(row); }
    const k = R.kinds[i], c = el('button', { onclick: () => onMove(i + 1), tabIndex: -1 }, brief(m), spent(i) ? el('time', { textContent: spent(i) }) : null, MATTERED.has(k) ? sign(k) : null); c.setAttribute('aria-label', `${say(m)}. ${KINDS[k].name}${spent(i) ? `. ${spent(i)}` : ''}`); row.append(c); cells.push(c);
  });
  // The mark behind the current move slides from row to row.
  const here = el('i', { className: 'here' }), mark = jump => { const c = box.querySelector('[aria-current]'); here.style.opacity = +!!c; if (!c) return; if (jump) here.style.transition = 'none'; Object.assign(here.style, { width: c.offsetWidth + 'px', height: c.offsetHeight + 'px', transform: `translate(${c.offsetLeft}px,${c.offsetTop}px)` }); if (jump) { here.offsetWidth; here.style.transition = ''; } };
  rows.append(here);
  // The details of a move lie over the top of the list, `over` pixels tall. The list itself never changes size, because the browser
  // then draws it again and it flashes. It only gets as much room at its start, and its rows glide to where they belong.
  let over = 0;
  box.set = (p, tall, glide) => {
    const was = rows.getBoundingClientRect().top; rows.getAnimations().forEach(a => a.cancel());
    over = tall; room.style.height = tall + 'px'; box.style.setProperty('--over', tall + 'px');
    cells.forEach((c, i) => { const on = i === p - 1; c.tabIndex = on ? 0 : -1; on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); });
    mark(!glide); if (p) keep(); else box.scrollTop = 0;
    const off = was - rows.getBoundingClientRect().top; if (glide && Math.abs(off) > 1) rows.animate([{ transform: `translateY(${off}px)` }, { transform: 'none' }], { duration: OPEN, easing: EASE });
  };
  // Keeps the row in view, with a little of what comes before and after, also when the list changes height.
  const keep = () => {
    const at = box.querySelector('[aria-current]')?.closest('.turn'), seen = box.clientHeight - over; if (!at || seen <= 0) return;
    const top = at.offsetTop, end = top + at.offsetHeight, gap = Math.min(34, Math.max(0, (seen - at.offsetHeight) / 2));
    if (top - gap < box.scrollTop) box.scrollTop = top - gap; else if (end + gap > box.scrollTop + seen) box.scrollTop = Math.min(top, end + gap - seen);
  };
  new ResizeObserver(() => { mark(true); keep(); }).observe(box); box.fit = tall => { over = tall; room.style.height = tall + 'px'; box.style.setProperty('--over', tall + 'px'); keep(); };
  return box;
}
// The engine's score from your side: + is good for you.
function score(s) {
  const up = flip() ? -1 : 1; if (s.over) return s.over === 'mate' ? 'Checkmate' : 'Draw';
  if (s.mate !== undefined) return `${s.mate * up > 0 ? 'Mate' : 'Mated'} in ${Math.abs(s.mate)}`;
  const v = Math.round(s.cp * up / 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
}
// The same in the few letters that fit in the bar.
const brieflyScored = s => { const up = flip() ? -1 : 1; return s.over ? (s.over === 'mate' ? (s.mate * up > 0 ? 'Won' : 'Lost') : 'Draw') : s.mate !== undefined ? `${s.mate * up > 0 ? '' : '−'}M${Math.abs(s.mate)}` : score(s); };
// A bar of who is winning, beside the board, your share at the bottom. The stripe is what this move gained or lost you.
// The score is written twice, dark for the light part and light for the rest, each cut where the bar changes.
function evaluation() {
  const was = el('i', { className: 'was' }), diff = el('i'), dark = el('b'), light = el('b', { className: 'light' }), box = el('div', { className: 'eval', role: 'img', title: 'Who is winning, by Stockfish. Your share is at the bottom, and + is good for you.' }, was, diff, dark, light);
  box.set = (a, b) => {
    const from = mine(a) * 100, to = mine(b) * 100, low = Math.min(from, to), up = to > from, cut = up ? to : low;
    was.style.height = low + '%'; diff.style.bottom = low + '%'; diff.style.height = Math.abs(from - to) + '%'; diff.className = 'diff ' + (up ? 'up' : 'down');
    dark.textContent = light.textContent = brieflyScored(b);
    dark.style.clipPath = `inset(${100 - cut}% 0 0 0)`; light.style.clipPath = `inset(0 0 ${cut}% 0)`;
    box.setAttribute('aria-label', `Stockfish evaluation, plus is good for you: ${score(a) === score(b) ? '' : `${score(a)}, then `}${score(b)}`);
  };
  return box;
}
// What there is to say about a bad move slides down from behind the move's name, over the list, and back up again.
const OPEN = 420;
const place = () => { // where the details go, and how much of the list they cover
  const { detail } = view, card = detail.parentNode; card.style.setProperty('--head', card.firstElementChild.offsetHeight + 'px');
  return detail.offsetHeight;
};
function unfold(p, glide, ...kids) {
  const { detail, moves } = view, was = detail.offsetHeight, old = was && !kids.length ? detail.cloneNode(true) : null, card = detail.parentNode; glide &&= !calm.matches && !flowing;
  detail.getAnimations().forEach(a => a.cancel()); detail.replaceChildren(...kids); const now = place();
  if (glide && now > was) { detail.animate([{ transform: `translateY(${was - now}px)` }, { transform: 'none' }], { duration: OPEN, easing: EASE }); [...detail.children].forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OPEN, easing: 'ease-out' })); }
  if (glide && old) { old.inert = true; card.append(old); old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-was}px)`, opacity: .4 }], { duration: OPEN, easing: EASE }).onfinish = () => old.remove(); }
  moves.set(p, now, glide);
}
// New words come in from just below. They start half there, so their place never looks empty.
const appear = (...parts) => { if (!calm.matches) parts.forEach(e => e.animate([{ opacity: .35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' })); };
const pill = k => el('span', { className: 'pill' }, sign(k), KINDS[k].name);
const heading = (k, over, text) => [el('div', { className: 'meta' }, over, pill(k)), el('h1', { textContent: text })];
// Where a move goes, as an arrow or for the slide. Castling also has the rook's.
const path = (m, color) => { const row = m.from[1], side = m.san.startsWith('O-O-O') ? ['a', 'd'] : m.san.startsWith('O-O') ? ['h', 'f'] : null; return [[m.from, m.to, color], ...(side ? [[side[0] + row, side[1] + row, color]] : [])]; };
// Show the game after move p (0 is the starting position).
let wanted = null; // the move to open once the screen has changed
// The piece slides to its square, except while you drag along the graph or hold a key down (`still`).
function go(p, still, back) {
  if (!view && !flowing) { // from another screen; the small panel also needs room for the board
    if (wanted !== null) { wanted = p; return; } wanted = p;
    return flow(size === 'peek' ? 'board' : size, () => { const q = wanted; wanted = null; go(q); }, back);
  }
  left = null;
  clearInterval(player); const n = R.game.moves.length; p = Math.max(0, Math.min(n, p)); const from = view?.better ? null : view?.p ?? null;
  if (!view) {
    const level = evaluation(), big = stage(level), title = el('div', { className: 'head' }), detail = el('div', { className: 'detail' }), g = graph(p, go), moves = moveList(go);
    const b = { prev: btn(icon('caret-left'), () => go(view.p - 1), 'wide', 'Previous move'), next: btn(icon('caret-right'), () => go(view.p + 1), 'wide', 'Next move') };
    view = { big, title, level, detail, moves, g, b, skip: btn('', () => { const i = R.errors.find(i => i + 1 > view.p); i === undefined ? finish() : go(i + 1); }, 'skip'), best: btn([icon('star'), 'Best move'], () => view.better ? go(view.p) : better(), 'best') };
    new ResizeObserver(() => { if (detail.isConnected && view?.detail === detail) moves.fit(place()); }).observe(moves);
    show(el('div', { className: 'two' }, big, el('div', { className: 'side panel' }, el('div', { className: 'card' }, el('div', { className: 'about' }, title), detail, moves), el('div', { className: 'steer' }, g, el('div', { className: 'row' }, b.prev, b.next, view.best, view.skip)))));
  } else if (view.p === p && !view.better && !view.done) return;
  $('back').hidden = false; view.p = p; view.better = null; view.done = false; ahead(p); view.best.disabled = !p || !C.betterThan(R.game, R.positions, p - 1); view.best.setAttribute('aria-pressed', false); view.g.set(p); view.b.prev.disabled = p === 0; view.b.next.disabled = p === n;
  const undo = !still && from === p + 1 ? R.full[p] : null;
  if (!p) { view.big.set(board(R.game.fens[0], { flip: flip(), label: 'Starting position' }), 0, undo && gliding(undo, {}, true)); view.title.replaceChildren(el('h1', { textContent: 'Start' })); view.level.set(R.positions[0][0], R.positions[0][0]); unfold(0, !still); return; }
  const i = p - 1, m = R.full[i], k = R.kinds[i], K = KINDS[k], x = explain(R.game, R.positions, i, R.me), f = flip(), bad = isBad(k), own = m.color === R.me;
  const ink = bad ? K.arrow : LAST;
  const marks = { [m.from]: ink, [m.to]: ink };
  view.big.set(board(m.after, { flip: f, marks, badge: [m.to, k], label: `${say(m)}. ${K.name}` }), p, still || from === p ? null : undo ? gliding(undo, marks, true) : gliding(m, marks));
  view.title.replaceChildren(...heading(k, el('span', { textContent: `Move ${m.before.split(' ')[5]}  |  ${own ? 'You' : 'Opponent'}${spent(i) ? `  |  ${spent(i)}` : ''}` }), say(m)));
  if (!still && !flowing) appear(view.title);
  view.level.set(R.positions[i][0], R.positions[p][0]);
  const why = x.missed ? btn('Watch the mate', () => flow(size, () => watch(i, true))) : btn('Watch why', () => flow(size, () => watch(i)));
  unfold(p, !still, ...(bad ? [el('div', { className: 'cost' }, el('b', { textContent: x.you }), why),
    ...(x.best ? [el('div', { className: 'could' }, el('b', { textContent: own ? 'What you could have played' : 'What they could have played' }), el('div', {}, own ? btn('Try it', () => flow(size, () => attempt(i))) : null, btn('Show', better, 'go', `Show the better move: ${say(x.best)}`)))] : [])] : []));
}
// The button says which mistake is next, and ends when there are no more.
function ahead(p) { const k = R.errors.findIndex(i => i + 1 > p), n = R.errors.length; view.skip.disabled = !n; view.skip.replaceChildren(...(n && k < 0 ? ['Finish'] : ['Next mistake', el('small', { textContent: n ? `${k + 1} of ${n}` : 'none' })])); }
function finish() {
  const n = R.errors.length; if (view.better) go(view.p); view.done = true; view.skip.disabled = true;
  view.title.replaceChildren(el('div', { className: 'meta' }, el('span', { textContent: n === 1 ? 'Only one in this game' : `${n} in this game` }), icon('check-fat')), el('h1', { textContent: n === 1 ? 'That was your mistake' : 'That was your last mistake' }));
  unfold(view.p, true, el('div', { className: 'row' }, btn('Start again', () => go(R.errors[0] + 1)), btn('Overview', () => $('back').click(), 'go'))); appear(view.title);
}
// Shows the better move beside the one that was played, on the board as it was before. Any step goes back to the game.
function better() {
  const i = view.p - 1, x = explain(R.game, R.positions, i, R.me), m = x.best, was = R.full[i]; if (!m) return;
  view.better = m; view.best.setAttribute('aria-pressed', true); view.level.set(R.positions[i][0], R.positions[i][0]);
  view.big.set(board(m.before, { flip: flip(), arrows: [...path(was, KINDS[R.kinds[i]].arrow), ...path(m, BEST)], badge: [m.to, 'best'], turned: m.from, label: `Better: ${say(m)}. Played: ${say(was)}` }), i);
  view.title.replaceChildren(...heading('best', el('span', { textContent: `Move ${m.before.split(' ')[5]}  |  Better` }), say(m)));
  const back = btn('Back to the move played', () => go(view.p), 'go'); if (was.color === R.me) back.textContent = 'Back to your move';
  unfold(view.p, true, el('div', { className: 'cost' }, el('b', { textContent: x.better }), x.ideal.length > 1 || x.idealMate > 1 ? btn('Play it out', () => flow(size, () => watch(i, true))) : null), el('div', { className: 'could' }, el('b', { textContent: 'The better move' }), el('div', {}, back))); appear(view.title); back.focus({ preventScroll: true });
}
addEventListener('keydown', e => {
  if (!view || $('app').hidden || e.target.closest?.('input,textarea') || !view.big.isConnected) return;
  const to = { ArrowLeft: view.p - 1, ArrowRight: view.p + 1, Home: 0, End: R.game.moves.length }[e.key]; if (to !== undefined) { e.preventDefault(); go(to, e.repeat); }
});
// Plays out what the move led to, or with `ideal` what the best play would have been.
async function complete(line, mate) { // the engine sometimes stops short of the checkmate it has found, so it is asked to go on from there
  line = [...line]; const most = 2 * mate; let e;
  while (line.length < most && !line.at(-1).san.includes('#')) { e ??= await getEngine(); const s = (await e.search(line.at(-1).after, 18, 1, 1500))[0], more = s ? C.sanLine(line.at(-1).after, s.pv, most - line.length) : []; if (!more.length) break; line.push(...more); }
  return line;
}
function watch(i, ideal, whole) {
  clearInterval(player); view = null; $('back').hidden = false;
  const x = explain(R.game, R.positions, i, R.me), mate = ideal ? x.idealMate : x.mated, line = whole || (ideal ? x.ideal : mate ? x.whole : x.line), title = ideal ? x.better : x.you, me = R.me, foe = me === 'w' ? 'b' : 'w', mineMove = R.game.moves[i].color === me, big = stage(), now = el('div', { className: 'said' }); let at = 0;
  const pic = (m, letters) => board(m.after, { flip: flip(), letters, marks: { [m.from]: m.color === me ? BEST : LAST, [m.to]: m.color === me ? BEST : LAST }, arrows: letters ? [] : [[m.from, m.to, m.color === me ? BEST : DARK]], label: say(m) });
  const frames = line.map((m, k) => { const b = el('button', { onclick: () => { clearInterval(player); set(k); } }, pic(m, false), el('em', { textContent: k + 1 })); b.setAttribute('aria-label', `Step ${k + 1}: ${say(m)}`); return b; });
  const prev = btn(icon('caret-left'), () => step(-1), 'sq', 'Step back'), next = btn(icon('caret-right'), () => step(1), 'sq', 'Step forward');
  const set = k => { at = Math.max(0, Math.min(line.length - 1, k)); prev.disabled = !at; next.disabled = at === line.length - 1; const m = line[at], ink = m.color === me ? BEST : LAST; big.set(pic(m, true), null, gliding(m, { [m.from]: ink, [m.to]: ink })); now.textContent = `${line[at].color === me ? 'You' : 'Them'}: ${say(line[at])}`; now.style.color = line[at].color === me ? 'var(--won)' : 'var(--ink)'; frames.forEach((b, j) => j === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); const row = frames[at].parentNode; row?.scrollTo?.({ left: frames[at].offsetLeft - row.clientWidth / 2 + 38, behavior: 'smooth' }); };
  const run = () => { clearInterval(player); set(0); player = setInterval(() => { if (at >= line.length - 1) clearInterval(player); else set(at + 1); }, 1700); };
  const tally = (name, list, c) => el('div', { className: 'tally', role: 'img', 'aria-label': `${name}: ${list.map(p => WORD[p]).join(', ') || 'nothing'}` }, name, el('div', {}, list.length ? list.map(p => man(c + p)) : '–'));
  const step = d => { clearInterval(player); set(at + d); };
  show(el('div', { className: 'two play' }, big, el('div', { className: 'side' }, el('h1', { textContent: title }), now, el('div', { className: 'frames' }, frames), el('div', { className: 'row' }, prev, btn('Replay', run, 'go'), next), x.settled && !ideal && !mate ? el('div', { className: 'row' }, tally('You take', mineMove ? x.took : x.lost, foe), tally('You lose', mineMove ? x.lost : x.took, me)) : null, btn('Done', () => moment(i)))));
  matchMedia('(prefers-reduced-motion: reduce)').matches ? set(0) : run();
  if (mate && !whole && !line.at(-1).san.includes('#')) complete(line, mate).then(all => { if (all.length > line.length && big.isConnected) watch(i, ideal, all); }).catch(() => {});
}
// Only positions from the finished game can be tried, one move at a time.
function attempt(i) {
  clearInterval(player); view = null; $('back').hidden = false;
  const fen = R.game.fens[i], best = R.positions[i][0], box = stage(), said = el('div', { className: 'said', textContent: 'Find a better move' }), again = btn('Again', () => attempt(i)); let from = null, done = false;
  const draw = (f, o = {}) => { const s = board(f, { flip: flip(), ...o }); s.style.cursor = done ? 'default' : 'pointer';
    s.onpointerdown = e => { if (done) return; const r = s.getBoundingClientRect(), edge = parseFloat(getComputedStyle(s).paddingLeft), part = v => Math.max(0, Math.min(7, Math.floor((v - edge) / (r.width - 2 * edge) * 8))); let x = part(e.clientX - r.left), y = part(e.clientY - r.top); if (flip()) { x = 7 - x; y = 7 - y; } const q = 'abcdefgh'[x] + (8 - y), c = new Chess(fen);
      if (from && from !== q) { let m; try { m = c.move({ from, to: q, promotion: 'q' }); } catch {} if (m) return judge(m); }
      from = new Chess(fen).get(q)?.color === R.me ? q : null; const marks = from ? { [from]: BEST } : {}; if (from) new Chess(fen).moves({ square: from, verbose: true }).forEach(v => marks[v.to] = 'var(--hint)'); draw(fen, { marks }); };
    box.set(s); };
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
const wait = text => note(text, '', el('div', { className: 'bar wait' }, el('i')));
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
// A finished game from Chess.com's own Share menu, by Import current or by pressing Ctrl+V (Cmd+V on a Mac).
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
// Presses Share on the page for you and takes the finished game's PGN, with its clock times.
let importing = false, imported = 0;
async function importCurrent() {
  if (importing || !can) return; const mineNow = ++turn; importing = true; working('Importing the game');
  const got = await chrome.runtime.sendMessage('import').catch(() => null); importing = false; imported = Date.now(); if (turn !== mineNow) return;
  if (got?.pgn) return pasted(got.pgn);
  note('Import did not work', `Could not find the ${got?.missing || 'page'} here. Open your finished game, then try again.`, btn('Try again', importCurrent, 'go'), btn('Other games', () => pick()), paste());
}
// The end-of-game pop-up has appeared. The address may be the same as for the game before, so an old review makes way.
async function gameOver() {
  if (importing || Date.now() - imported < 5000) return; // opening Share can hide the pop-up and bring it back
  const mineNow = ++turn; R = null; settings(false); blank(); if (await opensItself()) peep(); else if (size === 'small') $('dot').hidden = false;
  if (!can) { if (pageGame && turn === mineNow) start(); return; } // waits until Chess.com lists the game, then opens it
  if (!(await chrome.storage.local.get('autoAnalyse')).autoAnalyse) return;
  await new Promise(ok => setTimeout(ok, 800)); if (turn === mineNow) importCurrent(); // a moment for the page to finish the game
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
  const area = el('textarea', { rows: 3, spellcheck: false }); area.setAttribute('aria-label', 'Finished game as PGN');
  return el('details', {}, el('summary', { textContent: 'Paste a game instead' }), el('div', { className: 'how' }, 'The PGN is the text of your game. To get it:', el('ol', {}, ['Open the finished game on Chess.com', 'Press the Share icon below the moves', 'Choose PGN, and tick the clock to include move times', 'Copy the text and paste it here'].map(s => el('li', { textContent: s })))), area, btn('Look', () => pasted(area.value), 'go'));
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
    show(el('div', { style: 'display:grid;gap:14px' }, el('h1', { textContent: 'Pick a finished game' }), games.length ? el('div', { className: 'list' }, games.map((g, i) => { const c = card(g); c.style.setProperty('--i', Math.min(i, 14)); return c; })) : el('div', { textContent: 'No finished games found.' }), paste(), btn(`Not ${user}?`, () => askName())));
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
      if (n === CHECKS.length) return note('Still not there', 'Chess.com has not listed this game yet.', alone || !can ? null : btn('Import current', importCurrent, 'go'), btn('Check again', again, alone || !can ? 'go' : ''), others, paste());
      if (!n) note('Waiting for this game', 'It opens by itself once Chess.com lists it, which can take several minutes.', el('div', { className: 'bar wait' }, el('i')), alone || !can ? null : btn('Import current', importCurrent, 'go'), others, paste());
      await new Promise(ok => setTimeout(ok, CHECKS[n] * 1000)); if (turn !== mineNow) return;
    }
  } catch (e) { if (turn === mineNow) note('That did not work', e.message, btn('Try again', again, 'go')); }
}
allowed.then(() => fetch('pieces.svg')).then(r => r.text()).then(t => { $('dot').append(icon('check-fat')); $('sprite').append(document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true)); document.querySelectorAll('.logo').forEach(l => l.replaceWith(crisp(svg('svg', { viewBox: '0 0 40 40', class: 'logo', 'aria-hidden': 'true' }, svg('use', { href: '#ln' }))))); if (alone && location.hash === '#open') handOver(); else if (alone || now) start(); if (!alone) move('where'); });
// The game the panel was showing when its knight was pressed.
async function handOver() { const { handoff } = await chrome.storage.local.get('handoff'); if (!handoff) return start(); await chrome.storage.local.remove('handoff'); refresh = start; look(handoff.pgn, handoff.me); }
