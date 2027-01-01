// The next opponent: what someone plays, from their public finished games. For before a game, not during one.
import * as C from '../core.js';
import { swap, tell } from '../swap.js';
import * as H from './habits.js';
import { el, btn, icon } from './draw.js';
const MANY = 300, KEEP = 6e5, title = (text, small) => el('h2', {}, text, small ? el('small', { textContent: small }) : null), same = (a, b) => a.toLowerCase() === b.toLowerCase();
export function scouting(app, { tally, wdl }) {
  const met = new Map();
  // Their latest games, in the shape of your own. Kept for ten minutes, and never stored.
  function games(name) {
    const key = name.toLowerCase(), had = met.get(key); if (had && Date.now() - had.at < KEEP) return had.games;
    const s = app.source(), now = (async () => {
      const list = (await s.finishedGames(name)).filter(g => g.rules === 'chess').slice(0, MANY); if (!list.length && !await s.playerExists(name)) throw new Error('No player with that name.');
      return list.map(g => { const me = same(g.white.username, name) ? 'w' : 'b'; return { key: g.url, pgn: g.pgn, me, rating: (me === 'w' ? g.white : g.black).rating, white: g.white.username, black: g.black.username, result: g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2', fen: g.fen, at: g.end_time * 1000, control: g.time_control }; });
    })(); met.set(key, { at: Date.now(), games: now }); now.catch(() => met.delete(key)); return now;
  }
  const sum = list => { const s = { won: 0, drew: 0, lost: 0 }; for (const g of list) s[g.result === '1/2-1/2' ? 'drew' : (g.result === '1-0') === (g.me === 'w') ? 'won' : 'lost']++; return s; }, SIDE = { w: 'White', b: 'Black' };
  function ask() {
    const input = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, enterKeyHint: 'go', placeholder: 'Their username' }), said = el('div', { className: 'problem', role: 'status' }), send = el('button', { className: 'go' }, icon('arrow-left')); input.setAttribute('aria-label', 'Their username'); send.setAttribute('aria-label', 'Look them up');
    const form = el('form', { className: 'ask', onsubmit: e => { e.preventDefault(); const name = input.value.trim().replace(/^@/, ''); if (!/^[\w-]{2,40}$/.test(name)) return tell(said, name ? 'Check the spelling.' : 'Type a username first.'); input.blur(); app.open('scout', name); } }, input, send), list = el('div', { className: 'list openings foes' }), now = app.turn() + 1;
    app.show('scout', 'paper', app.top('Back', 'openings'), el('h1', { textContent: 'Know your opponent' }), el('p', { className: 'quiet', textContent: 'For before a game, not during one' }), form, said, list);
    app.fetchGames().catch(() => {}).then(() => { if (app.turn() !== now) return; const foes = new Map(); for (const g of app.everyGame()) { const name = app.foe(g); if (/^(Computer|Friend|Opponent|You)$/.test(name) || /^\[Event "Retrospect"/.test(g.pgn)) continue; (foes.get(name) || foes.set(name, []).get(name)).push(g); }
      if (foes.size) list.replaceChildren(title('You played'), ...[...foes].slice(0, 12).map(([name, all]) => btn([el('span', { className: 'who' }, el('b', { textContent: name }), el('small', { textContent: `You: ${tally(sum(all)).toLowerCase()}` })), icon('caret-right')], () => app.open('scout', name), 'way'))); });
  }
  async function scout(name) {
    if (!name) return ask(); const box = el('div', { className: 'list openings' }, [1, 2, 3, 4].map(() => el('div', { className: 'ghost' }))); app.show('scout', 'paper', app.top('Back', 'scout'), el('h1', { textContent: name }), box); const now = app.turn(); let all;
    try { all = await games(name); } catch (e) { if (app.turn() === now) swap(box, el('p', { className: 'quiet none', textContent: e.message }), btn('Try someone else', () => app.back('scout'), 'start')); return; }
    if (app.turn() !== now) return; if (!all.length) return swap(box, el('p', { className: 'quiet none', textContent: 'No finished games lately.' }));
    const open = H.openings(all, g => C.openingName(C.readTags(g.pgn))), weak = open.filter(o => o.all.length > 3 && o.lost > o.all.length / 2).sort((a, b) => b.lost / b.all.length - a.lost / a.all.length || b.all.length - a.all.length)[0], s = sum(all), to = (me, o = '') => app.open('map', `${me}@${name}/${o}`), rating = all.find(g => g.rating)?.rating;
    swap(box, el('div', { className: 'sum' }, el('p', { textContent: tally(s) }), wdl(s), el('small', { textContent: [rating && `Rated ${rating}`, `Latest ${all.length} game${all.length > 1 ? 's' : ''}`].filter(Boolean).join('  ·  ') })),
      weak ? btn([el('span', { className: 'who' }, el('small', { textContent: 'Where they lose' }), el('b', { textContent: weak.name }), el('small', { textContent: `Lost ${weak.lost} of ${weak.all.length} with ${SIDE[weak.me]}` })), icon('caret-right')], () => to(weak.me, weak.name), 'way go walk') : null,
      ...['w', 'b'].flatMap(me => { const some = open.filter(o => o.me === me), n = some.reduce((a, o) => a + o.all.length, 0); return n ? [el('div', { className: 'titled' }, title(`With ${SIDE[me]}`), btn(['Walk through', icon('caret-right')], () => to(me), 'start', `Walk through their games with ${SIDE[me]}`)), ...some.slice(0, 5).map(o => btn([el('span', { className: 'who' }, el('b', { textContent: o.name }), wdl(o), el('small', { textContent: `${Math.round(o.all.length / n * 100)}% of games  ·  ${tally(o)}` })), icon('caret-right')], () => to(me, o.name), 'way open'))] : []; }));
  }
  return { scout, games };
}
