// Why a move is the best one, in plain words, worked out with fixed rules from the engine's lines. No AI, no network.
import { Chess } from './chess.js';
import { sanLine, whiteChance } from './core.js';
import { settle, explain, held, wood } from './captions.js';
import { say } from './words.js';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const chance = (s, c) => c === 'w' ? whiteChance(s) : 1 - whiteChance(s), foeOf = c => c === 'w' ? 'b' : 'w', all = c => c.board().flat().filter(Boolean);
const net = (moves, me) => moves.reduce((n, m) => n + (m.color === me ? 1 : -1) * ((m.captured ? V[m.captured] : 0) + (m.promotion ? V[m.promotion] - 1 : 0)), 0);
const between = (a, b) => { const [x, y] = [a.charCodeAt(0), +a[1]], dx = b.charCodeAt(0) - x, dy = b[1] - y, n = Math.max(Math.abs(dx), Math.abs(dy)); return dx && dy && Math.abs(dx) !== Math.abs(dy) ? [] : Array.from({ length: Math.max(0, n - 1) }, (_, i) => String.fromCharCode(x + Math.sign(dx) * (i + 1)) + (y + Math.sign(dy) * (i + 1))); };
// The same position with the other side to move: what they would do if you did nothing. Null when that can't be asked.
export function pass(fen) { const f = fen.split(' '); if (new Chess(fen).inCheck()) return null; f[1] = foeOf(f[1]); f[3] = '-'; try { const c = new Chess(f.join(' ')); return c.isGameOver() ? null : c.fen(); } catch { return null; } }
// How many squares a piece looks at, for seeing a line open.
const SQUARES = [...'abcdefgh'].flatMap(f => [...'12345678'].map(r => f + r)), reach = (c, q, color) => SQUARES.filter(x => c.attackers(x, color).includes(q)).length;
const list = a => a.length < 2 ? a[0] : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;

