// What goes wrong for you most, over all the games you have reviewed on this phone. Only the kind of slip and where it was are kept.
import { explain } from './lib/captions.js';
import * as store from './store.js';
const WORTH = { blunder: 3, mistake: 2, inaccuracy: 1 };
const WORDS = { // how each one reads on the first screen
  taken: 'You leave pieces to be taken', trade: 'You lose out in trades', threat: 'You miss their threats', fork: 'Two of your pieces get hit at once', mated: 'You let them checkmate you', mate: 'You miss checkmates', free: 'You miss free pawns and pieces', lead: 'You let winning positions slip' };
function slip(x) {
  if (/checkmated|allow checkmate/.test(x.you)) return 'mated'; if (/miss checkmate/.test(x.you)) return 'mate'; if (/^You miss/.test(x.you)) return 'free';
  if (/^Two of your/.test(x.you)) return 'fork'; if (/give up the lead/.test(x.you)) return 'lead'; if (/^You lose/.test(x.you)) return x.line[0]?.captured ? 'trade' : x.reply?.captured ? 'taken' : 'threat'; return null; // the rest are too vague to learn from
}
// Remembers the slips of one reviewed game.
export function learn({ g, game, positions, me, kinds, errors }) {
  const who = (me === 'w' ? g.white : g.black) || '';
  store.keep('habit:', g.key, { who: who.toLowerCase(), at: g.at || Date.now(), g, slips: errors.map(i => [slip(explain(game, positions, i, me)), i + 1, WORTH[kinds[i]]]).filter(s => s[0]) }, 60);
}
export const knows = key => !!store.get('habit:' + key)?.g;
// Every slip that came up in at least two of your games, the costliest first: { text, times, games, all }, where `all` holds each time as { g, p, worth }, newest first.
export function habits(user) {
  const mine = store.all('habit:').map(([, h]) => h).filter(h => h.g && h.who === user?.toLowerCase()).slice(0, 30), sum = {};
  for (const { g, slips } of mine) for (const [kind, p, worth] of slips) { const s = sum[kind] ??= { text: WORDS[kind], worth: 0, times: 0, in: new Set(), all: [] }; s.worth += worth; s.times++; s.in.add(g.key); s.all.push({ g, p, worth }); }
  return Object.values(sum).filter(s => s.in.size > 1).sort((a, b) => b.worth - a.worth).map(s => ({ ...s, games: s.in.size }));
}
