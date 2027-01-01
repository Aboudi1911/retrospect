// Guess the rating: three real games play themselves, and you say how strong the players were. Every round has a number, so a friend gets the same three.
// guess.json holds the games (Lichess's, CC0, without names; made by phone/guess.mjs). The engine has no part in it.
import { Chess } from '../chess.js';
import { say } from '../words.js';
import { sound } from '../sound.js';
import { swap, tell, next as onward } from '../swap.js';
import * as store from '../../store.js';
import * as D from './days.js';
import { pass, squares, tiles } from './daily.js';
import { el, btn, board, gliding, stage, icon, calm } from './draw.js';
const LAST = 'var(--last)', GAMES = 3, LOW = 600, HIGH = 2800, NAMES = { g: 'spot on', y: 'close', r: 'far off' }, END = { m: 'by checkmate', r: 'by resignation', t: 'on time' };
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', square = c => { const n = A.indexOf(c); return 'abcdefgh'[n % 8] + ((n >> 3) + 1); };
const kind = r => r < 1100 ? 'Beginner' : r < 1500 ? 'Casual player' : r < 1900 ? 'Club player' : r < 2300 ? 'Strong player' : 'Expert', mark = off => off <= 100 ? 'g' : off <= 300 ? 'y' : 'r';
let pack = null; const all = () => pack ??= fetch(new URL('guess.json', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { pack = null; throw e; });
const mine = () => store.get('levels', {}), home = () => /^http/.test(location.protocol) ? location.origin + location.pathname : 'https://aboudirazzo.uk/retrospect/';
export const best = () => { const v = Object.values(mine()); return v.length ? Math.min(...v.map(r => r.off)) : null; };
export const received = text => { const m = /^(\d{1,3})([gyr]{3})(\d{1,4})$/.exec(text || ''); return m ? { n: +m[1], m: m[2], off: +m[3] } : null; };
function read(moves) { const c = new Chess(), out = []; for (let i = 0; i < moves.length;) { const from = square(moves[i]), to = square(moves[i + 1]); i += 2; let promotion = 'q'; if (moves[i] === '.') { promotion = moves[i + 1]; i += 2; } out.push(c.move({ from, to, promotion })); } return out; }

export const level = app => async arg => {
  const count = el('span', { className: 'of' }), dots = el('div', { className: 'dots', 'aria-hidden': 'true' }, Array.from({ length: GAMES }, () => el('i'))), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), hold = el('div', { className: 'hold' }), dial = el('div', { className: 'gauge' }), acts = el('div', { className: 'acts' }), bar = app.top(...(arg && !/^\d+$/.test(arg) ? ['Retrospect', 'home'] : ['Back', 'practice']), false);
  bar.append(count); app.show('drill', 'paper level', bar, dots, head, note, hold, dial, acts); const turn = app.turn(), gone = () => app.turn() !== turn;
  const said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, rest = ms => new Promise(r => setTimeout(r, ms));
  let list; try { list = await all(); } catch { if (!gone()) { hold.replaceChildren(el('p', { className: 'quiet none', textContent: 'Connect once, and it works without one after that.' })); swap(acts, btn('Try again', () => app.open('level', arg, true), 'go fill')); } return; } if (gone()) return;
  const rounds = Math.floor(list.length / GAMES), sent = received(arg), had = mine(), fresh = Array.from({ length: rounds }, (_, i) => i + 1).find(r => !had[r]), n = sent && sent.n > 0 && sent.n <= rounds ? sent.n : +arg > 0 && +arg <= rounds ? +arg : fresh || 1 + Math.floor(Math.random() * rounds), friend = sent?.n === n ? sent : null, set = list.slice((n - 1) * GAMES, n * GAMES), off = [];
  let i = 0; if (friend && had[n]) { off.push(...had[n].all); return end(); } play();
  function play() {
    const [moves, rating, clock, result] = set[i], all = read(moves), big = stage(false), mineNow = i; onward(hold, big); big.set(board(new Chess().fen())); tell(count, `${i + 1} of ${GAMES}`); dots.children[i].className = 'now';
    let at = 0, on = true, value = 1500, known = false; const here = () => !gone() && big.isConnected && i === mineNow && !known;
    const number = el('b', { className: 'serif', textContent: '1500' }), name = el('small', { textContent: kind(1500) }), line = el('div', { className: 'scale' }), slide = el('input', { type: 'range', min: LOW, max: HIGH, step: 50, value: 1500, oninput: () => { value = +slide.value; number.textContent = value; name.textContent = kind(value); slide.setAttribute('aria-valuetext', `${value}, ${kind(value)}`); put(); } }), put = () => line.style.setProperty('--at', (value - LOW) / (HIGH - LOW)); slide.setAttribute('aria-label', 'Your guess'); line.append(el('u', {}, el('i')), slide); put(); dial.replaceChildren(el('div', { className: 'reading' }, number, name), line);
    const [mins, more] = clock.split('+'), pace = `${mins} min${+more ? ` + ${more}` : ''} each`, pause = btn(icon('minus'), () => { if (at >= all.length) at = 0; on = !on; face(); if (on) run(); }, 'square'), face = () => { pause.replaceChildren(on ? el('span', { className: 'two-bars' }) : icon(at >= all.length ? 'arrow-clockwise' : 'play')); pause.setAttribute('aria-label', on ? 'Pause' : at >= all.length ? 'Play it again' : 'Go on'); };
    face(); said('How strong are they?', friend && !i ? `Your friend was about ${friend.off} off` : `Both about the same. ${pace}`); swap(acts, pause, btn('Guess', guess, 'go fill')); big.onclick = () => pause.click(); let going = 0; run();
    async function run() {
      const me = ++going, stop = () => me !== going || !on || !here(); await rest(at ? 120 : 700);
      while (at < all.length) { if (stop()) return; if (document.hidden) { await rest(400); continue; } const m = all[at++], ink = { [m.from]: LAST, [m.to]: LAST }, quick = at < 11; await big.set(board(m.after, { marks: ink, label: say(m) }), { ...gliding(m, ink), ms: quick ? 150 : 230 }); await rest(calm.matches ? 420 : quick ? 90 : 300); }
      if (me === going && here()) { on = false; face(); tell(note.firstChild, `${result[0] === 'w' ? 'White' : 'Black'} won ${END[result[1]]}. ${pace}`); }
    }
    function guess() {
      known = true; on = false; const d = Math.abs(value - rating), k = mark(d); off.push(d); dots.children[i].className = { g: 'ok', y: 'half', r: 'no' }[k]; sound(k === 'r' ? 'wrong' : 'right'); slide.disabled = true; line.append(el('em', { className: k, style: `--at:${(rating - LOW) / (HIGH - LOW)}` })); line.style.setProperty('--real', (rating - LOW) / (HIGH - LOW)); line.classList.add('shown');
      swap(head, el('h1', { textContent: k === 'g' ? 'Spot on!' : k === 'y' ? 'Close!' : value > rating ? 'Not that strong' : 'Stronger than that' })); swap(note, el('span', { textContent: d ? `You said ${value}, ${d} ${value > rating ? 'too high' : 'too low'}` : 'Exactly right' })); tell(name, `${kind(rating)}, on Lichess`);
      if (calm.matches) number.textContent = rating; else { const from = value, t0 = performance.now(), tick = t => { const p = Math.min(1, (t - t0) / 700), e = 1 - (1 - p) ** 4; number.textContent = Math.round(from + (rating - from) * e); if (p < 1 && number.isConnected) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
      swap(acts, btn(i + 1 < GAMES ? 'Next game' : 'My result', () => { if (++i < GAMES) play(); else end(); }, 'go fill'));
    }
  }
  function end() {
    const avg = Math.round(off.reduce((a, b) => a + b, 0) / off.length), m = off.map(mark).join(''), was = best(), again = !!had[n]; if (!again) { store.set('levels', { ...had, [n]: { off: avg, all: off } }); D.practised(); if (app.guest?.()) store.set('guest', true); }
    head.replaceChildren(); note.replaceChildren(); dial.replaceChildren(); dots.classList.add('gone'); tell(count, `Round ${n}`);
    const better = friend && friend.off - avg, pair = friend ? el('div', { className: 'duel versus' }, [['You', m, avg, better >= 0], ['Friend', friend.m, friend.off, better <= 0]].map(([who, m, a, on]) => el('div', { className: on ? 'won-it' : '' }, tiles(m, GAMES, NAMES), el('small', { textContent: `${who}: ${a} off` })))) : tiles(m, GAMES, NAMES), last = el('small', { role: 'status', textContent: was === null ? 'Under 150 is very good' : !again && avg < was ? `Your best yet. It was ${was}` : `Your best is ${was} off` });
    onward(hold, el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: friend ? better > 0 ? 'You win' : better < 0 ? 'Your friend wins' : 'A draw' : avg <= 100 ? 'A sharp eye' : avg <= 200 ? 'Good eye' : avg <= 350 ? 'Not bad' : 'Hard to tell!' }), pair, friend ? null : el('p', { textContent: `About ${avg} off on average` }), last));
    swap(acts, btn('Three more', () => app.open('level', null, true)), btn([icon('share'), 'Share'], async () => { const t = await pass(`Retrospect · Guess the rating ${squares(m)}\nAbout ${avg} off on average. Can you do better?\n${home()}#level=${n}${m}${avg}`); if (t && last.isConnected) tell(last, t); }, 'go fill'));
  }
};
