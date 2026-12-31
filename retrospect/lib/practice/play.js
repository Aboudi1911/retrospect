// Play on from any position of a finished game, against the computer at about your own level.
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { swap, tell, next as onward } from '../swap.js';
import * as store from '../../store.js';
import { el, btn, board, gliding, stage, icon, calm } from './draw.js';
import { missedWins } from './style.js';
import * as H from './habits.js';
const LAST = 'var(--last)', word = c => c >= .9 ? 'You are winning' : c >= .62 ? 'You are better' : c > .38 ? 'It is about even' : c > .1 ? 'They are better' : 'They are winning';
const beaten = r => store.get('won:' + r.g.key);
export const unfinished = user => missedWins(H.records(user)).filter(r => !beaten(r));
export function playing(app) {
  // Plays like someone of your level: it looks at a few good moves and does not always find the best.
  async function answer(fen, level) {
    const c = new Chess(fen), s = await (await app.getEngine()).search(fen, Math.round(5 + Math.max(0, level - 500) / 200), 4, 500), up = c.turn() === 'w' ? 1 : -1, good = x => up > 0 ? C.whiteChance(x) : 1 - C.whiteChance(x); if (!s.length) return null;
    const loose = Math.max(.008, .11 - (level - 450) / 17500), odds = s.map(x => Math.exp(-(good(s[0]) - good(x)) / loose)); let r = Math.random() * odds.reduce((a, b) => a + b, 0), i = 0; while (i < s.length - 1 && (r -= odds[i]) > 0) i++; return { uci: s[i].pv[0], chance: 1 - good(s[0]) };
  }
  // `from`: { fen, me, key, win }. `win` is a game you were winning, from the list in Practice.
  function from(arg) {
    if (!arg?.fen) return app.open('home', null, true); const { me, key, win } = arg, flip = me === 'b', level = store.get('level') ?? 900, big = stage(flip), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }, big), count = el('span', { className: 'of' }), bar = app.top(win ? 'Practice' : 'Review', win ? 'practice' : 'games', false); bar.append(count);
    app.show('drill', 'paper', bar, head, note, hold, acts); app.lastView().classList.add('playing'); const now = app.turn(), gone = () => app.turn() !== now, line = [arg.fen]; let feel = win ? word(.9) : '';
    const said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, act = (...b) => b.some(Boolean) ? swap(acts, ...b) : [...acts.children].forEach(n => { n.disabled = true; }), ink = m => ({ [m.from]: LAST, [m.to]: LAST }), done = () => tell(count, `Move ${Math.max(1, Math.ceil(line.length / 2))}`);
    function yours(after) {
      const fen = line.at(-1), c = new Chess(fen); done(); if (over(c)) return; big.play(fen, me, moved, after); said(c.inCheck() ? 'You are in check' : 'Your move', feel || 'Play it out against the computer');
      const hint = btn('Hint', async () => { hint.disabled = true; try { const s = (await (await app.getEngine()).search(fen, 13, 1, 900))[0]; if (gone() || line.at(-1) !== fen || !s) return; big.hint(s.pv[0].slice(0, 2)); tell(note.firstChild, 'Look at this piece'); } catch {} }), undo = btn([icon('arrow-clockwise'), 'Take back'], back, 'fill'); undo.disabled = line.length < 3; act(hint, undo);
    }
    function back() { line.length -= 2; feel = ''; const fen = line.at(-1); big.fade(board(fen, { flip })); yours(); }
    async function moved(m, glide) { line.push(m.after); act(); said(say(m), 'They are thinking…'); await big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide); if (!gone()) theirs(); }
    async function theirs() {
      const fen = line.at(-1), c = new Chess(fen); if (over(c)) return; let a; const t = performance.now(); try { a = await answer(fen, level); } catch (e) { if (!gone()) { said('That did not work', e.message); act(btn('Try again', theirs, 'go fill')); } return; } if (gone() || !a) return;
      await new Promise(r => setTimeout(r, calm.matches ? 0 : Math.max(0, 450 - (performance.now() - t)))); if (gone()) return; feel = word(a.chance); const m = H.played(fen, a.uci); line.push(m.after); await big.set(board(m.after, { flip, marks: ink(m), label: say(m) }), gliding(m, ink(m))); if (!gone()) yours(m);
    }
    function over(c) {
      if (!c.isGameOver() && line.length < 400) return false; const mate = c.isCheckmate(), won = mate && c.turn() !== me, n = Math.ceil((line.length - 1) / 2), pill = k => el('span', { className: 'pill' }, icon(k)); if (won && win) store.set('won:' + key, { at: Date.now() });
      said(won ? 'Checkmate. You won!' : mate ? 'Checkmate. They won' : 'A draw', won ? `In ${n} ${n === 1 ? 'move' : 'moves'}${win ? ', and this time you finished it' : ''}` : c.isStalemate() ? 'Stalemate: no legal move left' : mate ? 'Have another go' : 'Neither side can win', won ? pill('check-fat') : null);
      const king = c.board().flat().find(p => p?.type === 'k' && p.color === c.turn()), k = won ? 'best' : 'blunder'; if (mate) big.fade(board(c.fen(), { flip, marks: { [king.square]: KINDS[k].color }, badge: [king.square, k] }));
      const more = win && won ? unfinished(store.get('user'))[0] : null; act(btn('Play it again', () => { line.length = 1; feel = ''; big.fade(board(arg.fen, { flip })); begin(); }, won ? '' : 'go fill'), won ? more ? btn('Next one', () => app.open('play', one(more), true), 'go fill') : btn('Done', () => app.back(win ? 'practice' : 'games'), 'go fill') : null); return true;
    }
    const begin = () => { done(); const c = new Chess(line[0]); if (c.turn() === me) return yours(); big.set(board(line[0], { flip })); said('Their move', 'They are thinking…'); act(); theirs(); };
    begin();
  }
  const one = r => ({ fen: r.play.fen, me: r.g.me, key: r.g.key, win: true });
  return { play: from, one };
}
