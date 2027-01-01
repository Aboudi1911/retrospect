// Days in a row. One missed day a week costs nothing, so an evening off never ends it.
import * as store from '../../store.js';
import { el, icon } from './draw.js';
const WEEK = 7; export const day = (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
// Until this was counted, a day with a reviewed game is a day too.
const kept = () => store.get('days') || [...new Set(store.all('done:').map(([, d]) => d.at).filter(Boolean).map(t => day(t)))].sort((a, b) => a - b);
export const practised = () => { const d = kept(); if (d.at(-1) !== day() || !store.get('days')) store.set('days', [...d.filter(x => x < day()), day()].slice(-400)); };
// `n` days in a row, whether today is one of them, and the days that were taken off.
export function count(days, now) {
  let n = 0, off = -WEEK, was = null; const rests = new Set(), rest = d => d - off >= WEEK && (off = d, rests.add(d), true);
  for (const d of days) { if (was === null || d - was === 1 || d - was === 2 && rest(d - 1)) n++; else n = 1; was = d; }
  const gap = was === null ? 99 : now - was; if (gap > 2 || gap === 2 && !rest(now - 1)) n = 0; return { n, today: gap === 0, rests };
}
export const run = () => count(kept(), day());
export const inARow = ({ n }) => n > 1 ? `${n} days in a row` : '';
const LETTER = ['T', 'F', 'S', 'S', 'M', 'T', 'W']; // day 0 was a Thursday
// The last seven days as a row: done, taken off, or not.
export function strip() {
  const now = day(), on = new Set(kept()), { rests, n } = run(), cells = Array.from({ length: WEEK }, (_, i) => now - WEEK + 1 + i);
  return el('div', { className: 'week', role: 'img', 'aria-label': `${n} day${n === 1 ? '' : 's'} in a row` }, cells.map(d => el('span', { className: on.has(d) ? 'on' : rests.has(d) ? 'off' : d === now ? 'now' : '' }, el('i', {}, on.has(d) ? icon('check-fat') : rests.has(d) ? icon('minus') : null), LETTER[((d % 7) + 7) % 7])));
}
