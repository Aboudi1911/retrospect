// What the games you have reviewed on this phone say about you. Each one leaves a short record; nothing is sent anywhere.
import { explain } from '../captions.js';
import { Chess } from '../chess.js';
import { whiteChance } from '../core.js';
import { isBad } from '../kinds.js';
import { play } from './style.js';
import * as store from '../../store.js';
const V = 4, WORTH = { blunder: 3, mistake: 2, inaccuracy: 1 }; export const NAMES = { 3: 'blunder', 2: 'mistake', 1: 'inaccuracy' };
const WORDS = { // how each slip reads
  taken: 'You leave pieces to be taken', trade: 'You lose out in trades', threat: 'You miss their threats', fork: 'Two of your pieces get hit at once', mated: 'You let them checkmate you', mate: 'You miss checkmates', free: 'You miss free pawns and pieces', lead: 'You let winning positions slip' };
function slip(x) {
  if (/checkmated|allow .*checkmate/.test(x.you)) return 'mated'; if (/miss .*checkmate/.test(x.you)) return 'mate'; if (/^You (miss|do not take)/.test(x.you)) return 'free';
  if (/^Two of your/.test(x.you)) return 'fork'; if (/give up the lead/.test(x.you)) return 'lead'; if (/^You (lose|let their)/.test(x.you)) return x.line[0]?.captured ? 'trade' : x.reply?.captured ? 'taken' : 'threat'; return null; // the rest are too vague to learn from
}
// How the speed of a move went with its quality, against your usual speed in that game. Opening moves you know do not count.
function speeds(game, kinds, me) {
  const all = game.moves.map((m, i) => [i, game.spent[i]]).filter(([i, t]) => game.moves[i].color === me && t !== null && kinds[i] !== 'book'); if (all.length < 8) return null;
  const usual = all.map(a => a[1]).sort((a, b) => a - b)[all.length >> 1], out = { quick: [0, 0], usual: [0, 0], long: [0, 0], rushed: [] };
  for (const [i, t] of all) { const k = t <= usual / 2 ? 'quick' : t >= usual * 2 ? 'long' : 'usual', bad = isBad(kinds[i]); out[k][0]++; if (bad) { out[k][1]++; if (k === 'quick') out.rushed.push([i + 1, t]); } } return out;
}
// Remembers one reviewed game.
export function learn({ g, game, positions, me, kinds, errors, precision }) {
  const who = g.mine || (me === 'w' ? g.white : g.black) || '', // a game you pasted can have your real name in it
     last = kinds.findLastIndex(k => k === 'book');
  const errs = errors.map(i => ({ p: i + 1, kind: slip(explain(game, positions, i, me)), worth: WORTH[kinds[i]], fen: game.fens[i], uci: game.moves[i].uci, best: positions[i][0].pv?.[0], s: { cp: positions[i][0].cp, mate: positions[i][0].mate } }));
  const chances = kinds.flatMap((k, i) => isBad(k) && game.moves[i].color !== me && kinds[i + 1] ? [{ p: i + 2 }] : []);
  const rec = { v: V, who: who.toLowerCase(), at: g.at || Date.now(), g, errs, chances, book: Math.ceil((last + 1) / 2), pace: speeds(game, kinds, me), goal: store.get('habit:' + g.key)?.goal, moves: game.moves.length, play: play(game, positions, me, kinds, precision?.[me]) };
  store.keep('habit:', g.key, rec, 60); aim(rec);
}
export const knows = key => store.get('habit:' + key)?.v === V;
// The same game can come in under two names, from the page and from the public list. Who played and how it ended tells.
export const same = g => [g.white, g.black, (g.fen || '').split(' ')[0]].join().toLowerCase();
export const records = user => { const seen = new Set(); return store.all('habit:').map(([, h]) => h).filter(h => { if (!(h.v > 1) || h.who !== user?.toLowerCase()) return false; const id = same(h.g); return seen.has(id) ? false : seen.add(id); }); };
const each = (list, f) => list.flatMap(r => r.errs.map(e => ({ ...e, g: r.g, r }))).filter(f);
// Every slip that came up in at least two of your games, the costliest first.
export function habits(list) {
  const sum = {}; for (const e of each(list, e => e.kind)) { const s = sum[e.kind] ??= { text: WORDS[e.kind], worth: 0, times: 0, in: new Set(), all: [] }; s.worth += e.worth; s.times++; s.in.add(e.g.key); s.all.push(e); }
  return Object.values(sum).filter(s => s.in.size > 1).sort((a, b) => b.worth - a.worth).map(s => ({ ...s, kind: s.all[0].kind, games: s.in.size }));
}
// How often you made them pay for a slip, and the times you did not.
export function chances(list) {
  const all = list.flatMap(r => r.chances); const missed = each(list, e => e.r.chances.some(c => c.p === e.p)); // let off only if your answer was a slip itself
  return { all: all.length, hit: all.length - missed.length, missed };
}
export function pace(list) {
  const sum = { quick: [0, 0], usual: [0, 0], long: [0, 0] }; for (const { pace: s } of list) if (s) for (const k in sum) { sum[k][0] += s[k][0]; sum[k][1] += s[k][1]; }
  const n = sum.quick[0] + sum.usual[0] + sum.long[0]; return n < 30 ? null : { ...sum, rushed: each(list, e => e.r.pace?.rushed.some(r => r[0] === e.p)).map(e => ({ ...e, took: e.r.pace.rushed.find(r => r[0] === e.p)[1] })) };
}
// ---------- Practice. A mistake you put right comes back after 3 days, then 10, then 30, and then leaves you alone. ----------
const DAY = 864e5, REST = [3, 10, 30], id = e => 'drill:' + e.g.key + '#' + e.p;
const due = e => { const d = store.get(id(e)); return !d || d.n <= REST.length && d.at <= Date.now(); };
export const last = e => store.get(id(e))?.at || 0; // the ones you have not practised yet come first
const hopeless = e => e.s && (e.g.me === 'w' ? whiteChance(e.s) : 1 - whiteChance(e.s)) < .2; // lost whatever you play: asked last
// Mistakes in the first twelve moves, where the same position comes back most often.
export const early = list => each(list, e => e.best && e.p <= 24);
export const drills = list => each(list, e => { return e.worth > 1 && e.best && due(e); }).sort((a, b) => hopeless(a) - hopeless(b) || b.worth - a.worth || b.g.at - a.g.at);
export function drilled(e, ok) { if (ok && !due(e)) return; const n = ok ? (store.get(id(e))?.n || 0) + 1 : 0; store.set(id(e), { n, at: Date.now() + (ok ? REST[n - 1] ?? 0 : 1) * DAY }); }
// ---------- Openings, from every finished game in your list, reviewed or not. ----------
const PLURAL = { Queens: "Queen's", Kings: "King's", Bishops: "Bishop's", Birds: "Bird's", Petrovs: "Petrov's", Alekhines: "Alekhine's", Philidors: "Philidor's" };
export function family(name) { const m = /^.*?\b(Defense|Opening|Game|Gambit|Attack|System|Countergambit)\b( (?:Declined|Accepted))?/.exec(name.split(':')[0]); return (m ? m[0] : name.split(/[:,]/)[0]).replace(/^(\w+)(?= )/, w => PLURAL[w] || w).trim(); }
export function openings(games, name) {
  const sum = {}; for (const g of games) { const o = family(name(g) || ''); if (!o) continue; const s = sum[g.me + o] ??= { name: o, me: g.me, won: 0, drew: 0, lost: 0, all: [] }; s[g.result === '1/2-1/2' ? 'drew' : (g.result === '1-0') === (g.me === 'w') ? 'won' : 'lost']++; s.all.push(g); }
  return Object.values(sum).map(s => ({ ...s, score: (s.won + s.drew / 2) / s.all.length })).sort((a, b) => b.all.length - a.all.length || b.score - a.score);
}
export const played = (fen, uci) => new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

