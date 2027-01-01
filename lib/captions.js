// Short captions worked out from the engine's lines with fixed rules. No AI, no network.
import { Chess } from './chess.js';
import { sanLine, whiteChance } from './core.js';
import { say } from './words.js';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const chance = (s, c) => c === 'w' ? whiteChance(s) : 1 - whiteChance(s);

const net = (moves, me) => moves.reduce((s, m) => s + (m.color === me ? 1 : -1) * ((m.captured ? V[m.captured] : 0) + (m.promotion ? V[m.promotion] - 1 : 0)), 0);
// Cut a line at the first quiet point whose material count is still true at the last quiet point,
// so a half-finished trade is never shown as a loss.
export function settle(line, me, min = 3, max = 9) {
  const quiet = [];
  for (let n = 1; n <= Math.min(max, line.length); n++) { const m = line[n - 1]; if (m.san.includes('#')) return { moves: line.slice(0, n), settled: true }; if (line[n] && !line[n].captured && !m.san.includes('+')) quiet.push(n); }
  if (!quiet.length) return { moves: line.slice(0, min), settled: false };
  const end = net(line.slice(0, quiet.at(-1)), me), n = quiet.find(q => q >= min && quiet.filter(r => r >= q).every(r => net(line.slice(0, r), me) === end));
  return n ? { moves: line.slice(0, n), settled: true } : { moves: line.slice(0, min), settled: false };
}
// The piece that names the loss: a knight traded for a knight and a pawn is a lost pawn, not a lost knight.
const NEED = { q: 4, r: 3, b: 2, n: 2, p: 1 };
const taken = (moves, by) => moves.filter(m => m.color === by && m.captured).map(m => m.captured);
function named(moves, by, size) {
  if (size <= 0) return null;
  const list = taken(moves, by);
  for (const p of taken(moves, by === 'w' ? 'b' : 'w')) { const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); } // equal swaps cancel out
  return list.filter(p => NEED[p] <= size).sort((x, y) => V[y] - V[x])[0] || 'x';
}
// What changes hands in an uneven trade, such as "a rook for a bishop". Pawns are left out beside bigger pieces. Null when it takes too many words, or next to nothing comes back.
function trade(moves, by, whose = 'a') {
  const got = taken(moves, by), gave = taken(moves, by === 'w' ? 'b' : 'w'); for (const p of [...gave]) { const i = got.indexOf(p); if (i >= 0) { got.splice(i, 1); gave.splice(gave.indexOf(p), 1); } }
  const tidy = a => { const big = a.filter(p => p !== 'p').sort((x, y) => V[y] - V[x]); return big.length ? big : a; }, a = tidy(got), b = tidy(gave); const sum = l => l.reduce((n, p) => n + V[p], 0); if (!a.length || !b.length || a[0] === 'p' || sum(b) >= sum(a)) return null;
  if (a.length === 2 && b.length === 1 && b[0] === 'r' && V[a[0]] < 4) return 'two pieces for a rook';
  if (a.length > 1 || b.length > 2 || b[0] === 'p' && (b.length < 2 || V[a[0]] > 3)) return null;
  return `${whose} ${NAME[a[0]]} for ${b.length > 1 ? b[0] === 'p' ? 'two pawns' : 'two pieces' : `a ${NAME[b[0]]}`}`;
}
// Pieces the moved piece now attacks that are worth more than it, undefended, or the king.
function targets(m) {
  const c = new Chess(m.after), foe = m.color === 'w' ? 'b' : 'w';
  if (c.attackers(m.to, foe).length && !c.attackers(m.to, m.color).length) return [];
  return c.board().flat().filter(p => p && p.color === foe && c.attackers(p.square, m.color).includes(m.to) && p.type !== 'p' && (p.type === 'k' || V[p.type] > V[m.promotion || m.piece] || !c.attackers(p.square, foe).length)).map(p => p.square);
}
// Captions speak to the player: "You lose a pawn". For the opponent's moves they say "They lose a pawn".
export function explain(game, positions, i, player = game.moves[i].color) {
  const yours = player === game.moves[i].color, I = yours ? 'You' : 'They', my = yours ? 'your' : 'their', other = yours ? 'their' : 'your';
  const m = game.moves[i], me = m.color, foe = me === 'w' ? 'b' : 'w', best = positions[i][0], next = positions[i + 1][0];
  const played = sanLine(game.fens[i], [m.uci], 1), reply = sanLine(game.fens[i + 1], next.pv, 9), good = sanLine(game.fens[i], best.pv, 10);
  const bad = settle([...played, ...reply], me, 3, 9), fine = settle(good.slice(0, 9), me, 2, 9);
  const forMe = s => s.mate !== undefined && (s.mate > 0) === (me === 'w');
  const badNet = bad.settled ? net(bad.moves, me) : null, goodNet = fine.settled ? net(fine.moves, me) : null;
  const fork = reply[0] ? targets(reply[0]) : [], myFork = good[0] ? targets(good[0]) : [];
  const lost = named(bad.moves, foe, -(badNet ?? 0)), won = named(fine.moves, me, goodNet ?? 0);
  const gain = Math.max(0, badNet ?? 0), more = (goodNet ?? 0) - gain, missed = more > 0 ? named(fine.moves, me, more) : null; // what was there beyond what the move won anyway
  const before = game.moves[i - 1], back = before?.captured && good[0]?.captured && good[0].to === before.to && m.to !== before.to, lostFor = lost && badNet < 0 ? trade(bad.moves, foe, my) : null, wonFor = won ? trade(fine.moves, me) : null, big = t => t && !/pawns?$/.test(t), mateIn = n => n > 5 ? 'a forced checkmate' : `checkmate in ${n}`;
  // The answer is worth naming when it takes, checks or hits something, or when it is the only one that hurts.
  const only = positions[i + 1][1] && chance(next, foe) - chance(positions[i + 1][1], foe) > .05, strong = reply[0] && !(m.captured && reply[0].to === m.to) && (reply[0].captured || /[+#]/.test(reply[0].san) || fork.length || only), low = t => say(t).replace(/^./, c => c.toLowerCase()), castles = reply[0] && /^O-O/.test(reply[0].san);
  const queens = (moves, by) => moves.some((m, k) => m.color === by && m.promotion && !(moves[k + 1]?.to === m.to)), crowned = queens(bad.moves, foe) && badNet < -4, crown = queens(fine.moves, me) && more > 4; // a pawn that gets to the end and stays
  let you, better, hot = [];
  if (next.mate !== undefined && !forMe(next)) you = next.over ? `${I === 'You' ? 'You are' : 'They are'} checkmated` : `${I} allow ${mateIn(Math.abs(next.mate))}`;
  else if (forMe(best) && !forMe(next)) you = `${I} miss ${mateIn(Math.abs(best.mate))}`;
  else if (crowned) you = yours ? 'You let their pawn become a queen' : 'Your pawn becomes a queen';
  else if (crown) you = `${I} miss making a queen`;
  else if (back && more > 1 && goodNet > -(badNet ?? 0)) you = `${I} do not take back`;
  else if (missed && goodNet > -(badNet ?? 0)) you = big(wonFor) && more > 1 ? `${I} miss ${wonFor}` : missed === 'x' || gain && missed === 'p' ? `${I} miss winning more` : missed === 'p' ? `${I} miss a free pawn` : `${I} miss ${other} ${NAME[missed]}`;
  else if (lost) you = big(lostFor) || lostFor && lost !== 'p' ? `${I} lose ${lostFor}` : lost === 'x' ? `${I} lose more than ${I === 'You' ? 'you' : 'they'} win` : lost === 'p' ? `${I} lose a pawn` : `${I} lose ${my} ${NAME[lost]}`;
  else if (fork.length > 1) you = yours ? 'Two of your pieces get hit' : 'You can hit two pieces';
  else you = chance(best, me) > .2 && chance(next, me) < .12 ? `${yours ? 'You are' : 'They are'} now losing` : chance(best, me) > .65 && chance(next, me) < .6 ? `${I} give up the lead` : chance(best, me) > .4 && chance(next, me) < .4 ? `${I} fall behind` : castles && only ? `${yours ? 'You let them' : 'You can'} castle` : strong && !castles ? `${yours ? 'You allow' : 'You can play'} ${low(reply[0])}` : chance(next, me) > .6 ? `${yours ? 'Your' : 'Their'} lead shrinks` : chance(next, me) > .4 ? 'Nothing lost, but there was better' : `${I} end up worse off`; // nothing is won or lost, so it names the answer that makes the move bad
  if (fork.length > 1) hot = fork; else hot = bad.moves.slice(1, 4).filter(x => x.color === foe && x.captured).map(x => x.to);
  const g = good[0];
  if (forMe(best)) better = Math.abs(best.mate) === 1 ? 'Checkmate' : `Checkmate in ${Math.abs(best.mate)}`;
  else if (crown) better = `${I} get a new queen`;
  else if (won) better = big(wonFor) ? `${I} win ${wonFor}` : won === 'x' ? `${I} win more than ${I === 'You' ? 'you' : 'they'} lose` : `${I} win a ${NAME[won]}`;
  else if (g && /^O-O/.test(g.san)) better = `${yours ? 'Your' : 'Their'} king is safer`;
  else if (myFork.length > 1) better = `${I} hit two at once`;
  else if (badNet !== null && badNet < 0 && goodNet === 0) better = `${I} lose nothing`;
  else if (badNet !== null && badNet < 0 && goodNet !== null && goodNet > badNet) better = `${I} lose less`;
  else better = chance(best, me) > .6 ? `${I} keep the lead` : chance(best, me) >= .4 ? `${I} stay level` : `${I} last longer`;
  // The best play instead, and how many moves to checkmate where a line should end in one.
  const ideal = forMe(best) ? good : fine.moves, idealMate = forMe(best) ? Math.abs(best.mate) : 0, mated = next.mate !== undefined && !next.over && !forMe(next);
  return { you, better, ideal, idealMate, missed: forMe(best) && !forMe(next), mated: mated ? Math.abs(next.mate) : 0, whole: mated ? [...played, ...reply] : bad.moves, best: g || null, reply: reply[0] || null, hot: [...new Set(hot)], line: bad.moves, settled: bad.settled,
    took: bad.moves.filter(x => x.color === me && x.captured).map(x => x.captured), lost: bad.moves.filter(x => x.color === foe && x.captured).map(x => x.captured),
    before: chance(best, me), after: chance(next, me) };
}
