// What goes wrong for you most, over all the games you have reviewed on this phone. Only the kind of slip and where it was are kept.
import { explain } from './lib/captions.js';
import * as store from './store.js';
const WORTH = { blunder: 3, mistake: 2, inaccuracy: 1 };
const WORDS = { // how each one reads on the first screen
  taken: 'You leave pieces to be taken', trade: 'You lose out in trades', fork: 'Two of your pieces get hit at once', mated: 'You let them checkmate you', mate: 'You miss checkmates', free: 'You miss free pieces', lead: 'You let winning positions slip' };
function slip(x) {
  if (/checkmated|allow checkmate/.test(x.you)) return 'mated'; if (/miss checkmate/.test(x.you)) return 'mate'; if (/^You miss/.test(x.you)) return 'free';
  if (/^Two of your/.test(x.you)) return 'fork'; if (/give up the lead/.test(x.you)) return 'lead'; if (/^You lose/.test(x.you)) return x.reply?.captured && !x.line[0]?.captured ? 'taken' : 'trade'; return null; // the rest are too vague to learn from
}
// Remembers the slips of one reviewed game.
export function learn({ g, game, positions, me, kinds, errors }) {
  const who = (me === 'w' ? g.white : g.black) || '';
  store.keep('habit:', g.key, { who: who.toLowerCase(), at: g.at || Date.now(), slips: errors.map(i => [slip(explain(game, positions, i, me)), i + 1, WORTH[kinds[i]]]).filter(s => s[0]) }, 100);
}
export const knows = key => !!store.get('habit:' + key);
// Your most common slip: { text, times, games, key, p }, the last two being the latest time it happened. Nothing until it has happened twice in two games.
export function habit(user) {
  const mine = store.all('habit:').map(([k, h]) => ({ ...h, key: k.slice(6) })).filter(h => h.who === user?.toLowerCase()).slice(0, 30), sum = {}; if (mine.length < 2) return null;
  for (const h of mine) for (const [kind, p, worth] of h.slips) { const s = sum[kind] ??= { worth: 0, times: 0, in: new Set(), key: h.key, p }; s.worth += worth; s.times++; s.in.add(h.key); }
  const top = Object.entries(sum).filter(([, s]) => s.in.size > 1).sort((a, b) => b[1].worth - a[1].worth)[0]; return top ? { text: WORDS[top[0]], times: top[1].times, games: mine.length, key: top[1].key, p: top[1].p } : null;
}
