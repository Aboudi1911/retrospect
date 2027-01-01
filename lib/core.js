// Chess logic with no page code in it: reading PGN, asking the engine, grading moves,
// and collecting the facts the coach is allowed to talk about. Also runs in Node for tests.
import { timesSpent } from './times.js';
import { Chess } from './chess.js';

export const READING = 4; // goes up when the engine's scores change, so that kept reviews are worked out again. 1 lost the last digit of a score when time ran out, 2 was Stockfish 18, 3 kept shorter lines
// How hard the engine looks at a position in a review: [depth, lines, longest time, positions tried]. Counting positions tried, not time, gives a slow phone the same answer as a fast one.
export const FIRST = [40, 2, 1500, 1e5], GLANCE = [40, 2, 600, 25e3], AGAIN = [40, 2, 6000, 5e5];
export const GRADES = {
  only:       { name: 'Only move',  mark: '!',  text: 'the one move that held the position' },
  best:       { name: 'Top choice', mark: '',   text: "the engine's first choice" },
  fine:       { name: 'Fine',       mark: '',   text: 'close to the best move' },
  inaccuracy: { name: 'Inaccuracy', mark: '?!', text: 'gave away a little' },
  mistake:    { name: 'Mistake',    mark: '?',  text: 'gave away a lot' },
  blunder:    { name: 'Blunder',    mark: '??', text: 'changed the likely result' },
};
export const isError = g => g === 'inaccuracy' || g === 'mistake' || g === 'blunder';

