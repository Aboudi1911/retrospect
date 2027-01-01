// The map: every opening you played, as one board you can walk through. At each step, the moves that were played and how those games went.
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { book, inBook, known } from '../openings.js';
import { say } from '../words.js';
import { swap, tell } from '../swap.js';
import * as H from './habits.js';
import { el, btn, board, gliding, stage, icon, sign } from './draw.js';
const DEEP = 24, START = new Chess().fen(), LAST = 'var(--last)', YOURS = 'var(--better-move)', THEIRS = 'var(--reply)', place = fen => fen.split(' ').slice(0, 3).join(' ');
// Only the first moves of a game, which is much quicker than reading all of it.
function first(pgn) {
  if (/^\[FEN /m.test(pgn)) { const g = C.loadGame(pgn); return g; } const c = new Chess(), moves = [], fens = [c.fen()], text = pgn.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' ');
  for (const [w] of text.matchAll(/(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?/g)) { if (moves.length >= DEEP + 1) break; const m = c.move(w); moves.push({ uci: m.from + m.to + (m.promotion || '') }); fens.push(m.after); } return { moves, fens };
}
// Where each position led: the next moves, with the games. The same position reached another way counts as one.
async function grow(games) {
  const at = new Map(); let t = performance.now(); for (const g of games) try { if (performance.now() - t > 10) { await new Promise(r => setTimeout(r)); t = performance.now(); } const game = first(g.pgn), end = g.result === '1/2-1/2' ? 'drew' : (g.result === '1-0') === (g.me === 'w') ? 'won' : 'lost', seen = new Set();
    for (let i = 0; i <= Math.min(DEEP, game.moves.length); i++) { const k = place(game.fens[i]); if (seen.has(k)) continue; seen.add(k); const n = at.get(k) || at.set(k, { won: 0, drew: 0, lost: 0, games: [], next: new Map() }).get(k); n[end]++; n.games.push([g, i]); const m = game.moves[i]; if (m && i < DEEP) { const t = n.next.get(m.uci) || n.next.set(m.uci, { uci: m.uci, won: 0, drew: 0, lost: 0, n: 0 }).get(m.uci); t[end]++; t.n++; } } } catch {}
  return at;
}
export function mapping(app, theirs) { // `theirs`: someone else's games, for a look at the next opponent
  const grown = {}; let last = null;
  return async function map(arg = 'w') {
    const was = app.turn(); if (!known()) await book().catch(() => {});
    const of = /^[wb]@([\w-]+)\/(.*)$/.exec(arg), rival = of?.[1], me = arg[0], name = of ? of[2] : arg.slice(1), flip = (me === 'b') !== !!rival, games = rival ? await theirs(rival).catch(() => []) : app.everyGame(), all = games.filter(g => g.me === me && (!name || H.family(C.openingName(C.readTags(g.pgn))) === name)), key = `${arg}:${all.length}`, big = stage(flip);
    const tab = (c, text) => { const b = btn(text, () => c === me || app.open('map', rival ? `${c}@${rival}/` : c, true)); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', c === me); return b; };
    const count = el('span', { className: 'of' }), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), rows = el('div', { className: 'branches' }), hold = el('div', { className: 'hold' }, big), bar = app.top(rival || name ? 'Back' : 'Openings', rival ? 'scout' : name ? 'opening' : 'openings', false); bar.append(count);
    const back = btn([icon('caret-left'), 'Back a move'], () => step(-1), 'fill'), first = btn([icon('arrow-clockwise'), 'Start'], () => { line = [{ fen: START }]; draw(); }), acts = el('div', { className: 'acts' }, first, back);
    if (app.turn() !== was) return; const turn = was + 1; app.show('drill', 'paper map', bar, name ? null : el('div', { className: 'sites two-sides', role: 'radiogroup', 'aria-label': 'Which colour' }, tab('w', rival ? 'They have White' : 'With White'), tab('b', rival ? 'They have Black' : 'With Black')), head, note, hold, rows, acts);
    const at = await (grown[key] ??= grow(all)); if (app.turn() !== turn) return;
    // Which of these moves of yours a review called a mistake, and what was better there.
    const slips = new Map(rival ? [] : H.records(app.user()).flatMap(r => r.errs.filter(e => e.p <= DEEP && e.best).map(e => [place(e.fen) + e.uci, e]))), slipAt = (fen, uci) => slips.get(place(fen) + uci), better = e => say(H.played(e.fen, e.best));
    let line = last?.arg === arg ? last.line : [{ fen: START }]; const now = app.turn(), gone = () => app.turn() !== now;
    if (name && line.length < 2) for (let n; (n = at.get(place(line.at(-1).fen))) && n.next.size === 1 && line.length < 12;) { const m = H.played(line.at(-1).fen, [...n.next.keys()][0]); line.push({ fen: m.after, m }); } // to where your games part
    const ink = m => m ? { [m.from]: LAST, [m.to]: LAST } : {}, mine = () => line.at(-1).fen.split(' ')[1] === me;
    function step(d) { if (d < 0 && line.length > 1) { const m = line.pop().m, was = line.at(-1).m; draw(gliding(m, ink(was), true)); } }
    async function go(uci, glide) { const m = H.played(line.at(-1).fen, uci); line.push({ fen: m.after, m }); draw(glide || gliding(m, ink(m))); }
    async function draw(glide) {
      last = { arg, line }; const here = line.at(-1), n = at.get(place(here.fen)), next = n ? [...n.next.values()].sort((a, b) => b.n - a.n) : [], m = here.m, slip = m && slipAt(line.at(-2).fen, m.from + m.to + (m.promotion || '')), total = n?.games.length || 0, your = mine();
      tell(count, total ? `${total} game${total > 1 ? 's' : ''}` : ''); back.disabled = first.disabled = line.length < 2;
      swap(head, el('h1', { textContent: m ? `${Math.ceil((line.length - 1) / 2)}. ${say(m)}` : name || (rival ? 'Their first moves' : 'Your first moves') }), slip ? el('span', { className: 'pill' }, sign(H.NAMES[slip.worth]), H.NAMES[slip.worth].replace(/^./, c => c.toUpperCase())) : null); swap(note, el('span', { textContent: slip ? `Better: ${better(slip)}` : !total ? rival ? 'New ground for them' : 'New ground. None of your games came here' : !next.length ? 'The end of the road here' : total === 1 ? 'One game went this way' : rival ? your ? `What ${rival} plays` : 'What others tried' : your ? 'What you played next' : 'What they played next' }));
      const most = next[0]?.n || 1, wrong = your ? next.map(t => slipAt(here.fen, t.uci)).filter(Boolean) : [], top = wrong[0]?.best, flag = uci => { const e = your && slipAt(here.fen, uci); return e ? sign(H.NAMES[e.worth]) : uci === top ? sign('best') : null; }; // (the engine's choice, next to a move that was a mistake)
      if (top && !next.some(t => t.uci === top)) next.splice(next.findIndex(t => slipAt(here.fen, t.uci)), 0, { uci: top, won: 0, drew: 0, lost: 0, n: 0 });
      const cells = next.slice(0, 12).map(t => { const x = H.played(here.fen, t.uci), b = btn([el('b', {}, flag(t.uci), say(x)), el('div', { className: 'share', role: 'img', 'aria-label': `${t.won} won, ${t.drew} drawn, ${t.lost} lost` }, [[t.won, 'won'], [t.drew, 'rest'], [t.lost, 'lost']].filter(p => p[0]).map(([v, cls]) => el('i', { className: cls, style: `flex:${v}` }))), el('small', { textContent: t.n || 'new' })], () => go(t.uci), 'branch'); b.title = inBook(x.after) ? 'A known move' : ''; return b; });
      swap(rows, ...(!rival && (total === 1 || !next.length && total) ? [...(wrong.length ? cells : []), ...n.games.slice(0, 6).map(([g, p]) => { const c = app.gameCard(g); c.onclick = () => app.look(g, Math.max(1, p)); return c; })] : cells)); rows.scrollTop = 0;
      const ways = next.slice(0, 3).filter(t => t.n && t.n > most / 4).reverse().map(t => [t.uci.slice(0, 2), t.uci.slice(2, 4), your ? YOURS : THEIRS]);
      if (glide) { await big.set(board(here.fen, { flip, marks: ink(m) }), glide); if (gone() || line.at(-1) !== here) return; } big.play(here.fen, here.fen.split(' ')[1], (x, g) => go(x.from + x.to + (x.promotion || ''), g), m, ways);
    }
    draw();
  }
}
