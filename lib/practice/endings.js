// Endgames: a handful that everyone meets, against a king that resists as well as it can. Stars for doing it in few moves, kept for next time.
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { say } from '../words.js';
import { swap, tell, next as onward } from '../swap.js';
import * as store from '../../store.js';
import { el, btn, board, gliding, stage, icon, calm, man } from './draw.js';
const LAST = 'var(--last)', MARK = 'var(--better-move)';
// `men` are put down anew each time; `fens` are positions where the squares matter, each looked at by the engine in depth (evalf.cjs). `par`: most moves for three stars, and for two. You are always White, except where `me` says otherwise.
export const ENDINGS = [
  { id: 'rr', name: 'Two rooks', goal: 'mate', men: 'KRRk', par: [8, 14], tip: 'Cut the king off, one row at a time' },
  { id: 'q', name: 'King and queen', goal: 'mate', men: 'KQk', par: [10, 18], tip: 'Box the king in, then bring your own king' },
  { id: 'r', name: 'King and rook', goal: 'mate', men: 'KRk', par: [20, 30], tip: 'Make the box smaller. Your king has to help' },
  { id: 'p', name: 'King and pawn', goal: 'queen', fens: ['8/4k3/8/4K3/8/4P3/8/8 w - - 0 1', '8/8/3k4/8/3K4/8/3P4/8 w - - 0 1', '8/2k5/8/2K5/8/2P5/8/8 w - - 0 1'], par: [14, 20], tip: 'King first, pawn after' },
  { id: 'hold', name: 'Stop the pawn', goal: 'hold', me: 'b', fens: ['8/8/4k3/8/4PK2/8/8/8 b - - 0 1', '8/8/4k3/8/3PK3/8/8/8 b - - 0 1', '8/3k4/8/3PK3/8/8/8/8 b - - 0 1'], par: [99, 99], tip: 'Stand in front of it, straight back when you must' },
  { id: 'qp', name: 'Queen against a pawn', goal: 'mate', fens: ['8/8/8/8/Q7/8/3pk3/7K w - - 0 1', '8/8/8/3Q4/8/8/1p6/k5K1 w - - 0 1', '8/1Q6/8/8/8/8/3pk3/7K w - - 0 1'], par: [24, 34], tip: 'Check until the king blocks its pawn' },
  { id: 'rp', name: 'Rook and pawn', goal: 'queen', fens: ['1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', '2K5/2P1k3/8/8/8/8/1r6/3R4 w - - 0 1'], par: [18, 30], tip: 'Build a bridge: rook to the fourth row' },
  { id: 'bb', name: 'Two bishops', goal: 'mate', men: 'KBBk', par: [20, 32], tip: 'Bishops side by side, king into a corner' },
  { id: 'bn', name: 'Bishop and knight', goal: 'mate', men: 'KBNk', par: [34, 46], tip: 'Only the corner of your bishop’s colour will do' },
];
const GOAL = { mate: 'Checkmate', queen: 'Get a new queen', hold: 'Hold the draw' }, SAFE = 12; // moves to hold out
const pick = a => a[Math.random() * a.length | 0], FILES = 'abcdefgh', foeOf = c => c === 'w' ? 'b' : 'w';
// A fair start: nothing can be taken at once, nobody is in check, and their king stands in the middle.
function place(men) {
  for (let t = 0; t < 500; t++) {
    const c = new Chess('8/8/8/8/8/8/8/8 w - - 0 1', { skipValidation: true }), used = new Set(); let light = null, ok = true;
    for (const ch of men) { let q; do { q = ch === 'k' ? pick([...'cdef']) + pick([3, 4, 5, 6]) : pick([...FILES]) + (1 + (Math.random() * 8 | 0)); } while (used.has(q)); used.add(q); if (ch === 'B') { const l = (q.charCodeAt(0) + +q[1]) % 2; if (light === l) ok = false; light = l; } c.put({ type: ch.toLowerCase(), color: ch === 'k' ? 'b' : 'w' }, q); }
    const fen = c.fen(); if (!ok) continue; let w, b; try { w = new Chess(fen); b = new Chess(fen.replace(' w ', ' b ')); } catch { continue; }
    const k = [...used].at(-1); if (w.attackers(k, 'w').length || b.inCheck() || w.inCheck() || w.isGameOver() || b.isGameOver() || b.moves({ verbose: true }).some(m => m.captured)) continue; return fen;
  } return null;
}
const stars = (e, n) => n ? n <= e.par[0] ? 3 : n <= e.par[1] ? 2 : 1 : 0, best = e => store.get('endings', {})[e.id];
export const done = () => ENDINGS.filter(best).length;
export const row = (n, big) => el('span', { className: `stars${big ? ' big' : ''}`, role: 'img', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map(i => icon('star', { class: `icon${i <= n ? ' on' : ''}` })));
export function endings(app) {
  const SHOWN = { rr: ['wr', 'wr'], q: ['wk', 'wq'], r: ['wk', 'wr'], p: ['wk', 'wp'], hold: ['bk', 'wp'], qp: ['wq', 'bp'], rp: ['wr', 'wp'], bb: ['wb', 'wb'], bn: ['wb', 'wn'] };
  const list = tabs => app.show('endings', 'paper', app.top('Back', 'practice'), tabs || el('h1', { textContent: 'Endgames' }), el('div', { className: 'list' }, ENDINGS.map(e => btn([el('span', { className: 'men' }, SHOWN[e.id].map(m => man(m))), el('span', { className: 'who' }, el('b', { textContent: e.name }), el('small', { textContent: GOAL[e.goal] }), best(e) ? row(stars(e, best(e))) : null), icon('caret-right')], () => app.open('ending', e.id), 'game slip end'))));
  async function play(id) {
    const e = ENDINGS.find(e => e.id === id) || ENDINGS[0], me = e.me || 'w', flip = me === 'b', start = e.men ? place(e.men) : pick(e.fens), line = [{ fen: start }];
    const count = el('span', { className: 'of' }), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }), bar = app.top('Endgames', 'endings', false); bar.append(count); app.show('drill', 'paper playing', bar, head, note, hold, acts);
    const now = app.turn(), gone = () => app.turn() !== now, big = stage(flip), said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, act = (...b) => swap(acts, ...b), wait = ms => new Promise(r => setTimeout(r, calm.matches ? ms / 3 : ms));
    const search = async (fen, d = 16, ms = 700) => (await (await app.getEngine()).search(fen, d, 1, ms))[0], mine = s => s.over === 'draw' ? .5 : me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s), moved = () => line.length - 1 >> 1, goal = GOAL[e.goal];
    const marks = (m, c = LAST) => ({ [m.from]: c, [m.to]: c }); let busy = false; hold.append(big); big.set(board(start, { flip }));
    const undo = btn([icon('arrow-clockwise'), 'Take back'], () => { if (busy || line.length < 3) return; line.length -= 2; ask(); }), hint = btn('Hint', async () => { if (busy) return; const at = line.at(-1); busy = true; try { at.s ??= await search(at.fen, 24, e.id === 'bn' ? 1600 : 700); } catch { busy = false; return; } busy = false; if (gone() || line.at(-1) !== at) return; if (at.hinted) { const m = C.sanLine(at.fen, at.s.pv, 1)[0]; tell(note.firstChild, `Try ${say(m).replace(/^./, c => c.toLowerCase())}`); } else tell(note.firstChild, 'This piece'); big.hint(at.hinted ? at.s.pv[0].slice(2, 4) : at.s.pv[0].slice(0, 2)); at.hinted = true; });
    // How it stands: null while it goes on.
    const over = (fen, s) => {
      const c = new Chess(fen), dead = c.isStalemate() ? 'Stalemate' : c.isInsufficientMaterial() ? 'Nothing left to win with' : +fen.split(' ')[4] >= 100 ? 'Fifty moves without progress' : line.filter(t => t.fen.split(' ').slice(0, 4).join() === fen.split(' ').slice(0, 4).join()).length > 2 ? 'The same position three times' : null;
      if (e.goal === 'hold') return c.isCheckmate() || s && mine(s) < .08 ? [false, 'The pawn gets through now'] : dead ? [true, dead] : moved() >= SAFE ? [true, `You held out for ${SAFE} moves`] : null;
      if (c.isCheckmate()) return [c.turn() !== me, c.turn() !== me ? 'Checkmate' : 'You are checkmated']; const mine1 = e.men ? c.board().flat().filter(p => p && p.color === me).map(p => p.type) : null; if (mine1 && !mine1.some(t => 'qr'.includes(t)) && mine1.length < 3) return [false, line.at(-1).m?.captured ? `They took your ${{ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[line.at(-1).m.captured]}` : 'Not enough left to win with']; if (dead) return [false, dead];
      if (e.goal === 'queen' && c.board().flat().some(p => p && p.color === me && p.type === 'q') && c.turn() !== me && !c.moves({ verbose: true }).some(m => m.captured === 'q')) return [true, 'You have a new queen']; if (!e.men && s && mine(s) < .7) return [false, 'That lets the win slip away']; return null;
    };
    function end([won, text]) {
      const n = Math.ceil((line.length - 1) / 2), t = e.goal === 'hold' ? 1 : n, had = best(e), got = stars(e.goal === 'hold' ? { par: [1, 1] } : e, t); if (won && (!had || t < had)) store.set('endings', { ...store.get('endings', {}), [e.id]: t });
      const i = ENDINGS.indexOf(e), on = ENDINGS[i + 1]; app.practised?.();
      if (won) { said(e.goal === 'hold' ? 'You held it!' : text === 'Checkmate' ? 'Checkmate!' : 'You did it!', e.goal === 'hold' ? text : got === 3 ? `In ${n} moves. It does not get better` : `In ${n} moves. ${got === 2 ? 'Three' : 'Two'} stars: ${got === 2 ? e.par[0] : e.par[1]} or fewer`, row(got, true)); act(btn('Again', () => app.open('ending', e.id, true)), on ? btn(['Next: ' + on.name], () => app.open('ending', on.id, true), 'go fill') : btn('All endgames', () => app.back('endings'), 'go fill')); }
      else { said('Not this time', text); act(btn('Start again', () => app.open('ending', e.id, true)), btn([icon('arrow-clockwise'), 'Take back'], () => { line.length -= line.length % 2 ? 2 : 1; ask(); }, 'go fill')); }
    }
    function ask(text) {
      const t = line.at(-1), n = moved(); tell(count, `Move ${n + 1}`); undo.disabled = line.length < 3; if (!text) said(n ? 'Your move' : goal, n ? '' : e.tip); act(hint, undo); hint.classList.add('fill'); undo.classList.add('fill');
      big.play(t.fen, me, go, t.m);
    }
    async function go(m, glide) {
      busy = true; line.push({ fen: m.after, m }); const here = line.at(-1), slid = big.set(board(m.after, { flip, marks: marks(m), label: say(m) }), glide); said(say(m), ''); hint.disabled = undo.disabled = true;
      try {
        const first = over(m.after); if (first) { await slid; busy = false; if (!gone()) end(first); return; }
        const [s] = await Promise.all([search(m.after), slid, wait(450)]); if (gone() || line.at(-1) !== here) return; const now = over(m.after, s); if (now) { busy = false; return end(now); }
        const r = C.sanLine(m.after, s.pv, 1)[0]; line.push({ fen: r.after, m: r }); await big.set(board(r.after, { flip, marks: marks(r), label: say(r) }), gliding(r, marks(r))); if (gone()) return; busy = false; hint.disabled = false; const then = over(r.after); if (then) return end(then);
        said('Your move', `They play ${say(r).replace(/^./, c => c.toLowerCase())}`); ask(true);
      } catch (x) { busy = false; if (!gone()) { said('That did not work', x.message); line.pop(); act(btn('Try again', () => ask(), 'go fill')); } }
    }
    ask(); app.getEngine().catch(() => {});
  }
  return { endings: list, ending: play };
}
