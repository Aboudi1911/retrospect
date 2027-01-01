// Why a piece that looks free can't simply be taken: the check comes from another piece, or the piece that would take it is pinned. Worked out from the board alone.
import { Chess } from './chess.js';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// `m` is a move, `me` the colour of the player being spoken to. Gives { text, lines }, or null when there is nothing to explain.
// `lines` are at most two arrows: 'check' runs from the piece that gives check, or that pins, to the king, and 'prize' from the piece that moved to what it is about to win.
export function cant(m, me) {
  const c = new Chess(m.after), foe = m.color === 'w' ? 'b' : 'w', mine = m.color === me, their = mine ? 'Your' : 'Their', other = mine ? 'Their' : 'Your', they = mine ? 'they' : 'you';
  const king = c.board().flat().find(p => p && p.type === 'k' && p.color === foe).square, checks = c.attackers(king, m.color), hidden = checks.find(q => q !== m.to);
  const at = m.to, takers = c.attackers(at, foe), able = c.moves({ verbose: true }).some(x => x.captured && x.to === at), guarded = c.attackers(at, m.color).length > 0;
  // Worth asking about: nothing protects it, or the piece that would take it is cheaper.
  const tempting = m.piece !== 'k' && !able && takers.some(q => c.get(q).type !== 'k' && (!guarded || V[c.get(q).type] < V[m.promotion || m.piece]));
  if (hidden) {
    const by = NAME[c.get(hidden).type], worth = p => V[p.type], prize = c.isCheckmate() ? null : c.board().flat().filter(p => p && p.color === foe && p.type !== 'k' && p.type !== 'p' && c.attackers(p.square, m.color).includes(at) && (worth(p) > V[m.promotion || m.piece] || !c.attackers(p.square, foe).length)).sort((x, y) => worth(y) - worth(x))[0];
    return { text: `${their} ${by} gives ${checks.length > 1 ? 'check too' : tempting ? 'check' : 'the check'}${tempting ? `, so ${they} can't take it` : ''}`, lines: [[hidden, king, 'check'], ...(prize ? [[at, prize.square, 'prize']] : [])] };
  }
  if (!tempting) return null;
  for (const q of takers) { // lift the piece off the board: does something behind it hit the king?
    const p = c.get(q); if (p.type === 'k' || guarded && V[p.type] >= V[m.promotion || m.piece]) continue;
    c.remove(q); const pin = c.attackers(king, m.color).find(x => !checks.includes(x)); c.put(p, q);
    if (pin) return { text: `${other} ${NAME[p.type]} is pinned, so it can't take`, lines: [[pin, king, 'check']] };
  }
  return null;
}
// The clever idea behind a move, if it has one: a hidden check, a taker that is pinned, two pieces hit at once, a line opened onto something big, or a pin. The same shape as cant(), or null.
export function idea(m, me) {
  const first = cant(m, me); if (first || m.san.includes('#')) return first;
  const c = new Chess(m.after), was = new Chess(m.before), foe = m.color === 'w' ? 'b' : 'w', mine = m.color === me, their = mine ? 'Your' : 'Their', other = mine ? 'their' : 'your', at = m.to, type = m.promotion || m.piece, by = NAME[type];
  const free = (q, v) => V[c.get(q).type] > v || !c.attackers(q, foe).length, foes = c.board().flat().filter(p => p && p.color === foe && p.type !== 'p');
  // Is the piece that moved safe where it stands? If it can simply be taken, it threatens nothing.
  const safe = (q, t) => { const by = c.moves({ verbose: true }).filter(x => x.captured && x.to === q); return !by.length || c.attackers(q, m.color).length && by.every(x => V[x.piece] >= V[t]); };
  const big = (a, b) => V[b.type] - V[a.type], name = p => p.type === 'k' ? 'king' : NAME[p.type];
  // What was already hit before the move is not news.
  if (safe(at, type)) {
    const hit = foes.filter(p => c.attackers(p.square, m.color).includes(at) && free(p.square, V[type])).sort(big);
    if (hit.length > 1 && hit.slice(0, 2).some(p => !was.attackers(p.square, m.color).includes(m.from))) return { text: hit[0].type === hit[1].type ? `${their} ${by} hits two ${NAME[hit[0].type]}s at once` : `${their} ${by} hits the ${name(hit[0])} and the ${name(hit[1])}`, lines: hit.slice(0, 2).map(p => [at, p.square, p.type === 'k' ? 'check' : 'prize']) };
  }
  // A line opened by stepping aside.
  for (const p of c.board().flat()) { if (!p || p.color !== m.color || p.square === at || !'brq'.includes(p.type) || was.get(p.square)?.type !== p.type || !safe(p.square, p.type)) continue;
    const t = foes.filter(x => x.type !== 'k' && V[x.type] > V[p.type] && c.attackers(x.square, m.color).includes(p.square) && !was.attackers(x.square, m.color).includes(p.square)).sort(big)[0];
    if (t) return { text: `${their} ${NAME[p.type]} now hits the ${NAME[t.type]}`, lines: [[p.square, t.square, 'prize']] }; }
  // A pin that wins something: the piece in front is worth more or unprotected, and can't leave because of what stands behind it.
  if ('brq'.includes(type) && !m.san.includes('+') && safe(at, type)) for (const p of foes) { if (p.type === 'k' || !free(p.square, V[type]) || !c.attackers(p.square, m.color).includes(at)) continue;
    c.remove(p.square); const k = foes.find(x => x.type === 'k' && c.attackers(x.square, m.color).includes(at)); c.put({ type: p.type, color: p.color }, p.square);
    if (k) return { text: `${their} ${by} pins ${other} ${NAME[p.type]} to the king`, lines: [[at, k.square, 'check']] }; }
  return null;
}
// The same, ready for a board: a check in red with the king's square marked, and the prize in the colour of whoever moved.
export function seen(m, me) {
  const x = idea(m, me); if (!x) return null; const red = 'var(--blunder-arrow)', king = x.lines.find(l => l[2] === 'check');
  return { text: x.text, marks: king ? { [king[1]]: red } : {}, arrows: x.lines.map(([a, b, what]) => [a, b, what === 'check' ? red : m.color === me ? 'var(--better-move)' : 'var(--reply)']) };
}
// How long a step stays before the next one plays by itself: longer when there is something to look at.
export const pause = (m, me, usual) => idea(m, me) ? Math.max(usual, 3400) : usual;
