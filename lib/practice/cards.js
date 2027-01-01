// A game in a list: who, how it ended, how fast and when.
import { el, btn, board, icon } from './draw.js';
import * as store from '../../store.js';
export const outcome = g => g.result === '1/2-1/2' ? ['Draw', ''] : (g.result === '1-0') === (g.me === 'w') ? ['Won', 'won'] : ['Lost', 'lost'];
export const foe = g => (g.me === 'w' ? g.black : g.white) || 'Opponent', thumb = g => board(g.fen, { flip: g.me === 'b', letters: false, label: 'Final position' });
export const pace = g => { const m = /^(\d+)(?:\+(\d+))?$/.exec(g.control || ''); if (/\//.test(g.control || '')) return 'Daily'; if (!m) return ''; const t = m[1] >= 60 ? `${+(m[1] / 60).toFixed(1)}` : `${m[1]}s`; return +m[2] ? `${t} | ${m[2]}` : m[1] >= 60 ? `${t} min` : t; };
// A long name may break where a new word starts: Ananya|Miglani.
export const named = g => el('b', {}, foe(g).replace(/([a-z])(?=[A-Z0-9_])/g, '$1\n').split('\n').flatMap((w, i) => i ? [el('wbr'), w] : [w]));
const said = {}, words = (d, o) => (said[JSON.stringify(o)] ??= new Intl.DateTimeFormat([], o)).format(d); // making one is slow, using it is not
export function when(at) {
  const d = new Date(at), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), ago = Math.round((day(new Date()) - day(d)) / 864e5);
  return ago <= 0 ? `Today, ${words(d, { hour: 'numeric', minute: '2-digit' })}` : ago === 1 ? 'Yesterday' : ago < 7 ? words(d, { weekday: 'long' }) : words(d, { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}
export const gameCard = (g, look) => { const [word, cls] = outcome(g), had = store.get('done:' + g.key); const b = btn([thumb(g), el('span', { className: 'who' }, el('em', { className: cls, textContent: word }), named(g), el('small', { textContent: [pace(g), when(g.at)].filter(Boolean).join('  ·  ') })), had ? el('span', { className: 'done', title: 'Your accuracy' }, `${had.score}%`) : null, icon('caret-right')], () => look(g), `game ${cls || 'drew'}`); b.dataset.key = g.key; return b; };
