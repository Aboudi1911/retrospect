// Retrospect for phones. The chess, the wording, the labels and the themes come from the extension (lib/ and themes.css, unchanged).
import { Chess } from './lib/chess.js';
import * as C from './lib/core.js';
import * as G from './lib/games.js';
import { analyse } from './analyse.js';
import { explain } from './lib/captions.js';
import { KINDS, kindOf, isBad } from './lib/kinds.js';
import { say } from './lib/words.js';
import { repaint } from './lib/paint.js';
import { THEMES } from './lib/themes.js';
import { clockText } from './lib/times.js';
import * as store from './store.js';
import { el, svg, btn, man, board, path, gliding, stage, ring, icon, sign, calm } from './draw.js';
import { opening } from './opening.js';
import { change, unfold } from './morph.js';
import * as flow from './flow.js';
import { learn, knows, records, goal, GOALS, RUN } from './habits.js';
import { left } from './today.js';
import { practice } from './practice.js';
import { playing } from './play.js';
import { roll } from './lib/reel.js';
import { swap, tell, open as unfurl, shake } from './lib/swap.js';

const app = document.getElementById('app'), BEST = 'var(--better-move)', LAST = 'var(--last)', DARK = 'var(--reply)';
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, WORD = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const same = (a, b) => a?.toLowerCase() === b?.toLowerCase(), flip = () => R.me === 'b', mine = s => R.me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s);
let R = null; // the game being reviewed
let games = null; // your list, once it has been fetched
let turn = 0; // goes up whenever the screen changes, so slower work for an older one can tell it is out of date