// ---------- PGN ----------
export function splitGames(text) {
  const clean = text.replace(/\r/g, '').replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const parts = clean.split(/\n(?=\[Event )/).map(s => s.trim()).filter(Boolean);
  return parts.map(pgn => ({ pgn, tags: readTags(pgn) }));
}
export function readTags(pgn) {
  const tags = {};
  for (const m of pgn.matchAll(/^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/gm)) tags[m[1]] = m[2].replace(/\\(.)/g, '$1');
  return tags;
}
export function openingName(tags) {
  if (tags.Opening && tags.Opening !== '?') return tags.Opening;
  const slug = /\/openings\/([^"?#]+)/.exec(tags.ECOUrl || '')?.[1];
  return slug ? decodeURIComponent(slug).replace(/-?\d+\.+.*$/, '').replace(/-/g, ' ').trim() : '';
}
export function loadGame(pgn) {
  const tags = readTags(pgn);
  if (tags.Variant && !/^(standard|from position)$/i.test(tags.Variant))
    throw new Error(`This is a ${tags.Variant} game. Only standard chess works for now.`);
  const chess = new Chess();
  chess.loadPgn(pgn);
  const moves = chess.history({ verbose: true });
  if (!moves.length) throw new Error('There are no moves in this game.');
  const game = { tags, full: moves, fens: [moves[0].before, ...moves.map(m => m.after)],
    moves: moves.map(m => ({ san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, color: m.color, piece: m.piece, captured: m.captured })) };
  game.spent = timesSpent(game, new Map(chess.getComments().map(c => [c.fen, c.comment])));
  return game;
}
export function gameId(game) {
  const s = [game.tags.White, game.tags.Black, game.tags.UTCDate || game.tags.Date, game.tags.UTCTime, game.fens[0], ...game.moves.map(m => m.uci)].join('|');
  let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; }
  return a.toString(36) + b.toString(36);
}

// ---------- Engine ----------
// `port` needs send(line) and a settable onLine(line).
export class Engine {
  constructor(port) { this.port = port; this.queue = Promise.resolve(); port.onLine = l => this.line?.(l); }
  wait(send, until) {
    return new Promise(done => { this.line = l => { if (until(l)) { this.line = null; done(); } }; send.forEach(s => this.port.send(s)); });
  }
  async init() {
    await this.wait(['uci'], l => l === 'uciok');
    this.port.send('setoption name Hash value 32');
    await this.wait(['isready'], l => l === 'readyok');
  }
  // Returns the best lines, scored from White's side: [{cp|mate, pv:[uci]}]
  // Stops at the depth or the time limit, whichever comes first: a few positions would otherwise take half a minute.
  search(fen, depth, lines = 2, ms = 600, nodes = 0) {
    const run = async () => {
      const found = [], sign = fen.split(' ')[1] === 'w' ? 1 : -1;
      await this.wait([`setoption name MultiPV value ${lines}`, `position fen ${fen}`, `go depth ${depth} movetime ${ms}${nodes ? ` nodes ${nodes}` : ''}`], l => {
        const m = /^info .*?depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)(?![\d]| (?:lower|upper)bound).* pv (.+)$/.exec(l);
        if (m) found[m[2] - 1] = { [m[3]]: +m[4] * sign, pv: m[5].trim().split(' ').slice(0, 16) };
        return l.startsWith('bestmove');
      });
      return found.filter(Boolean);
    };
    return (this.queue = this.queue.then(run, run));
  }
}

// ---------- Scores ----------
// Chance of a good result for White, 0 to 1 (Lichess's published curve).
export function whiteChance(s) {
  if (s.mate !== undefined) return s.over ? (s.mate > 0 ? 1 : 0) : s.mate > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, s.cp))));
}
export function scoreText(s) {
  if (s.over) return s.over === 'mate' ? (s.mate > 0 ? '1-0' : '0-1') : '½-½';
  if (s.mate !== undefined) return (s.mate < 0 ? '-' : '') + 'M' + Math.abs(s.mate);
  return (s.cp > 0 ? '+' : s.cp < 0 ? '-' : '') + (Math.abs(s.cp) / 100).toFixed(1);
}
export function scoreWords(s) {
  if (s.over) return s.over === 'mate' ? `checkmate, ${s.mate > 0 ? 'White' : 'Black'} won` : 'the game is drawn';
  if (s.mate !== undefined) return `${s.mate > 0 ? 'White' : 'Black'} can force checkmate in ${Math.abs(s.mate)}`;
  const a = Math.abs(s.cp), who = s.cp > 0 ? 'White' : 'Black';
  if (a < 40) return 'about equal';
  return `${who} is ${a < 100 ? 'slightly better' : a < 250 ? 'clearly better' : a < 500 ? 'winning' : 'completely winning'}`;
}
function finished(fen) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { over: 'mate', mate: c.turn() === 'w' ? -1 : 1, pv: [] };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { over: 'draw', cp: 0, pv: [] };
  return null;
}

