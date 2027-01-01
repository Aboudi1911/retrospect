import { Chess } from './lib/chess.js';
import * as C from './lib/core.js';
import * as G from './lib/games.js';
import * as L from './lib/lichess.js';
import { explain } from './lib/captions.js';
import { KINDS, gift, kindOf, isBad, label as sign } from './lib/kinds.js';
import { say } from './lib/words.js';
import { seen, pause } from './lib/cant.js';
import { offer } from './lib/offer.js';
import { icon } from './lib/icons.js';
import { fitting } from './lib/fit.js';
import { crisp, repaint, snap } from './lib/paint.js';
import { THEMES } from './lib/themes.js';
import { clockText } from './lib/times.js';
import { roll } from './lib/reel.js';
import { swap, tell as put, shake } from './lib/swap.js';
import * as practice from './practice.js';
import { book } from './lib/openings.js';
import { story } from './lib/story.js';
import { reasons, pass, facing } from './lib/why.js';
import { learn, same as gameName } from './lib/practice/habits.js';
import * as store from './store.js';
import { gameCard } from './lib/practice/cards.js';
import * as scene from './scene.js';
import { listen, sound, tone } from './lib/sound.js';
import { between } from './lib/between.js';
import { clip, gem, clippable } from './clip.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in n && k !== 'style' ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null)); return n; };
const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
// Puts a screen in the panel. `data-scene` on it names the ones with a green part and a board; the stylesheet and scene.js go by that.
const show = (...kids) => {
  if (job && kids[0] !== job.el) { job.over = true; job = null; scene.unfollow(); }
  if (!flowing) scene.hold(); const name = kids[0]?.dataset?.scene; if (name) document.body.dataset.scene = name; else delete document.body.dataset.scene;
  $('app').replaceChildren(...kids); $('app').scrollTop = 0; if (!flowing) scene.aim();
};
let job = null; // the analysis on the screen
new MutationObserver(() => document.querySelector('header .logo')?.paint?.()).observe(document.body, { attributeFilter: ['class', 'data-scene'] }); // the knight in the header is dark on light, or light on dark
const btn = (text, onclick, cls = '', label) => { const b = el('button', { onclick, className: cls }, text); if (label) b.setAttribute('aria-label', label); return b; };
const DARK = 'var(--reply)', BEST = 'var(--better-move)', LAST = 'var(--last)', WORD = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const [, kind, pageGame, now] = /^#(live|daily|play|lichess)?-(\w*?)(-now)?$/.exec(location.hash) || [];
document.querySelectorAll('[data-icon]').forEach(e => e.prepend(icon(e.dataset.icon)));
let R = null, player = null, busy = false, refresh = () => start(); // `refresh` is what the Refresh button does on this screen
// The toolbar icon has hidden the panel. Pulling it out again starts from here.
const hidden = () => { turn++; replay = null; if (!R) { progress(); show(); refresh = start; } placed('small'); }; // emptying the screen also stops an analysis
// The button at the top left goes back one step. It says where to.
const backTo = (text, act) => { $('back').hidden = !text; if (text) { $('back').lastChild.textContent = text; $('back').onclick = act; } };
let via = null; // where in Practice the game was opened from
const toResults = () => via ? backTo('Practice', via) : backTo('Results', () => flow(size, overview, true));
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
  scene.sleep(size === 'small'); if (size !== 'small') unfoldTab(false); if (size === 'small') { clearInterval(player); if (view?.trip) go(view.p, true); } else document.body.classList.toggle('peek', size === 'peek');
  $('panel').inert = size === 'small'; $('turn').replaceChildren(icon(size === 'small' ? 'caret-left' : 'caret-right')); $('open').title = size === 'small' ? 'Pull out' : 'Push back in'; $('open').setAttribute('aria-expanded', size !== 'small');
  if (size === 'small') settings(false);
  else {
    if (!alone && !flowing) chrome.runtime.sendMessage('plan:now').then(ends, () => {});
    // The small panel has no room for a board, so it shows the numbers. Making it bigger goes back to the move.
    if (size === 'peek' && R && !$('app').querySelector('.sum')) { const p = view?.p ?? null; overview(); left = p; }
    else if (size !== 'peek' && was === 'peek' && left !== null && R) go(left);
  }
  if (size !== 'small' && was === 'small') { $('dot').hidden = !$('tab').classList.contains('ready'); if (replay) rerun(); else if (!R && !busy && !job) refresh(); }
}
fitting(document.body);
let fit = () => {}, tell = () => {}, quiet = 0; // makes the small panel as tall as what is in it
// The small panel eases to its new height when its contents change.
const HOME = 640; // the small panel is at least this tall. A screen with a board says how tall it wants to be; it makes do with less on a low window.
let tall = HOME, easing = null; const need = () => { const e = $($('app').hidden ? 'settings' : 'app').firstElementChild; return Math.min(innerHeight, !e ? HOME : +e.dataset.tall || Math.max(HOME, Math.ceil(document.querySelector('header').offsetHeight + e.getBoundingClientRect().height + parseFloat(getComputedStyle(e).marginTop) + 33))); };
function stretch() {
  if (size !== 'peek' || flowing || calm.matches) return; const s = $('shell'), was = easing ? s.offsetHeight : tall; easing?.cancel(); easing = null; const now = need(); tall = now; dims(box[0], now); if (Math.abs(was - now) < 4) return;
  if (now < was) { quiet = Date.now() + 420; setTimeout(fit, 440); } else { quiet = 0; fit(); } // the frame is always the larger of the two
  const mine = easing = s.animate([{ height: was + 'px' }, { height: now + 'px' }], { duration: 420, easing: EASE }); mine.onfinish = () => { if (easing === mine) easing = null; };
}
new ResizeObserver(() => { if (!easing && size === 'peek' && !flowing) tall = $('shell').offsetHeight; }).observe($('shell'));
// The panel is this large, tab included. It stands on the right side of a frame that is always as large as the panel can get.
let box = [492, 640]; const dims = (w, h) => { box = [w, h]; const s = document.documentElement.style; s.setProperty('--w', w + 'px'); s.setProperty('--h', h + 'px'); requestAnimationFrame(snap); scene.touch(); };
// Comes out of the edge as the small panel, whatever size it had before.
const peep = async () => { await tell({ fit: need() }); const p = await chrome.runtime.sendMessage('plan:peek').catch(() => null); if (p) dims(p.w, p.h); return move('peek'); };
const move = size => chrome.runtime.sendMessage(size).then(placed);
if (!alone) {
  let home; new ResizeObserver(() => fit()).observe($('settings')); chrome.tabs.getCurrent().then(t => { home = t.id; chrome.storage.local.get('tab').then(s => wearTab(s.tab)); });
  chrome.runtime.onMessage.addListener((msg, sender) => { if ((msg?.tabId ?? sender.tab?.id) !== home) return;
    if (msg.away) unfoldTab(false); else if (msg.box) { if (!flowing && !moving) dims(...msg.box); } else if (msg.flow) flow(msg.flow); else if (msg.size === 'none') hidden(); else if (msg.size) placed(msg.size); else if (msg.over) gameOver(); else if (msg.begin && !R && !busy && !importing) start(); else if (msg.news && !R && size === 'small') $('dot').hidden = false;
  });
  // The small panel is fitted to its contents, on every screen.
  fit = () => { if (Date.now() < quiet) return; const inside = $($('app').hidden ? 'settings' : 'app').firstElementChild; if (inside && document.body.classList.contains('peek')) chrome.tabs.sendMessage(home, { fit: need() }).catch(() => {}); };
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
  const target = plan && (plan.size !== size || Math.abs(plan.w - box[0]) + Math.abs(plan.h - box[1]) > 2) ? plan : null, peek = size === 'peek' && !target && !alone; let flies = false;
  const run = async later => { flowing = true; try { if (target) placed(target.size); await change(); if (peek || target?.size === 'peek') dims(target?.w ?? box[0], need()); } finally { flowing = false; } flies = scene.aim(later); ends(plan); };
  if (!document.startViewTransition || calm.matches || size === 'small' || document.hidden) { scene.hold(); if (target) await chrome.runtime.sendMessage('still:' + target.size); await run(); if (peek) fit(); return; }
  if (target || peek) await tell({ hold: [Math.max(box[0], target?.w ?? 0), Math.max(box[1], target?.h ?? 0, Math.min(innerHeight, 744))] });
  const root = document.documentElement, green = () => $('field').offsetWidth ? getComputedStyle($('field')).borderRadius : null, corners = green();
  root.classList.add('flow'); root.classList.toggle('back', backwards); root.classList.toggle('sizing', !!target); root.classList.toggle('same', !!target && [size, target.size].every(s => s === 'full' || s === 'max')); // both side by side, so most of it stays where it is
  scene.hold(); root.classList.toggle('morph', !!$('app').querySelector('.two>.b .board')?.checkVisibility()); // a board that was not there before comes in with the rest of the page
  moving = document.startViewTransition(async () => { if (target) dims(target.w, target.h); await run(true); root.classList.toggle('fly', flies); });
  // The green is drawn by the browser at every size in between, and its corners go from the old ones to the new.
  moving.ready.then(() => { const lead = document.getAnimations().find(a => a.effect?.pseudoElement === '::view-transition-group(shell)'); scene.go(flies && lead ? () => +lead.currentTime || 0 : null); const now = green(), time = { duration: flies || target ? scene.FLY : 550, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both', pseudoElement: '::view-transition-group(field)' }; if (corners || now) root.animate(corners && now ? { borderRadius: [corners, now] } : { opacity: corners ? [1, 0] : [0, 1], borderRadius: [corners || now, corners || now] }, corners && now ? time : { ...time, duration: 250 }); }).catch(() => scene.go());
  // The browser moves parts that keep their size on another clock than parts that change it, and the tab would come loose from the
  // panel. A hair's difference in width puts them all on the same one.
  moving.ready.then(() => document.getAnimations().forEach(a => {
    if (!a.effect?.pseudoElement?.startsWith('::view-transition-group')) return; const k = a.effect.getKeyframes();
    if (k[0]?.width && k[0].width === k.at(-1).width) { k[0].width = `${parseFloat(k[0].width) + .05}px`; a.effect.setKeyframes(k); }
  })).catch(() => {}); // cut short by the next press
  await moving.finished.catch(() => {}); scene.go(); scene.free(); moving = null; root.classList.remove('flow', 'morph', 'back', 'sizing', 'same', 'fly');
  if (!target) { if (peek) fit(); return; }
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
$('site').onclick = () => chrome.tabs.create({ url: 'https://aboudirazzo.uk/retrospect/' }); // the knight and the name are one button. Nothing about you or the game goes along
// Whether the panel slides out by itself when a game ends or a review is ready. On unless switched off.
const opensItself = async () => (await chrome.storage.local.get('autoOpen')).autoOpen !== false;
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('settings').hidden) $('done').click(); else if (!alone) move('small').then(() => $('open').focus({ preventScroll: true })); }); // the keyboard goes on from where it was

// Where the two buttons at the end of Settings go.
const LINKS = [['bug', 'Report a bug or suggest something', 'https://github.com/Aboudi1911/retrospect/issues/new'], ['github', 'Made by Aboudi on GitHub', 'https://github.com/Aboudi1911']];
// ---------- Settings: a page over the current one, which stays as it is behind it ----------
const wear = id => { document.documentElement.dataset.theme = THEMES.some(t => t.id === id) ? id : THEMES[0].id; repaint(); practice.repaint(); scene.make(); };
// New colours fade in over the old ones.
const dress = (id, then) => { const change = () => { wear(id); then(); }, save = () => chrome.storage.local.set({ theme: id }); if (!document.startViewTransition || calm.matches || moving) { change(); return save(); } document.startViewTransition(change).updateCallbackDone.then(save, save); };
chrome.storage.local.get('theme').then(s => wear(s.theme));
chrome.storage.onChanged.addListener(c => { if (c.theme) wear(c.theme.newValue); if (c.tab) wearTab(c.tab.newValue); if (c.sound) { heard = !!c.sound.newValue; document.querySelectorAll('.noise input').forEach(b => { b.checked = heard; }); } if (c.pageImport) { can = c.pageImport.newValue === true; if (!R && !busy && !importing) refresh(); } if (c.autoAnalyse) document.querySelectorAll('.after input').forEach(b => { b.checked = !!c.autoAnalyse.newValue; }); });
async function settings(open) {
  const user = open && await savedName(); document.body.classList.toggle('settings', open); $('app').hidden = open; $('settings').hidden = !open; if (!open) { const was = $('settings').firstElementChild; $('settings').replaceChildren(); if (was && !flowing) scene.aim(); stretch(); return fit(); }
  const part = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), ...kids);
  const themes = el('div', { className: 'themes', role: 'radiogroup' }, THEMES.map(t => {
    const b = el('button', { role: 'radio', onclick: () => dress(t.id, mark) }, el('i', {}, [1, 2, 3, 4].map(() => el('u'))), el('span')); b.dataset.theme = t.id; return b;
  })), mark = () => [...themes.children].forEach((b, i) => { const on = b.dataset.theme === document.documentElement.dataset.theme; b.setAttribute('aria-checked', on); b.lastChild.replaceChildren(...(on ? [icon('check-fat')] : []), THEMES[i].name); });
  themes.setAttribute('aria-label', 'Theme'); mark();
  $('settings').replaceChildren(el('div', { className: 'set' }, el('h1', { textContent: 'Settings' }), part('Theme', themes), alone ? null : part('Side tab', tabChoice()), alone ? null : part('After a game', openSwitch()), importChoice(part), part('Moves', soundSwitch()),
    el('section', { className: 'who' }, el('span', {}, el('small', { textContent: `Your ${SITES[site]} username` }), user || 'Not set yet'), btn(user ? 'Change' : 'Set', () => { settings(false); R = null; view = null; askName(); })),
    el('div', { className: 'links' }, LINKS.map(([i, text, href]) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, icon(i), text))),
    el('div', { className: 'by' }, `Version ${chrome.runtime.getManifest().version}. Accuracy is out of 100, by Lichess\'s formula. `, document.querySelector('footer span').dataset.full)));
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
  return svg('g', { class: 'arrow', opacity: .9, 'pointer-events': 'none' },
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
function ring(n, name, color, under, fresh) { const L = 2 * Math.PI * 50, t = svg('text', { x: 60, y: 71, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: 'var(--ring-ink)' }); t.textContent = n === undefined ? '??' : n === null ? '–' : Math.round(n);
  const arc = svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: color, 'stroke-width': 13, 'stroke-dasharray': `${L * (n ?? 0) / 100} ${L}`, transform: 'rotate(-90 60 60)' });
  const pic = crisp(svg('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': n == null ? `${name}: accuracy not known` : `${name}: accuracy ${Math.round(n)} out of 100` }, svg('circle', { cx: 60, cy: 60, r: 50, fill: 'none', stroke: 'var(--ring)', 'stroke-width': 13 }), arc, t));
  const dial = el('div', { className: 'dial' }, pic);
  if (fresh && n != null && !calm.matches) { // the ring fills while the number rolls into place
    const over = el('span', { className: 'reel', 'aria-hidden': 'true' }), fill = k => { arc.setAttribute('stroke-dasharray', `${L * n * (1 - (1 - k) ** 4) / 100} ${L}`); pic.paint(); }, ended = () => { over.remove(); t.removeAttribute('opacity'); fill(1); };
    dial.append(over); t.setAttribute('opacity', 0); arc.setAttribute('stroke-dasharray', `0 ${L}`);
    setTimeout(() => { if (!dial.isConnected || size === 'small' || document.hidden) return ended(); const from = performance.now(), tick = now => { const k = Math.max(0, Math.min(1, (now - from) / 1050)); if (!over.isConnected || size === 'small') return ended(); fill(k); if (k < 1) requestAnimationFrame(tick); }; roll(over, Math.round(n)).then(ended); requestAnimationFrame(tick); }, 250);
  }
  return el('div', {}, dial, name, under ? el('small', { textContent: under }) : null); }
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
const note = (title, text, ...more) => { progress(); backTo(); $('refresh').hidden = busy; $('import').hidden = busy || alone || !can || site === 'lichess'; show(el('div', { className: 'mid' }, el('h1', { textContent: title }), text ? el('div', { textContent: text }) : null, ...more)); };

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
function look(...game) { const mineNow = turn; return last = last.then(() => turn === mineNow ? review(...game) : null); }
// The loading screen follows the game: the board plays it, and the count, the bar and the graph go along.
function follows(on, game, me) {
  const n = game.moves.length, turns = Math.ceil(n / 2), seen = [], up = p => me === 'w' ? C.whiteChance(p[0]) : 1 - C.whiteChance(p[0]);
  const { reach, end } = scene.follow(at => on.go(at, n, turns, seen.length ? seen.map(up) : []), on.quick); return { seen, reach, end };
}
// When it finished while the panel was away, opening the panel plays the loading screen once more, quickly, and then shows the results.
let replay = null;
async function rerun() {
  const r = replay; replay = null; if (!r || r !== R || calm.matches) return; job = null; const on = working(true), now = follows(Object.assign(on, { quick: 2600 / r.game.moves.length }), r.game, r.me); now.seen.push(...r.positions); now.reach(r.game.moves.length);
  await new Promise(ok => setTimeout(ok, 700)); await now.end(); if (R === r && !on.over) await flow(size, () => { if (R === r) overview(); });
}
const judged = (g, game, positions) => { const grades = C.grade(game, positions), kinds = grades.map((_, i) => kindOf(game, grades, i)); return { g, game, positions, me: g.me, grades, kinds, precision: C.accuracy(game, positions), errors: kinds.map((_, i) => i).filter(i => isBad(kinds[i]) && game.moves[i].color === g.me) }; };
// A game as Practice keeps it.
const names = new Map(); // the address in the public list, for each game in it
const listing = (pgn, me, game) => { const g = described(pgn, me, game); g.key = names.get(gameName(g)) || g.key; return g; };
const described = (pgn, me, game) => { const t = game.tags, d = /^(\d{4})\.(\d\d)\.(\d\d) (\d\d:\d\d:\d\d)/.exec(`${t.EndDate || t.UTCDate || ''} ${t.EndTime || t.UTCTime || ''}`); return { key: t.Link || (ofLichess(pgn) && t.GameId ? `https://lichess.org/${t.GameId}` : 'game:' + C.gameId(game)), pgn, me, white: t.White || 'White', black: t.Black || 'Black', result: t.Result, fen: game.fens.at(-1), at: d ? Date.parse(`${d[1]}-${d[2]}-${d[3]}T${d[4]}Z`) || Date.now() : Date.now(), control: t.TimeControl }; };
async function review(pgn, me, p, from) { await book();
  busy = true;
  try {
    const game = C.loadGame(pgn);
    if (!G.hasEnded(game.tags)) return busy = false, note('This game is not over', 'Come back when it has finished.');
    const key = 'look:' + C.gameId(game); const had = (await chrome.storage.local.get(key))[key]; let positions = had?.reading === C.READING ? had.positions : null; /* done again when it is from before the scores were put right */ const fresh = !positions;
    scene.load(game.moves, game.fens[0], me === 'b');
    if (!positions) {
      const mineNow = working(), now = follows(mineNow, game, me); if (size !== 'small' && !flowing && !moving) { scene.hold(); scene.aim(); }
      const e = await getEngine();
      positions = await C.analyse(game, e, (i, n, again, p) => { if (mineNow.over) return; if (again) mineNow.check(i, n); else { now.seen.push(p); now.reach(i - 1); progress(i / n); } }, () => mineNow.over);
      if (!positions) { busy = false; return; }
      const old = Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith('look:')).sort((a, b) => a[1].at - b[1].at);
      if (old.length > 59) await chrome.storage.local.remove(old.slice(0, old.length - 59).map(o => o[0]));
      await chrome.storage.local.set({ site, [key]: { positions, reading: C.READING, at: Date.now() } });
      if (size !== 'small') await now.end(); if (mineNow.over) { busy = false; return; } // the board plays the last moves first
    }
    R = { ...judged(listing(pgn, me, game), game, positions), pgn, full: game.moves.map((m, i) => new Chess(game.fens[i]).move(m.san)) }; store.ready.then(() => { const mark = R?.precision[R.me]; if (mark != null) store.keep('done:', R.g.key, { score: Math.round(mark), at: Date.now() }, 200); learn(R); }).catch(e => console.warn(e)); // for Practice
    busy = false; const small = size === 'small'; replay = small && fresh ? R : null; if (small) overview(); else { const now = R; await flow(p && size === 'peek' ? 'board' : size, () => { if (R !== now) return; if (!p) return overview(); view = null; via = from; go(p); }); }
    if (fresh || small) ready(true); if (size === 'small' && small && await opensItself()) peep();
  } catch (e) { busy = false; note('That did not work', /game|engine|moves/i.test(e.message) ? e.message : 'This game could not be read.', btn('Back', start, 'go')); }
}

