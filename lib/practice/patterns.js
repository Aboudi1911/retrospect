// Tactics: the patterns that win games, one at a time. First you play it once on a small board, then on puzzles (Lichess's, CC0) at your level.
import { Chess } from '../chess.js';
import { say } from '../words.js';
import { swap, tell } from '../swap.js';
import * as store from '../../store.js';
import * as H from './habits.js';
import { sound } from '../sound.js';
import { squares, squaresRow } from './squares.js';
import { el, btn, board, gliding, stage, icon, calm, place } from './draw.js';
import { endings, row, done } from './endings.js';
import { famous } from './famous.js';
const LAST = 'var(--last)', BEST = 'var(--better-move)', HIT = 'var(--reply)';
// `line`: your move, their answer, your move. `hits`: the arrows once you have found it. All of them were checked with the engine (evalf.cjs).
export const PATTERNS = [
  { id: 'free', name: 'Free piece', idea: 'One of these has no guard. Take it', fen: 'r5k1/5ppp/2p5/3n3b/8/8/5PPP/3QR1K1 w - - 0 1', line: ['d1h5'], hits: [], why: 'Nothing guarded the bishop. The knight had a pawn behind it', end: '' },
  { id: 'fork', name: 'Fork', idea: 'One piece attacks two. Find the square', fen: 'r3k3/8/8/3N4/8/8/5PPP/6K1 w - - 0 1', line: ['d5c7', 'e8d8', 'c7a8'], hits: ['e8', 'a8'], why: 'King and rook at once. The king has to move', end: 'And the rook is yours' },
  { id: 'pin', name: 'Pin', idea: 'Attack the queen so that it can’t step aside', fen: '4k3/3q4/8/8/P7/8/5PP1/5BK1 w - - 0 1', line: ['f1b5', 'd7b5', 'a4b5'], hits: ['e8'], why: 'The king stands behind the queen, so it is stuck', end: 'A queen for a bishop' },
  { id: 'skewer', name: 'Skewer', idea: 'Attack the king, with the queen behind it', fen: '4q3/8/8/4k3/8/8/5PPP/R5K1 w - - 0 1', line: ['a1e1', 'e5d6', 'e1e8'], hits: ['e8'], why: 'The king must step away, and the queen is next in line', end: 'A pin the other way round' },
  { id: 'behind', name: 'Discovered attack', idea: 'Your bishop hides your rook. Move it with check', fen: '3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', line: ['d3h7', 'g8h7', 'd1d8'], hits: ['g8'], more: [['d1', 'd8']], why: 'They must answer the check, and your rook sees the queen', end: 'The piece behind did the work' },
  { id: 'trap', name: 'Trapped piece', idea: 'The bishop went too far. Shut the door', fen: '6k1/5pp1/p6p/8/8/8/bPP2PPP/2KR4 w - - 0 1', line: ['b2b3', 'a6a5', 'c1b2'], hits: [], more: [['c1', 'b2']], why: 'No way back. Your king comes to collect it', end: 'It has nowhere to go' },
  { id: 'guard', name: 'Take the guard', idea: 'The knight guards the bishop. What if it is gone?', fen: '6k1/pp3ppp/2n5/1B6/3b4/8/PP3PPP/3R2K1 w - - 0 1', line: ['b5c6', 'b7c6', 'd1d4'], hits: [], more: [['d1', 'd4']], why: 'Now nobody guards the bishop', end: 'A whole piece up' },
  { id: 'lure', name: 'Lure it away', idea: 'Their rook guards the back row. Give it something to eat', fen: 'r5k1/p4ppp/8/8/8/8/5PPP/R2R2K1 w - - 0 1', line: ['a1a7', 'a8a7', 'd1d8'], hits: ['a8'], why: 'If it takes, the back row is empty', end: 'Checkmate. One rook for the game' },
  { id: 'mate1', name: 'Checkmate in one', idea: 'Your pawn helps. End it', fen: '6k1/5p1p/5Q1P/8/8/8/5PP1/6K1 w - - 0 1', line: ['f6g7'], hits: ['g8'], why: 'The pawn guards your queen, so the king can’t take it', end: '' },
  { id: 'back', name: 'Back row', idea: 'The king is shut in by its own pawns', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', line: ['d1d8'], hits: ['g8'], why: 'Check along the row, and no way up', end: '' },
  { id: 'smother', name: 'Smothered', idea: 'The king has no room at all. Your knight can jump', fen: '6rk/6pp/8/4N3/8/8/5PPP/6K1 w - - 0 1', line: ['e5f7'], hits: ['h8'], why: 'Its own pieces fill every square around it', end: '' },
  { id: 'mate2', name: 'Checkmate in two', idea: 'Start with a check they can only block', fen: '6k1/8/2R3K1/6p1/6P1/4q3/6P1/8 w - - 0 1', line: ['c6c8', 'e3e8', 'c8e8'], hits: ['g8'], why: 'Only the queen can step in between', end: 'Checkmate. Think check first' },
];
const AIM = [5, 12, 25], solved = id => store.get('patterns', {})[id] || 0, stars = n => AIM.filter(a => n >= a).length;
export const learned = id => store.set('patterns', { ...store.get('patterns', {}), [id]: solved(id) + 1 });
export const found = () => PATTERNS.filter(p => solved(p.id) >= AIM[0]).length;
export const named = id => PATTERNS.find(p => p.id === id);
// How far you are with one, for the end of a set.
export const standing = id => { const n = solved(id), next = AIM.find(a => a > n); return el('div', { className: 'aim stand' }, el('small', { textContent: named(id).name }), el('b', { textContent: next ? `${next - n} more for the next star` : 'All three stars' }), row(stars(n))); };
export function patterns(app) {
  const ends = endings(app);
  // One screen with three sides: tactics, endgames and famous games.
  const tabs = on => el('div', { className: 'sites two-sides three', role: 'radiogroup', 'aria-label': 'What to learn' }, [['patterns', 'Tactics'], ['endings', 'Endgames'], ['famous', 'Classics']].map(([to, name]) => { const b = btn(name, () => on === to || app.open(to, null, true)); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on === to); return b; }));
  const list = () => { const need = app.user?.() && H.LESSON[H.habits(H.records(app.user())).find(s => H.LESSON[s.kind] && stars(solved(H.LESSON[s.kind])) < 3)?.kind]; store.set('learn', 'patterns'); app.show('patterns', 'paper', app.top('Back', 'practice'), tabs('patterns'), el('div', { className: 'list tiles' }, ...[squaresRow(app), PATTERNS.map(p => { const n = solved(p.id), m = p.line[0]; return btn([board(p.fen, { letters: false, arrows: [[m.slice(0, 2), m.slice(2, 4), BEST]], label: '' }), el('b', { textContent: p.name }), row(stars(n)), p.id === need && el('span', { className: 'yours', textContent: 'For you' })].filter(Boolean), () => app.open('pattern', p.id), 'tile', `${p.name}, ${stars(n)} of 3 stars${p.id === need ? '. For you' : ''}`); })][app.rating?.() ? 'reverse' : 'slice']())); place('patterns', app.lastView().querySelector('.list')); };
  async function learn(id) {
    const p = named(id) || PATTERNS[0], count = el('span', { className: 'of' }, row(stars(solved(p.id)))), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }), bar = app.top('Back', 'patterns', false); bar.append(count); app.show('drill', 'paper lesson', bar, head, note, hold, acts);
    const now = app.turn(), gone = () => app.turn() !== now, big = stage(false), wait = ms => new Promise(r => setTimeout(r, calm.matches ? ms / 2 : ms)), said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }; hold.append(big);
    const on = (text = 'Skip to puzzles', cls = '') => btn([text, cls && icon('play')].filter(Boolean), () => app.open('drill', 'pattern:' + p.id, true), cls || 'fill'), me = el('span', { className: 'pill' }, icon('star'), 'Found it');
    const go = (fen, u) => H.played(fen, u), ink = (m, c) => ({ [m.from]: c, [m.to]: c }); let busy = false;
    async function rest(first, glide, mine) {
      busy = true; const to = first.to, arrows = [...p.hits.map(q => [to, q, HIT]), ...(p.more || []).map(([a, b]) => [a, b, HIT])], pic = { marks: ink(first, BEST), badge: [to, 'best'], label: say(first) };
      await big.set(board(first.after, pic), glide); if (gone()) return; big.fade(board(first.after, { ...pic, arrows })); said(say(first), p.why, mine ? me : null); if (mine) sound('right'); swap(acts, on('Five puzzles', 'go fill')); let fen = first.after;
      for (let i = 1; i < p.line.length; i++) { await wait(i === 1 ? 2600 : 1100); if (gone()) return; const m = go(fen, p.line[i]), marks = ink(m, i % 2 ? LAST : BEST); fen = m.after; await big.set(board(fen, { marks, label: say(m), badge: i % 2 ? undefined : [m.to, 'best'] }), gliding(m, marks)); if (gone()) return; said(say(m), i === p.line.length - 1 ? p.end : 'Their answer'); }
      swap(acts, btn([icon('arrow-clockwise'), 'Again'], start), on('Five puzzles', 'go fill')); busy = false;
    }
    async function moved(m, glide) {
      if (busy) return; if (m.from + m.to === p.line[0]) return rest(m, glide, true);
      busy = true; await big.set(board(m.after, { marks: ink(m, 'var(--inaccuracy)'), badge: [m.to, 'inaccuracy'], label: say(m) }), glide); if (gone()) return; said('Not that one', p.idea); sound('wrong'); await wait(900); if (gone()) return; const marks = ink(m, LAST); await big.set(board(p.fen), { ...gliding(m, marks, true), ms: 260 }); if (gone()) return; busy = false; ask();
    }
    const ask = () => { big.play(p.fen, 'w', moved); swap(acts, btn('Show me', () => { if (busy) return; const m = go(p.fen, p.line[0]); rest(m, gliding(m, ink(m, BEST))); }), on()); }, start = () => { busy = false; said(p.name, p.idea); big.set(board(p.fen)); ask(); };
    start();
  }
  const { endings: old, ...play } = ends;
  return { squares: squares(app), ...famous(app, tabs), patterns: list, pattern: learn, endings: () => { store.set('learn', 'endings'); old(tabs('endings')); }, ...play };
}
export const progress = () => { const a = found(), b = done(); return a || b ? [a && `${a} tactic${a > 1 ? 's' : ''}`, b && `${b} endgame${b > 1 ? 's' : ''}`].filter(Boolean).join(', ') : 'Short lessons'; };