// ---------- Review ----------
// Works from the last position back to the first, so the engine already remembers what comes next.
// Every suspected error is then searched again, five times as hard, before it is called one.
export async function analyse(game, engine, onStep = () => {}, stopped = () => false) {
  const n = game.fens.length, positions = Array(n);
  const look = async (i, how) => { const end = finished(game.fens[i]); positions[i] = end ? [end] : await engine.search(game.fens[i], ...how); };
  for (let i = 0; i < n; i++) { // from the first move to the last, so the board and the graph can follow the game as it was played
    if (stopped()) return null;
    await look(i, FIRST); onStep(i + 1, n, false, positions[i]);
  }
  const redo = new Set();
  grade(game, positions).forEach((g, i) => { if (isError(g.grade)) redo.add(i).add(i + 1); });
  let k = 0;
  for (const i of [...redo].sort((x, y) => y - x)) {
    if (stopped()) return null;
    await look(i, AGAIN); onStep(++k, redo.size, true);
  }
  return positions;
}
// Is a move as good as the best one? Two looks at the same move differ by a few hundredths, so small gaps don't count, and neither does a slower way to win.
export const asGood = (best, got) => best - got < .06 || got >= .95;
export function grade(game, positions) {
  return game.moves.map((m, i) => {
    const side = m.color === 'w' ? 1 : -1, mine = s => side > 0 ? whiteChance(s) : 1 - whiteChance(s);
    const [best, second] = positions[i], before = mine(best), after = mine(positions[i + 1][0]);
    const top = best.pv[0] === m.uci, loss = top ? 0 : Math.max(0, before - after);
    const recapture = i > 0 && game.moves[i - 1].captured && game.moves[i - 1].to === m.to;
    let g = loss >= .15 ? 'blunder' : loss >= .1 ? 'mistake' : loss >= .05 ? 'inaccuracy' : top ? 'best' : 'fine';
    if (top && second && !recapture && before > .3 && before - mine(second) >= .15) g = 'only';
    // What it cost in hundredths of a pawn. Once a game is all but decided, the chance of winning hardly moves, even when a move gives something away.
    const worth = s => s.mate !== undefined ? (s.mate > 0 ? 1e4 : -1e4) * side : s.cp * side, cost = top ? 0 : worth(best) - worth(positions[i + 1][0]);
    return { grade: g, loss, before, after, cost, top, next: positions[i + 1][0].pv || [] };
  });
}
// Lichess's published accuracy method: a volatility-weighted mean averaged with a harmonic mean.
export function accuracy(game, positions) {
  const pct = positions.map(p => whiteChance(p[0]) * 100), n = game.moves.length;
  const size = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
  const out = {};
  for (const color of ['w', 'b']) {
    let sum = 0, weight = 0, inverse = 0, count = 0;
    game.moves.forEach((m, i) => {
      if (m.color !== color) return;
      const lost = Math.max(0, color === 'w' ? pct[i] - pct[i + 1] : pct[i + 1] - pct[i]);
      const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669 + 1));
      const start = Math.max(0, i + 2 - size), w = Math.max(.5, Math.min(12, sd(pct.slice(start, start + size))));
      sum += acc * w; weight += w; inverse += 1 / Math.max(acc, .1); count++;
    });
    out[color] = count ? (sum / weight + count / inverse) / 2 : null;
  }
  return out;
}

