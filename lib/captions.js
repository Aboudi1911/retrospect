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
export const wood = (fen, me) => [...fen.split(' ')[0]].reduce((n, c) => { const v = V[c.toLowerCase()]; return v && v < 99 ? n + ((c < 'a') === (me === 'w') ? v : -v) : n; }, 0); // how far ahead `me` is in pieces
// What `me` can still gain or lose by captures alone from here, with `turn` to move: nobody is forced to take, and a few captures deep is enough to see whether a count holds.
const COUNT = new Map();
function swing(fen, turn, me, depth = 4) {
  const key = fen.split(' ').slice(0, 1) + turn + me; if (depth === 4 && COUNT.has(key)) return COUNT.get(key);
  const f = fen.split(' '); if (f[1] !== turn) { f[1] = turn; f[3] = '-'; }
  const dig = (c, n, a, b) => { // the side to move's best, in pawns
    let top = c.inCheck() ? -99 : 0; if (top >= b || !n) return Math.max(top, 0); a = Math.max(a, top);
    for (const m of c.moves({ verbose: true }).filter(m => m.captured || m.promotion === 'q').sort((x, y) => V[y.captured || 'p'] - V[x.captured || 'p'] || V[x.piece] - V[y.piece])) {
      const got = (m.captured ? V[m.captured] : 0) + (m.promotion ? 8 : 0); if (got <= a) continue; c.move(m); const v = got - dig(c, n - 1, got - b, got - a); c.undo(); if (v > top) top = v; if (v > a) a = v; if (a >= b) break; }
    return Math.max(top, 0);
  };
  let v = 0; try { v = (turn === me ? 1 : -1) * dig(new Chess(f.join(' ')), depth, 0, 99); } catch { /* the side that isn't to move is in check */ }
  if (COUNT.size > 400) COUNT.clear(); if (depth === 4) COUNT.set(key, v); return v;
}
// The count at the end of a line once the captures still hanging are played. `fits` says whether the engine's score moved about as much: if not, the other side's best capture counts too,
// so a piece that is won back a move later is not called lost, and one that can be taken back is not called won.
export function held(moves, me, fits) {
  const n = net(moves, me), end = moves.at(-1)?.after; if (!n || !end || moves.at(-1).san.includes('#')) return n;
  const turn = end.split(' ')[1], foe = me === 'w' ? 'b' : 'w', helps = n < 0 ? me : foe, s = turn === helps || !fits(n) ? swing(end, helps, me) : 0;
  return n < 0 ? Math.min(0, n + s) : Math.max(0, n + s);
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
  const pawns = s => s.mate !== undefined ? (forMe(s) ? 99 : -99) : s.cp / (me === 'w' ? 100 : -100), fell = pawns(best) - pawns(next), fits = n => fell >= Math.abs(n) / 2;
  const count = wood(game.fens[i], me), believe = (n, s) => n === null || fits(n) || n > 0 && good[0]?.captured && V[good[0].captured]  >= n || (n < 0 ? pawns(s) - count - n : count + n - pawns(s)) < Math.max(2, Math.abs(count + n) / 3) ? n : 0; // wood given up for an attack is not lost, and wood taken into an attack is not won: the score tells
  const badRaw = bad.settled ? held(bad.moves, me, fits) : null, badNet = believe(badRaw, next), goodNet = fine.settled ? believe(held(fine.moves, me, fits), best) : null;
  const fork = reply[0] ? targets(reply[0]) : [], myFork = good[0] ? targets(good[0]) : [];
  const anyway = badNet < 0 && goodNet !== null && goodNet <= badNet; // the best move loses as much
  // A piece put where it can be taken, with more to show for it than wood: not behind, and at least two pawns better off than the count says.
  const gave = badRaw < 0 && bad.moves[1]?.to === m.to && bad.moves[1].captured && m.piece !== 'p' && chance(next, me) > .4 && pawns(next) - count - badRaw >= 2;
  const lost = anyway || gave ? null : named(bad.moves, foe, -(badNet ?? 0)), won = named(fine.moves, me, goodNet ?? 0);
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
  else if (missed && goodNet > -(badNet ?? 0)) you = big(wonFor) && more > 1 ? `${I} miss ${wonFor}` : missed === 'x' || gain && missed === 'p' ? `${I} miss winning more` : missed === 'p' ? `${I} miss winning a pawn` : `${I} miss ${other} ${NAME[missed]}`;
  else if (lost && goodNet < 0 && named(fine.moves, foe, -goodNet) === lost) you = `${I} lose more than ${yours ? 'you' : 'they'} had to`; // the same piece goes either way
  else if (lost) you = big(lostFor) || lostFor && lost !== 'p' ? `${I} lose ${lostFor}` : lost === 'x' ? `${I} lose more than ${I === 'You' ? 'you' : 'they'} win` : lost === 'p' ? `${I} lose a pawn` : `${I} lose ${my} ${NAME[lost]}`;
  else if (gave) you = `${I} give up a ${NAME[m.piece]} ${chance(next, me) > .6 ? 'but keep the lead' : 'and stay level'}`;
  else if (fork.length > 1) you = yours ? 'Two of your pieces get hit' : 'You can hit two pieces';
  else you = chance(best, me) > .3 && chance(next, me) < .12 ? `${yours ? 'You are' : 'They are'} now losing` : chance(best, me) > .65 && chance(next, me) < .6 ? `${I} give up the lead` : chance(best, me) > .4 && chance(next, me) < .4 ? `${I} fall behind` : castles && only ? `${yours ? 'You let them' : 'You can'} castle` : strong && !castles ? `${yours ? 'You allow' : 'You can play'} ${low(reply[0])}` : chance(next, me) > .6 ? `${yours ? 'Your' : 'Their'} lead shrinks` : chance(next, me) > .4 ? 'Nothing lost, but there was better' : `${I} end up worse off`; // nothing is won or lost, so it names the answer that makes the move bad
  if (fork.length > 1) hot = fork; else hot = bad.moves.slice(1, 4).filter(x => x.color === foe && x.captured).map(x => x.to);
  const g = good[0];
  if (forMe(best)) better = Math.abs(best.mate) === 1 ? 'Checkmate' : `Checkmate in ${Math.abs(best.mate)}`;
  else if (crown) better = `${I} get a new queen`;
  else if (won && before?.captured && g.to === before.to && goodNet <= V[before.captured]) better = `${I} take back a ${NAME[g.captured]}`; // that only evens things out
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
