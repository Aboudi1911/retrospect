// Finished games, from Chess.com's published data API only. Requests go one at a time.
const API = 'https://api.chess.com/pub/player/';
async function get(path) { // 'no-cache' always asks if there is anything newer
  let r; try { r = await fetch(API + path, { cache: 'no-cache' }); } catch { throw new Error('No connection to Chess.com.'); }
  if (r.status === 404) return null;
  if (r.status === 429) throw new Error('Chess.com is busy. Try again in a minute.');
  if (!r.ok) throw new Error('Chess.com did not answer. Try again later.');
  return r.json();
}
// A game that ended before anyone moved has nothing to look at.
const moved = g => /\d\.+\s*[a-zO]/i.test((g.pgn || '').replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ''));
export const playerExists = async user => !!(await get(encodeURIComponent(user.toLowerCase())));
// Daily games still being played.
export async function runningGames(user) { return (await get(encodeURIComponent(user.toLowerCase()) + '/games'))?.games || []; }
// The monthly archives hold completed games only, so a live game can never come back from here.
export async function finishedGames(user, find, span = 3) {
  const months = (await get(encodeURIComponent(user.toLowerCase()) + '/games/archives'))?.archives || [], out = [];
  for (const m of months.slice(-span).reverse()) {
    const part = /\/games\/(\d{4}\/\d{2})$/.exec(m)?.[1]; if (!part) continue;
    const games = ((await get(encodeURIComponent(user.toLowerCase()) + '/games/' + part))?.games || []).filter(moved).reverse();
    out.push(...games);
    if (find ? games.some(find) : out.length >= 12) break;
  }
  return out;
}
// A whole year, a month at a time, or with 'recent' what is needed for the last 60 days. `told` hears how far it is, and `stop` says when nobody is waiting any more.
export async function yearGames(user, y, told = () => {}, stop = () => false) {
  const months = ((await get(encodeURIComponent(user.toLowerCase()) + '/games/archives'))?.archives || []).map(m => /\/games\/(\d{4}\/\d{2})$/.exec(m)?.[1]).filter(m => m && (y === 'recent' ? Date.UTC(m.slice(0, 4), m.slice(5)) > Date.now() - 60 * 864e5 : m.startsWith(`${y}/`) || m === `${y + 1}/01`)), out = [];
  for (const [i, m] of months.entries()) { if (stop()) break; told(i + 1, months.length); out.push(...((await get(encodeURIComponent(user.toLowerCase()) + '/games/' + m))?.games || []).filter(moved)); } return out;
}
// Only this month's list, for asking often. Near the turn of a month the game may still be in the last one.
export async function latestGames(user, find) {
  const now = new Date(); if (now.getUTCDate() === 1) return finishedGames(user, find, 2);
  return ((await get(`${encodeURIComponent(user.toLowerCase())}/games/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`))?.games || []).filter(moved).reverse();
}
export const isGame = (g, kind, id) => { const m = /\/(live|daily)\/(\d+)$/.exec(g.url || ''); return !!m && m[2] === id && (!kind || m[1] === kind); };
export const hasEnded = tags => /^(1-0|0-1|1\/2-1\/2)$/.test(tags.Result || '');
// Some shared PGNs of finished games still say Result "*". The Termination tag then tells who won.
export function withResult(pgn) {
  const tag = n => new RegExp(`^\\[${n} "([^"]*)"\\]`, 'm').exec(pgn)?.[1] || '';
  if (tag('Result') !== '*') return pgn;
  const how = tag('Termination').toLowerCase(), won = p => p && how.startsWith(p.toLowerCase() + ' won');
  const result = won(tag('White')) ? '1-0' : won(tag('Black')) ? '0-1' : /^game drawn|^drawn/.test(how) ? '1/2-1/2' : null;
  return result ? pgn.replace('[Result "*"]', `[Result "${result}"]`).replace(/\*\s*$/, result) : pgn;
}
