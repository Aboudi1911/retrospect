// Explain: why a move is the best one, in a sentence, and then the moves that follow, forward and back.
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { settle } from '../captions.js';
import { reasons, wrong, pass } from '../why.js';
import { seen } from '../cant.js';
import { btn, board, path, gliding, icon, el } from './draw.js';
import * as H from './habits.js';
const BEST = 'var(--better-move)', LAST = 'var(--last)', DARK = 'var(--reply)';
export const low = s => s.replace(/^./, c => c.toLowerCase());
const over = fen => { const c = new Chess(fen); return c.isCheckmate() ? { over: 'mate', mate: c.turn() === 'w' ? -1 : 1, pv: [] } : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : null; };
export const explaining = app => {
  const search = async (fen, ...how) => over(fen) || (await (await app.getEngine()).search(fen, ...how))[0], known = new WeakMap();
  // `e`: { fen, line } and, from your own game, `uci`, the move you played. Worked out once.
  const why = e => { if (!known.has(e)) { const p = work(e); known.set(e, p); p.catch(() => known.delete(e)); } return known.get(e); };
  async function work(e) {
    const top = e.line[0], all = await (await app.getEngine()).search(e.fen, 15, 2, 1200); let best = all.find(s => s.pv[0] === top); const second = all.find(s => s.pv[0] !== top);
    if (!best) { const m = H.played(e.fen, top), s = await search(m.after, 15, 1, 900); best = { ...s, pv: [top, ...s.pv] }; }
    const other = pass(e.fen), threat = other ? await search(other, 12, 1, 400) : null, then = pass(H.played(e.fen, top).after), plan = then ? await search(then, 12, 1, 400) : null, list = reasons({ fen: e.fen, best, second, threat, plan, line: e.puzzle ? e.line : null });
    const me = e.fen.split(' ')[1], full = e.puzzle ? C.sanLine(e.fen, e.line, 12) : settle(C.sanLine(e.fen, best.pv, 9), me, 3, 7).moves;
    return { best, list, line: full };
  }
  // What is wrong with `m`. `after` is what the engine found behind it, when that is known.
  const bad = async (e, m, fen = e.fen, after) => { const best = fen === e.fen ? (await why(e)).best : await search(fen, 13, 1, 700); return wrong(fen, m, best, after || await search(m.after, 15, 1, 900)); };
  // Walks through the answer. `s`: { big, flip, said, act, gone, after }, where `after` are the buttons that lead on.
  async function walk(e, { big, flip, said, act, gone, after }) {
    act(); let w; try { w = await why(e); } catch (x) { if (!gone()) { said('That did not work', x.message); act(...after()); } return; } if (gone()) return;
    const me = e.fen.split(' ')[1], line = w.line, chance = s => me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s); let k = 0;
    const ahead = btn(icon('caret-right'), () => step(1), 'square', 'Next move'), behind = btn(icon('caret-left'), () => step(-1), 'square', 'Previous move');
    const end = () => { const c = new Chess(line.at(-1).after), v = chance(w.best); return c.isCheckmate() ? 'Checkmate' : v > .9 ? 'And you are winning' : v > .6 ? 'And you are better' : v > .4 ? 'And the game is level' : v > .15 ? 'They are still better, but less' : 'They are still winning, but it takes longer'; };
    const text = why => { const m = line[k], mine = m.color === me; if (!k) return [...(why ? [why.text] : []), ...w.list].reduce((t, r) => t && t.length + r.length > Math.max(76, big.clientWidth * .27) ? t : `${t}${t ? ' ' : ''}${r}.`, ''); // what fits in two lines
      if (why) return why.text; if (k === line.length - 1) return end(); return mine ? m.captured ? 'You take it' : 'Then you play this' : m.captured ? 'They take' : 'Their answer'; };
    const show = (from) => {
      behind.disabled = k < 0; ahead.disabled = k >= line.length - 1;
      if (k < 0) { const was = e.uci && e.uci !== e.line[0] ? H.played(e.fen, e.uci) : null; big.fade(board(e.fen, { flip, arrows: [...(was ? path(was, DARK) : []), ...path(line[0], BEST)], label: 'Before the move' })); return said('Before the move', was ? `You played ${low(say(was))}` : `The best is ${low(say(line[0]))}`); }
      const m = line[k], mine = m.color === me, ink = mine ? BEST : LAST, marks = { [m.from]: ink, [m.to]: ink }, why = seen(m, me), pic = board(m.after, { flip, marks: { ...marks, ...why?.marks }, arrows: why?.arrows, badge: k ? undefined : [m.to, 'best'], label: say(m) });
      if (from === k - 1) big.set(pic, gliding(m, marks)); else big.fade(pic); said(say(m), text(why), el('span', { className: 'pill quiet' }, `Move ${k + 1} of ${line.length}`));
    };
    const step = d => { const was = k; k = Math.max(-1, Math.min(line.length - 1, k + d)); if (k !== was) show(was); };
    act(behind, ahead, ...after()); k = -1; big.set(board(e.fen, { flip })); k = 0; show(-1);
  }
  return { why, bad, walk };
};
// The label for a good move that is not the best one.
export const good = (first, fen) => `Good. The best was ${low(say(H.played(fen, first)))}`;
