// Two ways to play through moves you know: warming up an opening, and playing one of your games again for a better score.
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { inBook, book, known as loaded } from '../openings.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { swap, tell, next as onward } from '../swap.js';
import * as store from '../../store.js';
import { el, btn, board, gliding, stage, icon, calm } from './draw.js';
import * as H from './habits.js';
import { row } from './endings.js';
import { fame } from './famous.js';
const BEST = 'var(--better-move)', LAST = 'var(--last)', uciOf = m => m.from + m.to + (m.promotion || ''), place = fen => fen.split(' ').slice(0, 3).join(' '), rest = ms => new Promise(r => setTimeout(r, calm.matches ? ms / 2 : ms)), LONG = 8, MOST = 10;
export function again(app, teach) {
  // The screen both use: dots, a title, a line of text, the board and the buttons.
  function table(back, n) {
    const count = el('span', { className: 'of' }), dots = el('div', { className: 'dots', 'aria-hidden': 'true' }, Array.from({ length: n }, () => el('i'))), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), hold = el('div', { className: 'hold' }), acts = el('div', { className: 'acts' }), bar = app.top(...back, false); bar.append(count);
    app.show('drill', 'paper', bar, dots, head, note, hold, acts); const now = app.turn();
    return { dots, hold, count: t => tell(count, t), gone: () => app.turn() !== now, said: (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, note: t => tell(note.firstChild, t), act: (...b) => b.some(Boolean) ? swap(acts, ...b) : [...acts.children].forEach(b => { b.disabled = true; }), clear: () => { tell(count, ''); head.replaceChildren(); note.replaceChildren(); } };
  }
  const judged = async (fen, me) => { const c = new Chess(fen); if (c.isCheckmate()) return c.turn() === me ? 0 : 1; if (c.isGameOver()) return .5; const s = (await (await app.getEngine()).search(fen, 14, 1, 1200))[0], w = C.whiteChance(s); return me === 'w' ? w : 1 - w; };
  const chance = (s, me) => me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s), ending = (big, small, ...more) => el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: big }), el('p', { textContent: small }), ...more);

  // ---------- Warm up: your opening from the first move, against the replies you really meet ----------
  // `arg` is a colour and the name of an opening, or a colour alone for all of them.
  function warm(arg) {
    if (!loaded()) return void book().then(() => warm(arg), () => {});
    const me = arg[0], name = arg.slice(1), flip = me === 'b', games = app.everyGame().filter(g => g.me === me && (!name || H.family(C.openingName(C.readTags(g.pgn))) === name)); if (!games.length) return app.open('openings', null, true);
    const met = new Map(); for (const g of games) try { const game = C.loadGame(g.pgn); game.moves.slice(0, LONG * 2 + 2).forEach((m, i) => { const k = place(game.fens[i]); met.has(k) || met.set(k, []); met.get(k).push(m.uci); }); } catch {}
    const t = table([name || 'Openings', name ? 'opening' : 'openings'], LONG), big = stage(flip); onward(t.hold, big); let fen = new Chess().fen(), n = 0, good = 0;
    const known = f => { const c = new Chess(f); return c.moves({ verbose: true }).filter(m => inBook(m.after)); }, good5 = async f => (await (await app.getEngine()).search(f, 12, 5, 900)).map(s => s.pv[0]);
    // They answer as your opponents did, then as the books do, then with one of the engine's better moves.
    const theirs = async () => { const seen = met.get(place(fen)); if (seen) return seen[Math.floor(Math.random() * seen.length)]; const book = known(fen).map(uciOf), some = await good5(fen), both = some.filter(u => book.includes(u)); return both.length ? both[Math.floor(Math.random() * both.length)] : some[Math.floor(Math.random() * Math.min(2, some.length))]; };
    // What to answer with: a move from the books, one you have played before any other, or what the engine likes.
    const answer = async f => { const book = known(f).map(uciOf), used = met.get(place(f)) || [], both = used.filter(u => book.includes(u)); if (both.length) return both.sort((a, b) => used.filter(u => u === b).length - used.filter(u => u === a).length)[0]; const some = await good5(f); return some.find(u => book.includes(u)) || some[0]; };
    const fail = (e, retry) => { if (!t.gone()) { t.said('That did not work', e.message); t.act(btn('Try again', retry, 'go fill')); } };
    async function reply() {
      if (n >= LONG || new Chess(fen).isGameOver()) return end(); let u; try { u = await theirs(); } catch (e) { return fail(e, reply); } if (t.gone()) return; if (!u) return end(); const m = H.played(fen, u), marks = { [m.from]: LAST, [m.to]: LAST }; await rest(350); if (t.gone()) return; fen = m.after; await big.set(board(fen, { flip, marks, label: say(m) }), gliding(m, marks)); if (!t.gone()) yours(m);
    }
    function yours(after) {
      if (n >= LONG || new Chess(fen).isGameOver()) return end(); t.count(`${n + 1} of ${LONG}`); if (!t.dots.children[n].className) t.dots.children[n].className = 'now';
      big.play(fen, me, tried, after); t.said('Your move', after ? `They play ${say(after).replace(/^./, c => c.toLowerCase())}` : name ? `The ${name.replace(/^The /, '')}` : 'Play it as you always do');
      t.act(btn('Hint', async e => { e.currentTarget.disabled = true; mark('half'); const f = fen; try { const u = await answer(f); if (t.gone() || f !== fen || !u) return; big.hint(u.slice(0, 2)); t.note('Look at this piece'); } catch {} }), btn('Show me', show, 'fill'));
    }
    const mark = how => { const d = t.dots.children[n]; if (!/^(ok|no|half)$/.test(d.className)) { d.className = how; if (how === 'ok') good++; } };
    async function tried(m, glide) {
      const before = fen, slid = big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide); t.act(); let ok = inBook(m.after);
      if (!ok) { t.said(say(m), 'Checking…'); try { const s = (await (await app.getEngine()).search(before, 13, 1, 900))[0]; ok = chance(s, me) - await judged(m.after, me) < .04; } catch (e) { return fail(e, () => { big.fade(board(before, { flip })); yours(); }); } }
      await slid; if (t.gone()) return; mark(ok ? 'ok' : 'no'); const k = ok ? inBook(m.after) ? 'book' : 'good' : 'inaccuracy'; big.fade(board(m.after, { flip, marks: { [m.from]: KINDS[k].color, [m.to]: KINDS[k].color }, badge: [m.to, k], label: say(m) }));
      if (ok) { t.said(say(m), inBook(m.after) ? 'Known move' : 'That works'); fen = m.after; n++; await rest(500); if (!t.gone()) reply(); return; }
      t.said(say(m), 'There is a better one here'); t.act(btn('Show me', show), btn('Try again', () => { big.fade(board(before, { flip })); yours(); }, 'go fill'));
    }
    async function show() {
      mark('no'); t.act(); const f = fen; let u; try { u = await answer(f); } catch (e) { return fail(e, () => { big.fade(board(f, { flip })); yours(); }); } if (t.gone()) return; if (!u) return end(); const m = H.played(f, u), marks = { [m.from]: BEST, [m.to]: BEST };
      await big.set(board(m.after, { flip, marks, badge: [m.to, 'best'], label: say(m) }), gliding(m, marks)); if (t.gone()) return; t.said(say(m), known(f).some(x => uciOf(x) === u) ? 'The known move' : 'The best move'); fen = m.after; n++; t.act(btn(n < LONG ? 'Go on' : 'Finish', reply, 'go fill'));
    }
    function end() { t.clear(); const all = n > 0 && good === n; [...t.dots.children].slice(n).forEach(d => { d.className = ''; }); onward(t.hold, ending(n ? `${good} of ${n}` : 'Done', all ? 'Warmed up. Good luck!' : good ? 'known by heart' : 'Once more?', el('small', { textContent: 'Their replies change every time' }))); t.act(btn('Done', () => app.back(name ? 'opening' : 'openings')), btn('Once more', () => app.open('warm', arg, true), 'go fill')); }
    if (me === 'w') yours(); else { big.set(board(fen, { flip })); t.said('Their move', name ? `The ${name.replace(/^The /, '')}` : 'Then it is your turn'); t.act(); reply(); }
  }

  // ---------- Play it again: your own game, move by move, for more points than last time ----------
  const points = lost => lost < .02 ? 3 : lost < .06 ? 2 : lost < .12 ? 1 : 0, WORD = ['Not that one', 'Playable', 'Good move', 'Just as good'];
  // The moments that say most: a real choice, out of the opening, in a game not yet decided. Null when there are too few.
  function moments(g) {
    let game, all; try { game = C.loadGame(g.pgn); all = g.example?.positions || store.get('look:' + C.gameId(game))?.positions; } catch {} if (!all) return null;
    const list = game.moves.map((m, i) => { if (m.color !== g.me || i < 4 || inBook(game.fens[i + 1]) || !all[i]?.length || !all[i + 1]?.length) return null; const top = chance(all[i][0], g.me); if (all[i].length < 2 || top < .06 || Math.min(...all[i].map(s => chance(s, g.me))) > .95) return null; const lost = g.famous || m.uci === all[i][0].pv[0] ? 0 : Math.max(0, top - chance(all[i + 1][0], g.me)); return { i, m, lost, tell: Math.min(.4, top - chance(all[i].at(-1), g.me)) + Math.min(.4, lost) + (g.famous && /brilliant|great/.test(g.example.kinds[i]) ? 1 : 0) }; }).filter(Boolean).sort((a, b) => b.tell - a.tell).slice(0, MOST).sort((a, b) => a.i - b.i);
    return list.length < (g.famous ? 2 : 4) ? null : { game, all, list };
  }
  function replay(g) {
    const q = g && moments(g); if (!q) return app.back('results'); const star = g.famous; // playing as the winner of a famous game
    const { game, all, list } = q, me = g.me, flip = me === 'b', then = list.reduce((a, x) => a + points(x.lost), 0), of = list.length * 3, t = table(star ? ['Back', 'famous'] : ['Review', 'results'], list.length); let n = -1, now = 0;
    const next = () => ++n < list.length ? ask(list[n]) : end();
    async function ask({ i, m: was }) {
      const fen = game.fens[i], big = stage(flip), top = chance(all[i][0], me), prev = i ? H.played(game.fens[i - 1], game.moves[i - 1].uci) : null; onward(t.hold, big); t.count(`${n + 1} of ${list.length}`); t.dots.children[n].className = 'now'; big.set(board(prev ? prev.before : fen, { flip })); t.said(`Move ${fen.split(' ')[5]}`, star ? `${now} point${now === 1 ? '' : 's'}` : `Now ${now}  ·  Then ${then}`); t.act();
      const start = after => { big.play(fen, me, judge, after); t.said('Your move', prev ? `They played ${say(prev).replace(/^./, c => c.toLowerCase())}` : 'What do you play?', el('span', { className: 'pill quiet', textContent: `Move ${fen.split(' ')[5]}` })); t.act(btn('Show me', () => shown(), 'fill')); };
      const score = p => { now += p; t.dots.children[n].className = p > 1 ? 'ok' : p ? 'half' : 'no'; }, on = () => btn(n + 1 < list.length ? 'Next' : 'Finish', next, 'go fill');
      const first = all[i][0].pv[0], see = async (from, k) => { const m = H.played(fen, first), marks = { [m.from]: BEST, [m.to]: BEST }; if (from) { big.fade(board(fen, { flip })); await rest(250); if (t.gone()) return; } await big.set(board(m.after, { flip, marks, badge: [m.to, 'best'], label: say(m) }), gliding(m, marks)); if (!t.gone()) { t.said(say(m), star ? first === was.uci ? `That is what ${star} played` : `The best move. ${star} played ${say(H.played(fen, was.uci)).replace(/^./, c => c.toLowerCase())}` : first === was.uci ? 'The best move, and you played it' : 'This was the best move'); t.act(tell(), on()); } }, item = { fen, line: [first], uci: was.uci }, tell = () => btn('Explain', () => teach.walk(item, { big, flip, said: t.said, act: t.act, gone: () => t.gone() || !big.isConnected, after: () => [on()] }));
      const shown = () => { score(0); t.act(); see(false); };
      async function judge(m, glide) {
        const slid = big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide), u = uciOf(m), line = all[i].find(s => s.pv[0] === u); t.act(); let lost;
        if (u === was.uci) lost = list[n].lost; else if (line) lost = top - chance(line, me); else { t.said(say(m), 'Checking…'); try { lost = top - await judged(m.after, me); } catch (e) { if (!t.gone()) { t.said('That did not work', e.message); t.act(btn('Try again', () => { big.fade(board(fen, { flip })); start(); }, 'go fill')); } return; } }
        await slid; if (t.gone()) return; const p = points(lost), k = u === first ? 'best' : ['blunder', 'inaccuracy', 'good', 'good'][p]; score(p); big.fade(board(m.after, { flip, marks: { [m.from]: KINDS[k].color, [m.to]: KINDS[k].color }, badge: [m.to, k], label: say(m) }));
        const p0 = points(list[n].lost); t.said(star && u === was.uci ? `Just like ${star}!` : u === first ? 'Best move!' : WORD[p], star ? u === was.uci ? say(m) : `${star} played ${say(H.played(fen, was.uci)).replace(/^./, c => c.toLowerCase())}` : u !== first && p > 1 ? `The best was ${say(H.played(fen, first)).replace(/^./, c => c.toLowerCase())}` : u === was.uci ? 'The same as last time' : `Last time: ${say(H.played(fen, was.uci)).replace(/^./, c => c.toLowerCase())}${p > p0 ? '. Better now!' : ''}`, el('span', { className: 'pill', textContent: `+${p}` })); t.act(tell(), on());
      }
      if (prev) { const marks = { [prev.from]: LAST, [prev.to]: LAST }; await rest(450); if (t.gone()) return; await big.set(board(fen, { flip, marks, label: say(prev) }), gliding(prev, marks)); if (t.gone()) return; start(prev); } else start();
    }
    function end() {
      if (star) { const got = now / of > .84 ? 3 : now / of > .59 ? 2 : now ? 1 : 0; fame(g.key.slice(7), got); t.clear(); onward(t.hold, ending(`${now} of ${of}`, got > 2 ? `You think like ${star}` : got > 1 ? 'A fine eye' : 'A hard one. Have another look', row(got, true))); return t.act(btn('Done', () => app.back('famous')), btn('Once more', () => app.open('guess', g.key.slice(7), true), 'go fill')); }
      t.clear(); const line = (text, v, cls) => el('div', {}, el('small', { textContent: `${text}: ${v}` }), el('u', {}, el('i', { className: cls, style: `width:${v / of * 100}%` })));
      onward(t.hold, ending(`${now} of ${of}`, now > then ? `${now - then} more than last time` : now === then ? 'the same as last time' : 'last time was better', el('div', { className: 'proof' }, el('b', { textContent: `Against ${app.foe(g)}` }), el('div', { className: 'trend' }, line('Then', then, 'was'), line('Now', now, ''))))); t.act(btn('Done', () => app.back('results')), btn('Once more', () => app.open('replay', g, true), 'go fill'));
    }
    next();
  }
  return { warm, replay, moments };
}