// `best` and `second` are what the engine found, `threat` is what it found for the other side after pass(), and `plan` what you could do next if they passed after the move. `line` is a puzzle's own answer. The strongest reasons come first.
export function reasons({ fen, best, second, threat, plan, line }) {
  const me = fen.split(' ')[1], foe = foeOf(me), moves = sanLine(fen, line || best.pv, 10), m = moves[0]; if (!m) return [];
  // `part`: what the line wins is partly given back right after it.
  const was = new Chess(fen), now = new Chess(m.after), fine = settle(moves.slice(0, 9), me, line ? Math.min(line.length, 9) : 2, 9), worth = !best || best.mate !== undefined ? 99 : best.cp / (me === 'w' ? 100 : -100), count = fine.settled || line ? net(line ? moves : fine.moves, me) : 0,
    sum = line || !count ? count : held(fine.moves, me, k => worth >= (wood(fen, me) + k) / 2), part = sum !== count, n = line || net(moves.slice(0, 5), me) > 0 ? sum : Math.min(0, sum), out = [], add = t => { if (t && !out.includes(t)) out.push(t); };
  const mate = best?.mate !== undefined && (best.mate > 0) === (me === 'w') ? Math.abs(best.mate) : 0, safe = !now.attackers(m.to, foe).length || now.attackers(m.to, me).length && !now.attackers(m.to, foe).some(q => V[now.get(q).type] < V[m.promotion || m.piece]), level = best ? chance(best, me) : .5;
  if (now.isCheckmate()) return ['It is checkmate'];
  if (mate) add(mate < 6 ? `It forces checkmate in ${mate}` : 'It leads to checkmate');
  if (was.inCheck()) add(m.piece === 'k' ? 'It gets your king out of check' : 'It deals with the check');
  // What they were about to do, and how this move meets it.
  const hit = threat?.pv ? sanLine(pass(fen) || fen, threat.pv, 7) : [], t = hit[0]?.color === foe ? hit[0] : null, sting = t && settle(hit, foe, 1, 7), worst = t && best && (threat.mate !== undefined && (threat.mate > 0) === (foe === 'w')), cost = t ? net(sting.moves, foe) : 0;
  if (t && !mate && (worst || cost > 0 && t.captured)) {
    const open = now.moves({ verbose: true }).find(x => x.from === t.from && x.to === t.to), prize = t.captured ? `your ${NAME[t.captured]}${t.captured === 'p' || t.captured === 'n' ? ` on ${t.to}` : ''}` : null, end = worst ? ', which threatened checkmate' : '';
    if (m.to === t.from && t.captured === t.piece && !worst) add(`It takes their ${NAME[t.piece]} before it can take yours`);
    else if (m.to === t.from) add(`It takes the ${NAME[t.piece]} that ${worst ? 'threatened checkmate' : `was after ${prize}`}`);
    else if (m.from === t.to && prize) add(m.captured ? null : `It saves your ${NAME[m.piece]}, which could be taken`);
    else if (!open && between(t.from, t.to).includes(m.to)) add(`It blocks their ${NAME[t.piece]}'s way to ${t.to}${end}`);
    else if (!open && m.san.includes('+')) add(null);
    else if (open && prize && now.attackers(t.to, me).length > was.attackers(t.to, me).length) add(`It protects ${prize}`);
    else if (worst) add(t.san.includes('#') ? `It stops checkmate on ${t.to}` : `It stops a checkmate starting with ${NAME[t.piece]} to ${t.to}`);
  }
  // What it wins.
  if (!mate && n > 0 && !(out[0] || '').startsWith('It takes')) {
    const gains = (line ? moves : fine.moves).filter(x => x.color === me && x.captured).map(x => x.captured), gone = (line ? moves : fine.moves).filter(x => x.color === foe && x.captured).map(x => x.captured); for (const p of [...gone]) { const i = gains.indexOf(p); if (i >= 0) { gains.splice(i, 1); gone.splice(gone.indexOf(p), 1); } }
    const queen = (line ? moves : fine.moves).some((x, i, a) => x.color === me && x.promotion && a[i + 1]?.to !== x.to), top = gains.sort((a, b) => V[b] - V[a])[0], back = gone.sort((a, b) => V[b] - V[a])[0];
    if (queen) add('It gets you a new queen'); else if (part && !(top && n >= V[top] * .6)) add('It wins more than it gives'); else if (top) add(back && V[top] > V[back] ? `It wins a ${NAME[top]} for a ${NAME[back]}` : back ? 'It wins more than it gives' : m.captured === top && !was.attackers(m.to, foe).length ? `It takes a free ${NAME[top]}` : `It wins a ${NAME[top]}`);
  }
  // What it attacks.
  const aims = safe && !(n > 0 && m.captured) ? all(now).filter(p => p.color === foe && p.type !== 'p' && p.type !== 'k' && now.attackers(p.square, me).includes(m.to) && (V[p.type] > V[m.promotion || m.piece] || !now.attackers(p.square, foe).length)) : [], check = m.san.includes('+');
  if (aims.length > 1) add(aims[0].type === aims[1].type ? `It attacks both their ${NAME[aims[0].type]}s at once` : `It attacks their ${list(aims.slice(0, 2).map(p => NAME[p.type]))} at once`); else if (aims.length) add(check ? `It gives check and attacks their ${NAME[aims[0].type]}` : `It attacks their ${NAME[aims[0].type]} on ${aims[0].square}`); else if (check && n <= 0 && !mate) add('It gives check, so they have to deal with that first');
  // What it is going to do next.
  const over = plan?.pv && !check && !mate ? pass(m.after) : null, next = over ? sanLine(over, plan.pv, 7) : [], deed = next[0]?.color === me ? settle(next, me, 1, 7) : null;
  if (deed && plan.mate !== undefined && (plan.mate > 0) === (me === 'w')) add('It threatens checkmate');
  else if (deed && next[0].captured && net(deed.moves, me) > 0 && (V[next[0].captured] > V[next[0].piece] || !now.attackers(next[0].to, foe).length) && !was.moves({ verbose: true }).some(x => x.from === next[0].from && x.to === next[0].to) && !aims.some(p => p.square === next[0].to)) add(`It threatens to take their ${NAME[next[0].captured]}${next[0].captured === 'q' ? '' : ` on ${next[0].to}`}${/[+]/.test(next[0].san) ? ' with check' : ''}`);
  const pawnHit = !aims.length && m.piece === 'p' ? all(now).find(p => p.color === foe && 'nbrq'.includes(p.type) && now.attackers(p.square, me).includes(m.to)) : null; if (pawnHit) add(`It hits their ${NAME[pawnHit.type]}${pawnHit.type === 'q' ? '' : ` on ${pawnHit.square}`} with a pawn`);
  // What it does for the other pieces.
  if (m.san.startsWith('O-O')) add('It brings your king to safety and your rook into the game');
  const freed = all(now).filter(p => p.color === me && 'brq'.includes(p.type) && p.square !== m.to && was.get(p.square)?.type === p.type).map(p => [p, reach(now, p.square, me) - reach(was, p.square, me)]).sort((a, b) => b[1] - a[1])[0]; if (freed && freed[1] >= 3) add(`It opens the way for your ${NAME[freed[0].type]}${freed[0].type === 'q' ? '' : ` on ${freed[0].square}`}`);
  const home = me === 'w' ? '1' : '8'; if ('nb'.includes(m.piece) && m.from[1] === home && !m.captured) add(`It brings your ${NAME[m.piece]} into the game`);
  if (m.piece === 'r' && !all(now).some(p => p.type === 'p' && p.square[0] === m.to[0]) && m.from[0] !== m.to[0]) add('It puts your rook on an open line');
  if (m.piece === 'p' && !m.promotion) { const f = m.to.charCodeAt(0), ahead = r => me === 'w' ? r > +m.to[1] : r < +m.to[1]; if ((me === 'w' ? +m.to[1] > 4 : +m.to[1] < 5) && !all(now).some(p => p.type === 'p' && p.color === foe && Math.abs(p.square.charCodeAt(0) - f) < 2 && ahead(+p.square[1]))) add('No pawn can stop yours on its way to becoming a queen'); }
  if (best && second && !mate && chance(best, me) - chance(second, me) >= .1) add(level > .6 ? 'Every other move lets your lead slip' : level > .4 ? 'Every other move leaves you worse off' : level > .2 ? 'Every other move is clearly worse' : 'Every other move loses faster');
  if (!mate && out.length < 2 && moves[2] && (moves[2].captured || /[+#]/.test(moves[2].san)) && moves[2].to !== m.to) add(`The idea is ${say(moves[2]).replace(/^./, c => c.toLowerCase())}`);
  if (!mate && !line && m.piece === 'p' && !m.captured && moves[1]?.captured && moves[1].to === m.to && !now.attackers(m.to, me).length && out.length) out.splice(2, 9, 'It costs a pawn, but it is worth it');
  // Quiet moves: what they do for the board rather than what they win.
  if (!mate && !out.length && !m.captured) {
    const home4 = q => me === 'w' ? +q[1] < 5 : +q[1] > 4, guards = all(now).find(p => p.color === me && p.type !== 'k' && p.square !== m.to && now.attackers(p.square, foe).length && !was.attackers(p.square, me).length && now.attackers(p.square, me).length);
    const sees = (c, q) => SQUARES.filter(x => c.attackers(x, me).includes(q)).length, wider = sees(now, m.to) - sees(was, m.from), kq = all(now).find(p => p.color === me && p.type === 'k').square, officers = all(now).filter(p => !'pk'.includes(p.type)).length, mid = q => Math.max(Math.abs(q.charCodeAt(0) - 100.5), Math.abs(q[1] - 4.5));
    if (guards) add(`It protects your ${NAME[guards.type]} on ${guards.square}`);
    else if (m.piece === 'k' && officers < 5 && mid(m.to) < mid(m.from)) add('It brings your king closer to the middle');
    else if (m.piece === 'p') {
      const kept = SQUARES.filter(q => home4(q) && !now.get(q) && now.attackers(q, me).includes(m.to)).map(q => [q, now.attackers(q, foe).map(a => now.get(a).type).find(t => t === 'n' || t === 'b')]).find(x => x[1]);
      if (/^[cdef][45]$/.test(m.to)) add('It takes space in the middle'); else if (kept) add(`It keeps their ${NAME[kept[1]]} off ${kept[0]}`); else if (Math.abs(m.to.charCodeAt(0) - kq.charCodeAt(0)) < 2 && kq[1] === (me === 'w' ? '1' : '8') && 'fgh'.includes(m.to[0])) add('It gives your king a way out'); else if (officers < 5 && (me === 'w' ? +m.to[1] > 4 : +m.to[1] < 5)) add('It brings your pawn closer to becoming a queen');
    } else if (m.piece !== 'k' && wider >= 3) add(`It gives your ${NAME[m.piece]} a better view of the board`);
    else if (m.piece === 'n' && mid(m.to) < mid(m.from)) add('It brings your knight closer to the middle');
  }
  if (!out.length) add(level > .6 ? 'It keeps your lead, and nothing else does more' : level > .4 ? 'It keeps the game level' : 'It gives up the least');
  return out.slice(0, 3);
}
// What is wrong with another move: what it lets them do. `after` is what the engine finds once it is played.
export function wrong(fen, m, best, after) { const g = { fens: [fen, m.after], moves: [{ ...m, uci: m.from + m.to + (m.promotion || '') }] }; try { return explain(g, [[best], [after]], 0).you; } catch { return null; }
}
// The same words about the other player's move.
const TURN = { your: 'their', their: 'your', yours: 'theirs', theirs: 'yours', they: 'you', them: 'you', you: 'them' };
export const facing = text => text.replace(/\b(your|their|yours|theirs|they|them|you)\b/g, w => TURN[w]);
