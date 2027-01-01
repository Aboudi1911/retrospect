// Moves of your own from any position of a finished game, for both sides, with what the engine makes of each. (The phone does the same inside its review.)
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { say } from '../words.js';
import { swap, tell } from '../swap.js';
import { el, btn, board, path, stage, icon } from './draw.js';
const LAST = 'var(--last)', BEST = 'var(--better-move)';
export const exploring = app => ({ fen, me, s }) => {
  const flip = me === 'b', big = stage(flip), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), line = [{ fen, s }];
  const score = s => { const up = flip ? -1 : 1; if (s.over) return s.over === 'mate' ? (s.mate * up > 0 ? 'Won' : 'Lost') : 'Draw'; if (s.mate !== undefined) return `${s.mate * up > 0 ? '' : '−'}M${Math.abs(s.mate)}`; const v = Math.round(s.cp * up / 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1); };
  app.show('drill', 'paper', app.top('Review', 'review', false), head, note, el('div', { className: 'hold' }, big), acts); app.lastView().classList.add('playing'); const now = app.turn(), gone = () => app.turn() !== now; let busy = Promise.resolve();
  const reply = t => t.s?.pv?.[0] ? C.sanLine(t.fen, t.s.pv, 1)[0] : null, over = t => { const c = new Chess(t.fen); return c.isCheckmate() ? 'Checkmate' : c.isStalemate() ? 'Stalemate: no legal move left' : c.isGameOver() ? 'A draw' : ''; };
  const words = t => over(t) || (!t.s ? 'Checking…' : line.length < 2 ? 'Move any piece, for both sides' : reply(t) ? `Best reply: ${say(reply(t)).replace(/^./, c => c.toLowerCase())}` : '');
  const undo = btn([icon('arrow-clockwise'), 'Take back'], () => { line.pop(); show(); judge(line.at(-1)); }), best = btn([icon('star'), 'Best move'], () => { const t = line.at(-1), m = reply(t); if (!m) return; big.fade(board(t.fen, { flip, arrows: path(m, BEST), turned: m.from, label: `Best: ${say(m)}` })); setTimeout(() => { if (!gone() && line.at(-1) === t) play(t); }, 1600); }, 'go fill');
  const play = t => over(t) ? big.set(board(t.fen, { flip, marks: t.m ? { [t.m.from]: LAST, [t.m.to]: LAST } : {} })) : big.play(t.fen, t.fen.split(' ')[1], moved, t.m);
  const right = t => t.s ? el('span', { className: 'pill' }, score(t.s)) : null;
  function show() { const t = line.at(-1); swap(head, el('h1', { textContent: t.m ? say(t.m) : 'Explore' }), right(t)); swap(note, el('span', { textContent: words(t) })); undo.disabled = line.length < 2; best.disabled = !reply(t); play(t); }
  function judge(t) { busy = busy.then(async () => { if (gone() || t.s || !line.includes(t)) return; const c = new Chess(t.fen); try { t.s = c.isCheckmate() ? { over: 'mate', mate: c.turn() === 'b' ? 1 : -1, pv: [] } : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : (await (await app.getEngine()).search(t.fen, 16, 1, 1200))[0]; } catch (e) { if (!gone() && line.at(-1) === t) tell(note.firstChild, e.message); return; } if (gone() || line.at(-1) !== t) return; swap(head, el('h1', { textContent: say(t.m) }), right(t)); tell(note.firstChild, words(t)); best.disabled = !reply(t); }); }
  async function moved(m, glide) { const t = { fen: m.after, m }; line.push(t); await big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide); if (gone() || line.at(-1) !== t) return; show(); judge(t); }
  acts.append(undo, best); show();
};
