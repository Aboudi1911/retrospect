// What the games you have reviewed on this phone say about you. Each one leaves a short record; nothing is sent anywhere.
import { explain } from './lib/captions.js';
import { Chess } from './lib/chess.js';
import { isBad } from './lib/kinds.js';
import * as store from './store.js';
const V = 2, WORTH = { blunder: 3, mistake: 2, inaccuracy: 1 }; export const NAMES = { 3: 'blunder', 2: 'mistake', 1: 'inaccuracy' };
const WORDS = { // how each slip reads
  taken: 'You leave pieces to be taken', trade: 'You lose out in trades', threat: 'You miss their threats', fork: 'Two of your pieces get hit at once', mated: 'You let them checkmate you', mate: 'You miss checkmates', free: 'You miss free pawns and pieces', lead: 'You let winning positions slip' };
function slip(x) {
  if (/checkmated|allow checkmate/.test(x.you)) return 'mated'; if (/miss checkmate/.test(x.you)) return 'mate'; if (/^You miss/.test(x.you)) return 'free';
  if (/^Two of your/.test(x.you)) return 'fork'; if (/give up the lead/.test(x.you)) return 'lead'; if (/^You lose/.test(x.you)) return x.line[0]?.captured ? 'trade' : x.reply?.captured ? 'taken' : 'threat'; return null; // the rest are too vague to learn from
}
// How the speed of a move went with its quality, against your usual speed in that game. Opening moves you know do not count.
function speeds(game, kinds, me) {
  const all = game.moves.map((m, i) => [i, game.spent[i]]).filter(([i, t]) => game.moves[i].color === me && t !== null && kinds[i] !== 'book'); if (all.length < 8) return null;
  const usual = all.map(a => a[1]).sort((a, b) => a - b)[all.length >> 1], out = { quick: [0, 0], usual: [0, 0], long: [0, 0], rushed: [] };
  for (const [i, t] of all) { const k = t <= usual / 2 ? 'quick' : t >= usual * 2 ? 'long' : 'usual', bad = isBad(kinds[i]); out[k][0]++; if (bad) { out[k][1]++; if (k === 'quick') out.rushed.push([i + 1, t]); } } return out;
}
// Remembers one reviewed game.
export function learn({ g, game, positions, me, kinds, errors }) {
  const who = (me === 'w' ? g.white : g.black) || '', last = kinds.findLastIndex(k => k === 'book');
  const errs = errors.map(i => ({ p: i + 1, kind: slip(explain(game, positions, i, me)), worth: WORTH[kinds[i]], fen: game.fens[i], uci: game.moves[i].uci, best: positions[i][0].pv?.[0], s: { cp: positions[i][0].cp, mate: positions[i][0].mate } }));
  const chances = kinds.flatMap((k, i) => isBad(k) && game.moves[i].color !== me && kinds[i + 1] ? [{ p: i + 2, hit: !isBad(kinds[i + 1]) }] : []);
  store.keep('habit:', g.key, { v: V, who: who.toLowerCase(), at: g.at || Date.now(), g, errs, chances, book: Math.ceil((last + 1) / 2), pace: speeds(game, kinds, me) }, 60);
}
export const knows = key => store.get('habit:' + key)?.v === V;
export const records = user => store.all('habit:').map(([, h]) => h).filter(h => h.v === V && h.who === user?.toLowerCase());
const each = (list, f) => list.flatMap(r => r.errs.map(e => ({ ...e, g: r.g, r }))).filter(f);
// Every slip that came up in at least two of your games, the costliest first.
export function habits(list) {
  const sum = {}; for (const e of each(list, e => e.kind)) { const s = sum[e.kind] ??= { text: WORDS[e.kind], worth: 0, times: 0, in: new Set(), all: [] }; s.worth += e.worth; s.times++; s.in.add(e.g.key); s.all.push(e); }
  return Object.values(sum).filter(s => s.in.size > 1).sort((a, b) => b.worth - a.worth).map(s => ({ ...s, games: s.in.size }));
}
// How often you made them pay for a slip, and the times you did not.
export function chances(list) {
  const all = list.flatMap(r => r.chances.map(c => ({ ...c, r }))); return { all: all.length, hit: all.filter(c => c.hit).length, missed: each(list, e => e.r.chances.some(c => c.p === e.p && !c.hit)) };
}
export function pace(list) {
  const sum = { quick: [0, 0], usual: [0, 0], long: [0, 0] }; for (const { pace: s } of list) if (s) for (const k in sum) { sum[k][0] += s[k][0]; sum[k][1] += s[k][1]; }
  const n = sum.quick[0] + sum.usual[0] + sum.long[0]; return n < 30 ? null : { ...sum, rushed: each(list, e => e.r.pace?.rushed.some(r => r[0] === e.p)).map(e => ({ ...e, took: e.r.pace.rushed.find(r => r[0] === e.p)[1] })) };
}
// ---------- Practice. A mistake you put right comes back after 3 days, then 10, then 30, and then leaves you alone. ----------
const DAY = 864e5, REST = [3, 10, 30], id = e => 'drill:' + e.g.key + '#' + e.p;
export const drills = list => each(list, e => { if (e.worth < 2 || !e.best) return false; const d = store.get(id(e)); return !d || d.n <= REST.length && d.at <= Date.now(); }).sort((a, b) => b.worth - a.worth || b.g.at - a.g.at);
export function drilled(e, ok) { const n = ok ? (store.get(id(e))?.n || 0) + 1 : 0; store.set(id(e), { n, at: Date.now() + (ok ? REST[n - 1] ?? 0 : 1) * DAY }); }
// ---------- Openings, from every finished game in your list, reviewed or not. ----------
const PLURAL = { Queens: "Queen's", Kings: "King's", Bishops: "Bishop's", Birds: "Bird's", Petrovs: "Petrov's", Alekhines: "Alekhine's", Philidors: "Philidor's" };
export function family(name) { const m = /^.*?\b(Defense|Opening|Game|Gambit|Attack|System|Countergambit)\b( (?:Declined|Accepted))?/.exec(name.split(':')[0]); return (m ? m[0] : name.split(/[:,]/)[0]).replace(/^(\w+)(?= )/, w => PLURAL[w] || w).trim(); }
export function openings(games, name) {
  const sum = {}; for (const g of games) { const o = family(name(g) || ''); if (!o) continue; const s = sum[g.me + o] ??= { name: o, me: g.me, won: 0, drew: 0, lost: 0, all: [] }; s[g.result === '1/2-1/2' ? 'drew' : (g.result === '1-0') === (g.me === 'w') ? 'won' : 'lost']++; s.all.push(g); }
  return Object.values(sum).map(s => ({ ...s, score: (s.won + s.drew / 2) / s.all.length })).sort((a, b) => b.all.length - a.all.length || b.score - a.score);
}
export const played = (fen, uci) => new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