// ---------- One thing to watch in your next game: the slip that costs you most. Three games without it, and the next one takes its place. ----------
export const GOALS = { taken: 'Check what they can take', trade: 'Count before you trade', threat: 'Ask what they want', fork: 'Watch for double attacks', mated: 'Look after your king', mate: 'Look for checkmate', free: 'Take what is free', lead: 'Ahead? Keep it simple' };
export const LESSON = { taken: 'free', free: 'free', trade: 'guard', fork: 'fork', mated: 'back', mate: 'mate1' }; // the tactic that goes with a slip (patterns.js)
export const RUN = 3;
export const goal = who => { const g = store.get('goal'); return g && g.who === who?.toLowerCase() ? g : null; };
function aim(rec) {
  const list = records(rec.who).sort((a, b) => b.g.at - a.g.at); let now = goal(rec.who);
  if (now && !rec.goal && rec.g.at > now.at && rec.moves >= 20) { // the first look at a game you played with this goal
    const times = rec.errs.filter(e => e.kind === now.kind).length; now.run = times ? 0 : now.run + 1; rec.goal = { kind: now.kind, times, run: now.run }; store.set('habit:' + rec.g.key, rec); store.set('goal', now);
  }
  if (now && now.run < RUN) return; const cost = {}; for (const r of list.slice(0, 10)) for (const e of r.errs) if (e.kind && e.kind !== now?.kind) cost[e.kind] = (cost[e.kind] || 0) + e.worth;
  const kind = Object.keys(cost).sort((a, b) => cost[b] - cost[a])[0]; if (kind) store.set('goal', { who: rec.who, kind, at: Date.now(), run: 0 }); else if (now) store.set('goal', { ...now, at: Date.now(), run: 0 });
}
// How often a slip came up in your latest games, and in as many before them.
export function trend(list, kind) {
  const all = [...list].sort((a, b) => b.g.at - a.g.at), n = Math.min(10, all.length >> 1), sum = some => some.reduce((a, r) => a + r.errs.filter(e => e.kind === kind).length, 0); return n < 4 ? null : { n, now: sum(all.slice(0, n)), before: sum(all.slice(n, 2 * n)) };
}
export const slipText = kind => WORDS[kind];