addEventListener('hashchange', () => { if (/^#try=/.test(location.hash)) location.reload(); });
// ---------- Moving between screens. The phone's own Back works too. ----------
const SCREENS = { home, games: list, paste, results, review, settings };
const TITLES = { games: 'Games', working: 'Analysing', results: 'Results', review: 'Review', drill: 'Practice' };
function show(name, cls, ...kids) {
  turn++; clearInterval(player); shut(); const old = app.lastElementChild, now = el('div', { className: `view ${name} ${cls}` }, ...kids), pair = old && (now.matches('.games') ? old.matches('.home') : now.matches('.home') && old.matches('.games'));
  let moved = false; if (pair) { flow.leave(); moved = change(app, old, now); } else { change.stop(); flow.pass(app, old, now); } tint(now);
  const h = now.querySelector('h1')?.textContent, title = TITLES[name] || h; document.title = title && title !== 'Retrospect' ? `${title} · Retrospect` : 'Retrospect'; now.tabIndex = -1; if (old && !now.contains(document.activeElement)) now.focus({ preventScroll: true }); return moved; // screen readers and the keyboard follow along
}
const tint = v => { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue(v.matches('.dark') || v.querySelector('.band') ? '--field' : '--paper').trim(); };
function open(name, arg, replace) { history[replace ? 'replaceState' : 'pushState']({ name, arg, depth: (history.state?.depth || 0) + !replace }, ''); SCREENS[name](arg); }
// Goes to a screen behind this one: back if it is the one before, otherwise straight there.
function back(name) { if (history.state?.depth) history.back(); else open(name, null, true); }
addEventListener('popstate', e => { const { name, arg } = e.state || { name: 'home' }; if (sheet && sheet.over === e.state?.depth && name !== 'settings') return shut(); // the screen is still there, under Settings
  if (/results|review/.test(name) && !R) return open('home', null, true); (SCREENS[name] || home)(arg); });
const top = (text, to, cog = true) => el('div', { className: 'top' }, btn([icon('arrow-left'), text], () => back(to), 'plain'), cog ? gear() : null);
const gear = () => btn(icon('gear-six', { class: 'icon big' }), () => open('settings'), 'plain cog', 'Settings');
const logo = () => el('span', { className: 'logo' }, man('wn'));
const art = () => el('img', { className: 'art', alt: '', src: `art/${document.documentElement.dataset.theme}.webp`, decoding: 'async' });
const clip = () => { const s = svg('svg', { viewBox: '0 0 24 24', class: 'icon', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, svg('rect', { x: 5, y: 5, width: 14, height: 16, rx: 3 }), svg('path', { d: 'M9 5V3.5h6V5' })); return s; };
function problem(title, text, ...more) { show('notice', 'paper', top('Back', 'home', false), el('div', { className: 'middle' }, el('h1', { textContent: title }), text ? el('p', { className: 'quiet', textContent: text }) : null, ...more)); }

// ---------- First screen ----------
function home(trouble) {
  const user = store.get('user'), brand = el('div', { className: 'brand' }, logo(), el('div', {}, el('h1', { textContent: 'Retrospect' }), el('p', { textContent: 'Learn from your own games' })));
  if (!user || trouble?.change) {
    const input = el('input', { id: 'user', type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: false, enterKeyHint: 'go', placeholder: 'username', value: trouble?.name || '' }), said = el('div', { className: 'problem', role: 'status' }), send = el('button', { className: 'light', textContent: 'Show my games' });
    input.setAttribute('autocorrect', 'off');
    const form = el('form', { onsubmit: async e => {
      e.preventDefault(); const name = input.value.trim().replace(/^@/, ''), now = turn; if (!/^[\w-]{2,40}$/.test(name)) { tell(said, name ? 'Check the spelling.' : 'Type your username first.'); shake(input); return input.focus(); }
      send.disabled = true; tell(said, 'Checking…');
      try { const found = await G.playerExists(name); if (turn !== now) return; if (!found) { tell(said, 'No player with that name.'); shake(input); } else { store.set('user', name); games = null; history.replaceState({ name: 'home', depth: history.state?.depth || 0 }, ''); input.blur(); return open('games'); } } catch (x) { if (turn !== now) return; tell(said, x.message); }
      send.disabled = false;
    } }, el('label', { htmlFor: 'user', textContent: 'Your Chess.com username' }), input, send, btn([clip(), 'Paste a game'], () => open('paste'), 'shade'), said);
    return show('home', 'dark', art(), brand, form);
  }
  const slot = el('div', {}, el('div', { className: 'latest ghost' })), now = turn + 1;
  show('home', 'dark', art(), el('div', { className: 'brand' }, ...brand.childNodes), el('div', { className: 'me' }, el('div', {}, el('b', { textContent: user }), goal(user) ? el('small', { textContent: `Next game: ${GOALS[goal(user).kind].replace(/^./, c => c.toLowerCase())}` }) : null), btn('Change', () => home({ change: true }), 'plain')), slot,
    el('div', { className: 'pair' }, btn('Games', () => open('games'), 'shade', 'All my games'), btn(['Practice', el('small', { textContent: left(user) ? left(user) < 5 ? `${left(user)} left today` : 'Five for today' : 'Done for today' })], () => open('practice'), 'shade two', 'Practice')));
  fetchGames().then(all => {
    backfill(all); if (turn !== now) return; const g = all[0]; if (!g) return swap(slot, el('p', { className: 'quiet', style: 'height:108px;display:grid;place-items:center', textContent: 'No finished games yet.' }));
    const [word] = outcome(g), b = btn([thumb(g), el('span', { className: 'who' }, el('em', { className: outcome(g)[1], textContent: `Latest game: ${word.toLowerCase()}` }), el('b', { textContent: foe(g) }), el('small', { textContent: [pace(g), when(g.at)].filter(Boolean).join('  ·  ') })), el('span', { className: 'act', textContent: 'Review' })], () => look(g), `latest ${outcome(g)[1] || 'drew'}`); b.dataset.key = g.key; swap(slot, b);
  }, e => { if (turn === now) swap(slot, btn([el('span', { className: 'who' }, el('b', { textContent: 'Could not get your games' }), el('small', { textContent: e.message })), el('span', { className: 'act', textContent: 'Try again' })], () => home(), 'latest trouble')); });
}

// Games reviewed before this was kept are read once more, quietly, one at a time.
let filling = false, filled = null;
function backfill(all, then) { if (then) filled = then; if (filling) return; filling = true; let some = false; const rest = all.filter(g => store.get('done:' + g.key) && !knows(g.key)), one = () => { const g = rest.shift(); if (!g) { filling = false; if (some) filled?.(); filled = null; return; } try { const game = C.loadGame(g.pgn), had = store.get('look:' + C.gameId(game)); if (had) { learn(judged(g, game, had.positions)); some = true; } } catch {} setTimeout(one, 60); }; setTimeout(one, then ? 50 : 1500); }

// ---------- Your games ----------
const outcome = g => g.result === '1/2-1/2' ? ['Draw', ''] : (g.result === '1-0') === (g.me === 'w') ? ['Won', 'won'] : ['Lost', 'lost'];
const foe = g => (g.me === 'w' ? g.black : g.white) || 'Opponent', thumb = g => board(g.fen, { flip: g.me === 'b', letters: false, label: 'Final position' });
const pace = g => { const m = /^(\d+)(?:\+(\d+))?$/.exec(g.control || ''); if (/\//.test(g.control || '')) return 'Daily'; if (!m) return ''; const t = m[1] >= 60 ? `${+(m[1] / 60).toFixed(1)}` : `${m[1]}s`; return m[2] ? `${t} | ${m[2]}` : m[1] >= 60 ? `${t} min` : t; };
function when(at) {
  const d = new Date(at), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), ago = Math.round((day(new Date()) - day(d)) / 864e5);
  return ago <= 0 ? `Today, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ago === 1 ? 'Yesterday' : ago < 7 ? d.toLocaleDateString([], { weekday: 'long' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}
let fetching = null;
// The public list, and the games pasted on this phone. Kept for a minute, as Chess.com does.
function fetchGames() {
  const user = store.get('user'); if (games && games.user === user && Date.now() - games.got < 6e4) return Promise.resolve(games.all);
  if (fetching?.user === user) return fetching.done;
  const done = (async () => {
    const listed = (await G.finishedGames(user)).filter(g => g.rules === 'chess').map(g => ({ key: g.url, pgn: g.pgn, me: same(g.white.username, user) ? 'w' : 'b', rating: (same(g.white.username, user) ? g.white : g.black).rating, white: g.white.username, black: g.black.username, result: g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2', fen: g.fen, at: g.end_time * 1000, control: g.time_control }));
    const id = g => [g.white, g.black, g.fen.split(' ')[0]].join().toLowerCase(), known = new Set(listed.map(id));
    const all = [...listed.slice(0, 30), ...store.all('game:').map(([, g]) => g).filter(g => !known.has(id(g)))].sort((a, b) => b.at - a.at); games = { user, all, every: [...listed, ...all.filter(g => !listed.includes(g))], got: Date.now() }; return all;
  })().finally(() => { fetching = null; });
  fetching = { user, done }; return done;
}
const gameCard = g => { const [word, cls] = outcome(g), had = store.get('done:' + g.key); const b = btn([thumb(g), el('span', { className: 'who' }, el('em', { className: cls, textContent: word }), el('b', { textContent: foe(g) }), el('small', { textContent: [pace(g), when(g.at)].filter(Boolean).join('  ·  ') })), had ? el('span', { className: 'done', title: 'Your accuracy' }, `${had.score}%`) : null, icon('caret-right')], () => look(g), `game ${cls || 'drew'}`); b.dataset.key = g.key; return b; };
let scrolled = 0; // how far down your games you were
function list() {
  const user = store.get('user'); if (!user) return open('home', null, true);
  const box = el('div', { className: 'list' }, [1, 2, 3, 4].map(() => el('div', { className: 'ghost' }))), now = turn + 1; let waited = false; // whether the list had to be fetched first
  const moved = show('games', 'paper', el('div', { className: 'band' }, art(), el('div', { className: 'top' }, btn([logo(), 'Retrospect'], () => history.state?.depth === 1 ? history.back() : open('home'), 'plain name serif', 'Retrospect, first screen'), gear()), el('h1', { textContent: user }), btn('Change', () => open('home', { change: true }), 'plain')), box,
    el('div', { className: 'foot' }, btn([clip(), 'Paste a game'], () => open('paste'))));
  document.querySelector('.band .plain:last-child').style.position = 'relative';
  setTimeout(() => { waited = !box.querySelector('.game'); }, 60);
  fetchGames().then(all => {
    if (turn !== now) return; if (!all.length) return swap(box, el('div', { className: 'middle' }, el('p', { className: 'quiet', textContent: 'No finished games yet.' })));
    box.replaceChildren(...all.map(gameCard)); if (moved || waited) scrolled = 0; else box.scrollTop = scrolled; box.onscroll = () => { scrolled = box.scrollTop; }; if (moved || waited) unfold(box, moved && !waited ? 230 : 0);
  }, e => { if (turn === now) swap(box, el('div', { className: 'middle' }, el('h1', { textContent: 'That did not work' }), el('p', { className: 'quiet', textContent: e.message }), btn('Try again', list, 'go'))); });
}

// ---------- Practice, in practice.js ----------
let via = false; // the review was opened at one move from there, so Back goes back there
const lend = { card: async o => { const { card, send } = await import('./card.js'); await send(await card(o, store.get('user')), o.name); }, lastView: () => app.lastElementChild, show, open, back, top, look, foe, when, gameCard, fetchGames, backfill, rating: () => games?.every.find(g => g.rating)?.rating, answers, getEngine: () => getEngine(), everyGame: () => games?.every || [], turn: () => turn }; lend.playing = playing(lend); SCREENS.play = lend.playing.play; Object.assign(SCREENS, practice(lend));

// ---------- Paste a game ----------
function paste() {
  const area = el('textarea', { spellcheck: false, placeholder: 'Paste here' }), said = el('p', { className: 'problem', role: 'status' }), file = el('input', { type: 'file', hidden: true, onchange: async () => { const f = file.files[0]; if (f) take(await f.text()); } });
  area.setAttribute('aria-label', 'Your game as PGN'); area.hidden = true; area.addEventListener('input', () => { if (/\]\s[\s\S]*\d\.\s*\S/.test(area.value)) take(area.value); });
  const share = svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, ...[[6, 12], [17, 6], [17, 18]].map(([cx, cy]) => svg('circle', { cx, cy, r: 2.6 })), svg('path', { d: 'M8.4 10.8L14.700 7.300M8.4 13.200l6.300 3.500' }));
  const line = d => svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'aria-hidden': 'true' }, svg('path', { d })), glass = line('M15.500 15.500L20.500 20.500M4 10.500a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0'), dots = line('M4 7h16M4 12h16M4 17h16');
  const setup = el('div', { className: 'setup' }, board('8/8/8/8/8/8/8/8 w - - 0 1', { letters: false, label: 'Your game goes here' }));
  const take = text => { const t = pasted(text); if (t) { tell(said, t); area.value = ''; if (!/…$/.test(t)) shake(said); } };
  const press = async () => { let text = ''; try { text = await navigator.clipboard.readText(); } catch { unfurl(area, true); unfurl(setup, false); area.focus(); tell(said, 'Hold your finger in the box, then choose Paste.'); return; } take(text); };
  show('paste', 'paper', top('Back', store.get('user') ? 'games' : 'home', false), el('h1', { textContent: 'Paste a game' }), el('div', { className: 'steps' }, (/android/i.test(navigator.userAgent) ? [[dots, 'More'], ['PGN', 'Export PGN'], [clip(), 'Copy']] : [[glass, 'Analysis'], [share, 'Options, Share'], [clip(), 'Copy']]).map(([pic, text], i) => el('div', {}, el('span', {}, pic), `${i + 1}. ${text}`))), el('p', { className: 'quiet', textContent: 'In the Chess.com app, on your finished game.' }), el('p', { className: 'never' }, sign('inaccuracy'), 'Never paste a game you are still playing'), area, said, setup,
    el('div', { className: 'stack push' }, btn([clip(), 'Paste'], press, 'go tall'), btn('Choose a file', () => file.click()), file));
}
// Returns what is wrong with the text, or nothing once it is on its way.
function pasted(text) {
  const link = /chess\.com\/(?:[a-z]+\/)*(live|daily)\/(?:game\/)?(\d+)/.exec(text); // some phones copy a link in place of the PGN
  if (link && !/^\[/m.test(text)) { const now = turn; if (!store.get('user')) return 'That is a link. Copy the PGN instead.'; fetchGames().then(all => { if (turn !== now) return; const g = all.find(g => G.isGame({ url: g.key }, link[1], link[2])); g ? look(g) : problem('That is a link', 'The game is not in your list yet. Try again in a few minutes, or copy the PGN.', btn('Your games', () => open('games', null, true), 'go')); }, e => { if (turn === now) problem('That did not work', e.message); }); return 'Finding that game…'; }
  let pgn = C.splitGames(text)[0]?.pgn; if (!pgn || !/\d\.\s*\S/.test(pgn)) return 'That is not a game. Copy the PGN first.';
  pgn = G.withResult(pgn); let game; try { game = C.loadGame(pgn); } catch (e) { return /^(This is a|There are no)/.test(e.message) ? e.message : 'This game could not be read.'; }
  const t = game.tags; if (!G.hasEnded(t)) return 'You are still playing this game. Come back when it is over.';
  const g = me => ({ key: 'game:' + C.gameId(game), pgn, me, white: t.White || 'White', black: t.Black || 'Black', result: t.Result, fen: game.fens.at(-1), at: ended(t) || Date.now(), control: t.TimeControl });
  const go = async me => { const one = g(me), now = turn, side = one[me === 'w' ? 'white' : 'black'], name = store.get('user') || (/[a-z]/i.test(side) && /chess\.com/i.test(t.Site || t.Link || '') ? side : null);
    try { if (name && (await G.runningGames(name)).some(r => stillOn(r, game))) { if (turn === now) problem('You are still playing this game', 'Come back when it is over. Getting help during a game is against the rules.', btn('Your games', () => open('games', null, true), 'go')); return; } } catch (e) { if (turn === now) problem('That did not work', e.message, btn('Try again', () => go(me), 'go')); return; }
    if (turn !== now) return; store.keep('game:', one.key.slice(5), one, 60); games = null; look(one); };
  const user = store.get('user'), me = same(t.White, user) ? 'w' : same(t.Black, user) ? 'b' : null; if (user && me) { const now = turn; fill(game.fens[0], me).then(() => { if (turn === now) go(me); }); return; }
  show('paste', 'paper', top('Back', store.get('user') ? 'games' : 'home', false), el('h1', { textContent: 'Which side were you?' }), el('div', { className: 'final' }, board(game.fens.at(-1), { letters: false, label: 'Final position' })),
    el('div', { className: 'pair sides push' }, [['w', t.White, 'White'], ['b', t.Black, 'Black']].map(([c, name, side]) => btn([man(c + 'k'), name && name !== '?' ? name : side], () => go(c), '', `${side}: ${name || ''}`))));
}
// Whether a pasted game is one of your Daily games that is still going, even if the text says that it has ended.
function stillOn(r, game) {
  const t = C.readTags(r.pgn || ''), who = x => [x.White, x.Black].join().toLowerCase(), spot = f => f.split(' ').slice(0, 2).join(' '), at = r.fen ? game.fens.findIndex(f => spot(f) === spot(r.fen)) : -1;
  return !!t.White && who(t) === who(game.tags) && t.Date === game.tags.Date || at >= 12; // a position from later than the opening is never shared by chance
}
// The game's pieces drop onto the empty board of the Paste screen.
async function fill(fen, me) {
  const box = document.querySelector('.setup'); if (!box || calm.matches || !box.offsetHeight) return; const all = new Chess(fen).board().flat().filter(Boolean).map((p, n) => { const x = 'abcdefgh'.indexOf(p.square[0]), y = 8 - p.square[1], c = man(p.color + p.type); c.style.left = (me === 'b' ? 7 - x : x) * 12.5 + '%'; c.style.top = (me === 'b' ? 7 - y : y) * 12.5 + '%'; return c; });
  box.append(el('div', { className: 'over' }, all)); box.classList.add('full'); await Promise.all(all.map((c, n) => c.animate([{ opacity: 0, transform: 'translateY(-60%) scale(1.25)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: n * 16, easing: 'cubic-bezier(.3,.75,.1,1)', fill: 'backwards' }).finished)).catch(() => {});
}
const ended = t => { const m = /^(\d{4})\.(\d\d)\.(\d\d) (\d\d:\d\d:\d\d)/.exec(`${t.EndDate || t.UTCDate || ''} ${t.EndTime || t.UTCTime || ''}`); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}Z`) || 0 : 0; };

// ---------- The engine. It only ever sees games that have ended. ----------
let engine = null;
// The first time, the engine has to be downloaded: this says how far it is, and leaves it where the worker finds it.
async function warm(tell) {
  if (engine || store.get('engine')) return; const SIZE = 7295411; try { const r = await fetch('engine/stockfish.wasm'), from = r.body.getReader(); if (!r.ok) return; let n = 0; for (;;) { const { done, value } = await from.read(); if (done) break; n += value.length; tell(Math.min(99, Math.round(n / SIZE * 100))); } store.set('engine', true); } catch {}
}
function getEngine() {
  return engine ??= (async () => {
    const worker = new Worker('engine/stockfish.js'), port = { send: s => worker.postMessage(s), onLine: null }, e = new C.Engine(port);
    worker.onmessage = m => typeof m.data === 'string' && m.data.split('\n').forEach(l => port.onLine?.(l));
    await Promise.race([e.init(), new Promise((_, no) => { worker.onerror = () => no(new Error('The engine could not start.')); setTimeout(() => no(new Error('The engine took too long to start. Check your connection.')), 90000); })]); return e;
  })().catch(e => { engine = null; throw e; });
}
let last = Promise.resolve(); // one analysis at a time: a new one waits until the one before has stopped
function look(g, p) { // `p` opens that move in place of the results
  via = !!p;
  let game; try { game = C.loadGame(g.pgn); } catch (e) { return problem('That did not work', /^This is a|^There are no/.test(e.message) ? e.message : 'This game could not be read.', btn('Back', () => back('games'), 'go')); }
  if (!G.hasEnded(game.tags)) return problem('This game is not over', 'Come back when it has finished.');
  const full = game.moves.map((m, i) => new Chess(game.fens[i]).move(m.san)); flow.load(g.key, full, game.fens[0], g.me === 'b');
  const key = 'look:' + C.gameId(game), had = store.get(key); if (had) { ready(g, game, had.positions); return p ? open('review', p) : open('results'); }
  const from = history.state; history.pushState({ name: from?.name || 'home', arg: null, depth: (from?.depth || 0) + 1 }, ''); // Back stops the analysis
  const n = game.fens.length, seen = Array(n).fill(null), fill = el('i'), count = el('span', { textContent: '' }), title = el('h1', { className: 'serif', textContent: 'Getting ready' }), W = 358, H = 84, pic = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  show('working', 'dark', el('div', { className: 'top' }, btn([icon('arrow-left'), 'Stop'], () => history.back(), 'plain')), art(), el('div', { className: 'live push' }, pic), el('div', { className: 'count', role: 'status' }, title, count), el('div', { className: 'bar' }, fill));
  const now = turn, stopped = () => turn !== now, share = s => g.me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s);
  // The graph draws itself from the first move to the last, which is the order the engine works in here.
  const y = i => 6 + (1 - share(seen[i] ?? seen.findLast(Boolean))) * (H - 12), x = i => (i / (n - 1) * W).toFixed(1);
  const draw = p => { if (!seen[0]) return; const k = Math.floor(p), pts = Array.from({ length: k + 1 }, (_, i) => `${x(i)} ${y(i).toFixed(1)}`); if (p > k) pts.push(`${x(p)} ${(y(k) + (y(k + 1) - y(k)) * (p - k)).toFixed(1)}`); const d = pts.join('L'); pic.replaceChildren(svg('path', { d: `M0 ${H}L${d}L${x(p)} ${H}Z`, fill: 'var(--graph-you)' }), svg('path', { d: `M0 ${H / 2}H${W}`, stroke: 'var(--graph-line)', opacity: .6 }), svg('path', { d: `M${d}`, fill: 'none', stroke: 'var(--slider)', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' })); };
  const reached = flow.analysing(draw);
  last = last.then(async () => {
    if (stopped()) return; let lock = null; const stay = async () => { try { if (!document.hidden && !stopped()) lock = await navigator.wakeLock?.request('screen'); } catch {} }; stay(); document.addEventListener('visibilitychange', stay); // keeps the screen on
    try {
      await warm(n => { if (!stopped()) { tell(title, 'Fetching the engine'); count.textContent = 'only this once'; fill.style.width = n + '%'; } }); if (stopped()) return; fill.style.width = 0; count.textContent = ''; tell(title, 'Getting ready'); const e = await getEngine(), at = new Map(game.fens.map((f, i) => [f, i])); if (stopped()) return; tell(title, 'Analysing');
      const watched = { search: async (fen, ...rest) => { const r = await e.search(fen, ...rest); if (r[0]) { seen[at.get(fen)] = r[0]; } return r; } };
      const positions = await analyse(game, watched, C.DEPTHS.standard, (i, all, again) => { if (again) { tell(title, 'Double-checking'); fill.style.width = 90 + i / all * 10 + '%'; count.textContent = ''; } else { reached(i - 1); fill.style.width = i / all * 90 + '%'; count.textContent = `${i} of ${all}`; } }, stopped);
      if (!positions || stopped()) return; store.keep('look:', key.slice(5), { positions, at: Date.now() }, 40); navigator.storage?.persist?.().catch(() => {}); /* so the browser does not clear this away */ ready(g, game, positions); p ? open('review', p, true) : open('results', null, true);
    } catch (e) { if (!stopped()) { problem('That did not work', e.message, btn('Try again', () => { history.back(); setTimeout(() => look(g), 60); }, 'go')); } }
    finally { document.removeEventListener('visibilitychange', stay); lock?.release().catch(() => {}); }
  });
}
// Every move that was as good as the best one, for a challenge, which is judged without the engine.
function answers(g, p) { try { const game = C.loadGame(g.pgn), all = store.get('look:' + C.gameId(game)).positions[p - 1], good = s => g.me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s); return all.filter(s => good(all[0]) - good(s) < .03).map(s => s.pv[0]); } catch { return null; } }
function judged(g, game, positions) {
  const grades = C.grade(game, positions), kinds = grades.map((_, i) => kindOf(game, grades, i)), me = g.me; return { g, game, positions, me, grades, kinds, precision: C.accuracy(game, positions), errors: kinds.map((_, i) => i).filter(i => isBad(kinds[i]) && game.moves[i].color === me) };
}
function ready(g, game, positions) {
  R = { ...judged(g, game, positions), full: game.moves.map((m, i) => new Chess(game.fens[i]).move(m.san)) }; const mark = R.precision[R.me];
  if (mark != null) store.keep('done:', g.key, { score: Math.round(mark), at: Date.now() }, 200); learn(R);
}

// ---------- Results ----------
// Which move decided the game. A tap opens it.
function turned() {
  const i = C.turningPoint(R.game, R.positions, R.grades, R.kinds.map((_, i) => i).filter(i => isBad(R.kinds[i]))); if (!R.errors.length) return el('div', { className: 'turned clean' }, sign('best'), el('span', {}, el('b', { textContent: 'No mistakes. Well played!' }))); if (i === null) return null;
  return btn([sign(R.kinds[i]), el('span', {}, el('small', { textContent: `Where it turned  ·  ${R.game.moves[i].color === R.me ? 'You' : 'Them'}` }), el('b', { textContent: say(R.full[i]) })), icon('caret-right')], () => open('review', i + 1), 'turned');
}
// How it went with the one thing you set out to watch in this game.
function kept() {
  const g = store.get('habit:' + R.g.key)?.goal; if (!g) return null; const ok = !g.times;
  return el('p', { className: 'kept' }, icon(ok ? 'check-fat' : 'arrow-clockwise'), ok ? g.run >= RUN ? `Goal reached: ${GOALS[g.kind]}` : `Goal kept: ${GOALS[g.kind]}` : `Next time: ${GOALS[g.kind]}`);
}
const MAIN = ['brilliant', 'great', 'best', 'good', 'inaccuracy', 'mistake', 'blunder'];
function results() {
  via = false;
  const fresh = !app.lastElementChild?.matches('.review'); // the scores count up once, not each time you come back to them
  const them = flip() ? 'w' : 'b', count = (k, c) => R.kinds.filter((x, i) => x === k && R.game.moves[i].color === c).length, most = Math.max(1, ...Object.keys(KINDS).flatMap(k => [count(k, 'w'), count(k, 'b')])), [word] = outcome(R.g);
  const speed = c => { const all = R.game.spent.filter((t, i) => t !== null && R.game.moves[i].color === c); if (!all.length) return ''; const t = all.reduce((a, b) => a + b, 0) / all.length; return t < 60 ? `${t < 1 ? t.toFixed(1) : Math.round(t)}s/move` : `${t < 3600 ? clockText(t) : Math.round(t / 3600) + 'h'}/move`; };
  const line = k => { const a = count(k, R.me), b = count(k, them), bar = v => el('u', { style: `width:${v / most * 100}%;background:${KINDS[k].color}` }), n = el('div', { className: 'kind', role: 'img', 'aria-label': `${KINDS[k].name}: you ${a}, opponent ${b}` }, el('b', { textContent: a }), el('span', { className: 'l' }, bar(a)), sign(k), el('small', { textContent: KINDS[k].name }), el('span', {}, bar(b)), el('b', { textContent: b })); if (!MAIN.includes(k)) n.classList.add('extra'); return n; };
  const rows = Object.keys(KINDS).map((k, i) => { const n = line(k); n.style.setProperty('--i', i); return n; }), more = btn(icon('caret-down'), () => { const on = kinds.classList.toggle('open'); more.setAttribute('aria-expanded', on); }, 'more', 'Show all labels'), kinds = el('div', { className: 'kinds' }, rows, more); more.setAttribute('aria-expanded', 'false');
  const tip = el('p', { className: 'kept tip', hidden: true, textContent: 'How close each move was to the best one, out of 100' });
  show('results', 'paper', el('div', { className: 'band' }, el('div', { className: 'top' }, btn([icon('arrow-left'), 'Back'], () => back('games'), 'plain'), el('h1', { className: 'serif', textContent: word === 'Draw' ? 'A draw' : `You ${word.toLowerCase()}` }), gear()),
    el('div', { className: 'rings', onclick: () => unfurl(tip) }, ring(R.precision[R.me], 'You', 'var(--on-field)', speed(R.me)), calm.matches ? null : el('div', { className: 'mid' }), ring(R.precision[them], foe(R.g), 'var(--foe)', speed(them))), tip, kept()), turned(), kinds, el('div', { className: 'fold' }, graph(null, p => open('review', p))),
    el('div', { className: R.errors.length ? 'pair' : 'stack' }, R.errors.length ? btn(R.errors.length === 1 ? 'My mistake' : `My ${R.errors.length} mistakes`, () => open('review', R.errors[0] + 1), 'go') : null, btn('From the start', () => open('review', 1), R.errors.length ? '' : 'go'))); if (fresh && !calm.matches) { const v = app.lastElementChild; v.classList.add('fresh'); countUp(v); }
}
// Each score rolls into place while its ring fills. The number itself stays in the ring, out of sight until then.
function countUp(v) { for (const d of v.querySelectorAll('.dial')) { const n = d.querySelector('text').textContent; if (!/^\d+$/.test(n)) continue; const over = el('span', { className: 'reel', 'aria-hidden': 'true' }); d.classList.add('rolling'); d.append(over); setTimeout(() => roll(over, +n).then(() => d.classList.remove('rolling')), 350); } }
// The graph is also a slider: press or drag anywhere on it to move through the game.
function graph(start, onMove) {
  const n = R.positions.length - 1, box = el('div', { className: 'graph', role: 'slider', tabIndex: 0, 'aria-label': 'Move', 'aria-valuemin': 0, 'aria-valuemax': n }); let W = 0, H = 0, bar, now = start; const IN = 8, X = i => IN + i / n * (W - 2 * IN), Y = i => IN + (1 - mine(R.positions[i][0])) * (H - 2 * IN);
  const paint = () => {
    const all = R.positions.map((_, i) => `${X(i)} ${Y(i)}`).join('L'), s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' }, svg('path', { fill: 'var(--graph-you)', d: `M0 ${H}L0 ${Y(0)}L${all}L${W} ${Y(n)}L${W} ${H}Z` }), svg('path', { fill: 'none', stroke: 'var(--graph-edge)', 'stroke-width': 1.75, 'stroke-linejoin': 'round', d: `M${all}` }), svg('rect', { y: H / 2 - .5, width: W, height: 1, fill: 'var(--graph-line)', opacity: .7 }));
    bar = svg('rect', { x: -1.5, y: 0, width: 3, height: H, rx: 1.5, fill: 'var(--slider)' }); const dots = (which, r, color) => R.kinds.forEach((k, i) => { if (which(k)) s.append(svg('circle', { cx: X(i + 1), cy: Y(i + 1), r, fill: color ?? KINDS[k].color })); });
    dots(k => k === 'best' || k === 'great' || k === 'only', n > 100 ? 1.5 : 2, 'var(--graph-best)'); s.append(bar); dots(k => k === 'inaccuracy', 2.8);
    const size = 13, placed = [], own = i => R.game.moves[i].color === R.me, rank = i => ['blunder', 'mistake', 'brilliant'].indexOf(R.kinds[i]) * 2 + !own(i); // an icon that would cover another becomes a dot
    for (const i of R.kinds.map((_, i) => i).filter(i => rank(i) >= 0).sort((a, b) => rank(a) - rank(b))) { const x = X(i + 1), y = Math.max(size / 2 + 1, Math.min(H - size / 2 - 1, Y(i + 1))), k = R.kinds[i]; if (placed.some(([a, b]) => Math.abs(a - x) < size - 1 && Math.abs(b - y) < size - 1)) { s.insertBefore(svg('circle', { cx: x, cy: y, r: 3.2, fill: KINDS[k].color }), placed[0][2]); continue; } const e = sign(k, { x: x - size / 2, y: y - size / 2, width: size, height: size }, true); placed.push([x, y, e]); s.append(e); }
    box.replaceChildren(s); box.set(now);
  };
  box.set = p => { now = p; if (bar) { bar.style.display = p == null ? 'none' : ''; bar.setAttribute('transform', `translate(${X(p ?? 0)} 0)`); } box.setAttribute('aria-valuenow', p ?? 0); box.setAttribute('aria-valuetext', p ? say(R.full[p - 1]) : 'Start'); }; box.set(start);
  new ResizeObserver(([e]) => { const { width, height } = e.contentRect; if (width && height && (width !== W || height !== H)) { W = width; H = height; paint(); } }).observe(box);
  let drag = false; const to = (e, still) => { const b = box.getBoundingClientRect(); onMove(Math.max(0, Math.min(n, Math.round((e.clientX - b.left - IN) / (b.width - 2 * IN) * n))), still); };
  box.onpointerdown = e => { e.preventDefault(); if (start === null) return; try { box.setPointerCapture(e.pointerId); } catch {} drag = true; to(e); }; box.onclick = e => { if (start === null) to(e); };
  box.onpointermove = e => { if (drag) to(e, true); }; box.onpointerup = box.onpointercancel = () => { drag = false; };
  box.onkeydown = e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); onMove(Math.max(0, Math.min(n, (now ?? 0) + d))); } }; return box;
}

// ---------- Review: one screen that shows a move, the better move, what followed, or lets you try ----------
let player = null, view = null;
const score = s => { const up = flip() ? -1 : 1; if (s.over) return s.over === 'mate' ? (s.mate * up > 0 ? 'Won' : 'Lost') : 'Draw'; if (s.mate !== undefined) return `${s.mate * up > 0 ? '' : '−'}M${Math.abs(s.mate)}`; const v = Math.round(s.cp * up / 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1); };
const pill = k => el('span', { className: 'pill' }, sign(k), KINDS[k].name), spent = i => R.game.spent[i] == null ? '' : clockText(R.game.spent[i]);
function review(p) {
  const row = c => el('div', { className: `strip ${c === R.me ? 'you' : 'foe'}` }), was = el('i', { className: 'was' }), diff = el('i'), level = el('div', { className: 'eval', role: 'img' }, was, diff), big = stage(flip()), head = el('div', { className: 'head' }), note = el('div', { className: 'note' }), acts = el('div', { className: 'acts' }), g = graph(p ?? 0, (q, still) => go(q, still));
  const prev = btn(icon('caret-left'), () => view.step(-1), '', 'Previous move'), next = btn(icon('caret-right'), () => view.step(1), '', 'Next move'), skip = btn('', () => { const i = R.errors.find(i => i + 1 > view.p); i === undefined ? finish() : go(i + 1); }, 'skip');
  const foeRow = row(flip() ? 'w' : 'b'), youRow = row(R.me), moves = moveList(go);
  view = { p: null, mode: 'move', big, head, note, acts, g, prev, next, skip, moves, level(a, b) { const x = mine(a) * 100, y = mine(b) * 100, low = Math.min(x, y); was.style.height = low + '%'; diff.style.bottom = low + '%'; diff.style.height = Math.abs(x - y) + '%'; diff.className = y > x ? 'up' : 'down'; tell(this.score, score(b)); this.score.setAttribute('aria-label', `${score(b)}. What does this mean?`); level.setAttribute('aria-label', `Who is winning: ${score(b)}. Your share is at the bottom.`); }, score: btn('', () => { if (view.mode === 'move') swap(view.note, el('span', { textContent: 'Above zero, you are ahead. 1 is about a pawn.' })); }, 'score plain'), foeRow, youRow };
  swipes(big);
  show('review', 'paper', top(via ? 'Back' : 'Results', via ? 'practice' : 'results'), foeRow, el('div', { className: 'row' }, level, big), youRow, el('div', { className: 'about' }, head, note, acts), moves, g, el('div', { className: 'steer' }, prev, next, skip));
  go(p ?? 0, true);
}
// What each side has taken by move p, and who is ahead.
function strips(p) {
  for (const [c, row] of [[flip() ? 'w' : 'b', view.foeRow], [R.me, view.youRow]]) {
    const took = R.game.moves.slice(0, p).filter(m => m.color === c && m.captured).map(m => m.captured).sort((a, b) => VALUE[a] - VALUE[b] || (a < b ? 1 : -1)), lead = new Chess(R.game.fens[p]).board().flat().filter(Boolean).reduce((n, m) => n + (m.color === c ? 1 : -1) * VALUE[m.type], 0), other = c === 'w' ? 'b' : 'w';
    row.replaceChildren(el('b', { textContent: c === R.me ? 'You' : foe(R.g) }), ...(took.length ? [el('span', { role: 'img', 'aria-label': `Took ${took.map(t => WORD[t]).join(', ')}` }, took.map((t, i) => man(other + t, t === took[i - 1] ? 'same' : '')))] : []), ...(lead > 0 ? [el('i', { textContent: `+${lead}` })] : []), ...(c === R.me ? [view.score] : [])); const n = view.took?.[c]; if (!calm.matches && n !== undefined && took.length === n + 1) row.querySelector('canvas:last-child')?.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.34,1.4,.64,1)' }); (view.took ||= {})[c] = took.length;
  }
}
const said = (title, right, text, link) => { swap(view.head, el('h1', { textContent: title }), right); swap(view.note, el('span', { textContent: text }), link); };
const act = (...list) => swap(view.acts, ...list);
function go(p, still) {
  clearInterval(player); const n = R.game.moves.length; p = Math.max(0, Math.min(n, p)); flow.now3d.ply = p; const from = view.mode === 'move' ? view.p : null; if (from === p) return;
  Object.assign(view, { p, mode: 'move', step: d => go(view.p + d) }); view.prev.disabled = !p; view.next.disabled = p === n; view.g.set(p); view.moves.set(p); strips(p); ahead(p);
  history.replaceState({ ...history.state, arg: p }, '');
  const undo = !still && from === p + 1 ? R.full[p] : null;
  const onFrom = p => btn([icon('play'), 'Play on'], () => open('play', { fen: R.game.fens[p], me: R.me, key: R.g.key }), '', 'Play on from here against the computer');
  if (!p) { view.big.set(board(R.game.fens[0], { flip: flip(), label: 'Starting position' }), undo && gliding(undo, {}, true)); view.level(R.positions[0][0], R.positions[0][0]); said('Start', null, C.openingName(R.game.tags)); return act(); }
  const i = p - 1, m = R.full[i], k = R.kinds[i], bad = isBad(k), own = m.color === R.me, ink = bad ? KINDS[k].arrow : LAST, marks = { [m.from]: ink, [m.to]: ink }, x = bad ? explain(R.game, R.positions, i, R.me) : null;
  view.big.set(board(m.after, { flip: flip(), marks, badge: [m.to, k], label: `${say(m)}. ${KINDS[k].name}` }), still ? null : undo ? gliding(undo, marks, true) : gliding(m, marks)); view.level(R.positions[i][0], R.positions[p][0]);
  const off = own && bad && i && isBad(R.kinds[i - 1]), why = off ? `Missed chance  ·  ${x.you}` : bad ? x.you : ''; // they had just slipped too
  said(say(m), pill(k), bad ? (off && why.length > 44 ? 'They slipped, and you let them off' : why) : [`Move ${m.before.split(' ')[5]}`, own ? 'You' : foe(R.g), spent(i)].filter(Boolean).join('  ·  '));
  const best = C.betterThan(R.game, R.positions, i);
  act(...(!bad ? [((b) => { b.disabled = !best; return b; })(btn([icon('star'), 'Best move'], () => better(i), 'go fill')), p < n ? onFrom(p) : null] : [btn(x.missed ? 'Watch the mate' : 'Watch why', () => watch(i, x.missed)), x.best ? btn([icon('star'), 'Best move'], () => better(i), own ? '' : 'go fill') : null, x.best && own ? btn('Try it', () => attempt(i), 'go fill') : null].filter(Boolean)));
}
// The button says which mistake is next, and ends when there are no more.
function ahead(p) { const k = R.errors.findIndex(i => i + 1 > p), n = R.errors.length; view.skip.disabled = !n; swap(view.skip, ...(n && k < 0 ? [el('span', { textContent: 'Finish' })] : [el('span', { textContent: 'Next mistake' }), el('small', { textContent: n ? `${k + 1} of ${n}` : 'none' })])); }
function finish() {
  const n = R.errors.length, p = view.p; if (view.mode !== 'move') { view.p = null; go(p, true); } view.mode = 'done'; view.step = d => go(p + d); view.skip.disabled = true;
  said(n === 1 ? 'That was your mistake' : 'That was your last mistake', el('span', { className: 'pill' }, icon('check-fat')), n === 1 ? 'Only one in this game' : `${n} in this game`); act(btn('Results', () => via ? open('results') : back('results')), btn('Practise these', () => open('drill', 'game:' + R.g.key), 'go fill'));
}
// Swipe the board to step through the moves: left for the next one, right for the one before.
function swipes(big) {
  let x = 0, y = 0, id = null; big.addEventListener('pointerdown', e => { if (view.mode === 'try') return; id = e.pointerId; try { big.setPointerCapture(id); } catch {} x = e.clientX; y = e.clientY; });
  big.addEventListener('pointermove', e => { if (e.pointerId !== id || !e.buttons) return; const dx = e.clientX - x, dy = e.clientY - y; if (Math.abs(dx) < 28 || Math.abs(dx) < 1.3 * Math.abs(dy)) return; id = null; (dx < 0 ? view.next : view.prev).click(); }); // it steps as soon as the finger's direction is clear
}
const backToMove = i => btn(R.full[i].color === R.me ? 'Back to your move' : 'Back to their move', () => leave(i), 'go fill');
const leave = i => { view.p = null; go(i + 1, true); };
const shown = new Set(); // moves whose answer you have seen, or already found: they no longer count for the streak
function better(i) {
  shown.add(R.g.key + i);
  clearInterval(player); const x = explain(R.game, R.positions, i, R.me), m = x.best, was = R.full[i]; view.mode = 'better'; view.step = d => go(view.p + d); view.level(R.positions[i][0], R.positions[i][0]); strips(i);
  view.big.set(board(m.before, { flip: flip(), arrows: [...path(was, KINDS[R.kinds[i]].arrow), ...path(m, BEST)], badge: [m.to, 'best'], turned: m.from, label: `Better: ${say(m)}. Played: ${say(was)}` }));
  said(say(m), pill('best'), x.better); act(...(x.ideal.length > 1 || x.idealMate > 1 ? [btn('Play it out', () => watch(i, true))] : []), backToMove(i));
}
// Plays out what the move led to, or with `ideal` what the best play would have been. The step buttons work here too.
function watch(i, ideal, whole) {
  clearInterval(player); const x = explain(R.game, R.positions, i, R.me), mate = ideal ? x.idealMate : x.mated, line = whole || (ideal ? x.ideal : mate ? x.whole : x.line); let at = 0; view.mode = 'watch';
  const put = k => { at = Math.max(0, Math.min(line.length - 1, k)); view.prev.disabled = !at; view.next.disabled = at === line.length - 1; const m = line[at], ink = m.color === R.me ? BEST : LAST, marks = { [m.from]: ink, [m.to]: ink }; view.big.set(board(m.after, { flip: flip(), marks, label: say(m) }), gliding(m, marks)); said(say(m), el('span', { className: 'pill' }, `${at + 1} of ${line.length}`), `${m.color === R.me ? 'You' : 'Them'}  ·  ${ideal ? x.better : x.you}`); };
  const run = () => { clearInterval(player); put(0); player = setInterval(() => at >= line.length - 1 ? clearInterval(player) : put(at + 1), 1500); };
  view.step = d => { clearInterval(player); put(at + d); }; act(btn('Replay', run), backToMove(i)); run(); const here = view, now = turn;
  if (mate && !whole && !line.at(-1).san.includes('#')) complete(line, mate).then(all => { if (all.length > line.length && turn === now && view === here && view.mode === 'watch' && view.p === i + 1) watch(i, ideal, all); }).catch(() => {});
}
async function complete(line, mate) { // the engine sometimes stops short of the checkmate it has found, so it is asked to go on from there
  line = [...line]; const most = 2 * mate, e = await getEngine();
  while (line.length < most && !line.at(-1).san.includes('#')) { const s = (await e.search(line.at(-1).after, 18, 1, 1500))[0], more = s ? C.sanLine(line.at(-1).after, s.pv, most - line.length) : []; if (!more.length) break; line.push(...more); } return line;
}
// Only positions from the finished game can be tried, one move at a time.
function attempt(i) {
  clearInterval(player); view.mode = 'try'; view.step = d => go(view.p + d); strips(i); view.level(R.positions[i][0], R.positions[i][0]); const fen = R.game.fens[i], best = R.positions[i][0]; const here = view;
  async function judge(m, glide) {
    const there = view.big.set(board(m.after, { flip: flip(), marks: glide.marks, label: say(m) }), glide); said(say(m), null, 'Checking…'); const now = turn, gone = () => turn !== now || view !== here || view.mode !== 'try';
    try {
      const c = new Chess(m.after), s = c.isCheckmate() ? { over: 'mate', mate: R.me === 'w' ? 1 : -1, pv: [] } : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : (await (await getEngine()).search(m.after, 15, 1, 1500))[0]; await there; if (gone()) return;
      const uci = m.from + m.to + (m.promotion || ''), lost = uci === best.pv[0] ? 0 : mine(best) - mine(s), ok = lost < .03, k = ok ? 'best' : lost < .1 ? 'inaccuracy' : 'blunder', color = KINDS[k].color, r = C.sanLine(m.after, s.pv, 1)[0];
      view.big.fade(board(m.after, { flip: flip(), marks: { [m.from]: color, [m.to]: color }, badge: [m.to, k], arrows: !ok && r ? path(r, DARK) : [], label: say(m) })); view.level(best, s);
      let run = store.get('streak', 0); const id = R.g.key + i, counts = !shown.has(id); if (counts) { run = ok ? run + 1 : 0; store.set('streak', run); if (ok) shown.add(id); } const after = R.errors.find(j => j > i);
      said(say(m), ok && counts && run > 1 ? el('span', { className: 'pill streak' }, icon('sparkle'), `${run} in a row`) : null, lost === 0 ? 'Best move!' : ok ? 'That works too' : lost < .1 ? 'Close, but not quite' : 'Not that one'); act(...(ok && after !== undefined ? [btn('Back', () => leave(i), '', 'Back to your move'), btn('Try the next one', () => { view.p = null; go(after + 1, true); attempt(after); }, 'go fill')] : [btn('Again', () => attempt(i)), backToMove(i)]));
    } catch (e) { if (!gone()) said('That did not work', null, e.message); }
  }
  view.big.play(fen, R.me, judge); said('Your turn', null, 'Tap a piece, then where it goes'); act(backToMove(i));
}
// Every move, on screens tall enough for it. Only the moves that mattered carry a label.
const MATTERED = new Set(['brilliant', 'great', 'mistake', 'blunder']);
function moveList(onMove) {
  const box = el('div', { className: 'moves', role: 'group' }), cells = []; box.setAttribute('aria-label', 'Moves'); let row;
  R.full.forEach((m, i) => { if (m.color === 'w' || !row) { row = el('div', { className: 'turn' }, el('small', { textContent: m.before.split(' ')[5] }), m.color === 'b' ? el('span') : null); box.append(row); } const k = R.kinds[i], c = btn([man(m.color + m.piece), m.san.startsWith('O-O') ? 'Castle' : `${m.captured ? 'takes ' : ''}${m.to}`, spent(i) ? el('time', { textContent: spent(i) }) : null, MATTERED.has(k) ? sign(k) : null].filter(Boolean), () => onMove(i + 1), '', `${say(m)}. ${KINDS[k].name}`); row.append(c); cells.push(c); });
  box.set = p => { cells.forEach((c, i) => i === p - 1 ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current')); const at = cells[p - 1]?.closest('.turn'); if (!at) { box.scrollTop = 0; return; } const see = () => { if (at.offsetTop < box.scrollTop + 10 || at.offsetTop + 44 > box.scrollTop + box.clientHeight - 10) box.scrollTop = at.offsetTop - (box.clientHeight - 44) / 2; }; box.clientHeight ? see() : requestAnimationFrame(see); }; return box;
}
addEventListener('keydown', e => { if (sheet || !view?.big.isConnected || e.target.closest?.('input,textarea')) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); view.step(d); } });

// ---------- Settings: a sheet over the screen you are on, which stays as it was ----------
const wear = id => { document.documentElement.dataset.theme = THEMES.some(t => t.id === id) ? id : 'green'; repaint(); document.querySelectorAll('img.art').forEach(i => { i.src = `art/${document.documentElement.dataset.theme}.webp`; }); };
let sheet = null;
// New colours spread out from your finger.
async function spread(id, e) {
  store.set('theme', id); const root = document.documentElement, pic = new Image(), b = e.currentTarget.getBoundingClientRect(); pic.src = `art/${id}.webp`; await pic.decode().catch(() => {}); root.style.setProperty('--x', (e.clientX || b.left + b.width / 2) + 'px'); root.style.setProperty('--y', (e.clientY || b.top + b.height / 2) + 'px');
  const swap = async () => { wear(id); sheet?.mark(); if (app.lastElementChild) tint(app.lastElementChild); await flow.recolour(); }; document.startViewTransition && !calm.matches ? document.startViewTransition(swap) : swap();
}
function shut() { if (!sheet) return; const { box, dim, back } = sheet; sheet = null; app.inert = false; box.classList.remove('on'); dim.classList.remove('on'); box.style.translate = ''; back?.isConnected && back.focus({ preventScroll: true }); setTimeout(() => { box.remove(); dim.remove(); }, calm.matches ? 0 : 420); }
// Everything this phone remembers, as one file: for a new phone, or in case the browser clears it.
function saveCopy() { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ retrospect: 1, saved: store.dump() })], { type: 'application/json' })), download: `retrospect-${new Date().toLocaleDateString('sv')}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function settings() {
  if (sheet) return; const copied = el('p', { className: 'problem', role: 'status', hidden: true }), pick = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { let n = 0; try { const d = JSON.parse(await pick.files[0].text()); n = d.retrospect === 1 ? store.restore(d.saved) : 0; } catch {} pick.value = ''; if (n) return location.reload(); copied.textContent = 'That is not a copy of your progress.'; unfurl(copied, true); shake(copied); } });
  const user = store.get('user'), away = () => history.back(), themes = el('div', { className: 'themes', role: 'radiogroup' }, THEMES.map(t => { const b = el('button', { type: 'button', role: 'radio', onclick: e => spread(t.id, e) }, el('i', {}, [1, 2, 3, 4, 5, 6].map(() => el('u'))), el('span', { textContent: t.name })); b.dataset.theme = t.id; return b; })), mark = () => [...themes.children].forEach(b => b.setAttribute('aria-checked', b.dataset.theme === document.documentElement.dataset.theme)); themes.setAttribute('aria-label', 'Theme'); mark();
  const grip = el('div', { className: 'grip' }, el('h1', { textContent: 'Settings' }), btn('Done', away, 'plain')), dim = el('div', { className: 'dim', onclick: away });
  const box = el('div', { className: 'settings', role: 'dialog', tabIndex: -1 }, grip, el('div', { className: 'me' }, el('b', { textContent: user || 'No username yet' }), btn(user ? 'Change' : 'Set', () => open('home', { change: true }), 'plain')), el('h2', { textContent: 'Theme' }), themes,
    el('div', { className: 'links' }, [['bug', 'Report a bug or suggest something', 'https://github.com/Aboudi1911/retrospect/issues/new'], ['github', 'Made by Aboudi on GitHub', 'https://github.com/Aboudi1911']].map(([i, text, href]) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, icon(i), text))),
    el('h2', { textContent: 'Your progress' }), el('div', { className: 'pair copy' }, btn('Save a copy', saveCopy), btn('Load a copy', () => pick.click()), pick, copied),
    el('p', { className: 'credit' }, 'Compatible with Chess.com. Not affiliated or endorsed. Free, runs on your phone. ', el('a', { href: 'licences.txt', textContent: 'Licences', style: 'color:inherit' })));
  box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Settings'); sheet = { box, dim, mark, back: document.activeElement, over: (history.state?.depth || 1) - 1 }; document.body.append(dim, box); app.inert = true; box.offsetWidth; box.classList.add('on'); dim.classList.add('on'); box.focus({ preventScroll: true });
  let y = null, t0 = 0; const end = e => { if (y === null) return; const d = e.clientY - y, fast = d / Math.max(1, e.timeStamp - t0) > .5; y = null; box.style.transition = ''; if (e.type === 'pointerup' && (d > 90 || d > 20 && fast)) away(); else box.style.translate = ''; }; // drag it down to close it
  grip.onpointerdown = e => { if (e.target.closest('button')) return; y = e.clientY; t0 = e.timeStamp; grip.setPointerCapture(e.pointerId); box.style.transition = 'none'; }; grip.onpointermove = e => { if (y !== null) box.style.translate = `0 ${Math.max(0, e.clientY - y)}px`; }; grip.onpointerup = grip.onpointercancel = end;
}
addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) history.back(); });

wear(store.get('theme'));
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {})); // practice works without a connection
fetch('pieces.svg').then(r => r.text()).then(t => { document.getElementById('sprite').append(document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true)); const dare = /^#try=([\w-]+)$/.exec(location.hash)?.[1]; history.replaceState({ name: 'home', depth: 0 }, '', location.pathname + location.search); if (dare) { open('dare', dare, true); return flow.prepare(t); } home(); opening(app.firstElementChild, t).finally(() => setTimeout(() => flow.prepare(t), calm.matches ? 0 : 2900)); });
