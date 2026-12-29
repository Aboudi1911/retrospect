// The six kinds of move, each with its own colour and symbol (a name in icons.js) and its own colours (in themes.css), so none depends on colour alone.
import { Chess } from './chess.js';
export const KINDS = {
  superb:  { name: 'Superb',  mark: 'sparkle', color: 'var(--superb)', ink: 'var(--superb-ink)' },
  best:    { name: 'Best',    mark: 'check-fat', color: 'var(--best)', ink: 'var(--best-ink)' },
  good:    { name: 'Good',    mark: 'plus', color: 'var(--good)', ink: 'var(--good-ink)', square: 'var(--good-square)' },
  shaky:   { name: 'Shaky',   mark: 'tilde', color: 'var(--shaky)', ink: 'var(--shaky-ink)' },
  mistake: { name: 'Mistake', mark: 'trend-down', color: 'var(--mistake)', ink: 'var(--mistake-ink)' },
  blunder: { name: 'Blunder', mark: 'x', color: 'var(--blunder)', ink: 'var(--blunder-ink)' },
};
export const isBad = k => k === 'shaky' || k === 'mistake' || k === 'blunder';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
// A piece offered for less than it is worth: the other side can really take it.
// Looks at the piece that just moved, and at a queen left where it can be taken.
function gives(m) {
  const c = new Chess(m.after), replies = c.moves({ verbose: true });
  const cost = sq => { const takers = replies.filter(r => r.to === sq && r.captured); if (!takers.length) return 0; return V[c.get(sq).type] - (c.attackers(sq, m.color).length ? Math.min(...takers.map(r => V[r.piece])) : 0); };
  const gain = m.captured ? V[m.captured] : 0, spots = m.piece === 'p' || m.piece === 'k' ? [] : [m.to];
  c.board().flat().forEach(p => { if (p && p.color === m.color && p.type === 'q' && p.square !== m.to) spots.push(p.square); });
  return spots.some(sq => cost(sq) - gain >= 2);
}
export function kindOf(game, grades, i) {
  if (game.moves[i].san.includes('#')) return 'best';
  const g = grades[i]; if (g.grade === 'inaccuracy') return 'shaky'; if (g.grade === 'mistake' || g.grade === 'blunder') return g.grade;
  if (g.loss < .02 && g.after >= .5 && g.before < .97 && gives(new Chess(game.fens[i]).move(game.moves[i].san))) return 'superb';
  return g.grade === 'fine' ? 'good' : 'best';
}
