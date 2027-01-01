// The end of Morphy's Opera Game, Paris 1858. Tap or drag a white piece, or press the button to have it played.
const board = document.getElementById('board'), say = document.getElementById('say'), button = document.getElementById('play');
const from = document.getElementById('from'), to = document.getElementById('to');
const pieces = [...board.querySelectorAll('.pc')];
const LINE = [['b3', 'b8'], ['d7', 'b8'], ['d1', 'd8']]; // White, Black, White
const START = 'White to play. Can you force checkmate in two moves?';
const at = sq => pieces.find(p => p.dataset.sq === sq && !p.classList.contains('gone'));
const xy = sq => [(sq.charCodeAt(0) - 97) * 100, (8 - sq[1]) * 100];
const put = (p, [x, y]) => { p.style.transform = 'translate(' + x + 'px,' + y + 'px)'; };
const mark = (el, sq) => { el.classList.toggle('on', !!sq); if (sq) { const [x, y] = xy(sq); el.setAttribute('x', x); el.setAttribute('y', y); } };
let step = 0, picked = null, held = null, timer;

function move([a, b]) {
  const piece = at(a), taken = at(b);
  if (taken) taken.classList.add('gone');
  board.append(piece); // drawn on top as it slides
  piece.dataset.sq = b; put(piece, xy(b));
  mark(from, a); mark(to, b); picked = null; step++;
}
function playNext() {
  move(LINE[step]);
  if (step === 1) {
    say.textContent = 'White gives up the queen, with check…'; button.disabled = true;
    timer = setTimeout(() => { move(LINE[1]); button.disabled = false; say.textContent = 'Black has to take it, which opens the d-file. Now finish it.'; }, 1100);
  } else {
    say.textContent = 'Checkmate. Paul Morphy played this in Paris in 1858.'; button.textContent = 'Play again'; board.classList.remove('live');
  }
}
const first = pieces.map(p => p.dataset.sq);
function restart() {
  clearTimeout(timer); step = 0; picked = null;
  pieces.forEach((p, i) => { p.dataset.sq = first[i]; p.classList.remove('gone'); put(p, xy(first[i])); });
  mark(from); mark(to); say.textContent = START; button.textContent = 'Show me'; board.classList.add('live');
}
function attempt(a, b) {
  const [x, y] = LINE[step];
  if (a === x && b === y) return playNext();
  put(at(a), xy(a)); mark(from); mark(to); picked = null;
  say.textContent = step ? 'Not that one. The d-file is open now.' : 'Not that one. Look for a check Black can’t ignore.';
}
const point = e => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 800]; };
const square = ([x, y]) => x < 0 || y < 0 || x >= 800 || y >= 800 ? null : 'abcdefgh'[Math.floor(x / 100)] + (8 - Math.floor(y / 100));
const ready = () => step === 0 || step === 2;

board.addEventListener('pointerdown', e => {
  if (!ready() || e.button) return;
  const sq = square(point(e)), p = sq && at(sq);
  if (p?.classList.contains('w')) { picked = sq; mark(from, sq); mark(to); held = { p, sq, start: point(e) }; board.setPointerCapture(e.pointerId); e.preventDefault(); }
  else if (picked && sq) attempt(picked, sq);
});
board.addEventListener('pointermove', e => {
  if (!held) return;
  const [x, y] = point(e);
  if (!held.moved && Math.hypot(x - held.start[0], y - held.start[1]) < 20) return;
  if (!held.moved) { held.moved = true; held.p.classList.add('held'); board.append(held.p); }
  put(held.p, [x - 50, y - 50]);
});
function drop(e) {
  if (!held) return;
  const { p, sq, moved } = held; held = null;
  if (!moved) return;
  p.classList.remove('held');
  const end = e.type === 'pointerup' && square(point(e));
  if (end && end !== sq) attempt(sq, end); else put(p, xy(sq));
}
board.addEventListener('pointerup', drop);
board.addEventListener('pointercancel', drop);
button.addEventListener('click', () => step === 3 ? restart() : ready() && playNext());
button.hidden = false;
restart();
