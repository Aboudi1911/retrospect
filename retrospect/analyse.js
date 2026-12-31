// The extension's analysis (lib/core.js), but from the first move to the last, so that the graph and the board can follow the game as it was played.
import { Chess } from './lib/chess.js';
import { grade, isError } from './lib/core.js';
import { count } from './count.js';
import * as store from './store.js';
function finished(fen) { const c = new Chess(fen); return c.isCheckmate() ? { over: 'mate', mate: c.turn() === 'w' ? -1 : 1, pv: [] } : c.isStalemate() || c.isInsufficientMaterial() ? { over: 'draw', cp: 0, pv: [] } : null; }
export async function analyse(game, engine, depth, onStep = () => {}, stopped = () => false) {
  const n = game.fens.length, positions = Array(n), look = async (i, d, ms) => { const end = finished(game.fens[i]); positions[i] = end ? [end] : await engine.search(game.fens[i], d, 2, ms); };
  for (let i = 0; i < n; i++) { if (stopped()) return null; await look(i, depth); onStep(i + 1, n, false, positions[i]); }
  // Every suspected error is searched again a little deeper before it is called one, the later position first, as in the extension.
  const redo = new Set(); grade(game, positions).forEach((g, i) => { if (isError(g.grade)) redo.add(i).add(i + 1); }); let k = 0;
  for (const i of [...redo].sort((x, y) => y - x)) { if (stopped()) return null; await look(i, depth + 2, 1500); onStep(++k, redo.size, true); }
  if (!store.all('look:').length) count('reviewer'); // the first review on this phone
  count('review', { positions: n }); return positions;
}
