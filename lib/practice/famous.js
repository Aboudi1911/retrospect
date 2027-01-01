// Famous games: watch one, or play the winner's moves yourself. All of them are analysed already (famous.json, made by mkfam.cjs); the moves are history, and belong to everyone.
import * as C from '../core.js';
import { book, known } from '../openings.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { swap, tell } from '../swap.js';
import * as store from '../../store.js';
import { el, btn, board, gliding, stage, icon, calm, place } from './draw.js';
import { row } from './endings.js';
const LAST = 'var(--last)', stars = id => store.get('famous', {})[id] || 0;
export const fame = (id, n) => { if (n > stars(id)) store.set('famous', { ...store.get('famous', {}), [id]: n }); };
let pack = null;
const all = () => pack ??= fetch(new URL('famous.json', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { pack = null; throw e; });
const asked = f => ({ ...f.g, famous: f.who, example: { positions: f.positions, kinds: f.kinds } });
export function famous(app, tabs) {
  const lost = (box, again) => swap(box, el('p', { className: 'quiet none', textContent: 'Connect once, and it works without one after that.' }), btn('Try again', again, 'start'));
  const list = () => {
    store.set('learn', 'famous'); const box = el('div', { className: 'list tiles fames' }, Array.from({ length: 9 }, () => el('div', { className: 'ghost' }))); app.show('famous', 'paper', app.top('Back', 'practice'), tabs('famous'), box); const now = app.turn();
    all().then(fs => { if (app.turn() === now) box.replaceChildren(...fs.map(f => btn([board(f.g.fen, { letters: false, flip: f.g.me === 'b', label: '' }), el('b', { textContent: f.name }), el('small', { textContent: `${f.who}, ${f.year}` }), row(stars(f.id))], () => app.open('fame', f.id), 'tile', `${f.name}. ${f.who}, ${f.year}. ${stars(f.id)} of 3 stars`))); if (app.turn() === now) place('famous', box); }, () => { if (app.turn() === now) lost(box, () => app.open('famous', null, true)); });
  };
  async function show(id) {
    const count = el('span', { className: 'of' }, row(stars(id))), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }), bar = app.top('Back', 'famous', false); bar.append(count); app.show('drill', 'paper lesson', bar, head, note, hold, acts);
    const turn = app.turn(), gone = () => app.turn() !== turn; let f; try { f = (await all()).find(f => f.id === id); } catch { if (!gone()) lost(hold, () => app.open('fame', id, true)); return; } if (gone()) return;
    const game = C.loadGame(f.g.pgn), moves = game.full, flip = f.g.me === 'b', big = stage(flip), other = flip ? f.g.white : f.g.black; hold.append(big); let at = 0, going = 0;
    const said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, rest = ms => new Promise(r => setTimeout(r, calm.matches ? ms * 1.4 : ms));
    const play = () => btn(`Play as ${f.who}`, () => app.open('guess', id), 'go fill'), watch = () => btn([icon('play'), at && at < moves.length ? 'Go on' : 'Watch'], run);
    async function run() {
      const mine = ++going, stop = () => mine !== going || gone() || !big.isConnected; if (at >= moves.length) { at = 0; big.set(board(game.fens[0], { flip })); await rest(500); if (stop()) return; } swap(acts, btn('Pause', () => { going++; swap(acts, watch(), play()); }, 'fill'));
      while (at < moves.length) { const m = moves[at], k = f.kinds[at], big1 = /brilliant|great/.test(k), marks = { [m.from]: big1 ? KINDS[k].color : LAST, [m.to]: big1 ? KINDS[k].color : LAST }; at++; tell(count, `Move ${Math.ceil(at / 2)}`); said(say(m), m.color === f.g.me ? f.who : other, big1 ? el('span', { className: 'pill' }, KINDS[k].name) : null); await big.set(board(m.after, { flip, marks, badge: big1 ? [m.to, k] : undefined, label: say(m) }), gliding(m, marks)); if (stop()) return; await rest(big1 ? 1500 : at < 9 ? 250 : 650); if (stop()) return; }
      said(f.name, m0()); swap(acts, app.showcase ? btn('Review', () => app.showcase(f)) : watch(), play());
    }
    const m0 = () => `${f.who} beat ${/^Two /.test(other) ? 'two noblemen' : other}`;
    big.set(board(game.fens[0], { flip })); said(f.name, `${f.idea}. ${f.place}, ${f.year}`); swap(acts, watch(), play());
  }
  const guess = async (id, replay) => { const turn = app.turn(); try { const [fs] = await Promise.all([all(), known() || book()]); if (app.turn() === turn) replay(asked(fs.find(f => f.id === id))); } catch { if (app.turn() === turn) app.open('fame', id, true); } };
  return { famous: list, fame: show, guess };
}
