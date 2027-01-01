// Why a brilliant or great move works: what follows when the piece on offer is taken, or the best play when nothing is offered.
import { Chess } from './chess.js';
import { sanLine } from './core.js';
import { explain, settle } from './captions.js';
import { reasons, facing } from './why.js';
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }, V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, low = s => s.replace(/^./, c => c.toLowerCase()), SEEN = new Map();
const side = m => m.color === 'w' ? 1 : -1, worth = (s, m) => (s.mate !== undefined ? (s.mate > 0 ? 1e5 - s.mate : -1e5 - s.mate) : s.cp) * side(m);
// The ways to take what the move offers: the piece that moved, or else a queen left standing. Empty when taking is an even swap.
function takes(m) {
  const c = new Chess(m.after), all = c.moves({ verbose: true }).filter(t => t.captured && (!t.promotion || t.promotion === 'q')), left = c.fen().split(' ')[1] === m.color; if (left) return [];
  const cheap = t => m.piece !== 'p' && V[t.captured] - (c.attackers(t.to, m.color).length ? V[t.piece] : 0) - (t.to === m.to && m.captured ? V[m.captured] : 0) >= 1;
  const here = all.filter(t => t.to === m.to && cheap(t)); return here.length ? here : all.filter(t => t.captured === 'q' && t.to !== m.to && V[t.piece] < 9);
}
// `m` is the move, `next` what the engine found after it, `search(fen)` asks the engine about a position. Gives { line, text }: the moves to play out and what they win.
export async function offer(m, next, me, search) {
  const key = m.before + m.san + me; if (SEEN.has(key)) return SEEN.get(key);
  let took = null, s = next, line = [m, ...sanLine(m.after, next.pv || [], 9)];
  for (const t of takes(m).slice(0, 4)) { // they pick the capture that hurts them least
    const c = new Chess(t.after); if (c.isGameOver() && !c.isCheckmate()) continue; const now = c.isCheckmate() ? null : await search(t.after); if (!now?.pv?.length) continue;
    if (!took || worth(now, m) < worth(s, m)) { took = t; s = now; line = [m, t, ...sanLine(t.after, now.pv, 9)]; } }
  const mate = s.mate !== undefined && worth(s, m) > 0 && !s.over ? Math.abs(s.mate) + (took ? 1 : 0) : 0;
  while (mate && !line.at(-1).san.includes('#') && line.length < 2 * mate + 1) { const on = await search(line.at(-1).after), more = on?.pv ? sanLine(line.at(-1).after, on.pv, 2 * mate + 1 - line.length) : []; if (!more.length) break; line.push(...more); }
  const from = { ...s, pv: line.map(x => x.from + x.to + (x.promotion || '')) }, x = explain({ fens: [m.before, m.after], moves: [{ ...m, uci: from.pv[0] }] }, [[from], [{ ...s, pv: from.pv.slice(1) }]], 0, me);
  if (!mate) line = settle(line.slice(0, 9), m.color, 3, 9).moves;
  const left = mate - (took ? 1 : 0), mine = m.color === me, win = mate ? left > 1 ? `it is checkmate in ${left}` : 'it is checkmate next' : low(x.better);
  const plain = () => { if (mate) return left > 1 ? `Checkmate in ${left}` : 'Checkmate is next'; if (/ win /.test(x.better)) return x.better; const r = reasons({ fen: m.before, best: from })[0]; return r && !/^It (keeps|gives up)/.test(r) ? mine ? r : facing(r) : x.better; };
  const out = { line, took: !!took, text: took ? `If ${mine ? 'they' : 'you'} take ${took.to === m.to ? 'it' : `the ${NAME[took.captured]}`}, ${win}` : plain() }; if (SEEN.size > 60) SEEN.clear(); SEEN.set(key, out); return out;
}
