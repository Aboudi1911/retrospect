// Your chess personality, told one thing at a time and ending in a picture to send. The numbers are those of How you play (style.js).
import { swap } from '../swap.js';
import * as store from '../../store.js';
import * as H from './habits.js';
import * as S from './style.js';
import { slideshow } from './slides.js';
import { el, btn, icon, man } from './draw.js';
const PIECE = { p: ['pawns', 'pawn'], n: ['knights', 'knight'], b: ['bishops', 'bishop'], r: ['rooks', 'rook'], q: ['queen', 'queen'], k: ['king', 'king'] }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// Whether there is a new one to show.
export const unseen = o => !o.need && store.get('persona') !== o.kind;
export const persona = app => () => {
  const user = app.user(), list = H.records(user), o = S.overview(list, H.chances(list), app.everyGame()); if (o.need) return app.open('style', null, true);
  app.show('year', 'dark persona', app.top('Back', 'practice', false)); const view = app.lastView(), slide = (label, head, text, pic, more) => ({ label, head, text, pic, more }), own = app.everyGame()[0]?.me === 'b' ? 'b' : 'w';
  // The piece that goes wrong least, when it has moved often enough to say so.
  const safe = Object.entries(o.men).filter(([, [n]]) => n >= 15).sort((a, b) => a[1][1] / a[1][0] - b[1][1] / b[1][0])[0], k = safe?.[0], [n, bad] = safe?.[1] || [], marks = o.marks.slice(-12);
  const all = [
    slide('We looked back at', o.n, `of your games, ${many(Object.values(o.men).reduce((a, [n]) => a + n, 0), 'move')} of yours in all`, () => el('div', { className: 'bars', role: 'img', 'aria-label': `Accuracy: ${marks.join(', ')}` }, marks.map((m, i) => el('div', { className: m === Math.max(...marks) ? 'hot' : '', style: `--i:${i}` }, el('b', { textContent: m === Math.max(...marks) ? m : '' }), el('i', { style: `height:${Math.max(4, (m - 40) / 60 * 100)}%` }))))),
    o.best && slide('You are at your best in the', o.best.name.toLowerCase().replace(/^./, c => c.toUpperCase()), `${o.best.score} out of 100, as close as you get to the best moves`, () => el('div', { className: 'bars wide' }, o.parts.map((p, i) => el('div', { className: p === o.best ? 'hot' : '', style: `--i:${i}` }, el('b', { textContent: p.score }), el('i', { style: `height:${Math.max(6, (p.score - 50) * 2)}%` }), el('small', { textContent: p.name.replace(' game', '') }))))),
    safe && slide('You can trust your', PIECE[k][0].replace(/^./, c => c.toUpperCase()), bad ? `Only 1 in ${Math.round(n / bad)} ${PIECE[k][1]} moves went wrong` : `${n} ${PIECE[k][1]} moves, and not one went wrong`, () => el('div', { className: 'hero' }, man(own + k))),
    o.giants.n > 2 && o.giants.won ? slide('You are not afraid of', 'Giants', `You beat ${o.giants.won} of ${o.giants.n} players rated above you`, () => el('div', { className: 'duo' }, man('wp'), man('bk'))) : o.up > 2 ? slide('Once you are ahead, you win', `${Math.round(o.closed / o.up * 100)}%`, `${o.closed} of ${many(o.up, 'game')} you were clearly winning`, () => el('div', { className: 'runs' }, el('div', { className: 'share' }, [[o.closed, 'won'], [o.up - o.closed, 'rest']].filter(x => x[0]).map(([n, c]) => el('i', { className: c, style: `flex:${n}` }))))) : null,
    slide('Your chess personality', o.name, o.why, () => el('div', { className: 'hero big' }, man('w' + o.man)), () => el('p', { className: 'like' }, 'Like ', el('b', { textContent: o.like[0] }), `, ${o.like[1]}`, (() => { const b = btn([icon('share'), 'Share'], async () => { b.disabled = true; try { await app.card(o); } catch (e) { console.warn(e); } finally { b.disabled = false; } }, 'light'); return b; })())),
  ].filter(Boolean);
  slideshow(view, all, () => app.open('style', null, true), 0, i => { if (i === all.length - 1) store.set('persona', o.kind); }, 'The details');
};
