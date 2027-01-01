// Play on from any position of a finished game, against the computer at about your own level or above it, or against someone next to you.
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { explain } from '../captions.js';
import { swap, tell, next as onward } from '../swap.js';
import * as store from '../../store.js';
import { el, btn, board, path, gliding, stage, icon, calm } from './draw.js';
import { missedWins } from './style.js';
import { finale, ready, reset } from './ending.js';
import * as H from './habits.js';
const LAST = 'var(--last)', word = c => c >= .9 ? 'You are winning' : c >= .62 ? 'You are better' : c > .38 ? 'It is about even' : c > .1 ? 'They are better' : 'They are winning';
const beaten = r => store.get('won:' + r.g.key);
const NAMES = { w: 'White', b: 'Black' }, RIVALS = { same: ['Your level', 'Against the computer, at about your level'], coach: ['Coach', 'You get a warning before a big slip'], above: ['Stronger', 'Against the computer, well above your level'], friend: ['A friend', ''] };
export const unfinished = user => missedWins(H.records(user)).filter(r => !beaten(r));
// On a touch screen a button says when a finger draws instead of moving pieces.
let drawing = false;
export function playing(app) {
  // Plays like someone of your level: mostly a good move, and now and then one that overlooks something, about as often as people of that rating do (measured on public games, see phone/look/bot.cjs).
  async function answer(fen, level) {
    const c = new Chess(fen), s = await (await app.getEngine()).search(fen, Math.round(5 + Math.max(0, level - 500) / 200), level < 1200 ? 24 : 16, 500), up = c.turn() === 'w' ? 1 : -1, good = x => up > 0 ? C.whiteChance(x) : 1 - C.whiteChance(x); if (!s.length) return null;
    const slip = Math.random() < Math.max(.03, .38 - level / 8000) * Math.min(1, c.moveNumber() / 6), loose = slip ? .5 : Math.max(.008, .04 - (level - 450) / 55000), takes = x => slip && c.get(x.pv[0].slice(2, 4)) ? 3 : 1; // the eye goes to a piece that can be taken
    const odds = s.map(x => takes(x) * Math.exp(-(good(s[0]) - good(x)) / loose)); let r = Math.random() * odds.reduce((a, b) => a + b, 0), i = 0; while (i < s.length - 1 && (r -= odds[i]) > 0) i++; return { uci: s[i].pv[0], chance: 1 - good(s[0]) };
  }
  // `from`: { fen, me, key, win }. `win` is a game you were winning, from the list in Practice. { fresh } is a whole new game, kept until it is over, so that a closed tab loses nothing.
  function from(arg) {
    let live = null; if (arg?.fresh) { live = store.get('live') || { me: store.get('last side') === 'w' ? 'b' : 'w', moves: [], rival: RIVALS[store.get('rival')] ? store.get('rival') : app.guest?.() || !app.rating?.() ? 'coach' : 'same' }; arg = { fen: new Chess().fen(), me: live.me }; }
    if (!arg?.fen) return app.open('home', null, true); drawing = false; const table = f => { const s = stage(f); s.notes(() => drawing); return s; };
    let flip = arg.me === 'b', big = table(flip), run = 0, rival = live ? live.rival : !arg.win && RIVALS[store.get('rival')] ? store.get('rival') : 'same'; const { me, key, win } = arg, own = Math.max(400, Math.min(2400, app.rating?.() ?? store.get('level') ?? 900)), friend = () => rival === 'friend', head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }, big), count = el('span', { className: 'of' }), bar = app.top(win ? 'Practice' : live ? 'Games' : 'Review', win ? 'practice' : 'games', false); bar.append(count);
    if (matchMedia('(any-pointer: coarse)').matches) { const pen = btn('Draw', () => { drawing = !drawing; pen.setAttribute('aria-pressed', drawing); if (drawing) tell(note.firstChild, 'Drag to draw. Tap a square to circle it.'); }, 'pen'); pen.setAttribute('aria-pressed', false); bar.append(pen); }
    app.show('drill', 'paper', bar, head, note, hold, acts); const view = app.lastView(), before = !!live?.result; view.classList.add('playing'); const now = app.turn(), gone = (r = run) => app.turn() !== now || r !== run, line = [arg.fen], moves = []; let feel = win ? word(.9) : '';
    const said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, act = (...b) => b.some(Boolean) ? swap(acts, ...b) : [...acts.children].forEach(n => { n.disabled = true; }), ink = m => ({ [m.from]: LAST, [m.to]: LAST }), done = () => tell(count, `Move ${Math.max(1, Math.ceil(line.length / 2))}`);
    const keep = () => { if (live) store.set('live', Object.assign(live, { moves, rival })); }, push = m => { line.push(m.after); moves.push({ from: m.from, to: m.to, promotion: m.promotion }); keep(); }, cut = n => { line.length -= n; moves.length -= n; keep(); };
    const whole = () => { const c = new Chess(arg.fen); for (const m of moves) c.move(m); return c; }; // with its history, for a position that comes back three times
    // A whole game can also be given up, or called a draw by two people.
    const stop = () => btn(friend() ? 'End' : 'Resign', () => { const two = friend(), side = two ? toMove(line.at(-1)) : me, end = (result, why) => { Object.assign(live, { result, why }); keep(); over(new Chess(line.at(-1))); }, lost = side === 'w' ? '0-1' : '1-0'; act(btn('Back', () => two ? pair(whole().history({ verbose: true }).at(-1)) : yours(whole().history({ verbose: true }).at(-1))), two ? btn('Draw', () => end('1/2-1/2', 'You agreed on it')) : null, btn(two ? `${NAMES[side]} resigns` : 'Yes, resign', () => end(lost, two ? `${NAMES[side]} resigned` : 'You resigned'), 'go fill')); });
    // Who you play. You can change it until your first move.
    const who = () => { const box = el('div', { className: 'sites rival', role: 'radiogroup' }, Object.entries(RIVALS).map(([k, [text]]) => { const b = el('button', { type: 'button', role: 'radio', textContent: text, tabIndex: k === rival ? 0 : -1, onclick: () => choose(k) }); b.dataset.k = k; b.setAttribute('aria-checked', k === rival); return b; })); box.setAttribute('aria-label', 'Who you play'); box.onkeydown = e => { const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const all = Object.keys(RIVALS); choose(all[(all.indexOf(rival) + d + all.length) % all.length]); acts.querySelector('[aria-checked=true]')?.focus(); }; return box; };
    const choose = k => { if (k === rival) return; rival = k; store.set('rival', k); keep(); cut(line.length - 1); feel = ''; for (const b of acts.querySelectorAll('.rival button')) { b.setAttribute('aria-checked', b.dataset.k === k); b.tabIndex = b.dataset.k === k ? 0 : -1; } begin(); };
    // For two people: the board turns to whoever is to move, unless they sit side by side.
    const face = f => { if (f === flip) return; flip = f; const n = table(f), fen = line.at(-1), far = q => 'hgfedcba'['abcdefgh'.indexOf(q[0])] + (9 - q[1]); big.replaceWith(n); big = n; return n.set(board(fen, { flip }), { fen: '8/8/8/8/8/8/8/8 w - - 0 1', marks: {}, round: true, men: new Chess(fen).board().flat().filter(Boolean).map(p => [far(p.square), p.square, p.color + p.type]) }); };
    const turns = () => store.get('turns') !== false, toMove = fen => fen.split(' ')[1];
    function pair(after) {
      const r = run, fen = line.at(-1), c = new Chess(fen), side = toMove(fen), name = NAMES[side]; done(); if (over(c)) return;
      const hand = async () => { await face(turns() ? side === 'b' : !live && me === 'b'); if (!gone(r) && line.at(-1) === fen) big.play(fen, side, moved, after); };
      said(`${name} to move`, `${c.inCheck() ? 'You are in check' : after ? `${NAMES[after.color]}: ${say(after).replace(/^./, x => x.toLowerCase())}` : 'Two players, one board'}`); if (line.length < 2) { if (!acts.querySelector('.rival')) act(who()); return hand(); }
      const way = btn(turns() ? 'Board turns' : 'Board stays', () => { store.set('turns', !turns()); tell(way, turns() ? 'Board turns' : 'Board stays'); hand(); });
      act(way, btn([icon('arrow-clockwise'), 'Take back'], () => { cut(1); const b = line.at(-1); big.fade(board(b, { flip })); pair(); }, 'fill'), live ? stop() : null); hand();
    }
    // The coach looks at your move before it counts, and stops you when it gives a lot away. Only against the computer, which picks its own moves, so it is no help in a game somewhere else.
    let ahead = null; const scan = fen => ahead?.fen === fen ? ahead.s : (ahead = { fen, s: app.getEngine().then(e => e.search(fen, 12, 2, 700)) }).s, mine = s => me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s);
    async function weigh(fen, m) {
      if (new Chess(m.after).isGameOver()) return null; const a = await scan(fen), b = await (await app.getEngine()).search(m.after, 12, 2, 700); if (!a[0]?.pv || !b[0]?.pv) return null; const uci = m.from + m.to + (m.promotion || ''), was = mine(a[0]), is = mine(b[0]);
      return uci === a[0].pv[0] || was - is < .15 || C.asGood(was, is) ? null : { ...explain({ moves: [{ ...m, uci }], fens: [fen, m.after], full: [m] }, [a, b], 0, me), reply: H.played(m.after, b[0].pv[0]) };
    }
    function warn(m, x) {
      const fen = line.at(-1); big.fade(board(m.after, { flip, marks: { [m.from]: KINDS.mistake.color, [m.to]: KINDS.mistake.color }, badge: [m.to, 'mistake'], arrows: path(x.reply, 'var(--reply)'), label: say(m) })); said('Are you sure?', `${x.you}`);
      act(btn('Play it anyway', () => { push(m); act(); big.fade(board(m.after, { flip, marks: ink(m), label: say(m) })); said(say(m), 'They are thinking…'); theirs(); }), btn([icon('arrow-clockwise'), 'Try again'], () => { big.fade(board(fen, { flip })); yours(); }, 'go fill'));
    }
    function yours(after) {
      const fen = line.at(-1), c = new Chess(fen); done(); if (over(c)) return; if (rival === 'coach') scan(fen).catch(() => {}); big.play(fen, me, moved, after); said(c.inCheck() ? 'You are in check' : 'Your move', feel || RIVALS[rival][1]); if (!win && line.length < 3) { if (!acts.querySelector('.rival')) act(who()); return; }
      const hint = btn('Hint', async () => { hint.disabled = true; try { const s = (await (await app.getEngine()).search(fen, 13, 1, 900))[0]; if (gone() || line.at(-1) !== fen || !s) return; big.hint(s.pv[0].slice(0, 2)); tell(note.firstChild, 'Look at this piece'); } catch {} }), undo = btn([icon('arrow-clockwise'), 'Take back'], back, 'fill'); undo.disabled = line.length < 3; if (live && rival !== 'coach') act(undo, stop()); else if (live) act(hint, undo, stop()); else act(hint, undo);
    }
    function back() { cut(2); feel = ''; const fen = line.at(-1); big.fade(board(fen, { flip })); yours(); }
    async function moved(m, glide) { const r = run; if (rival === 'coach') { const fen = line.at(-1); act(); const slid = big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide); said(say(m), 'They are thinking…'); const x = await weigh(fen, m).catch(() => null); await slid; if (gone(r)) return; if (x) return warn(m, x); push(m); return theirs(); } push(m); if (friend()) { act(); await big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide); if (turns()) await new Promise(k => setTimeout(k, 260)); if (!gone(r)) pair(m); return; } act(); said(say(m), 'They are thinking…'); await big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide); if (!gone(r)) theirs(); }
    async function theirs() {
      const r = run, fen = line.at(-1), c = new Chess(fen); if (over(c)) return; let a; const t = performance.now(); try { a = await answer(fen, rival === 'above' ? Math.max(own + 500, 1500) : own); } catch (e) { if (!gone(r)) { said('That did not work', e.message); act(btn('Try again', theirs, 'go fill')); } return; } if (gone(r) || !a) return;
      await new Promise(r => setTimeout(r, calm.matches ? 0 : Math.max(0, 450 - (performance.now() - t)))); if (gone(r)) return; feel = word(a.chance); const m = H.played(fen, a.uci); push(m); await big.set(board(m.after, { flip, marks: ink(m), label: say(m) }), gliding(m, ink(m))); if (!gone(r)) yours(m);
    }
    function over(c) {
      const all = whole(), ended = live?.result; if (!ended && !all.isGameOver() && line.length < 400) return false; const mate = c.isCheckmate(), two = friend(), top = mate ? c.turn() === 'w' ? 'b' : 'w' : ended === '1-0' ? 'w' : ended === '0-1' ? 'b' : null, won = !!top && (two || top === me), n = Math.ceil((line.length - 1) / 2); if (won && win) store.set('won:' + key, { at: Date.now() });
      if (live && !ended) { live.result = top ? top === 'w' ? '1-0' : '0-1' : '1/2-1/2'; keep(); } run++; tell(count, ''); const quit = !mate && !!top, inAll = `${n} ${n === 1 ? 'move' : 'moves'}`, name = !top ? 'A draw' : two ? `${NAMES[top]} won!` : won ? 'You won!' : quit ? 'You resigned' : 'They won';
      const why = !top ? live?.why || (c.isStalemate() ? 'Stalemate: no legal move left' : all.isThreefoldRepetition() ? 'The same position three times' : 'Neither side can win') : quit ? two ? live.why : `They win, after ${inAll}` : `In ${inAll}${win && won ? ', and this time you finished it' : ''}`;
      said(mate ? `Checkmate. ${name}` : name, !live && mate && !won ? 'Have another go' : why);
      // The camera looks at the piece that gives the mate, or at the king of whoever wins when the other gives up.
      const king = side => c.board().flat().find(p => p?.type === 'k' && p.color === side).square, by = mate ? c.attackers(king(c.turn()), top) : [], last = all.history({ verbose: true }).at(-1)?.to;
      finale({ view, stage: big, flip, fen: c.fen(), hero: !top ? null : mate ? by.includes(last) ? last : by[0] : king(top), quiet: before, pace: app.pace });
      if (live) { const fresh = btn('New game', () => { store.set('last side', me); store.remove('live'); app.open('play', { fresh: true }, true); }, moves.length < 6 ? 'go fill' : ''); act(fresh, moves.length < 6 || !app.finish ? null : btn('Review this game', () => app.finish({ san: all.history(), result: live.result, fen: c.fen(), me, two, done: () => { store.set('last side', me); store.remove('live'); } }), 'go fill')); return true; }
      const more = win && won ? unfinished(app.user ? app.user() : store.get('user'))[0] : null; act(btn('Play it again', () => { cut(line.length - 1); feel = ''; acts.replaceChildren(); big.fade(board(arg.fen, { flip })); begin(); }, won && !two ? '' : 'go fill'), won ? more ? btn('Next one', () => app.open('play', one(more), true), 'go fill') : btn('Done', () => app.back(win ? 'practice' : 'games'), two ? '' : 'go fill') : null); return true;
    }
    const begin = () => { run++; reset(view); done(); const c = new Chess(line[0]); if (friend()) return pair(); face(me === 'b'); if (c.turn() === me) return yours(); big.set(board(line[0], { flip })); said('Their move', 'They are thinking…'); if (win) act(); else if (!acts.querySelector('.rival')) act(who()); theirs(); };
    if (!before) ready({ view, stage: big, flip, fen: line[0], pace: app.pace });
    if (live?.moves.length) { const c = new Chess(arg.fen); for (const m of live.moves) { const d = c.move(m); line.push(d.after); moves.push(m); } const last = c.history({ verbose: true }).at(-1); big.set(board(c.fen(), { flip })); return friend() ? pair(last) : c.turn() === me || c.isGameOver() || live.result ? yours(last) : (done(), said('Their move', 'They are thinking…'), theirs()); }
    begin();
  }
  const one = r => ({ fen: r.play.fen, me: r.g.me, key: r.g.key, win: true });
  return { play: from, one };
}
