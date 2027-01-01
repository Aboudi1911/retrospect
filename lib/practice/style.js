// How you play: what all the games you reviewed say together. Every number is only ever compared with your own.
import { isBad } from '../kinds.js';
import { whiteChance } from '../core.js';
const PHASE = ['open', 'mid', 'end'], AHEAD = .8, BEHIND = .2; export const ENOUGH = 3;
export const PHASES = { open: 'Opening', mid: 'Middle game', end: 'Endgame' };
const right = lost => Math.max(0, Math.min(100, 103.1668 * Math.exp(-.04354 * lost) - 2.1669)); // Lichess's published curve for one move
// What one game adds: how good your moves were in each part of it and with each piece, and whether you were ever clearly ahead or behind.
export function play(game, positions, me, kinds, mark) {
  const mine = i => me === 'w' ? whiteChance(positions[i][0]) : 1 - whiteChance(positions[i][0]), phase = { open: [0, 0], mid: [0, 0], end: [0, 0] }, men = {}; let up = 0, down = 0, top = 0;
  game.moves.forEach((m, i) => {
    const big = (game.fens[i].split(' ')[0].match(/[nbrq]/gi) || []).length, part = phase[big <= 6 ? 'end' : i < 20 ? 'open' : 'mid']; if (i > 8) { const c = mine(i + 1); if (c >= AHEAD && c > top + .03 && i + 1 < positions.length - 1) { top = c; up = i + 1; } if (c <= BEHIND) down = 1; }
    if (m.color !== me) return; part[0]++; part[1] += right(Math.max(0, mine(i) - mine(i + 1)) * 100); if (kinds[i] === 'book') return; const p = game.fens[i] && m.piece || 'p', s = men[p] ??= [0, 0]; s[0]++; if (isBad(kinds[i])) s[1]++;
  });
  return { phase, men, up, down, mark: mark == null ? null : Math.round(mark), fen: up ? game.fens[up] : null };
}
// Each with a master of the past who was known for the same thing.
const TYPES = {
  giant: ['The Giant Killer', 'p', 'You beat players rated above you', ['Richard Réti', 'who ended Capablanca’s eight years without a loss']],
  closer: ['The Closer', 'r', 'Once you are ahead, you win', ['José Raúl Capablanca', 'who made winning look easy']], fighter: ['The Comeback Kid', 'n', 'You save games that look lost', ['Emanuel Lasker', 'famous for saving lost games']], hunter: ['The Hunter', 'q', 'When they slip, you pounce', ['Paul Morphy', 'who punished every slip']],
  open: ['The Planner', 'b', 'You are at your best in the opening', ['Mikhail Botvinnik', 'famous for coming prepared']], mid: ['The Tactician', 'n', 'You are at your best when it gets messy', ['Mikhail Tal', 'famous for wild attacks']], end: ['The Grinder', 'k', 'You get better as the board empties', ['Vasily Smyslov', 'famous for his endgames']],
  rock: ['The Rock', 'r', 'You play to the same level every time', ['Tigran Petrosian', 'famous for being hard to beat']], none: ['The Wildcard', 'n', 'Nobody knows what you will do next', ['Bent Larsen', 'who always went his own way']] };
const won = r => r.g.result === '1/2-1/2' ? .5 : (r.g.result === '1-0') === (r.g.me === 'w') ? 1 : 0;
// `games` is your whole list, with the ratings of both sides where they are known.
export function overview(list, chances, games = []) {
  const all = list.filter(r => r.play).sort((a, b) => a.g.at - b.g.at); if (all.length < ENOUGH) return { need: ENOUGH - all.length };
  const phase = {}, men = {}; for (const r of all) { for (const k of PHASE) { const s = phase[k] ??= [0, 0]; s[0] += r.play.phase[k][0]; s[1] += r.play.phase[k][1]; } for (const k in r.play.men) { const s = men[k] ??= [0, 0]; s[0] += r.play.men[k][0]; s[1] += r.play.men[k][1]; } }
  const parts = PHASE.filter(k => phase[k][0] >= 12).map(k => ({ k, name: PHASES[k], score: Math.round(phase[k][1] / phase[k][0]) })), up = all.filter(r => r.play.up), down = all.filter(r => r.play.down), closed = up.filter(r => won(r) === 1).length, saved = down.filter(r => won(r) > 0).length;
  const rank = [...parts].sort((a, b) => b.score - a.score), gap = rank.length > 1 ? rank[0].score - rank[1].score : 0, marks = all.map(r => r.play.mark).filter(m => m != null), avg = marks.reduce((a, b) => a + b, 0) / marks.length, spread = Math.sqrt(marks.reduce((a, m) => a + (m - avg) ** 2, 0) / marks.length);
  const above = games.filter(g => g.rating && g.foe >= g.rating + 40), beaten = above.filter(g => won({ g }) === 1).length;
  const fits = { giant: above.length > 4 ? (beaten / above.length - .45) / .25 : 0, closer: up.length > 2 ? (closed / up.length - .75) / .25 : 0, fighter: down.length > 2 ? (saved / down.length - .3) / .5 : 0, hunter: chances.all > 7 ? (chances.hit / chances.all - .7) / .3 : 0, rock: marks.length > 4 ? (7 - spread) / 7 : 0, ...(rank[0] ? { [rank[0].k]: Math.min(1, gap / 10) } : {}) };
  const best = Object.keys(fits).sort((a, b) => fits[b] - fits[a])[0], kind = fits[best] > .1 ? best : 'none', sum = Object.values(men).reduce((a, [n, x]) => [a[0] + n, a[1] + x], [0, 0]);
  // One piece is only named when it stands out: three slips or more, and further above the others than chance alone would put it.
  const over = k => { const [n, x] = men[k], rest = (sum[1] - x) / Math.max(1, sum[0] - n); return n < 10 || x < 3 ? 0 : (x / n - rest) / Math.sqrt(Math.max(.01, rest * (1 - rest)) / n); }, slippy = Object.keys(men).sort((a, b) => over(b) - over(a))[0];
  return { n: all.length, kind, name: TYPES[kind][0], man: TYPES[kind][1], why: TYPES[kind][2], like: TYPES[kind][3], giants: { n: above.length, won: beaten }, parts, best: gap > 1 ? rank[0] : null, weak: rank.length > 1 && rank[0].score - rank.at(-1).score > 2 ? rank.at(-1) : null, up: up.length, closed, down: down.length, saved, men, slippy: slippy && over(slippy) >= 1 ? slippy : null, marks: marks.slice(-20), avg: Math.round(avg) };
}
// Games you were clearly winning and did not win, the latest first.
export const missedWins = list => list.filter(r => r.play?.up && won(r) < 1).sort((a, b) => b.g.at - a.g.at);
