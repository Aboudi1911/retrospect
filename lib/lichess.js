// Finished games from Lichess's public API, in the shape of Chess.com's (lib/games.js). Lichess asks for one request at a time.
const API = 'https://lichess.org/', LEVEL = 250; // a Lichess rating is about this much higher than a Chess.com one
let last = Promise.resolve();
const get = (path, accept = 'application/x-ndjson') => last = last.catch(() => {}).then(async () => {
  let r, text; try { r = await fetch(API + path, { cache: 'no-cache', headers: { Accept: accept } }); text = await r.text(); } catch { throw new Error('No connection to Lichess.'); }
  if (r.status === 404) return null;
  if (r.status === 429) throw new Error('Lichess is busy. Try again in a minute.');
  if (!r.ok) throw new Error('Lichess did not answer. Try again later.');
  return text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
});
const name = p => p?.user?.name || (p?.aiLevel ? `Stockfish level ${p.aiLevel}` : 'Anonymous');
const live = g => /^(created|started)$/.test(g.status), KINDS = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
const shape = g => {
  const side = c => ({ username: name(g.players[c]), rating: g.players[c]?.rating ? Math.max(400, g.players[c].rating - LEVEL) : undefined, result: g.winner === c ? 'win' : g.winner ? 'lost' : 'draw' }), c = g.clock;
  return { url: `https://lichess.org/${g.id}`, pgn: g.pgn, rules: /^(standard|fromPosition)$/.test(g.variant) ? 'chess' : g.variant, white: side('white'), black: side('black'), fen: g.lastFen, end_time: g.lastMoveAt / 1000, time_control: c ? `${c.initial}${c.increment ? '+' + c.increment : ''}` : '1/86400' };
};
const user = u => encodeURIComponent(u.toLowerCase());
export const playerExists = async u => { const p = (await get('api/user/' + user(u), 'application/json'))?.[0]; return !!p && !p.disabled; };
export const finishedGames = async u => (await get(`api/games/user/${user(u)}?max=40&pgnInJson=true&clocks=true&opening=true&lastFen=true&ongoing=false&perfType=${KINDS}`) || []).filter(g => !live(g) && g.moves && g.lastFen).map(shape);
// A whole year, the latest 1,000 games of it.
export const yearGames = async (u, y) => (await get(`api/games/user/${user(u)}?since=${y === 'recent' ? Date.now() - 60 * 864e5 : new Date(y, 0, 1).getTime()}&until=${y === 'recent' ? Date.now() : new Date(y + 1, 0, 1).getTime()}&max=1000&pgnInJson=true&opening=true&lastFen=true&ongoing=false&perfType=${KINDS}`) || []).filter(g => !live(g) && g.moves && g.lastFen).map(g => ({ ...shape(g), rated: g.rated, time_class: g.speed }));
// Games still being played, so that none of them can be pasted.
export const runningGames = async u => (await get(`api/games/user/${user(u)}?max=50&pgnInJson=true&lastFen=true&ongoing=true&finished=false`) || []).filter(live).map(shape);
// One game, from its link. One that is still going comes without a result, and is then refused.
export const link = text => /lichess\.org\/(\w{8})(?:\w{4})?(?=[/?#\s]|$)/.exec(text)?.[1];
export const byId = async id => { const g = (await get(`game/export/${id}?pgnInJson=true&clocks=true&opening=true&evals=false&literate=false`, 'application/json'))?.[0]; return g && { over: !live(g), ...shape(g) }; };
