// The puzzle of the day: the same one for everyone, three tries, and a result to send that gives nothing away.
// daily.json holds them in order (made by phone/daily.mjs). Number 1 was 1 January 2027, and nothing about you leaves the device unless you send it.
import { Chess } from '../chess.js';
import { say } from '../words.js';
import { KINDS } from '../kinds.js';
import { sound } from '../sound.js';
import { copy } from '../copy.js';
import { swap, tell, shake, next as onward } from '../swap.js';
import * as store from '../../store.js';
import * as H from './habits.js';
import * as D from './days.js';
import { el, btn, board, gliding, stage, icon, calm } from './draw.js';
const FIRST = Date.UTC(2027, 0, 1) / 864e5, TRIES = 3, BEST = 'var(--better-move)', LAST = 'var(--last)', SQUARE = { g: '🟩', y: '🟨', r: '🟥' }, NAME = { g: 'solved', y: 'right piece, wrong square', r: 'wrong piece' };
export const number = () => D.day() - FIRST + 1;
// What you did with each one: a letter for every try, and how far into the answer you are.
const mine = n => store.get('daily', {})[n] || { m: '', at: 0 }, keep = (n, v) => { const all = { ...store.get('daily', {}), [n]: v }; for (const k of Object.keys(all).sort((a, b) => b - a).slice(60)) delete all[k]; store.set('daily', all); };
const over = m => m.endsWith('g') || m.length >= TRIES;
export const done = (n = number()) => over(mine(n).m);
const home = () => /^http/.test(location.protocol) ? location.origin + location.pathname : 'https://aboudirazzo.uk/retrospect/';
export const squares = m => [...m].map(c => SQUARE[c]).join('');
export const message = (n, m) => `Retrospect #${n} ${squares(m)}\n${home()}#daily=${n}${m}`;
export const received = text => { const m = /^(\d{1,5})(g|[yr]g|[yr]{2}g|[yr]{3})$/.exec(text || ''); return m ? { n: +m[1], m: m[2] } : null; };
// Sends words where the device can, and copies them anywhere else. Answers with what to say about it.
export async function pass(text) {
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text }); return ''; } await copy(text); return 'Copied. Paste it anywhere'; } catch (e) { return e.name === 'AbortError' ? '' : 'Could not share that here'; }
}
export const tiles = (m, most = TRIES, names = NAME) => el('div', { className: 'tries', role: 'img', 'aria-label': [...m].map(c => names[c]).join(', ') }, Array.from({ length: most }, (_, i) => el('i', { className: m[i] || '', style: `--i:${i}` })));
let pack = null; const all = () => pack ??= fetch(new URL('daily.json', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { pack = null; throw e; });
const wait = () => { const t = new Date(), h = (new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - t) / 36e5; return h > 1 ? `${Math.round(h)} hours` : `${Math.max(1, Math.round(h * 60))} minutes`; };

export const daily = (app, teach) => async arg => {
  const now0 = number(), sent = received(arg), n = sent && sent.n > 0 && sent.n <= now0 ? sent.n : now0, friend = sent?.n === n ? sent.m : null, today = n === now0;
  const count = el('span', { className: 'of', textContent: `#${n}` }), dots = el('div', { className: 'dots', 'aria-hidden': 'true' }, Array.from({ length: TRIES }, () => el('i'))), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), hold = el('div', { className: 'hold' }), acts = el('div', { className: 'acts' }), bar = app.top(...(arg ? ['Retrospect', 'home'] : ['Back', 'practice']), false);
  bar.append(count); app.show('drill', 'paper daily', bar, dots, head, note, hold, acts); const turn = app.turn(), gone = () => app.turn() !== turn;
  const said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, act = (...b) => b.some(Boolean) ? swap(acts, ...b) : [...acts.children].forEach(b => { b.disabled = true; }), rest = ms => new Promise(r => setTimeout(r, calm.matches ? ms / 2 : ms));
  let raw; try { const list = await all(); raw = list[(n - 1) % list.length]; } catch { if (!gone()) { hold.replaceChildren(el('p', { className: 'quiet none', textContent: 'Connect once, and it works without one after that.' })); act(btn('Try again', () => app.open('daily', arg, true), 'go fill')); } return; } if (gone()) return;
  const [, start, moves] = raw, [first, ...line] = moves.split(' '), before = H.played(start, first), e = { puzzle: true, fen: before.after, line, best: line[0], me: before.after.split(' ')[1] }, flip = e.me === 'b', big = stage(flip), there = (m, k = 'best') => ({ flip, marks: { [m.from]: KINDS[k].color, [m.to]: KINDS[k].color }, badge: [m.to, k], label: say(m) });
  let { m: marks, at } = mine(n), fen = e.fen, last = before; const gap = () => gone() || !big.isConnected, left = () => TRIES - marks.length, mark = () => [...dots.children].forEach((d, i) => { d.className = { g: 'ok', y: 'half', r: 'no' }[marks[i]] || (i === marks.length ? 'now' : ''); }); mark();
  const tell1 = () => `${e.me === 'w' ? 'White' : 'Black'} to move`, tries = () => left() === TRIES ? 'You have three tries' : left() === 1 ? 'Last try' : 'Two tries left';
  if (over(marks)) return end(); onward(hold, big);
  // Where you had got to, when you left in the middle of it.
  for (let i = 0; i < at; i++) { last = H.played(fen, line[i]); fen = last.after; }
  if (!marks && !at) { said('Watch their move', friend ? friend.endsWith('g') ? `Your friend needed ${friend.length === 1 ? 'one try' : `${friend.length} tries`}` : 'Your friend could not solve it' : 'The same puzzle for everyone today'); act(); const ink = { [before.from]: LAST, [before.to]: LAST }; big.set(board(start, { flip })); await rest(900); if (gap()) return; await big.set(board(fen, { flip, marks: ink, label: say(before) }), gliding(before, ink)); if (gap()) return; }
  go();
  function go() { mark(); big.play(fen, e.me, judge, last); said(at ? 'What next?' : tell1(), tries()); act(btn('Give up', () => { while (marks.length < TRIES) marks += 'r'; keep(n, { m: marks, at }); mark(); show(); })); acts.firstChild.classList.add('fill'); }
  async function judge(m, glide) {
    const slid = big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide), uci = m.from + m.to + (m.promotion || ''), right = uci === line[at] || m.san.includes('#'); act(); await slid; if (gap()) return;
    if (right && at + 1 < line.length && !m.san.includes('#')) { big.fade(board(m.after, there(m))); said(say(m), 'Right. Keep going'); const a = H.played(m.after, line[at + 1]), ink = { [a.from]: LAST, [a.to]: LAST }; at += 2; fen = a.after; last = a; keep(n, { m: marks, at }); await rest(550); if (gap()) return; await big.set(board(fen, { flip, marks: ink, label: say(a) }), gliding(a, ink)); if (!gap()) go(); return; }
    const near = !right && m.from === line[at].slice(0, 2); marks += right ? 'g' : near ? 'y' : 'r'; keep(n, { m: marks, at }); mark(); sound(right ? 'right' : 'wrong'); big.fade(board(m.after, there(m, right ? 'best' : near ? 'inaccuracy' : 'blunder')));
    if (right) { finish(); said(['First try!', 'Second try!', 'Third try!'][marks.length - 1], say(m)); return act(why(), btn('My result', end, 'go fill')); }
    said(near ? 'Right piece, wrong square' : 'Another piece', left() ? tries() : 'That was the last one'); shake(head.firstElementChild); await rest(1500); if (gap()) return; if (!left()) return show();
    const ink = { [m.from]: LAST, [m.to]: LAST }; await big.set(board(fen, { flip }), { ...gliding(m, ink, true), ms: 260 }); if (!gap()) go();
  }
  const why = () => btn('Explain', () => teach.walk(e, { big, flip, said, act, gone: gap, after: () => [btn('My result', end, 'go fill')] }));
  async function show() {
    act(); finish(); for (let i = at; i < line.length; i++) { const m = H.played(fen, line[i]), yours = i % 2 === 0, ink = { [m.from]: yours ? BEST : LAST, [m.to]: yours ? BEST : LAST }; fen = m.after; await big.set(yours ? board(fen, there(m)) : board(fen, { flip, marks: ink, label: say(m) }), gliding(m, ink)); if (gap()) return; said(say(m), yours ? 'This was the answer' : 'Their reply'); if (i + 1 < line.length) { await rest(900); if (gap()) return; } }
    act(why(), btn('My result', end, 'go fill'));
  }
  function finish() { D.practised(); if (!app.user?.() || app.guest?.()) store.set('guest', true); }
  // The result: your tries, a friend's beside them, and your days in a row.
  function end() {
    const won = marks.endsWith('g'), days = D.run(), better = friend && (won ? friend.endsWith('g') ? friend.length - marks.length : 1 : friend.endsWith('g') ? -1 : 0), word = friend ? better > 0 ? 'You win' : better < 0 ? 'Your friend wins' : 'A draw' : won ? ['First try!', 'Second try', 'Third try'][marks.length - 1] : 'Not this one';
    head.replaceChildren(); note.replaceChildren(); dots.classList.add('gone');
    const card = friend ? el('div', { className: 'duel versus' }, [['You', marks, better >= 0], ['Friend', friend, better <= 0]].map(([who, m, on]) => el('div', { className: on ? 'won-it' : '' }, tiles(m), el('small', { textContent: who })))) : tiles(marks), line1 = el('small', { role: 'status', textContent: today ? `Next puzzle in ${wait()}` : 'Today’s puzzle is waiting for you' });
    onward(hold, el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: word }), card, el('div', { className: 'chain' }, el('p', { className: 'fire' }, icon('fire'), days.n > 1 ? D.inARow(days) : days.n ? 'Day one. See you tomorrow' : 'A new one every day'), D.strip()), line1));
    act(btn(today ? 'See it again' : 'Today’s puzzle', today ? again : () => app.open('daily', null, true)), btn([icon('share'), 'Share'], async () => { const t = await pass(message(n, marks)); if (t && line1.isConnected) tell(line1, t); }, 'go fill'));
  }
  async function again() { dots.classList.remove('gone'); mark(); at = 0; fen = e.fen; onward(hold, big); big.set(board(start, { flip })); said('The answer', tell1()); act(); await rest(600); if (gap()) return; const ink = { [before.from]: LAST, [before.to]: LAST }; await big.set(board(fen, { flip, marks: ink }), gliding(before, ink)); await rest(500); if (!gap()) show(); }
};
