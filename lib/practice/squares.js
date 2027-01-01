// Find the square: half a minute, one name after another. Learning the board is the first thing "Bishop to c3" asks of anyone.
import { el, btn, board, stage, icon, calm } from './draw.js';
import { sound } from '../sound.js';
import { swap, tell, shake, next as onward } from '../swap.js';
import * as store from '../../store.js';
import { row } from './endings.js';
const TIME = 30, AIM = [8, 16, 25], EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1', best = () => store.get('squares', 0), stars = n => AIM.filter(a => n >= a).length;
export const squaresRow = app => btn([el('span', { className: 'who' }, el('b', { textContent: 'Find the square' }), el('small', { textContent: best() ? `Your best: ${best()} in ${TIME} seconds` : `${TIME} seconds a go` })), row(stars(best())), icon('caret-right')], () => app.open('squares'), 'way wide', `Find the square. ${best() ? `Your best: ${best()}` : 'Learn the board'}`);
export const squares = app => () => {
  const top = app.top('Back', 'patterns', false), score = el('span', { className: 'of', role: 'status' }), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), hold = el('div', { className: 'hold' }), acts = el('div', { className: 'acts' }), time = el('i'), clock = el('div', { className: 'sand', 'aria-hidden': 'true' }, time);
  top.append(score); app.show('drill', 'paper seek', top, clock, head, note, hold, acts); const now = app.turn(), gone = () => app.turn() !== now;
  let flip = store.get('squares side') === 'b', want = null, n = 0, till = 0, timer = 0, slip = 0, big;
  const said = (t, text) => { swap(head, el('h1', { textContent: t })); swap(note, el('span', { textContent: text })); };
  const draw = () => { big = stage(flip); big.set(board(EMPTY, { flip, letters: false, label: 'Empty board' })); big.onpointerdown = hit; hold.replaceChildren(big); };
  const spot = (q, cls) => { const x = q.charCodeAt(0) - 97, y = 8 - q[1], s = el('i', { className: 'spot ' + cls, textContent: q }); s.style.left = (flip ? 7 - x : x) * 12.5 + '%'; s.style.top = (flip ? 7 - y : y) * 12.5 + '%'; big.append(s); setTimeout(() => s.remove(), cls === 'ok' ? 420 : 900); };
  const ask = () => { let q; do q = 'abcdefgh'[Math.random() * 8 | 0] + (1 + (Math.random() * 8 | 0)); while (q === want); want = q; const h = head.firstElementChild; h.textContent = q; if (!calm.matches) h.animate([{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' }); };
  function hit(e) {
    if (!want || gone() || Date.now() < slip) return; e.preventDefault(); const r = big.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); if (x < 0 || y < 0 || x > 7 || y > 7) return;
    const q = 'abcdefgh'[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y); if (q === want) { n++; score.textContent = n; spot(q, 'ok'); sound('tick'); return ask(); }
    spot(q, 'no'); sound('wrong'); spot(want, 'here'); shake(head.firstElementChild); slip = Date.now() + 700; setTimeout(() => { if (!gone() && want) ask(); }, 700); // a slip costs you a moment, and shows where it was
  }
  function go() {
    n = 0; score.textContent = '0'; draw(); acts.classList.add('off'); [...acts.children].forEach(b => { b.disabled = true; }); swap(head, el('h1', { textContent: '' })); tell(note.firstElementChild || note, 'Tap this square'); hold.parentElement.classList.add('on'); ask();
    till = Date.now() + TIME * 1000; time.getAnimations().forEach(a => a.cancel()); time.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: TIME * 1000, fill: 'forwards' });
    clearInterval(timer); timer = setInterval(() => { if (gone()) return clearInterval(timer); if (Date.now() >= till) { clearInterval(timer); over(); } }, 100);
  }
  function over() {
    want = null; const was = best(), up = n > was; if (up) store.set('squares', n); hold.parentElement.classList.remove('on'); acts.classList.remove('off'); score.textContent = ''; head.replaceChildren(); note.replaceChildren(); const more = AIM.find(a => a > Math.max(n, was));
    onward(hold, el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: `${n} square${n === 1 ? '' : 's'}` }), el('p', { textContent: up && was ? 'Your best yet' : up || !was ? `in ${TIME} seconds` : `Your best is ${was}` }), row(stars(n)), more ? el('small', { textContent: `${more} for ${AIM.indexOf(more) ? "the next" : "a"} star` }) : null)); ready('Again');
  }
  const ready = text => swap(acts, btn(flip ? 'As White' : 'As Black', () => { flip = !flip; store.set('squares side', flip ? 'b' : 'w'); begin(); }), btn([text, icon('play')], go, 'go fill'));
  const begin = () => { head.replaceChildren(); note.replaceChildren(); said('Find the square', flip ? 'You sit behind Black. h is on the left, 8 is near you' : 'Letters go across from a, numbers go up from 1'); draw(); big.set(board(EMPTY, { flip, label: 'Empty board' })); ready('Start'); };
  begin();
};
