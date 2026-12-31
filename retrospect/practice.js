// The Practice menu and what is behind it: your mistakes to put right, your slips, missed chances, openings and time.
import * as C from './lib/core.js';
import { Chess } from './lib/chess.js';
import { KINDS } from './lib/kinds.js';
import { say } from './lib/words.js';
import { clockText } from './lib/times.js';
import * as H from './habits.js';
import * as store from './store.js';
import { el, btn, board, path, gliding, stage, icon, sign } from './draw.js';
const BEST = 'var(--better-move)', LAST = 'var(--last)', DARK = 'var(--reply)', low = s => s.replace(/^./, c => c.toLowerCase()), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const down = {}; // how far down each list you were
// `app` lends what lives in app.js: show, open, top, look, foe, when, gameCard, fetchGames, everyGame, backfill, getEngine, turn.
export function practice(app) {
  const user = () => store.get('user');
  // Fills a list once it is known that no Daily game is running, and goes back to where you were in it.
  function screen(name, title, build, ...head) {
    if (!user()) return app.open('home', null, true);
    const box = el('div', { className: 'list ' + name }), now = app.turn() + 1; app.show(name, 'paper', app.top('Back', 'practice'), el('h1', { textContent: title }), ...head, box);
    app.fetchGames().then(() => build(box), e => e.paused ? box.replaceChildren(el('p', { className: 'quiet', textContent: e.message })) : build(box)).then(() => { if (app.turn() === now) { box.scrollTop = down[title] || 0; box.onscroll = () => { down[title] = box.scrollTop; }; } });
  }
  const recs = () => H.records(user()), title = (text, small) => el('h2', {}, text, small ? el('small', { textContent: small }) : null);
  const card = (e, more) => { const m = H.played(e.fen, e.uci), k = H.NAMES[e.worth]; return btn([board(m.after, { flip: e.g.me === 'b', letters: false, marks: { [m.from]: KINDS[k].arrow, [m.to]: KINDS[k].arrow }, label: 'After the move' }), el('span', { className: 'who' }, el('b', { textContent: say(m) }), el('small', { textContent: [app.foe(e.g), more || app.when(e.g.at).split(',')[0]].filter(Boolean).join('  ·  ') })), sign(k), icon('caret-right')], () => app.look(e.g, e.p), 'game slip'); };
  const none = text => el('p', { className: 'quiet none', textContent: text });

  function menu() {
    if (!user()) return app.open('home', null, true);
    const box = el('div', { className: 'menu' }), now = app.turn() + 1; app.show('practice', 'paper', el('div', { className: 'band' }, app.top('Back', 'home'), el('h1', { className: 'serif', textContent: 'Practice' }), el('p', {})), box);
    const row = (name, text, to) => btn([el('span', { className: 'who' }, el('b', { textContent: name }), el('small', { textContent: text })), icon('caret-right')], () => app.open(to), 'way');
    const fill = () => {
      if (app.turn() !== now) return; const list = recs(), due = H.drills(list).length, slips = H.habits(list), c = H.chances(list), o = H.openings(app.everyGame(), g => C.openingName(C.readTags(g.pgn))), t = H.pace(list);
      box.previousSibling.lastChild.textContent = list.length ? `From ${many(list.length, 'game')} you reviewed` : 'Review a game to get started';
      box.replaceChildren(...[btn([el('span', { className: 'who' }, el('b', { textContent: list.length ? 'Fix your mistakes' : 'Pick a game' }), el('small', { textContent: due ? `${many(due, 'position')} ready` : list.length ? 'All done for now' : 'Its mistakes turn up here' })), icon('play')], () => { sitting = null; app.open(list.length ? 'drill' : 'games'); }, 'go way'),
        slips[0] && row('Common slips', slips[0].text, 'slips'), c.all > 2 && row('Missed chances', c.hit === c.all ? `You punished all ${c.all} slips` : `You let ${c.all - c.hit} of their ${c.all} slips go`, 'chances'), o[0] && row('Openings', `Most played: ${o[0].name}`, 'openings'), t && row('Time', worst(t), 'time')].filter(Boolean)); box.firstChild.disabled = list.length > 0 && !due;
    };
    app.fetchGames().then(all => { fill(); app.backfill(all, fill); }, e => { if (app.turn() === now) e.paused ? box.replaceChildren(none(e.message)) : fill(); });
  }

  const slips = () => screen('slips', 'Common slips', box => { const all = H.habits(recs()); box.replaceChildren(...all.flatMap(s => [title(s.text, `${many(s.times, 'time')} in ${many(s.games, 'game')}`), ...s.all.map(e => card(e))])); });

  const bar = (parts, label) => el('div', { className: 'share', role: 'img', 'aria-label': label }, parts.filter(p => p[0]).map(([n, cls]) => el('i', { className: cls, style: `flex:${n}` })));
  const chances = () => screen('chances', 'Missed chances', box => {
    const c = H.chances(recs()); box.replaceChildren(el('div', { className: 'sum' }, el('p', {}, el('b', { textContent: c.hit }), ` of their ${c.all} slips punished`), bar([[c.hit, 'won'], [c.all - c.hit, 'rest']], `${c.hit} of ${c.all}`)), ...(c.missed.length ? [title('They slipped, and you let them off'), ...c.missed.map(e => card(e))] : [none('You have not missed one yet.')]));
  });

  const tally = s => [s.won && `${s.won} won`, s.drew && `${s.drew} drawn`, s.lost && `${s.lost} lost`].filter(Boolean).join('  ·  '), wdl = s => bar([[s.won, 'won'], [s.drew, 'rest'], [s.lost, 'lost']], tally(s)), mine = () => H.openings(app.everyGame(), g => C.openingName(C.readTags(g.pgn)));
  const openings = () => screen('openings', 'Openings', box => {
    const all = mine(); box.replaceChildren(...[['w', 'With White'], ['b', 'With Black']].flatMap(([me, name]) => { const some = all.filter(o => o.me === me); return some.length ? [title(name), ...some.map(o => btn([el('span', { className: 'who' }, el('b', { textContent: o.name }), wdl(o), el('small', { textContent: tally(o) })), icon('caret-right')], () => app.open('opening', me + o.name), 'way open'))] : []; })); if (!all.length) box.replaceChildren(none('No openings to show yet.'));
  });
  const opening = arg => { down[arg.slice(1)] = 0; screen('family', arg.slice(1), box => {
    const o = mine().find(o => o.me + o.name === arg); if (!o) return box.replaceChildren(none('No games to show.')); const known = recs().filter(r => r.book && o.all.some(g => g.key === r.g.key)).map(r => r.book), avg = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : 0;
    box.replaceChildren(el('div', { className: 'sum' }, el('p', { textContent: tally(o) }), wdl(o), avg ? el('small', { textContent: `Known moves until about move ${avg}` }) : null), ...o.all.map(app.gameCard));
  }); };

  const rate = ([n, bad]) => n ? bad / n : 0, SPEED = { quick: 'Quick moves', usual: 'Usual speed', long: 'Long thinks' }, often = a => !a[0] ? 'None yet' : !a[1] ? 'None went wrong' : `1 in ${Math.max(1, Math.round(a[0] / a[1]))} went wrong`;
  const worst = t => { const k = Object.keys(SPEED).filter(k => t[k][0] > 4).sort((a, b) => rate(t[b]) - rate(t[a]))[0]; return `${SPEED[k]}: ${often(t[k])}`; };
  const time = () => screen('time', 'Time', box => {
    const t = H.pace(recs()); if (!t) return box.replaceChildren(none('Review a few games with a clock first.')); const most = Math.max(.01, ...Object.keys(SPEED).map(k => rate(t[k])));
    box.replaceChildren(el('div', { className: 'sum speeds' }, Object.keys(SPEED).map(k => el('div', {}, el('b', { textContent: SPEED[k] }), el('small', { textContent: often(t[k]) }), el('u', {}, el('i', { style: `width:${rate(t[k]) / most * 100}%` })))), el('small', { textContent: 'Against your own usual speed in each game' })), ...(t.rushed.length ? [title('Mistakes you rushed'), ...t.rushed.map(e => card(e, clockText(e.took)))] : []));
  });

  // ---------- Putting your mistakes right, one position after another ----------
  let sitting = null; // where you were, when you left to see a game
  function drill() {
    const was = sitting; sitting = null; if (!user()) return app.open('home', null, true); const queue = was?.queue || H.drills(recs()).slice(0, 10), total = queue.length; if (!total) return app.open('practice', null, true); let n = was ? was.n : -1, good = was ? was.good : 0;
    const count = el('span', { className: 'of' }), head = el('div', { className: 'head' }), note = el('div', { className: 'note' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }), dots = el('div', { className: 'dots', 'aria-hidden': 'true' }, queue.map((_, i) => el('i', { className: was?.marks[i] || '' })));
    const bar = app.top('Practice', 'practice', false); bar.append(count); app.show('drill', 'paper', bar, dots, head, note, hold, acts); const now = app.turn(), gone = () => app.turn() !== now;
    const said = (t, text, right) => { head.replaceChildren(el('h1', { textContent: t }), ...(right ? [right] : [])); note.replaceChildren(el('span', { textContent: text })); }, act = (...b) => acts.replaceChildren(...b);
    const next = () => { if (++n >= total) return end(); ask(queue[n], true); };
    function ask(e, first) {
      const flip = e.g.me === 'b', big = stage(flip), was = H.played(e.fen, e.uci), mine = s => flip ? 1 - C.whiteChance(s) : C.whiteChance(s); let from = null, busy = false, scored = !first; hold.replaceChildren(big); count.textContent = `${n + 1} of ${total}`; dots.children[n].className = 'now';
      const score = ok => { if (scored) return; scored = true; H.drilled(e, ok); dots.children[n].className = ok ? 'ok' : 'no'; if (ok) good++; store.set('streak', ok ? store.get('streak', 0) + 1 : 0); };
      const on = () => btn(n + 1 < total ? 'Next' : 'Finish', next, 'go fill'), see = () => btn('See the game', () => { sitting = { queue, n, good, marks: [...dots.children].map(d => d.className) }; app.look(e.g, e.p); });
      const show = () => { busy = true; score(false); const m = H.played(e.fen, e.best); big.set(board(m.after, { flip, marks: { [m.from]: BEST, [m.to]: BEST }, badge: [m.to, 'best'], label: say(m) }), gliding(m, { [m.from]: BEST, [m.to]: BEST })); said(say(m), 'This was the best move'); act(see(), on()); };
      const draw = (fen, o = {}) => { const s = board(fen, { flip, ...o }); s.style.touchAction = 'manipulation'; s.onpointerdown = x => { if (busy) return; const r = s.getBoundingClientRect(), part = v => Math.max(0, Math.min(7, Math.floor(v / r.width * 8))); let a = part(x.clientX - r.left), b = part(x.clientY - r.top); if (flip) { a = 7 - a; b = 7 - b; } const q = 'abcdefgh'[a] + (8 - b), c = new Chess(e.fen);
        if (from && from !== q) { let m; try { m = c.move({ from, to: q, promotion: 'q' }); } catch {} if (m) return judge(m); }
        from = new Chess(e.fen).get(q)?.color === e.g.me ? q : null; const marks = from ? { [from]: BEST } : {}; if (from) new Chess(e.fen).moves({ square: from, verbose: true }).forEach(v => { marks[v.to] = 'var(--hint)'; }); draw(e.fen, { marks }); }; big.set(s); };
      async function judge(m) {
        busy = true; draw(m.after, { marks: { [m.from]: LAST, [m.to]: LAST } }); const uci = m.from + m.to + (m.promotion || ''), best = uci === e.best; let s = null, lost = 0;
        if (!best) { said(say(m), 'Checking…'); act(); try { const c = new Chess(m.after); s = uci === e.uci ? null : c.isCheckmate() ? { over: 'mate', mate: flip ? -1 : 1, pv: [] } : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : (await (await app.getEngine()).search(m.after, 15, 1, 1500))[0]; } catch (x) { if (!gone()) { said('That did not work', x.message); act(btn('Again', () => ask(e, !scored)), on()); } return; } if (gone()) return; lost = s ? mine(e.s) - mine(s) : 1; }
        const ok = lost < .03, k = ok ? 'best' : 'blunder', r = s?.pv?.[0] ? C.sanLine(m.after, s.pv, 1)[0] : null; score(ok); const run = store.get('streak', 0);
        draw(m.after, { marks: { [m.from]: KINDS[k].color, [m.to]: KINDS[k].color }, badge: [m.to, k], arrows: !ok && r ? path(r, DARK) : [] });
        said(say(m), best ? 'Best move!' : ok ? 'That works too' : uci === e.uci ? 'That is what you played' : lost < .1 ? 'Close, but not quite' : 'Not that one', ok && run > 1 ? el('span', { className: 'pill streak' }, icon('sparkle'), `${run} in a row`) : null); act(...(ok ? [see(), on()] : [btn('Show me', show), btn('Try again', () => ask(e, false), 'go fill')]));
      }
      draw(e.fen); said('Your turn', `Better than ${low(say(was, true))}?`); act(btn('Show me', show));
    }
    function end() { count.textContent = ''; hold.replaceChildren(el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: `${good} of ${total}` }), el('p', { textContent: 'right first time' }), el('small', { textContent: good < total ? 'The others come back tomorrow' : 'They come back in a few days' }))); head.replaceChildren(); note.replaceChildren(); const more = H.drills(recs()).length; act(...(more ? [btn('Done', () => app.back('practice')), btn(`${Math.min(10, more)} more`, () => app.open('drill', null, true), 'go fill')] : [btn('Done', () => app.back('practice'), 'go fill')])); }
    next();
  }
  return { practice: menu, slips, chances, openings, opening, time, drill };
}