// ---------- Facts for the coach ----------
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export function sanLine(fen, pv, max = 6) {
  const c = new Chess(fen), out = [];
  for (const u of pv.slice(0, max)) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch { break; } }
  return out;
}
export function numbered(fen, moves) {
  const f = fen.split(' '); let n = +f[5], w = f[1] === 'w', s = '';
  moves.forEach((m, i) => { s += w ? `${n}. ${m.san} ` : `${i ? '' : n + '... '}${m.san} `; if (!w) n++; w = !w; });
  return s.trim();
}
function describe(line, color) {
  let net = 0, settled = null; const notes = [];
  for (const m of line) {
    const who = m.color === 'w' ? 'White' : 'Black';
    if (m.captured) { net += (m.color === color ? 1 : -1) * VALUE[m.captured]; notes.push(`${m.san}: ${who} ${PIECE[m.piece]} takes the ${PIECE[m.captured]} on ${m.to}`); }
    if (m.promotion) { net += (m.color === color ? 1 : -1) * (VALUE[m.promotion] - 1); notes.push(`${m.san}: ${who} promotes`); }
    if (m.san.includes('#')) notes.push(`${m.san}: checkmate`); else if (m.san.includes('+')) notes.push(`${m.san}: check`);
    if (!m.captured) settled = net; // a line cut off in the middle of a trade has no honest count
  }
  return { net: settled, notes };
}
// Pieces of the side to move that the opponent attacks and that are undefended or worth more than an attacker.
function loose(fen, color) {
  const c = new Chess(fen), them = color === 'w' ? 'b' : 'w', out = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color !== color || p.type === 'k') continue;
    const hits = c.attackers(p.square, them); if (!hits.length) continue;
    const guards = c.attackers(p.square, color).length, cheapest = Math.min(...hits.map(s => VALUE[c.get(s).type] || 99));
    if (!guards || cheapest < VALUE[p.type]) out.push(`${PIECE[p.type]} on ${p.square} (${guards ? 'attacked by something cheaper' : 'undefended'})`);
  }
  return out;
}
export function facts(game, positions, grades, i) {
  const m = game.moves[i], fen = game.fens[i], after = game.fens[i + 1], who = m.color === 'w' ? 'White' : 'Black';
  const bestLine = sanLine(fen, positions[i][0].pv, 8), reply = sanLine(after, positions[i + 1][0].pv, 8);
  const b = describe(bestLine, m.color), r = describe(reply, m.color);
  const own = m.captured ? VALUE[m.captured] : 0;
  return {
    ply: i + 1, side: who, position_before: fen, played: numbered(fen, [m]), grade: GRADES[grades[i].grade].name,
    evaluation_before: `${scoreText(positions[i][0])}, ${scoreWords(positions[i][0])}`,
    evaluation_after: `${scoreText(positions[i + 1][0])}, ${scoreWords(positions[i + 1][0])}`,
    engine_choice: bestLine[0] ? numbered(fen, bestLine.slice(0, 1)) : null,
    engine_line: numbered(fen, bestLine), engine_line_events: b.notes, engine_line_material_for_mover: b.net,
    what_follows_the_played_move: numbered(after, reply), what_follows_events: r.notes, played_line_material_for_mover: r.net === null ? null : own + r.net,
    movers_loose_pieces_after_the_move: loose(after, m.color),
  };
}
// Remove any sentence that names a piece move the engine never showed and that isn't on the board.
export function keepGrounded(text, game, positions, i, extra = []) {
  const allowed = new Set(), strip = s => s.replace(/[+#?!]/g, '');
  const add = (fen, pv) => sanLine(fen, pv, 10).forEach(m => allowed.add(strip(m.san)));
  positions[i].forEach(p => add(game.fens[i], p.pv)); positions[i + 1].forEach(p => add(game.fens[i + 1], p.pv));
  extra.forEach(([fen, pv]) => add(fen, pv));
  for (let k = Math.max(0, i - 6); k <= Math.min(game.moves.length - 1, i + 6); k++) allowed.add(strip(game.moves[k].san));
  const boards = [new Chess(game.fens[i]), new Chess(game.fens[i + 1])];
  const known = t => {
    if (allowed.has(strip(t))) return true;
    if (/x|O|=/.test(t)) return false;
    return boards.some(b => b.get(t.slice(-2))?.type === t[0].toLowerCase());
  };
  const sentences = String(text).match(/(?:[^.!?]|\.(?=\S)|(?<=\d)\.|[!?](?=\S))+[.!?]*\s*/g) || [];
  let dropped = 0;
  const kept = sentences.filter(s => {
    const ok = (s.match(/\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?)(?![a-z0-9])/g) || []).every(known);
    if (!ok) dropped++; return ok;
  });
  return { text: kept.join('').trim(), dropped };
}
// The best move in the place of move i, or null when that is what was played.
export function betterThan(game, positions, i) { const m = game.moves[i], best = positions[i][0]?.pv?.[0]; return best && best !== m.uci ? sanLine(game.fens[i], [best], 1)[0] || null : null; }

// The move that decided the game: the loser's costliest one, or in a draw the costliest of either side. `errors` are the moves that count as mistakes.
// Nothing when the loser was not behind at the end (or, when time ran out, not clearly behind), because then no move explains the result.
export function turningPoint(game, positions, grades, errors) {
  const result = game.tags.Result, loser = result === '1-0' ? 'b' : result === '0-1' ? 'w' : null; if (!loser && result !== '1/2-1/2') return null;
  const end = whiteChance(positions.at(-1)[0]); if (loser && (loser === 'w' ? end : 1 - end) >= (/time|abandon/i.test(game.tags.Termination || '') ? .25 : .5)) return null;
  return errors.filter(i => !loser || game.moves[i].color === loser).reduce((top, i) => top === null || grades[i].loss > grades[top].loss ? i : top, null);
}