// ---------- Screens ----------
// A board with both players beside it, and what each has taken by move p with who is ahead. `level` is the evaluation bar.
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function strip(c, p, score) {
  const mineToo = c === R.me, foe = c === 'w' ? 'b' : 'w', name = mineToo ? 'You' : R.game.tags[c === 'w' ? 'White' : 'Black'] || 'Opponent'; if (p == null) return el('div', { className: 'strip' }, el('b', { textContent: name }), score);
  const took = R.game.moves.slice(0, p).filter(m => m.color === c && m.captured).map(m => m.captured).sort((a, b) => VALUE[a] - VALUE[b] || (a < b ? 1 : -1)), men = new Chess(R.game.fens[p]).board().flat().filter(Boolean), lead = men.reduce((n, m) => n + (m.color === c ? 1 : -1) * VALUE[m.type], 0);
  return el('div', { className: 'strip' }, el('b', { textContent: name }), took.length ? el('span', { role: 'img', 'aria-label': `Took ${took.map(t => WORD[t]).join(', ')}` }, took.map((t, i) => man(foe + t, t === took[i - 1] ? 'same' : ''))) : null, lead > 0 ? el('i', { textContent: `+${lead}`, title: 'Ahead by this much, counting a pawn as 1' }) : null, score);
}
function stage(level) { const col = el('div', { className: 'col' }), box = el('div', { className: 'b' }, level ?? el('div', { className: 'eval none' }), col); let halt = () => {}, at = 0;
  box.set = (pic, p, glide) => { const wait = !flowing ? 0 : document.documentElement.classList.contains('sizing') ? 800 : 350; // after the screen has settled
    halt(); halt = () => {}; const old = col.querySelector('.board'), soon = performance.now() - at < 260, put = (...pics) => col.replaceChildren(strip(R.me === 'w' ? 'b' : 'w', p), ...pics, strip(R.me, p, level?.score));
    if (!glide || matchMedia('(prefers-reduced-motion: reduce)').matches) { if (glide) sound(glide.tone); put(pic); at = performance.now(); if (old && !soon && !flowing && !calm.matches && pic.isConnected) { const f = old.cloneNode(); f.getContext('2d').drawImage(old, 0, 0); f.setAttribute('aria-hidden', 'true'); f.style.cssText = `position:absolute;pointer-events:none;margin:0;left:${pic.offsetLeft}px;top:${pic.offsetTop}px;width:${pic.offsetWidth}px;height:${pic.offsetHeight}px`; col.append(f); f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }).finished.then(() => f.remove(), () => f.remove()); } return; } at = performance.now();
    const ms = glide.ms || SLIDE, field = el('div', { className: 'field' }, board(glide.fen, { flip: flip(), marks: glide.marks, label: pic.getAttribute('aria-label') }), el('div', { className: 'over' }, glide.men.map(([from, to, id]) => {
      const at = q => { const x = q.charCodeAt(0) - 97, y = 8 - q[1]; return (flip() ? [7 - x, 7 - y] : [x, y]).map(v => v * 100 + '%').join(','); }, n = man(id);
      n.animate([{ transform: `translate(${at(from)})` }, { transform: `translate(${at(to)})` }], { duration: ms, delay: wait, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }); return n;
    })));
    put(field); const timer = setTimeout(() => field.isConnected && field.replaceWith(pic), ms + wait + 20), knock = setTimeout(() => sound(glide.tone), ms + wait - 50); halt = () => { clearTimeout(timer); clearTimeout(knock); };
  };
  return box;
}
const SLIDE = 600; // milliseconds for a piece to reach its square
// What the board needs to slide move m, or to take it back: the position without the pieces on the move, and where they go.
// A piece that is taken stays until the other one arrives.
function gliding(m, marks, back) {
  const c = new Chess(m.before), men = path(m).map(([a, b]) => { const p = c.get(a); return back ? [b, a, p.color + p.type] : [a, b, p.color + p.type]; });
  const rows = m.before.split(' '), taken = new Set(path(m).map(s => s[0])), grid = c.board().map((row, y) => { let out = '', gap = 0; row.forEach((p, x) => { if (p && !taken.has('abcdefgh'[x] + (8 - y))) { out += (gap || '') + (p.color === 'w' ? p.type.toUpperCase() : p.type); gap = 0; } else gap++; }); return out + (gap || ''); });
  return { fen: [grid.join('/'), ...rows.slice(1)].join(' '), men, marks, tone: back ? '' : tone(m.san) };
}
let view = null; // the move-by-move screen, kept while you step or drag so nothing jumps
const line = (k, you, them, top, on) => el(on ? 'button' : 'div', { className: 'kind', ...(on ? { onclick: on, disabled: !you && !them } : { role: 'img' }), 'aria-label': you === '??' ? `${KINDS[k].name}: not known yet` : `${KINDS[k].name}: you ${you}, opponent ${them}` }, el('b', { textContent: you }), el('span', { className: 'l' }, el('u', { style: `width:${you / top * 100 || 0}%;background:${KINDS[k].color}` })), el('span', { className: 'name-of' }, sign(k), el('small', { textContent: KINDS[k].name })), el('span', {}, el('u', { style: `width:${them / top * 100 || 0}%;background:${KINDS[k].color}` })), el('b', { textContent: them }));
// Seven labels at a glance. The arrow under them brings out the other three, and all rows then share the same height.
const MAIN = ['brilliant', 'great', 'best', 'good', 'inaccuracy', 'mistake', 'blunder']; let every = false;
function numbers(row) {
  const list = el('div', { className: 'kinds' }, Object.keys(KINDS).map(k => { const n = row(k); if (!MAIN.includes(k)) n.classList.add('extra'); return n; })), extra = [...list.querySelectorAll('.extra')];
  const more = btn(icon('caret-down'), () => { every = !every; draw(); }, 'more'), box = el('div', { className: 'numbers' }, list, more);
  const draw = () => { const text = every ? 'Show fewer labels' : 'Show all labels'; box.classList.toggle('open', every); more.title = text; more.setAttribute('aria-label', text); more.setAttribute('aria-expanded', every); extra.forEach(n => n.setAttribute('aria-hidden', !every)); };
  draw(); return box;
}
// The title and the two scores. In one column they are on the green with the board between them; beside a large board they lead the right side.
const hero = (title, you, foe, slot, tale) => el('div', { className: 'hero' }, el('h1', { className: 'serif', textContent: title }), el('div', { className: 'rings' }, you, slot ? el('div', { className: 'slot' }) : null, foe), tale ? el('p', { className: 'story', textContent: tale }) : null);
const screen = (name, tall, zone, side, cls = '') => { const e = el('div', { className: `two ${cls}` }, zone, el('div', { className: 'side' }, side)); e.dataset.scene = name; if (tall) e.dataset.tall = tall; return e; };
const slot = () => el('div', { className: 'slot large' }), green = (...kids) => el('div', { className: 'b' }, ...kids);
// Before anything is known: the starting position and the same numbers, still empty.
function blank() {
  clearInterval(player); view = null; replay = null; backTo(); $('refresh').hidden = $('import').hidden = true; progress(); refresh = () => blank(); scene.load(); scene.at(0);
  const rings = () => [ring(undefined, 'You', 'var(--ring-you)'), ring(undefined, 'Opponent', 'var(--foe)')];
  show(screen('ready', 640, green(hero('Ready to analyse', ...rings(), true), slot()), [hero('Ready to analyse', ...rings()), numbers(k => line(k, '??', '??', 1)), el('div', { className: 'row' }, ...(can ? [btn('Analyse', () => importCurrent(), 'go'), btn('Other games', () => pick())] : [btn(pageGame ? 'Find this game' : 'Find my game', () => pageGame ? start() : pick(), 'go'), btn('Paste a game', () => { turn++; note('Paste a finished game', '', Object.assign(paste(), { open: true, className: 'only' }), btn('Back', blank)); })]))], 'blank'));
}
// The loading screen: a large board that plays the game, how far it is, and the graph filling in. One screen from the press to the results.
function working(now) {
  if (job) return job; const title = el('h1', { className: 'serif', textContent: 'Getting your game' }), count = el('span'), fill = el('i'), live = el('div', { className: 'graph live' }), mineNow = job = { over: false };
  mineNow.say = text => { if (title.textContent !== text) title.textContent = text; };
  mineNow.check = (i, n) => { mineNow.checking = true; mineNow.say('Double-checking'); count.textContent = `${i} of ${n}`; }; // a long game takes a while here, so the number keeps moving
  let drawn = ''; mineNow.go = (at, n, turns, seen) => {
    const k = Math.floor(at), W = live.clientWidth, H = live.clientHeight, key = [at.toFixed(2), W, H].join(); if (key === drawn || !W || !seen.length) return; drawn = key;
    if (title.textContent === 'Getting your game') mineNow.say('Analysing'); if (!mineNow.checking) count.textContent = `${Math.min(turns, Math.floor(k / 2) + 1)} of ${turns}`; fill.style.width = at / n * 100 + '%';
    const X = i => i / n * W, Y = i => 8 + (1 - seen[Math.min(i, seen.length - 1)]) * (H - 16), pts = Array.from({ length: k + 1 }, (_, i) => `${X(i)} ${Y(i)}`); if (at > k) pts.push(`${X(at)} ${Y(k) + (Y(k + 1) - Y(k)) * (at - k)}`); const d = pts.join('L');
    live.replaceChildren(svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' }, svg('path', { fill: 'var(--graph-you)', d: `M0 ${H}L${d}L${X(at)} ${H}Z` }), svg('path', { fill: 'none', stroke: 'var(--graph-edge)', 'stroke-width': 1.75, 'stroke-linejoin': 'round', d: `M${d}` }), svg('rect', { y: H / 2 - .5, width: W, height: 1, fill: 'var(--graph-line)', opacity: .7 })));
  };
  mineNow.el = screen('working', 744, green(slot()), el('div', { className: 'work' }, el('div', { className: 'count' }, title, count), el('div', { className: 'bar' }, fill), live));
  const put = () => { if (job !== mineNow) return; clearInterval(player); view = null; $('refresh').hidden = $('import').hidden = true; backTo('Stop', stop); scene.at(0); show(mineNow.el); };
  if (now || size === 'small' && !alone) put(); else flow(size, put); return mineNow;
}
function stop() { turn++; progress(); if (kind === 'play' && !alone) flow(size, blank, true); else pick(); }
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
// Off unless you turn it on, because the panel sits in a page that has sounds of its own.
let heard = false; listen(() => heard); chrome.storage.local.get('sound').then(s => { heard = !!s.sound; });
function soundSwitch() {
  const box = el('input', { type: 'checkbox', checked: heard, onchange: () => { heard = box.checked; chrome.storage.local.set({ sound: heard }); if (heard) sound('move'); } }); box.setAttribute('role', 'switch');
  return el('label', { className: 'auto noise' }, box, el('span', {}, 'Sounds', el('small', { textContent: 'A knock for each move, a note when you are right' })));
}
// Off unless you turn it on, because then the page is read after every game without a press.
function autoSwitch() {
  const box = el('input', { type: 'checkbox', onchange: () => chrome.storage.local.set({ autoAnalyse: box.checked }) }); box.setAttribute('role', 'switch');
  chrome.storage.local.get('autoAnalyse').then(a => { box.checked = !!a.autoAnalyse; });
  return el('label', { className: 'auto after' }, box, el('span', {}, 'Analyse automatically', el('small', { textContent: 'Takes each finished game from the page, without a press' })));
}
// Which move decided the game. A press opens it.
function turned() {
  const i = C.turningPoint(R.game, R.positions, R.grades, R.kinds.map((_, i) => i).filter(i => isBad(R.kinds[i]))); if (!R.errors.length) return el('div', { className: 'turned clean' }, sign('best'), el('span', {}, el('b', { textContent: R.game.moves.length < 12 ? 'Short game, no mistakes' : 'No mistakes. Well played!' }))); if (i === null) return null;
  const b = btn([sign(R.kinds[i]), el('span', {}, el('small', { textContent: `Where it turned  ·  ${R.game.moves[i].color === R.me ? 'You' : 'Them'}` }), el('b', { textContent: say(R.full[i]) })), icon('caret-right')], () => go(i + 1), 'turned'); return b;
}
// Your finest move in the game, beside where it turned.
function finest() { const i = ['brilliant', 'great'].map(k => R.kinds.findIndex((x, i) => x === k && R.game.moves[i].color === R.me)).find(i => i >= 0) ?? -1; return i < 0 ? null : btn([sign(R.kinds[i]), el('span', {}, el('small', { textContent: 'Your best moment' }), el('b', { textContent: say(R.full[i]) })), icon('caret-right')], () => go(i + 1), 'turned finest'); }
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
  clearInterval(player); view = left = via = null; if (job) { job.over = true; job = null; scene.unfollow(); }
  progress(); $('refresh').hidden = $('import').hidden = true; backTo('Other games', () => pick()); scene.load(R.game.moves, R.game.fens[0], flip()); scene.at(R.game.moves.length);
  const t = R.game.tags, foe = R.me === 'w' ? t.Black : t.White, last = R.game.moves.at(-1), n = (k, mineOnly) => R.kinds.filter((x, i) => x === k && (R.game.moves[i].color === R.me) === mineOnly).length;
  const top = Math.max(1, ...Object.keys(KINDS).flatMap(k => [n(k, true), n(k, false)]));
  const pace = c => { const all = R.game.spent.filter((t, i) => t !== null && R.game.moves[i].color === c); if (!all.length) return ''; const t = all.reduce((a, b) => a + b, 0) / all.length; return `${t < 1 ? t.toFixed(1) : t < 60 ? Math.round(t) : clockText(t)}${t < 60 ? 's' : ''} a move`; };
  const level = evaluation(), big = stage(level), end = R.positions.at(-1)[0]; level.set(end, end);
  big.set(board(R.game.fens.at(-1), { flip: flip(), marks: { [last.from]: LAST, [last.to]: LAST }, label: 'Final position' }), R.game.moves.length);
  R.walk = null; const fresh = !R.shown && !calm.matches; R.shown = true; // the first look at a game: the bars grow and the scores count up
  if (fresh) setTimeout(() => document.querySelector('.fresh')?.classList.remove('fresh'), 2200);
  const title = t.Result === '1/2-1/2' ? 'Draw' : /^(1-0|0-1)$/.test(t.Result) ? (t.Result === '1-0') === (R.me === 'w') ? 'You won' : 'You lost' : 'Game over', other = flip() ? 'w' : 'b', turns = Math.ceil(R.game.moves.length / 2);
  const rings = () => [ring(R.precision[R.me], 'You', 'var(--ring-you)', pace(R.me), fresh), ring(R.precision[other], foe || 'Opponent', 'var(--foe)', pace(other), fresh)];
  const tale = title === 'Game over' ? '' : story(R.positions.map(p => mine(p[0])), title === 'Draw' ? 'draw' : title === 'You won' ? 'won' : 'lost'); big.prepend(hero(title, ...rings(), true, tale));
  show(screen('results', 744, big, [hero(title, ...rings(), false, tale), numbers(k => line(k, n(k, true), n(k, false), top, e => { const r = e.currentTarget.getBoundingClientRect(), c = n(k, true) && (!n(k, false) || !e.detail || e.clientX < r.left + r.width / 2) ? R.me : other; R.walk = { k, c }; go(marked(k, c)[0] + 1); })), turned(), finest(),
    el('div', { className: 'plot' }, el('p', { className: 'total', textContent: `${turns} move${turns === 1 ? '' : 's'}${R.game.spent.some(t => t !== null) ? '' : '  ·  no move times in this game'}` }, pictured()), graph(null, go)),
    el('div', { className: 'row' }, R.errors.length ? btn(R.errors.length === 1 ? 'My mistake' : `My ${R.errors.length} mistakes`, () => go(R.errors[0] + 1), 'go') : null, btn('From the start', () => go(1), R.errors.length ? '' : 'go'))], `sum${fresh ? ' fresh' : ''}`));
}
// The game as a picture and a link, to send to a friend. The whole game is in the link, and the website opens it.
const sendGame = async b => { b.disabled = true; try { const [{ gamePicture, send }, { pack }] = await Promise.all([import('./lib/practice/card.js'), import('./lib/link.js')]), t = pack(R, /lichess/i.test(`${R.g.key} ${R.game.tags.Site}`) ? 'lichess' : /chess\.com/i.test(`${R.g.key} ${R.game.tags.Site}`) ? 'chess' : null), how = await send(await gamePicture(R), 'Retrospect', 'my-game', t && `https://aboudirazzo.uk/retrospect/#game=${t}`); b.textContent = /copied/.test(how) ? 'Picture saved, link copied' : 'Picture saved'; } catch { b.textContent = 'That did not work'; } finally { b.disabled = false; } };
const pictured = () => { const b = btn('Share', () => { const all = [gem(R), gem(R, R.me === 'w' ? 'b' : 'w')].filter(i => i >= 0); all.length ? choices(b, all) : sendGame(b); }, 'plain'); return b; };
// With a move worth showing, Share first asks: a video of it, or the picture.
function choices(b, all) {
  const had = document.querySelector('.choices'); if (had) return had.shut();
  const one = (name, text, small, act) => btn([icon(name), el('span', {}, text, el('small', { textContent: small }))], () => { box.shut(); act(); }), home = b.closest('.two');
  const box = el('div', { className: 'choices', role: 'menu' }, ...all.map(i => one('film', `Clip of ${R.game.moves[i].color === R.me ? 'your' : 'their'} ${R.kinds[i] === 'brilliant' ? 'brilliant move' : R.game.moves[i].san.includes('#') ? 'checkmate' : 'best move'}`, 'A short video', () => filming(i))), one('share', 'Picture and link', 'Your friend sees the whole game', () => sendGame(b)));
  const away = e => { if (!box.isConnected) return box.shut(); if (e.type === 'keydown' ? e.key !== 'Escape' : box.contains(e.target) || b.contains(e.target)) return; if (e.type === 'keydown') { e.stopImmediatePropagation(); b.focus(); } box.shut(); }; // Esc shuts only this, not the panel
  for (const c of box.children) c.setAttribute('role', 'menuitem'); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'true');
  box.shut = () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', away, true); box.remove(); b.setAttribute('aria-expanded', 'false'); };
  home.append(box); const at = box.offsetParent.getBoundingClientRect(), r = b.getBoundingClientRect(); box.style.bottom = `${at.bottom - r.top + 6}px`; box.style.right = `${Math.max(12, at.right - r.right - 20)}px`;
  addEventListener('pointerdown', away, true); addEventListener('keydown', away, true); box.firstChild.focus({ preventScroll: true }); appear(box);
}
// The clip being made, and then playing. Like the rest, it stays off while a game is running.
async function filming(i) {
  const now = R, mineNow = ++turn, over = () => turn !== mineNow || !shot.isConnected, again = () => { R = now; filming(i); }; if (!await free(await savedName(), mineNow, again)) return;
  const canvas = el('canvas'), shot = el('div', { className: 'shot' }, canvas), line = el('p', { role: 'status', textContent: 'Making your clip' }), fill = el('i'), bar = el('div', { className: 'bar' }, fill), row = el('div', { className: 'row' }), page = el('div', { className: 'clip' }, shot, line, bar, row); page.dataset.tall = 744;
  await flow(size, () => { view = null; progress(); $('refresh').hidden = $('import').hidden = true; backTo('Results', () => { turn++; flow(size, overview, true); }); show(page); }); if (over()) return;
  let got; try { got = await clip(now, i, document.querySelector('#sprite svg').outerHTML, canvas, p => { fill.style.width = `${p * 100}%`; }, over); } catch (e) { console.warn(e); if (!over()) { bar.style.visibility = 'hidden'; put(line, 'The clip could not be made here'); swap(row, btn('Try again', again, 'go')); } return; }
  if (!got || over()) return; const video = el('video', { src: got.url, loop: true, muted: true, playsInline: true, onclick: () => { video.paused ? video.play() : video.pause(); } }); video.setAttribute('aria-label', 'Your clip');
  video.onloadeddata = () => { if (over()) return; shot.replaceChildren(video); video.play().catch(() => { video.controls = true; }); }; video.load(); bar.style.visibility = 'hidden'; put(line, 'Ready for TikTok, Reels and Shorts');
  swap(row, btn([icon('download-simple'), 'Save the video'], () => { el('a', { href: got.url, download: got.name }).click(); put(line, 'Saved to your downloads'); }, 'go'));
}
const moment = i => { view = null; go(i + 1, false, true); };
// A move in the list: which piece, and where it goes.
const brief = m => [man(m.color + m.piece), m.san.startsWith('O-O') ? 'Castle' : `${m.captured ? 'takes ' : ''}${m.to}`];
const spent = i => R.game.spent[i] == null ? '' : clockText(R.game.spent[i]);
// Every move, White on the left and Black on the right. Only the moves that mattered carry their label; the card above names the rest.
const MATTERED = new Set(['brilliant', 'great', 'mistake', 'blunder']);
function moveList(onMove) {
  const rows = el('div', { className: 'rows' }), box = el('div', { className: 'list-moves', role: 'group' }, rows), cells = []; box.setAttribute('aria-label', 'Moves'); let row;
  R.full.forEach((m, i) => {
    if (m.color === 'w' || !row) { row = el('div', { className: 'turn' }, el('small', { textContent: m.before.split(' ')[5] }), m.color === 'b' ? el('span') : null); rows.append(row); }
    const k = R.kinds[i], c = el('button', { onclick: () => onMove(i + 1), tabIndex: -1 }, brief(m), spent(i) ? el('time', { textContent: spent(i) }) : null, MATTERED.has(k) ? sign(k) : null); c.setAttribute('aria-label', `${say(m)}. ${KINDS[k].name}${spent(i) ? `. ${spent(i)}` : ''}`); row.append(c); cells.push(c);
  });
  // The mark behind the current move slides from row to row.
  const here = el('i', { className: 'here' }), mark = jump => { const c = box.querySelector('[aria-current]'); here.style.opacity = +!!c; if (!c) return; if (jump) here.style.transition = 'none'; Object.assign(here.style, { width: c.offsetWidth + 'px', height: c.offsetHeight + 'px', transform: `translate(${c.offsetLeft}px,${c.offsetTop}px)` }); if (jump) { here.offsetWidth; here.style.transition = ''; } };
  rows.append(here);
  box.set = (p, glide) => {
    cells.forEach((c, i) => { const on = i === p - 1; c.tabIndex = on ? 0 : -1; on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); });
    mark(!glide); if (p) keep(); else box.scrollTop = 0;
  };
  // Keeps the row in view, with a little of what comes before and after, also when the list changes height.
  const keep = () => {
    const at = box.querySelector('[aria-current]')?.closest('.turn'), seen = box.clientHeight; if (!at || seen <= 0) return;
    const top = at.offsetTop, end = top + at.offsetHeight, gap = Math.min(34, Math.max(0, (seen - at.offsetHeight) / 2));
    if (top - gap < box.scrollTop) box.scrollTop = top - gap; else if (end + gap > box.scrollTop + seen) box.scrollTop = Math.min(top, end + gap - seen);
  };
  new ResizeObserver(() => { mark(true); keep(); }).observe(box);
  return box;
}
// The engine's score from your side: + is good for you.
function score(s) {
  const up = flip() ? -1 : 1; if (s.over) return s.over === 'mate' ? 'Checkmate' : 'Draw';
  if (s.mate !== undefined) return `${s.mate * up > 0 ? 'Mate' : 'Mated'} in ${Math.abs(s.mate)}`;
  const v = Math.round(s.cp * up / 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
}
// The same in a few letters, for beside your name under the board.
const brieflyScored = s => { const up = flip() ? -1 : 1; return s.over ? (s.over === 'mate' ? (s.mate * up > 0 ? 'Won' : 'Lost') : 'Draw') : s.mate !== undefined ? `${s.mate * up > 0 ? '' : '−'}M${Math.abs(s.mate)}` : score(s); };
// A bar of who is winning, beside the board, your share at the bottom. The stripe is what this move gained or lost you.
function evaluation() {
  const box = el('div', { className: 'eval', role: 'img', title: 'Who is winning, by Stockfish. Your share is at the bottom.' });
  box.score = el('em', { className: 'score', title: 'By Stockfish. + is good for you.' });
  box.set = (a, b) => {
    const from = mine(a) * 100, to = mine(b) * 100, low = Math.min(from, to), up = to > from;
    box.style.setProperty('--lo', low + '%'); box.style.setProperty('--hi', Math.max(from, to) + '%'); box.className = 'eval ' + (up ? 'up' : 'down'); put(box.score, brieflyScored(b));
    box.setAttribute('aria-label', `Stockfish evaluation, plus is good for you: ${score(a) === score(b) ? '' : `${score(a)}, then `}${score(b)}`);
  };
  return box;
}
// New words come in from just below. They start half there, so their place never looks empty.
const appear = (...parts) => { if (!calm.matches) parts.forEach(e => e.animate([{ opacity: .35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' })); };
const pill = k => el('span', { className: 'pill' }, sign(k), KINDS[k].name);
// The words about a move: which one, its label, its name and what it did. Always the same height, so nothing below them moves.
const heading = (k, over, text, more) => [el('div', { className: 'meta' }, el('span', { textContent: over }), k ? pill(k) : null), el('h1', { textContent: text, title: text }), more?.nodeType ? el('p', {}, more) : el('p', { textContent: more || '' })];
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
    const level = evaluation(), big = stage(level), title = el('div', { className: 'head' }), acts = el('div', { className: 'row acts' }), g = graph(p, go), moves = moveList(go);
    const b = { prev: btn(icon('caret-left'), () => go(view.p - 1), 'wide', 'Previous move'), next: btn(icon('caret-right'), () => go(view.p + 1), 'wide', 'Next move') };
    view = { big, title, level, acts, moves, g, b, skip: btn('', () => { const i = trail().find(i => i + 1 > view.p); if (view.trip) return go(view.trip); i === undefined ? R.walk ? $('back').click() : finish() : walkTo(i + 1); }, 'skip') }; big.addEventListener('click', () => { if (view?.trip) go(view.trip); });
    show(screen('review', 0, big, [title, acts, moves, g, el('div', { className: 'row steer' }, b.prev, b.next, view.skip)]));
  } else if (view.p === p && !view.better && !view.done && !view.trip) return;
  arrived();
  toResults(); view.p = p; view.better = null; view.done = false; scene.at(p); ahead(p); view.g.set(p); view.b.prev.disabled = p === 0; view.b.next.disabled = p === n; view.moves.set(p, !still && !flowing); actions(p);
  const undo = !still && from === p + 1 ? R.full[p] : null;
  if (!p) { view.big.set(board(R.game.fens[0], { flip: flip(), label: 'Starting position' }), 0, undo && gliding(undo, {}, true)); swap(view.title, ...heading(null, 'The start', 'Starting position', exploreFrom(0))); view.level.set(R.positions[0][0], R.positions[0][0]); return; }
  const i = p - 1, m = R.full[i], k = R.kinds[i], K = KINDS[k], f = flip(), own = m.color === R.me, ink = isBad(k) ? K.arrow : LAST, marks = { [m.from]: ink, [m.to]: ink }, clever = isBad(k) || k === 'book' ? null : seen(m, R.me), note = own && gift(k, m) || clever?.text; // arrows only where there is an idea to see
  view.big.set(board(m.after, { flip: f, marks: { ...marks, ...clever?.marks }, arrows: clever?.arrows, badge: [m.to, k], label: `${say(m)}. ${K.name}` }), p, still || from === p ? null : undo ? gliding(undo, marks, true) : gliding(m, marks));
  swap(view.title, ...heading(k, `Move ${m.before.split(' ')[5]}  ·  ${own ? 'You' : 'Opponent'}${spent(i) ? `  ·  ${spent(i)}` : ''}`, say(m), isBad(k) ? explain(R.game, R.positions, i, R.me).you : note ? el('span', {}, note, '  ·  ', exploreFrom(p)) : exploreFrom(p)));
  view.level.set(R.positions[i][0], R.positions[p][0]);
}
// A quiet way in to trying moves of your own.
function exploreFrom(p) { return new Chess(R.game.fens[p]).isGameOver() ? null : btn('Explore', () => playOn(p, 'explore'), 'link', 'Explore: try your own moves from here'); }
// Three buttons about the move, always in the same place. Those with nothing to show are greyed out.
function actions(p, on) {
  const i = p - 1, bad = p > 0 && isBad(R.kinds[i]), fine = p > 0 && /brilliant|great/.test(R.kinds[i]), x = bad || on ? explain(R.game, R.positions, i, R.me) : null, second = on && on === 'second', near = on ? secondLine(i) : [], long = on && (second ? near.length > 1 : x.ideal.length > 1 || x.idealMate > 1);
  const why = on ? btn('What follows', () => flow(size, () => second ? watch(i, true, near, 'After the second choice') : watch(i, true))) : x?.missed ? btn('Watch the mate', () => flow(size, () => watch(i, true))) : btn('Watch why', () => fine ? works(i, why) : flow(size, () => watch(i))), best = btn([icon('star'), 'Best move'], () => view.better && !second ? go(view.p) : better(), 'best'), can = bad && x.best && R.full[i].color === R.me, own = near.length ? btn('Second choice', () => second ? go(view.p) : better(true)) : p === R.game.moves.length && !can && !on && train.moments(R.g) ? btn([icon('arrow-clockwise'), 'Play it again'], () => playOn(p, 'replay'), '', 'Play this game again for a better score') : can || on || !p || p >= R.game.moves.length ? btn('Try it', () => flow(size, () => attempt(i)), 'go') : btn([icon('play'), 'Play on'], () => playOn(p), '', 'Play on from here, against the computer or a friend');
  why.disabled = on ? !long : !bad && !fine; best.disabled = !p || !C.betterThan(R.game, R.positions, i); best.setAttribute('aria-pressed', !!on && !second); if (near.length) own.setAttribute('aria-pressed', second); own.disabled = !can && own.textContent === 'Try it'; const film = p && !on && clippable(R, i) ? btn([icon('film'), 'Share clip'], () => filming(i), '', 'Share a short video of this move') : null; swap(view.acts, why, film && best.disabled ? film : best, film && !best.disabled ? film : own); // on a move worth showing, it takes the place of a button with less to do
}
// From here against the computer. Back returns to the same move.
async function playOn(p, what = 'play') { clearInterval(player); const now = R, mineNow = ++turn, again = () => { R = now; playOn(p, what); }; if (!await free(await savedName(), mineNow, again)) return; view = null; progress(); flow(size, () => train(what, what === 'replay' ? now.g : what === 'drill' ? 'game:' + now.g.key : { fen: now.game.fens[p], me: now.me, key: 'review', s: now.positions[p][0] }, () => flow(size, () => { R = now; go(p); }))); }
// On the way to the next mistake every move in between is played, so that you know how the game got there. A second press, or a click on the board, goes straight to it.
function walkTo(to) {
  if (view.better || view.done) { view.better = null; view.done = false; } clearInterval(player); let q = view.p; const all = between(to - 1 - q, calm.matches), root = view.big.closest('.two'); while (all[0] === 0) { all.shift(); q++; } if (!all.length) { view.p = null; return go(to); }
  const over = el('span'), h1 = el('h1'), no = m => m.before.split(' ')[5]; view.trip = to; root.classList.add('passing'); view.acts.inert = true; swap(view.title, el('div', { className: 'meta' }, over), h1, el('p')); swap(view.skip, el('span', { textContent: 'Skip' }), el('small', { textContent: `to move ${no(R.full[to - 1])}` })); view.b.next.disabled = false;
  const one = () => {
    const ms = all.shift(), m = R.full[q++], marks = { [m.from]: LAST, [m.to]: LAST }, slide = gliding(m, marks); if (ms < 300) slide.tone = ''; view.p = q; scene.at(q); view.b.prev.disabled = false; view.g.set(q); view.moves.set(q, ms > 300); view.level.set(R.positions[q - 1][0], R.positions[q][0]);
    h1.textContent = say(m); over.textContent = `Move ${no(m)}  ·  ${m.color === R.me ? 'You' : 'Opponent'}`; view.big.set(board(m.after, { flip: flip(), marks, label: say(m) }), q, { ...slide, ms: Math.min(500, ms * .8) }); player = setTimeout(all.length ? one : () => go(to), ms);
  }; one();
}
const arrived = () => { if (!view.trip) return; view.trip = null; view.big.closest('.two')?.classList.remove('passing'); view.acts.inert = false; };
// The button says which mistake is next, and ends when there are no more.
// The moves the button steps through: your mistakes, or one label you tapped in the results.
const NEXT = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, `Next ${['best', 'good', 'excellent'].includes(k) ? k + ' move' : k === 'book' ? 'opening move' : v.name.toLowerCase()}`])), marked = (k, c) => R.kinds.map((_, i) => i).filter(i => R.kinds[i] === k && R.game.moves[i].color === c), trail = () => R.walk ? marked(R.walk.k, R.walk.c) : R.errors;
function ahead(p) { const all = trail(), k = all.findIndex(i => i + 1 > p), n = all.length; view.skip.disabled = !n; swap(view.skip, ...(n && k < 0 ? [el('span', { textContent: R.walk ? 'Results' : 'Finish' })] : [el('span', { textContent: R.walk ? NEXT[R.walk.k] : 'Next mistake' }), el('small', { textContent: n ? `${k + 1} of ${n}` : 'none' })])); }
function finish() {
  const n = R.errors.length; if (view.better) go(view.p); view.done = true; view.skip.disabled = true;
  swap(view.title, el('div', { className: 'meta' }, el('span', { textContent: n === 1 ? 'Only one in this game' : `${n} in this game` }), icon('check-fat')), el('h1', { textContent: n === 1 ? 'That was your mistake' : 'That was your last mistake' }), el('p'));
  swap(view.acts, train.moments(R.g) ? btn('Play it again', () => playOn(view.p, 'replay')) : btn('Results', () => $('back').click()), btn('Practise these', () => playOn(view.p, 'drill'), 'go'));
}
// The engine's second choice, when it is about as good and not what was played.
function secondLine(i) { const [a, b] = R.positions[i]; return b?.pv?.[0] && b.pv[0] !== R.game.moves[i].uci && Math.abs(C.whiteChance(a) - C.whiteChance(b)) < .1 ? C.sanLine(R.game.fens[i], b.pv, 8) : []; }
// Shows the better move beside the one that was played, on the board as it was before. Any step goes back to the game.
function better(other) {
  const i = view.p - 1, x = explain(R.game, R.positions, i, R.me), [top1, top2] = R.positions[i], m = other ? secondLine(i)[0] : x.best, was = R.full[i], at = other ? top2 : top1; if (!m) return;
  view.better = m; view.level.set(at, at);
  view.big.set(board(m.before, { flip: flip(), arrows: [...path(was, KINDS[R.kinds[i]].arrow), ...path(m, BEST)], badge: [m.to, other ? 'good' : 'best'], turned: m.from, label: `${other ? 'Second choice' : 'Better'}: ${say(m)}. Played: ${say(was)}` }), i);
  swap(view.title, ...heading(other ? 'good' : 'best', `Move ${m.before.split(' ')[5]}  ·  ${other ? 'Second choice' : 'Better'}`, say(m), other ? `${score(at)}, best is ${score(top1)}` : x.better)); actions(view.p, other ? 'second' : true); if (!other && x.better !== 'Checkmate') reason(i, m); view.acts.children[other ? 2 : 1].focus({ preventScroll: true });
}
// Why the best move is the best, under its name: at once from what is known, and better once the engine has looked at what each side threatens. Only ever in a game that is over.
const known3 = new Map();
function reason(i, m, here = view, now = turn) {
  const fen = R.game.fens[i], [best, second] = R.positions[i], key = fen + best.pv[0], room = here.title.clientWidth / 7.2, put = (threat, plan) => reasons({ fen, best, second, threat, plan }).map(t => m.color === R.me ? t : facing(t)).reduce((t, r) => t && t.length + r.length > room ? t : `${t}${t ? ' ' : ''}${r}.`, ''), tell = t => { const p = here.title.querySelector('p'); if (t && p && turn === now && view === here && view.better === m) { p.textContent = p.title = t; } };
  if (known3.has(key)) return tell(known3.get(key)); const first = put(); if (!/^It (keeps|holds)/.test(first)) tell(first);
  (async () => { const e = await getEngine(), ask = async f => f ? (await e.search(f, 12, 1, 400))[0] : null, threat = await ask(pass(fen)); if (turn !== now || view !== here || view.better !== m) return; const plan = await ask(pass(C.sanLine(fen, best.pv, 1)[0].after)), t = put(threat, plan); known3.set(key, t); tell(t); })().catch(() => {});
}
addEventListener('keydown', e => {
  if (!view || $('app').hidden || e.target.closest?.('input,textarea') || !view.big.isConnected) return;
  const to = { ArrowLeft: view.p - 1, ArrowRight: view.p + 1, Home: 0, End: R.game.moves.length }[e.key]; if (to !== undefined) { e.preventDefault(); go(to, e.repeat); }
});
// Plays out what the move led to, or with `ideal` what the best play would have been.
// Why a brilliant or great move works. The engine is asked what happens when the piece is taken.
async function works(i, b) {
  const now = turn, here = view; b.disabled = true;
  try { const e = await getEngine(), o = await offer(R.full[i], R.positions[i + 1][0], R.me, async f => (await e.search(f, 15, 1, 900))[0]); if (turn === now && view === here && view.p === i + 1 && !view.better) flow(size, () => watch(i, true, o.line, o.text)); } catch { b.disabled = false; }
}
async function complete(line, mate) { // the engine sometimes stops short of the checkmate it has found, so it is asked to go on from there
  line = [...line]; const most = 2 * mate; let e;
  while (line.length < most && !line.at(-1).san.includes('#')) { e ??= await getEngine(); const s = (await e.search(line.at(-1).after, 18, 1, 1500))[0], more = s ? C.sanLine(line.at(-1).after, s.pv, most - line.length) : []; if (!more.length) break; line.push(...more); }
  return line;
}
function watch(i, ideal, whole, says) {
  clearInterval(player); view = null; toResults(); scene.at(i + 1);
  const x = explain(R.game, R.positions, i, R.me), mate = ideal ? x.idealMate : x.mated, line = whole || (ideal ? x.ideal : mate ? x.whole : x.line), title = says || (ideal ? x.better : x.you), me = R.me, foe = me === 'w' ? 'b' : 'w', mineMove = R.game.moves[i].color === me, big = stage(), now = el('div', { className: 'said' }), head = el('h1', { textContent: title }); let at = 0;
  const pic = (m, letters) => { const why = letters && seen(m, me); return board(m.after, { flip: flip(), letters, marks: { [m.from]: m.color === me ? BEST : LAST, [m.to]: m.color === me ? BEST : LAST, ...why?.marks }, arrows: letters ? why?.arrows || [] : [[m.from, m.to, m.color === me ? BEST : DARK]], label: say(m) }); };
  const frames = line.map((m, k) => { const b = el('button', { onclick: () => { clearInterval(player); set(k); } }, pic(m, false), el('em', { textContent: k + 1 })); b.setAttribute('aria-label', `Step ${k + 1}: ${say(m)}`); return b; });
  const prev = btn(icon('caret-left'), () => step(-1), 'sq', 'Step back'), next = btn(icon('caret-right'), () => step(1), 'sq', 'Step forward');
  const set = k => { at = Math.max(0, Math.min(line.length - 1, k)); prev.disabled = !at; next.disabled = at === line.length - 1; const m = line[at], ink = m.color === me ? BEST : LAST; big.set(pic(m, true), null, gliding(m, { [m.from]: ink, [m.to]: ink })); put(now, `${line[at].color === me ? 'You' : 'Them'}: ${say(line[at])}`); now.style.color = line[at].color === me ? 'var(--won)' : 'var(--ink)'; head.textContent = seen(m, me)?.text || title; frames.forEach((b, j) => j === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); const row = frames[at].parentNode; row?.scrollTo?.({ left: frames[at].offsetLeft - row.clientWidth / 2 + 38, behavior: 'smooth' }); };
  const on = () => { if (at < line.length - 1) player = setTimeout(() => { set(at + 1); on(); }, pause(line[at], me, 1700)); }, run = () => { clearInterval(player); set(0); on(); };
  const tally = (name, list, c) => el('div', { className: 'tally', role: 'img', 'aria-label': `${name}: ${list.map(p => WORD[p]).join(', ') || 'nothing'}` }, name, el('div', {}, list.length ? list.map(p => man(c + p)) : '–'));
  const step = d => { clearInterval(player); set(at + d); };
  show(screen('play', 0, big, [head, now, el('div', { className: 'frames' }, frames), el('div', { className: 'row' }, prev, btn('Replay', run, 'go'), next), x.settled && !ideal && !mate ? el('div', { className: 'row' }, tally('You take', mineMove ? x.took : x.lost, foe), tally('You lose', mineMove ? x.lost : x.took, me)) : null, btn('Done', () => moment(i))], 'play'));
  matchMedia('(prefers-reduced-motion: reduce)').matches ? set(0) : run();
  if (mate && !whole && !line.at(-1).san.includes('#')) complete(line, mate).then(all => { if (all.length > line.length && big.isConnected) watch(i, ideal, all); }).catch(() => {});
}
// A position without the piece on q, while it is in your hand.
const without = (fen, q) => { const rows = fen.split(' '); rows[0] = new Chess(fen).board().map((row, y) => row.map((p, x) => p && 'abcdefgh'[x] + (8 - y) !== q ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '1').join('').replace(/1+/g, n => n.length)).join('/'); return rows.join(' '); };
// Only positions from the finished game can be tried, one move at a time.
function attempt(i) {
  clearInterval(player); view = null; toResults(); scene.at(i);
  const fen = R.game.fens[i], best = R.positions[i][0], box = stage(), said = el('div', { className: 'said', role: 'status', textContent: 'Find a better move' }), after = R.errors.find(j => j > i), row = el('div', { className: 'row' }); let from = null, done = false, held = null;
  const all = new Chess(fen).moves({ verbose: true }), place = (e, s) => { const r = s.getBoundingClientRect(), edge = parseFloat(getComputedStyle(s).paddingLeft), part = v => (v - edge) / (r.width - 2 * edge) * 8; return [part(e.clientX - r.left), part(e.clientY - r.top)]; }, name = ([x, y]) => { x = Math.max(0, Math.min(7, Math.floor(x))); y = Math.max(0, Math.min(7, Math.floor(y))); if (flip()) { x = 7 - x; y = 7 - y; } return 'abcdefgh'[x] + (8 - y); };
  const to = q => { const some = all.filter(m => m.from === from && m.to === q); if (!some.length) return false; if (some.length === 1) judge(new Chess(fen).move(some[0].san)); else become(some); return true; };
  // A pawn that gets to the end: you choose what it becomes.
  const become = some => { done = true; put(said, 'What should it become?'); swap(row, ...['q', 'n', 'r', 'b'].map(t => btn(man(R.me + t), () => judge(new Chess(fen).move(some.find(m => m.promotion === t).san)), 'sq', WORD[t]))); row.firstChild.focus({ preventScroll: true }); };
  const draw = (f, o = {}) => { const s = board(f, { flip: flip(), ...o }); s.style.cursor = done ? 'default' : 'pointer'; s.style.touchAction = 'none'; box.set(s); };
  // Pressing picks a piece up. Let go where it was to tap the square instead.
  const pick = q => { from = new Chess(fen).get(q)?.color === R.me ? q : null; const marks = from ? { [from]: BEST } : {}; if (from) all.filter(m => m.from === from).forEach(v => marks[v.to] = 'var(--hint)'); draw(fen, { marks }); };
  const board1 = () => box.querySelector('.board'), drop = () => { held?.piece?.remove(); held = null; };
  box.addEventListener('pointerdown', e => { const s = e.target.closest?.('.board'); if (done || held || e.button || !s) return; const q = name(place(e, s)); if (from && from !== q && to(q)) return; const again = from === q; pick(q); if (from) { held = { q, again, x: e.clientX, y: e.clientY, id: e.pointerId }; try { box.setPointerCapture(e.pointerId); } catch {} } });
  box.addEventListener('pointermove', e => { if (!held || e.pointerId !== held.id) return; if (!held.piece) { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return; const p = new Chess(fen).get(held.q), w = board1().getBoundingClientRect().width / 8; draw(without(fen, held.q), { marks: Object.fromEntries([[held.q, BEST], ...all.filter(m => m.from === held.q).map(m => [m.to, 'var(--hint)'])]) }); held.piece = el('div', { className: 'held', style: `width:${w}px;height:${w}px` }, man(p.color + p.type)); document.body.append(held.piece); } held.piece.style.translate = `${e.clientX}px ${e.clientY}px`; });
  box.addEventListener('pointerup', e => { if (!held || e.pointerId !== held.id) return; const h = held, q = name(place(e, board1())); drop(); if (h.piece) { if (q === h.q || !to(q)) pick('-'); } else if (h.again) pick('-'); }); box.addEventListener('pointercancel', drop);
  const title = el('h1', { textContent: 'Your turn' }), again = () => btn('Again', () => attempt(i), 'go');
  async function judge(m) {
    done = true; from = null; sound(tone(m.san)); draw(m.after, { marks: { [m.from]: LAST, [m.to]: LAST } }); put(said, 'Checking…'); swap(row, btn('Done', () => moment(i)), again());
    try {
      const c = new Chess(m.after), s = c.isCheckmate() ? { over: 'mate', mate: R.me === 'w' ? 1 : -1, pv: [] } : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : (await (await getEngine()).search(m.after, 15, 1, 1500))[0];
      const uci = m.from + m.to + (m.promotion || ''), lost = uci === best.pv[0] ? 0 : mine(best) - mine(s), ok = lost < .03 || uci !== R.game.moves[i].uci && C.asGood(mine(best), mine(s)), color = KINDS[uci === best.pv[0] ? 'best' : ok ? 'good' : lost < .1 ? 'inaccuracy' : 'blunder'].color, r = C.sanLine(m.after, s.pv, 1)[0];
      swap(said, icon(lost === 0 || ok ? 'check-fat' : 'x'), el('span', { textContent: uci === best.pv[0] ? 'Best move!' : ok ? `Good. The best was ${say(C.sanLine(fen, best.pv, 1)[0]).replace(/^./, c => c.toLowerCase())}` : lost < .1 ? 'Close, but not quite' : 'Not that one' })); put(title, say(m)); said.style.color = !ok && lost < .1 ? '' : color; sound(ok ? 'right' : 'wrong');
      draw(m.after, { marks: { [m.from]: color, [m.to]: color }, arrows: !ok && r ? [[r.from, r.to, DARK]] : [] }); if (ok && after !== undefined) swap(row, btn('Done', () => moment(i)), btn('Try the next one', () => attempt(after), 'go'));
    } catch (e) { put(said, e.message); }
  }
  draw(fen); row.replaceChildren(btn('Show me', () => { view = null; flow(size, () => { go(i + 1); better(); }, true); }), btn('Done', () => moment(i))); show(screen('try', 0, box, [title, said, row], 'try'));
}

// ---------- Choosing a game ----------
let turn = 0; // goes up whenever the screen moves on, so an older search cannot take it over
const wait = text => note(text, '', el('div', { className: 'bar wait' }, el('i')));
const same = (a, b) => a?.toLowerCase() === b?.toLowerCase();
// Each site has its own username. A panel belongs to the site it is on; in its own tab it is the one last used.
const SITES = { chess: 'Chess.com', lichess: 'Lichess' }, NAMES = { chess: 'user', lichess: 'lichess' }; let site = kind === 'lichess' ? 'lichess' : 'chess';
const settled = alone ? chrome.storage.local.get('site').then(s => { if (SITES[s.site]) site = s.site; }) : Promise.resolve();
const source = () => site === 'lichess' ? L : G, ofLichess = pgn => /^\[Site "https:\/\/lichess\.org/m.test(pgn);
const savedName = async () => { await settled; return (await chrome.storage.local.get(NAMES[site]))[NAMES[site]]; };
// Games you are still playing, on either site, and the one on this page. Any of them keeps everything off. Answers with what to say, or nothing.
async function playing(name) {
  await settled; const names = await chrome.storage.local.get(['user', 'lichess']); if (name) names[NAMES[site]] ||= name;
  if (kind === 'lichess' && pageGame) { const g = await L.byId(pageGame); if (g && !g.over) return 'This game is still being played. Come back when it is over.'; }
  if (names.user && (await G.runningGames(names.user)).length) return 'You have a Daily game running. This stays off until it ends.';
  if (names.lichess && (await L.runningGames(names.lichess)).length) return 'You have a game running on Lichess. This stays off until it ends.';
}
const saveName = user => chrome.storage.local.set({ [NAMES[site]]: user });
function askName(problem) {
  turn++;
  const input = el('input', { autocomplete: 'off', spellcheck: false, id: 'user' }); input.setAttribute('aria-label', `Your ${SITES[site]} username`); const other = site === 'chess' ? 'lichess' : 'chess';
  const form = el('form', { className: 'row', onsubmit: async e => { e.preventDefault(); const u = input.value.trim(); if (!/^[\w-]{2,40}$/.test(u)) return askName('Check the spelling.'); wait('Checking'); try { if (!await source().playerExists(u)) return askName('No player with that name.'); } catch (x) { return askName(x.message); } await saveName(u); start(); } }, input, btn('Save', null, 'go'));
  note(`Your ${SITES[site]} username`, problem || `Used only to ask ${SITES[site]} for your public games. It stays in this browser and goes nowhere else.`, form, alone ? btn(`I play on ${SITES[other]}`, async () => { site = other; await chrome.storage.local.set({ site }); start(); }) : null); input.focus();
}
// One tap instead of typing. `then` gets the chosen name.
function askWhich(names, title, then) {
  turn++;
  note(title, `Your name is kept in this browser and used only to ask ${SITES[site]} for your public games.`, el('div', { className: 'row' }, names.map(n => btn(n, () => then(n), 'name'))));
}
const side = (g, user) => same(g.white?.username, user) ? 'w' : 'b';
// A finished game from Chess.com's own Share menu, by Import current or by pressing Ctrl+V (Cmd+V on a Mac).
async function pasted(pgn) {
  pgn = G.withResult(pgn); const t = C.readTags(pgn);
  if (!G.hasEnded(t) || !t.White || !t.Black) { turn++; return note('No finished game there', 'That game has not ended yet.', btn('Back', start, 'go')); }
  const names = [t.White, t.Black], user = await savedName();
  const open = async name => {
    const mineNow = ++turn; working();
    try { const why = await playing(name); if (turn !== mineNow) return; if (why) return paused(why); } catch (e) { return turn === mineNow && note('That did not work', e.message, btn('Try again', () => pasted(pgn), 'go')); }
    const me = same(name, t.White) ? 'w' : 'b'; await keepGame(pgn, me).catch(() => {}); if (turn === mineNow) look(pgn, me);
  };
  if (!user) return askWhich(names, 'Which one is you?', async n => { if (ofLichess(pgn) === (site === 'lichess')) await saveName(n); open(n); });
  const me = names.find(n => same(n, user)); me ? open(me) : askWhich(names, 'Whose side?', open);
}
// Presses Share on the page for you and takes the finished game's PGN, with its clock times.
let importing = null, imported = 0; // the one import under way: stopping the screen does not stop it, so a second press waits for the same one
async function importCurrent() {
  if (!can) return;
  const mineNow = ++turn; working();
  const got = await (importing ??= chrome.runtime.sendMessage('import').catch(() => null)); importing = null; imported = Date.now(); if (turn !== mineNow) return;
  if (got?.pgn) return pasted(got.pgn);
  note('Import did not work', `Could not find the ${got?.missing || 'page'} here. Open your finished game, then try again.`, btn('Try again', importCurrent, 'go'), btn('Other games', () => pick()), paste());
}
// The end-of-game pop-up has appeared. The address may be the same as for the game before, so an old review makes way.
async function gameOver() {
  if (site === 'lichess' || importing || Date.now() - imported < 5000) return; // opening Share can hide the pop-up and bring it back
  const mineNow = ++turn, auto = can && (await chrome.storage.local.get('autoAnalyse')).autoAnalyse; if (turn !== mineNow) return; R = null; replay = null; refresh = blank; settings(false);
  if (auto) { scene.load(); working(); } else if (size === 'small') blank(); else flow(size, () => { if (turn === mineNow) blank(); }); // with automatic analysis the panel opens on the loading screen
  if (await opensItself()) peep(); else if (size === 'small') $('dot').hidden = false;
  if (!can && pageGame && turn === mineNow) return start(); // waits until Chess.com lists the game, then opens it
  if (!auto) return;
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
// Every finished game: the public list, and the ones imported here.
async function everyGame(user) {
  const kept = (await keptGames()).map(([key, g]) => ({ key, ...g })).filter(g => /^\[Event "Retrospect"/.test(g.pgn) || ofLichess(g.pgn) === (site === 'lichess')), listed = (await source().finishedGames(user)).filter(g => g.rules === 'chess').map(g => {
    const r = g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2', me = side(g, user); return { key: g.url, pgn: g.pgn, me, rating: (me === 'w' ? g.white : g.black).rating, foe: (me === 'w' ? g.black : g.white).rating, white: g.white.username, black: g.black.username, result: r, fen: g.fen, at: g.end_time * 1000, control: g.time_control };
  }); listed.forEach(g => names.set(gameName(g), g.key)); await store.ready;
  for (const g of kept) { const key = names.get(gameName(g)), had = store.get('done:' + g.key); if (key && had && !store.get('done:' + key)) store.set('done:' + key, had); } // reviewed from the page, before the list had it
  return { listed, kept: kept.filter(g => !names.has(gameName(g))) };
}
// ---------- Practice ----------
const train = practice.panel({
  source: () => source(),
  free: async () => free(await savedName(), turn, toPractice),
  show: host => { $('refresh').hidden = $('import').hidden = true; if ($('app').firstElementChild !== host) show(host); }, back: (text, act) => backTo(text, act), pick: () => pick(), getEngine, judged, user: () => store.get(NAMES[site]), yearGames: (y, told, stop) => source().yearGames(store.get(NAMES[site]), y, told, stop),
  // A game played here, against the computer or a friend, goes on to its review like any other.
  finish({ san, result, me, two, done }) {
    const go = async side => {
      const user = await savedName() || 'You', other = two ? 'Friend' : 'Computer', [white, black] = side === 'w' ? [user, other] : [other, user], d = new Date().toISOString(), pgn = `[Event "Retrospect"]\n[White "${white}"]\n[Black "${black}"]\n[Date "${d.slice(0, 10).replace(/-/g, '.')}"]\n[UTCDate "${d.slice(0, 10).replace(/-/g, '.')}"]\n[UTCTime "${d.slice(11, 19)}"]\n[Result "${result}"]\n\n${san.map((m, i) => i % 2 ? m : `${i / 2 + 1}. ${m}`).join(' ')} ${result}`;
      if (!await free(user, turn, () => go(side))) return; await keepGame(pgn, side).catch(() => {}); done(); turn++; look(pgn, side); };
    two ? askWhich(['White', 'Black'], 'Which side were you?', n => go(n === 'White' ? 'w' : 'b')) : go(me);
  },
  games: async () => { const { listed, kept } = await everyGame(await savedName()); return [...listed, ...kept].sort((a, b) => b.at - a.at); },
  look: (g, p, from) => { turn++; look(g.pgn, g.me, p, from); },
});
// Nothing to practise with while a game is running, nor when that can't be checked.
async function free(user, mineNow, again) {
  try { const why = await playing(user); if (turn !== mineNow) return false; if (why) { R = view = null; backTo(); paused(why, again); return false; } return true; }
  catch (e) { if (turn === mineNow) { R = view = null; backTo(); note('That did not work', e.message, btn('Try again', again, 'go')); } return false; }
}
async function toPractice(what, arg) {
  if (typeof what !== 'string') what = arg = undefined;
  const user = await savedName(), mineNow = ++turn; if (!user) return askName(); if (!await free(user, mineNow, () => toPractice(what, arg))) return;
  clearInterval(player); R = null; view = null; via = null; replay = null; refresh = toPractice; progress(); $('refresh').hidden = $('import').hidden = true; const wide = size === 'peek' ? 'board' : size; flow(wide, () => train(what, arg));
}
async function pick() {
  const user = await savedName(), mineNow = ++turn; if (!user) return askName(); R = null; view = null; replay = null; refresh = pick; clearInterval(player); wait('Finding your games'); appear($('app'));
  try {
    const why = await playing(user); if (turn !== mineNow) return; if (why) return paused(why);
    const { listed, kept } = await everyGame(user); if (turn !== mineNow) return; backTo();
    const games = [...listed.slice(0, 24), ...kept.slice(0, 60)].sort((a, b) => b.at - a.at);
    const card = g => gameCard(g, () => { turn++; look(g.pgn, g.me); });
    show(el('div', { style: 'display:grid;gap:14px' }, btn([el('span', {}, el('b', { textContent: 'Practice' }), el('small', { textContent: 'Your own mistakes, a few minutes a day' })), icon('caret-right')], toPractice, 'go to-practice'), el('div', { className: 'row starts' }, btn([icon('play'), store.get('live')?.moves?.length ? 'Keep playing' : 'Play a game'], () => toPractice('play', { fresh: true })), /^(0|11)$/.test(new Date().getMonth()) ? btn([icon('sparkle'), `Your ${new Date().getFullYear() - (new Date().getMonth() < 11)}`], () => toPractice('year')) : null), el('h1', { textContent: 'Pick a finished game' }), games.length ? el('div', { className: 'list' }, games.map((g, i) => { const c = card(g); c.style.setProperty('--i', Math.min(i, 14)); return c; })) : el('div', { textContent: 'No finished games found.' }), paste(), btn(`Not ${user}?`, () => askName())));
  } catch (e) { if (turn === mineNow) note('That did not work', e.message, btn('Try again', () => pick(), 'go')); }
}
const paused = (why, again = start) => (refresh = again, note('Paused', why, btn('Check again', () => again(), 'go')));
// Game tabs are titled "Chess: one vs two - Chess.com". Like the address, the title comes from the browser, not from the page.
async function inTitle() { const t = alone ? null : await chrome.tabs.getCurrent(); return /([\w-]{2,40})(?: \(\d+\))? vs\.? ([\w-]{2,40})/.exec(t?.title || '')?.slice(1) || []; }
async function start() {
  if (kind === 'play' && !alone) return blank(); // the address does not say which game, so it waits for Analyse
  if (kind === 'lichess' && pageGame && !alone) return onLichess();
  const user = await savedName(), players = kind === 'lichess' ? [] : await inTitle(); refresh = start;
  if (!user) return players.length ? askWhich(players, 'Which one is you?', async n => { await saveName(n); start(); }) : askName();
  if (!pageGame) return pick();
  if (players.length && !players.some(n => same(n, user))) return askWhich(players, 'Whose side?', n => find(n, user));
  find(user, user);
}
// The game on this Lichess page. Lichess has it the moment it ends, so there is nothing to wait for.
async function onLichess() {
  const user = await savedName(), mineNow = ++turn; refresh = onLichess; wait('Finding this game');
  try {
    const why = await playing(user), g = why ? null : await L.byId(pageGame); if (turn !== mineNow) return; if (why) return paused(why);
    if (!g) return user ? pick() : askName(); if (g.rules !== 'chess') return note('Standard chess only', 'Variants do not work yet.', btn('Other games', () => pick(), 'go'));
    const both = [g.white.username, g.black.username], open = n => { turn++; look(g.pgn, side(g, n)); }; if (!user) return askWhich(both, 'Which one is you?', async n => { if (/^[\w-]{2,40}$/.test(n) && n !== 'Anonymous') await saveName(n); open(n); });
    both.some(n => same(n, user)) ? open(user) : askWhich(both, 'Whose side?', open);
  } catch (e) { if (turn === mineNow) note('That did not work', e.message, btn('Try again', onLichess, 'go')); }
}
// Seconds between checks while the game reaches the published data: about twenty minutes in all.
const CHECKS = [5, 5, 10, 10, 10, 20, 20, 30, 30, 60, 60, 60, 90, 90, 90, 120, 120, 120, 120];
// Opens the game in this tab from the point of view of `name`, waiting for it if it has only just ended.
async function find(name, user) {
  const mineNow = ++turn, here = g => G.isGame(g, kind, pageGame), again = () => find(name, user); refresh = again; wait('Finding this game');
  try {
    const why = await playing(user); if (turn !== mineNow) return; if (why) return paused(why);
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
allowed.then(() => fetch('pieces.svg')).then(r => r.text()).then(t => { $('dot').append(icon('check-fat')); $('sprite').append(document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true)); scene.make(t); document.querySelectorAll('.logo').forEach(l => l.replaceWith(crisp(svg('svg', { viewBox: '0 0 40 40', class: 'logo', 'aria-hidden': 'true' }, svg('use', { href: '#ln' }))))); if (alone || now) start(); if (!alone) move('where'); });
// The game the panel was showing when its knight was pressed.
