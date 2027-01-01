// The Practice menu and what is behind it: your mistakes to put right, your slips, missed chances, openings and time.
import { copy } from '../copy.js';
import * as C from '../core.js';
import { Chess } from '../chess.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { clockText } from '../times.js';
import * as H from './habits.js';
import * as T from './today.js';
import * as S from './style.js';
import { unfinished } from './play.js';
import { again } from './again.js';
import { year, yearNow, season } from './year.js';
import * as D from './days.js';
import { daily, done as solved } from './daily.js';
import { level, best as bestGuess } from './level.js';
import { persona, unseen } from './persona.js';
import { scouting } from './scout.js';
import { mapping } from './map.js';
import { patterns, learned, named, standing, progress } from './patterns.js';
import { explaining, good as goodMove } from './explain.js';
import { sound } from '../sound.js';
import { swap, tell, next as onward } from '../swap.js';
import * as store from '../../store.js';
import { el, svg, btn, board, path, gliding, stage, icon, sign, calm, man } from './draw.js';
const BEST = 'var(--better-move)', LAST = 'var(--last)', DARK = 'var(--reply)', low = s => s.replace(/^./, c => c.toLowerCase()), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const down = {}; // how far down each list you were
// `app` lends what lives in app.js: show, open, top, look, foe, when, gameCard, fetchGames, everyGame, backfill, getEngine, turn.
export function practice(app) {
  const user = () => app.user ? app.user() : store.get('user');
  // Fills a list once your games are here, and goes back to where you were in it.
  function screen(name, title, build, ...head) {
    if (!user()) return app.open('home', null, true);
    const box = el('div', { className: 'list ' + name }), now = app.turn() + 1; app.show(name, 'paper', app.top('Back', 'practice'), el('h1', { textContent: title }), ...head, box);
    app.fetchGames().catch(() => {}).then(() => build(box)).then(() => { if (app.turn() === now) { box.scrollTop = down[title] || 0; box.onscroll = () => { down[title] = box.scrollTop; }; } });
  }
  const recs = () => H.records(user()), title = (text, small) => el('h2', {}, text, small ? el('small', { textContent: small }) : null);
  const card = (e, more) => { const m = H.played(e.fen, e.uci), k = H.NAMES[e.worth]; return btn([board(m.after, { flip: e.g.me === 'b', letters: false, marks: { [m.from]: KINDS[k].arrow, [m.to]: KINDS[k].arrow }, label: 'After the move' }), el('span', { className: 'who' }, el('b', { textContent: say(m) }), el('small', { textContent: [app.foe(e.g), more || app.when(e.g.at).split(',')[0]].filter(Boolean).join('  ·  ') })), sign(k), icon('caret-right')], () => app.look(e.g, e.p), 'game slip'); };
  const none = text => el('p', { className: 'quiet none', textContent: text });

  const teach = explaining(app), { warm, replay, moments } = again(app, teach), warmUp = arg => btn(['Warm up', icon('play')], () => app.open('warm', arg), 'start', 'Warm up: play it from the first move');
  const practise = (src, text = 'Practise these') => btn([text, icon('play')], () => { sitting = null; app.open('drill', src); }, 'start');
  const change = (kind, bars) => { const t = H.trend(recs(), kind); if (!t || !t.now && !t.before) return null; const most = Math.max(t.now, t.before), row = (text, n, cls) => el('div', {}, el('small', { textContent: `${text}: ${many(n, 'time')}` }), el('u', {}, el('i', { className: cls, style: `width:${n / most * 100}%` }))); return el('div', { className: 'trend' }, row(`The ${t.n} games before`, t.before, 'was'), row(`Latest ${t.n} games`, t.now, '')); };

  function menu() {
    if (!user()) return app.open('home', null, true);
    const box = el('div', { className: 'menu' }), now = app.turn() + 1; app.show('practice', 'paper', el('div', { className: 'band' }, app.top('Back', 'home'), el('h1', { className: 'serif', textContent: 'Practice' }), el('p', {}), D.strip()), box);
    const row = (name, text, to, arg) => btn([el('span', { className: 'who' }, el('b', { textContent: name }), el('small', { textContent: text })), icon('caret-right')], () => app.open(to, arg), 'way');
    const about = rows => rows.length ? [el('h2', { textContent: 'From your games' }), el('div', { className: 'group' }, rows)] : []; // what your games say, as one block
    let bare = false; // no finished games at all
    const fill = () => {
      if (app.turn() !== now) return; const list = recs(), left = T.left(user()), aim = H.goal(user()), slips = H.habits(list), c = H.chances(list), o = H.openings(app.everyGame(), g => C.openingName(C.readTags(g.pgn))), t = H.pace(list), days = D.run(), mine = S.overview(list, c, app.everyGame()), lost = unfinished(user());
      tell(box.previousSibling.querySelector('p'), days.n > 1 ? D.inARow(days) : list.length ? `${many(list.length, 'game')} reviewed` : 'A few minutes a day');
      swap(box, ...[btn([el('span', { className: 'who' }, el('b', { textContent: left ? 'Today’s five' : 'Done for today' }), el('small', { textContent: !left ? 'Want five more?' : left < T.FIVE ? `${left} left` : H.drills(list).length ? 'Your own mistakes first' : 'Puzzles at your level' })), icon('play')], () => { sitting = null; app.open('drill', left ? 'today' : 'more'); }, left ? 'go way' : 'way'),
        aim && btn([el('span', { className: 'who' }, el('small', { textContent: `Goal for your next ${H.RUN} games` }), el('b', { textContent: H.GOALS[aim.kind] })), pips(aim.run), icon('caret-right')], () => { sitting = null; app.open('drill', 'slip:' + aim.kind); }, 'way aim', `Goal for your next ${H.RUN} games: ${H.GOALS[aim.kind]}. Practise it`),
        el('div', { className: 'pairs' }, row('Daily puzzle', solved() ? 'Solved. See it again' : 'Same for everyone', 'daily'), row('Guess the rating', bestGuess() === null ? 'How strong?' : `Your best: ${bestGuess()} off`, 'level')),
        el('div', { className: 'pairs' }, row('Puzzle run', T.best() ? `Your best: ${T.best()}` : 'Until you miss', 'drill', 'streak'), row('Learn', progress(), store.get('learn', 'patterns'))),
        ...about([mine.need ? list.length && row('How you play', `Review ${many(mine.need, 'more game')} to see it`, app.several ? 'batch' : 'games', app.several && 'new') : row('How you play', unseen(mine) ? 'See your chess personality' : mine.name, unseen(mine) ? 'persona' : 'style'),
        lost[0] && row('Win it this time', `${many(lost.length, 'game')} where you let a lead go`, 'play', app.playing.one(lost[0])), slips[0] && row('Common slips', slips[0].text, 'slips'), c.all > 2 && row('Missed chances', c.hit === c.all ? `You punished all ${c.all} slips` : `You let ${c.all - c.hit} of their ${c.all} slips go`, 'chances'), o[0] && row('Openings', `Most played: ${o[0].name}`, 'openings'), app.yearGames && !app.guest?.() && !bare && (season() ? row(`Your ${yearNow()}`, 'A look back at your games', 'year') : row('Your last 30 days', 'Results, rating and openings', 'recap')), t && row('Time', worst(t), 'time')].filter(Boolean)), !list.length && (!bare ? app.several ? row('Review your last 5 games', 'Your own mistakes turn up here', 'batch', 'new') : row('Pick a game to review', 'Its mistakes turn up here', 'games') : row('Play a game', 'Its mistakes turn up here', 'play', { fresh: true }))].filter(Boolean));
    };
    fill(); app.fetchGames().then(all => { bare = !all.length; fill(); app.backfill(all, fill); }, () => {});
  }

  const lesson = (kind, text) => H.LESSON[kind] ? btn([text || 'Learn it', icon('graduation-cap')], () => app.open('pattern', H.LESSON[kind]), 'start', `Lesson: ${named(H.LESSON[kind]).name}`) : null;
  const slips = () => screen('slips', 'Common slips', box => { const all = H.habits(recs()); box.replaceChildren(...all.flatMap(s => [title(s.text, `${many(s.times, 'time')} in ${many(s.games, 'game')}`), change(s.kind), el('div', { className: 'two-ways' }, practise('slip:' + s.kind, H.LESSON[s.kind] ? 'Practise' : undefined), lesson(s.kind)), ...s.all.map(e => card(e))].filter(Boolean))); });

  const NAME = { p: 'Pawns', n: 'Knights', b: 'Bishops', r: 'Rooks', q: 'Queen', k: 'King' };
  // The part of the game you lose most in leads to what trains it.
  const weakest = k => { const [to, arg, text] = { open: H.early(recs()).length ? ['drill', 'early', 'Your early mistakes'] : ['openings', null, 'Your openings'], mid: ['patterns', null, 'Tactics in small sets'], end: ['endings', null, 'Endgames in small steps'] }[k]; return btn([el('span', { className: 'who' }, el('b', { textContent: `Train the ${S.PHASES[k].toLowerCase()}` }), el('small', { textContent: text })), icon('caret-right')], () => { sitting = null; app.open(to, arg); }, 'way'); };
  // Who you are at the board, in one screen.
  const style = () => screen('style', 'How you play', box => {
    const list = recs(), o = S.overview(list, H.chances(list), app.everyGame()); if (o.need) return swap(box, none(`Review ${many(o.need, 'more game')} to see it.`));
    const line = (name, n, of, what) => of ? el('div', { className: 'feat' }, el('span', {}, el('b', { textContent: name }), el('small', { textContent: `${n} of ${of} ${what}` })), bar([[n, 'won'], [of - n, 'rest']], `${n} of ${of}`)) : null, all = app.everyGame(), side = (me, name) => { const some = all.filter(g => g.me === me), s = { won: 0, drew: 0, lost: 0 }; if (!some.length) return null; some.forEach(g => { s[g.result === '1/2-1/2' ? 'drew' : (g.result === '1-0') === (me === 'w') ? 'won' : 'lost']++; }); return el('div', { className: 'feat' }, el('span', {}, el('b', { textContent: name }), el('small', { textContent: tally(s) })), wdl(s)); };
    const W = 320, H2 = 74, base = Math.min(...o.marks, 60) - 4, x = i => 8 + i / Math.max(1, o.marks.length - 1) * (W - 16), y = m => 10 + (100 - m) / (100 - base) * (H2 - 20), pts = o.marks.map((m, i) => `${x(i).toFixed(1)} ${y(m).toFixed(1)}`), rates = Object.fromEntries(Object.keys(NAME).map(k => [k, o.men[k]?.[0] > 4 ? o.men[k][1] / o.men[k][0] : null])), most = Math.max(.2, ...Object.values(rates));
    const share = btn([icon('share'), 'Share my card'], async () => { share.disabled = true; try { await app.card(o); } finally { share.disabled = false; } }, 'go');
    swap(box, btn([man('w' + o.man), el('div', {}, el('b', { className: 'serif', textContent: o.name }), el('p', { textContent: o.why }), el('small', { textContent: `Like ${o.like[0]}` })), icon('play')], () => app.open('persona'), 'who-card', `${o.name}. ${o.why}. See your chess personality`),
      title(o.best ? `Best in the ${o.best.name.toLowerCase()}` : 'Each part of the game', 'How close to the best moves, out of 100'), el('div', { className: 'phases' }, o.parts.map(p => el('div', { className: o.best === p ? 'top1' : '' }, el('b', { textContent: p.score }), el('u', {}, el('i', { style: `height:${Math.max(6, (p.score - 50) * 2)}%` })), el('small', { textContent: p.name.replace(' game', '') })))), o.weak ? weakest(o.weak.k) : null,
      o.up || o.down ? title('When it matters') : null, line('Clearly ahead', o.closed, o.up, 'won'), line('Clearly behind', o.saved, o.down, 'saved'),
      title(o.slippy ? `Your ${low(NAME[o.slippy])} ${/[qk]/.test(o.slippy) ? 'slips' : 'slip'} most` : 'Your pieces', 'How often a move with each one goes wrong'), el('div', { className: 'crew' }, Object.keys(NAME).map(k => el('div', { className: k === o.slippy ? 'top1' : '' }, el('u', {}, el('i', { style: `height:${rates[k] / most * 100}%` })), man((all[0]?.me === 'b' ? 'b' : 'w') + k), el('small', { textContent: rates[k] === null ? '–' : `${Math.round(rates[k] * 100)}%` })))),
      o.marks.length > 2 ? title(`Accuracy ${o.avg}`, `Your last ${o.marks.length} reviewed games, oldest first`) : null, o.marks.length > 2 ? el('div', { className: 'spark' }, svg('svg', { viewBox: `0 0 ${W} ${H2}`, role: 'img', 'aria-label': `Accuracy: ${o.marks.join(', ')}` }, svg('path', { d: `M${pts.join('L')}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), ...o.marks.map((m, i) => svg('circle', { cx: x(i), cy: y(m), r: i === o.marks.length - 1 ? 5 : 3, fill: 'var(--accent)' })))) : null,
      all.length ? title('Each colour', 'Every game in your list') : null, side('w', 'White'), side('b', 'Black'), share);
  });

  const bar = (parts, label) => el('div', { className: 'share', role: 'img', 'aria-label': label }, parts.filter(p => p[0]).map(([n, cls]) => el('i', { className: cls, style: `flex:${n}` })));
  const chances = () => screen('chances', 'Missed chances', box => {
    const c = H.chances(recs()); box.replaceChildren(el('div', { className: 'sum' }, el('p', {}, el('b', { textContent: c.hit === c.all ? 'All' : c.hit }), c.hit === c.all ? ` ${c.all} of their slips punished` : ` of their ${c.all} slips punished`), bar([[c.hit, 'won'], [c.all - c.hit, 'rest']], `${c.hit} of ${c.all}`)), ...(c.missed.length ? [title('They slipped, and you let them off'), practise('missed'), ...c.missed.map(e => card(e))] : [none('Any you miss will show up here.')]));
  });

  const tally = s => [s.won && `${s.won} won`, s.drew && `${s.drew} drawn`, s.lost && `${s.lost} lost`].filter(Boolean).join('  ·  '), wdl = s => bar([[s.won, 'won'], [s.drew, 'rest'], [s.lost, 'lost']], tally(s)), mine = () => H.openings(app.everyGame(), g => C.openingName(C.readTags(g.pgn)));
  const openings = () => screen('openings', 'Openings', box => {
    const all = mine(), early = H.early(recs()); box.replaceChildren(...(all.length ? [btn([el('span', { className: 'who' }, el('b', { textContent: 'Walk through them' }), el('small', { textContent: 'All you played, on one board' })), icon('caret-right')], () => app.open('map', (all.find(o => o.me === 'w') || all[0]).me), 'way go walk')] : []), btn([el('span', { className: 'who' }, el('b', { textContent: 'Know your opponent' }), el('small', { textContent: 'What they play, and where they lose' })), icon('caret-right')], () => app.open('scout'), 'way'), ...(early.length ? [btn([el('span', { className: 'who' }, el('b', { textContent: 'Early mistakes' }), el('small', { textContent: `${early.length} in your first 12 moves` })), icon('play')], () => { sitting = null; app.open('drill', 'early'); }, 'way', `Practise your early mistakes, ${early.length} in your first 12 moves`)] : []), ...[['w', 'With White'], ['b', 'With Black']].flatMap(([me, name]) => { const some = all.filter(o => o.me === me); return some.length ? [el('div', { className: 'titled' }, title(name), warmUp(me)), ...some.map(o => btn([el('span', { className: 'who' }, el('b', { textContent: o.name }), wdl(o), el('small', { textContent: tally(o) })), icon('caret-right')], () => app.open('opening', me + o.name), 'way open'))] : []; })); if (!all.length) box.append(none('No openings of your own yet.'));
  });
  const opening = arg => { down[arg.slice(1)] = 0; screen('family', arg.slice(1), box => {
    const o = mine().find(o => o.me + o.name === arg); if (!o) return box.replaceChildren(none('No games to show.')); const known = recs().filter(r => r.book && o.all.some(g => g.key === r.g.key)).map(r => r.book), avg = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : 0;
    box.replaceChildren(el('div', { className: 'sum' }, el('p', { textContent: tally(o) }), wdl(o), avg ? el('small', { textContent: `Known moves until about move ${avg}` }) : null), warmUp(arg), btn(['Walk through them', icon('caret-right')], () => app.open('map', arg), 'start'), ...o.all.map(app.gameCard));
  }); };

  const rate = ([n, bad]) => n ? bad / n : 0, SPEED = { quick: 'Quick moves', usual: 'Usual speed', long: 'Long thinks' }, often = a => !a[0] ? 'None yet' : !a[1] ? 'None went wrong' : `1 in ${Math.max(1, Math.round(a[0] / a[1]))} went wrong`;
  const worst = t => { const k = Object.keys(SPEED).filter(k => t[k][0] > 4).sort((a, b) => rate(t[b]) - rate(t[a]))[0]; return `${SPEED[k]}: ${often(t[k])}`; };
  const time = () => screen('time', 'Time', box => {
    const t = H.pace(recs()); if (!t) return box.replaceChildren(none('Review a few games with a clock first.')); const most = Math.max(.01, ...Object.keys(SPEED).map(k => rate(t[k])));
    box.replaceChildren(el('div', { className: 'sum speeds' }, Object.keys(SPEED).map(k => el('div', {}, el('b', { textContent: SPEED[k] }), el('small', { textContent: often(t[k]) }), el('u', {}, el('i', { style: `width:${rate(t[k]) / most * 100}%` })))), el('small', { textContent: 'Against your own usual speed in each game' })), ...(t.rushed.length ? [title('Mistakes you rushed'), ...t.rushed.map(e => card(e, clockText(e.took)))] : []));
  });

  // ---------- One position after another: Today's five, or a set you asked for ----------
  const pips = n => el('span', { className: 'pips', role: 'img', 'aria-label': `${n} of ${H.RUN} games` }, Array.from({ length: H.RUN }, (_, i) => el('i', { className: i < n ? 'on' : '' })));
  let sitting = null; // where you were, when you left to see a game
  const dare = text => drill('dare', text);
  async function drill(src, text) {
    src ||= 'today'; const run = /^streak/.test(src), rival = run && +src.slice(7) || 0, // the score a friend has to beat, on the same device
       was = sitting?.src === src ? sitting : null, pat = /^pattern:/.test(src) && src.slice(8), home = /^game:/.test(src) ? ['Results', 'results'] : pat ? ['Back', 'patterns'] : ['Practice', 'practice']; sitting = null; if (!user() && !text) return app.open('home', null, true);
    const count = el('span', { className: 'of' }), prior = btn(icon('caret-left'), () => leaf(-1), 'leaf', 'The one before'), later = btn(icon('caret-right'), () => leaf(1), 'leaf', 'The one after'), extra = el('span', { className: 'extra' }), head = el('div', { className: 'head' }), note = el('div', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' }), hold = el('div', { className: 'hold' }), dots = el('div', { className: 'dots', 'aria-hidden': 'true' });
    const bar = app.top(...(text ? ['Retrospect', 'home'] : home), false); bar.append(el('div', { className: 'leaves' }, extra, prior, count, later)); prior.hidden = later.hidden = true; app.show('drill', 'paper', bar, dots, head, note, hold, acts); const now = app.turn(), gone = () => app.turn() !== now;
    const said = (t, text, right) => { swap(head, el('h1', { textContent: t }), right); swap(note, el('span', { textContent: text })); }, act = (...b) => b.some(Boolean) ? swap(acts, ...b) : [...acts.children].forEach(n => { n.disabled = true; });
    let queue, marks; if (was) ({ queue, marks } = was); else {
      if (text) { const e = await T.dare(text); queue = e ? [e] : []; marks = []; } else ({ items: queue, marks } = await T.set(src, user(), recs(), app.rating())); if (gone()) return;
    }
    const total = queue.length; if (!total) { hold.replaceChildren(none(text ? 'This link does not work. Ask for a new one.' : 'Nothing to practise here yet.')); return act(btn('Back', () => app.back(text ? 'home' : home[1]))); }
    // In a streak, the bar is as long as your best run.
    let n = was ? was.n - 1 : marks.length - 1; const record = run && !rival ? T.best() : 0; dots.replaceChildren(...queue.slice(0, run ? rival ? rival + 1 : Math.max(5, record) : total).map((_, i) => el('i', { className: marks[i] || '' }))); const good = () => marks.filter(m => m === 'ok').length;
    const next = () => { if (++n >= total || run && n && marks[n - 1] !== 'ok') return run ? over() : end(); if (!dots.children[n]) dots.append(el('i')); if (run) T.met(queue[n]); ask(queue[n]); };
    // Back to the ones you have done, and forward again to where you are.
    let at = 0, back = () => {}; const solved = new Set(), turnTo = (i, show) => { at = i; prior.hidden = later.hidden = n < 1 && i < 1; prior.disabled = i < 1; later.disabled = i >= Math.min(n, total); extra.replaceChildren(); show(); };
    const leaf = d => { const i = at + d; if (i < 0 || i > n) return; if (i < n || solved.has(i)) turnTo(i, () => seen(i)); else back(); };
    const see = (e, i) => !e.g ? null : btn('See the game', () => { sitting = { src, queue, marks, n: Math.min(i, n) }; app.look(e.g, e.p); });
    function seen(i) {
      const e = queue[i], flip = e.me === 'b', big = stage(flip), m = H.played(e.fen, e.line[0]), here = () => gone() || !big.isConnected, on = () => i < n ? btn(n < total ? 'Return' : 'Score', () => back(), 'go fill') : btn(n + 1 < total ? 'Next' : 'Finish', next, 'go fill'), got = { ok: 'You found it', half: 'You needed a hint' }[marks[i]] || 'You missed this one';
      onward(hold, big); big.set(board(m.after, { flip, marks: { [m.from]: BEST, [m.to]: BEST }, badge: [m.to, 'best'], label: say(m) })); tell(count, `${i + 1} of ${run ? n + (n < total && !solved.has(n) ? 1 : 0) : total}`); said(say(m), got); act(see(e, i), btn('Explain', () => teach.walk(e, { big, flip, said, act, gone: here, after: () => [on()] })), on());
      teach.why(e).then(w => { if (!here() && note.textContent === got) tell(note.firstChild, `${got}. ${w.list[0]}.`); }, () => {});
    }
    function ask(e) { back = () => turnTo(n, () => (solved.has(n) ? seen(n) : asked(e))); turnTo(n, () => asked(e)); }
    function asked(e) {
      const flip = e.me === 'b', big = stage(flip), was = e.uci ? H.played(e.fen, e.uci) : null, mine = s => flip ? 1 - C.whiteChance(s) : C.whiteChance(s); if (e.g) { const now = app.answers?.(e.g, e.p)?.[0]; if (now) e.line = [e.best = now]; } let at = 0, fen = e.fen; onward(hold, big); tell(count, text ? 'From a friend' : run ? rival ? `${n}, beat ${rival}` : n ? `${n} in a row` : '' : `${n + 1} of ${total}`); if (!marks[n]) dots.children[n].className = 'now';
      const score = (ok, how) => { if (marks[n]) return; marks[n] = how || (ok ? 'ok' : 'no'); setTimeout(sound, ok ? 260 : 60, ok ? 'right' : 'wrong'); dots.children[n].className = marks[n]; if (e.dare) return; if (!rival) T.tried(e, ok); if (run) { if (ok && !rival) T.beat(n + 1); return; } if (pat && ok) learned(pat); if (e.puzzle) T.harder(e, ok); else H.drilled(e, ok); if (src === 'today') T.mark(user(), n, marks[n]); store.set('streak', ok ? store.get('streak', 0) + 1 : 0); };
      const on = () => btn(text ? app.guest?.() ? 'More like this' : user() ? 'My own games' : 'Try it on my games' : run && marks[n] !== 'ok' ? 'See my score' : n + 1 < total ? 'Next' : 'Finish', text ? () => { if (app.guest?.()) { store.set('guest', true); app.open('drill', 'today', true); } else app.open('home', null, true); } : next, 'go fill'); const here = () => gone() || !big.isConnected, done = () => { solved.add(n); const s = share(); if (s) extra.replaceChildren(s); act(see(e, n), btn('Explain', () => teach.walk(e, { big, flip, said, act, gone: here, after: () => [on()] })), on()); }, because = (label, p) => { const was = note.textContent; p.then(t => { if (t && !here() && note.textContent === was) tell(note.firstChild, `${label}. ${t}${/[.!]$/.test(t) ? '' : '.'}`); }, () => {}); }, reason = () => teach.why(e).then(w => w.list[0]);
      const share = () => { const b = btn(icon('share'), async () => { const url = T.link(e, e.puzzle ? null : app.answers(e.g, e.p)), text = 'Can you find the best move?'; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: 'Retrospect', text, url }); await copy(`${text} ${url}`); tell(note.firstChild, 'Link copied. Send it to a friend'); } catch (x) { if (x.name !== 'AbortError') tell(note.firstChild, 'Could not share that here'); } }, 'leaf', 'Challenge a friend with this position'); return e.dare ? null : b; };
      const there = m => ({ flip, marks: { [m.from]: BEST, [m.to]: BEST }, badge: [m.to, 'best'], label: say(m) }), rest = ms => new Promise(r => setTimeout(r, calm.matches ? ms / 2 : ms));
      // Their move slides in, then it is your turn.
      const reply = async (m, back) => { const ink = { [m.from]: LAST, [m.to]: LAST }; if (back) big.set(board(m.before, { flip })); await rest(back ? 350 : 500); if (gone() || !big.isConnected) return; await big.set(board(m.after, { flip, marks: ink, label: say(m) }), gliding(m, ink)); if (!gone() && big.isConnected) start(m); };
      // Shows what is left of the answer, one move at a time.
      async function show() {
        score(false); act(); for (let i = at; i < e.line.length; i++) { const m = H.played(fen, e.line[i]), yours = i % 2 === 0; fen = m.after; const ink = { [m.from]: yours ? BEST : LAST, [m.to]: yours ? BEST : LAST }; await big.set(yours ? board(m.after, there(m)) : board(m.after, { flip, marks: ink, label: say(m) }), gliding(m, ink)); if (gone() || !big.isConnected) return; said(say(m), yours ? 'This was the best move' : 'Their answer'); if (i + 1 < e.line.length) { await rest(900); if (gone() || !big.isConnected) return; } }
        const label = e.line.length > 1 ? 'That was the answer' : 'This was the best move'; tell(note.firstChild, label); done(); because(label, reason());
      }
      async function judge(m, glide) {
        const slid = big.set(board(m.after, { flip, marks: glide.marks, label: say(m) }), glide), uci = m.from + m.to + (m.promotion || ''), best = uci === e.line[at] || !at && e.good?.includes(uci) || m.san.includes('#'); let s = null, lost = 0;
        if (!best) { act(); if (e.puzzle || e.dare ) lost = 1; else { said(say(m), 'Checking…'); try { const c = new Chess(m.after); s = uci === e.uci ? null : c.isGameOver() ? { over: 'draw', cp: 0, pv: [] } : (await (await app.getEngine()).search(m.after, 15, 1, 1500))[0]; } catch (x) { if (!gone()) { said('That did not work', x.message); act(btn('Again', () => ask(e)), on()); } return; } if (gone()) return; lost = s ? mine(e.s) - mine(s) : 1; } }
        await slid; if (gone() || !big.isConnected) return; const ok = lost < .03 || !!s && C.asGood(mine(e.s), mine(s)), k = best ? 'best' : ok ? 'good' : lost < .1 ? 'inaccuracy' : 'blunder', r = s?.pv?.[0] ? C.sanLine(m.after, s.pv, 1)[0] : null, more = best && at + 1 < e.line.length && !m.san.includes('#');
        if (more) { big.fade(board(m.after, there(m))); said(say(m), 'Right. Keep going'); act(); const a = H.played(m.after, e.line[at + 1]); at += 2; fen = a.after; return reply(a); }
        const first = !marks[n]; score(ok); const row = run ? 0 : store.get('streak', 0);
        big.fade(board(m.after, { flip, marks: { [m.from]: KINDS[k].color, [m.to]: KINDS[k].color }, badge: [m.to, k], arrows: !ok && r ? path(r, DARK) : [], label: say(m) }));
        said(say(m), best ? !was ? 'Solved!' : 'Best move!' : ok ? goodMove(e.line[0], e.fen) : uci === e.uci ? 'That is what you played' : lost < .1 ? 'Close, but not quite' : 'Not that one', ok && first && row > 1 ? el('span', { className: 'pill streak' }, icon('sparkle'), `${row} in a row`) : null);
        const label = note.textContent.replace(/[.!]$/, ''); if (ok && !run) because(label, reason()); else if (!ok) because(label, teach.bad(e, m, fen, s));
        if (run) { if (!ok) return act(btn('Show me', show), on()); solved.add(n); tell(count, rival ? `${n + 1}, beat ${rival}` : `${n + 1} in a row`); act(on()); const at = n; return setTimeout(() => { if (!here() && n === at) next(); }, 1100); } // no need to press Next
        if (ok) return done(); act(...([btn('Show me', show), btn('Try again', () => { const marks = { [m.from]: LAST, [m.to]: LAST }; act(); big.set(board(fen, { flip }), { ...gliding(m, marks, true), ms: 260 }).then(() => { if (!gone() && big.isConnected) start(); }); }, 'go fill')]));
      }
      function start(after) { big.play(fen, e.me, judge, after); const c = new Chess(fen); said('Your turn', !was ? at ? 'What next?' : `${e.me === 'w' ? 'White' : 'Black'} to move${c.inCheck() ? ', in check' : ''}` : `Better than ${low(say(was, true))}?`, e.puzzle && !e.dare && !run ? el('span', { className: 'pill quiet', textContent: pat ? named(pat).name : e.again ? 'Second try' : 'Puzzle' }) : null); if (run) return act(btn('Give up', show)); act(btn('Hint', () => { score(false, 'half'); const q = e.line[at].slice(0, 2); big.hint(q); tell(note.firstChild, `Look at your ${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[c.get(q).type]} on ${q}`); acts.firstChild.disabled = true; }), btn('Show me', show, 'fill')); }
      act(); if (e.puzzle) { said('Watch their move', 'Then it is your turn'); reply(e.before, true); } else start();
    }
    // One missed: how far you got, and once more.
    function over() { back = () => turnTo(n, over);
      const got = good(), top = got > record; D.practised(); count.textContent = ''; head.replaceChildren(); note.replaceChildren(); dots.replaceChildren();
      if (rival) { onward(hold, el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: got > rival ? 'Friend wins' : got === rival ? 'A draw' : 'You win' }), el('div', { className: 'duel' }, [['You', rival], ['Friend', got]].map(([who, n]) => el('div', { className: n === Math.max(got, rival) ? 'won-it' : '' }, el('b', { className: 'serif', textContent: n }), el('small', { textContent: who })))))); return act(btn('Done', () => app.back('practice')), btn('Your turn again', () => app.open('drill', 'streak', true), 'go fill')); }
      const share = btn(icon('share'), async () => { const words = `I solved ${got} chess puzzles in a row on Retrospect. Can you beat that?`, url = 'https://aboudirazzo.uk/retrospect/'; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: 'Retrospect', text: words, url }); await copy(`${words} ${url}`); swap(note, el('span', { textContent: 'Copied. Send it to a friend' })); } catch (x) { if (x.name !== 'AbortError') swap(note, el('span', { textContent: 'Could not share that here' })); } }, 'square', 'Share your score');
      onward(hold, el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: got }), el('p', { textContent: 'in a row' }), el('small', { textContent: top ? record ? `Your best yet! It was ${record}` : 'Your first score. Now beat it' : got === record && got ? 'Level with your best' : record ? `Your best is ${record}` : 'They start easy. Have another go' }), got ? btn(`Can a friend beat ${got}?`, () => app.open('drill', 'streak:' + got, true), 'friend') : null));
      act(btn('Done', () => app.back('practice')), got ? share : null, btn('Go again', () => app.open('drill', 'streak', true), 'go fill'));
    }
    function end() { if (!text) D.practised(); back = () => turnTo(n, end); at = n; prior.hidden = false; prior.disabled = false; later.hidden = true; extra.replaceChildren();
      const away = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && src === 'today', all = marks.every(m => m === 'ok'), days = D.run(), top = H.habits(recs()).map(s => [s, H.trend(recs(), s.kind)]).filter(([, t]) => t && t.now < t.before)[0], aim = H.goal(user()); count.textContent = ''; head.replaceChildren(); note.replaceChildren();
      onward(hold, el('div', { className: 'done-all' }, el('b', { className: 'serif', textContent: good() ? `${good()} of ${total}` : `${total} done` }), el('p', { textContent: all ? 'right first time. Perfect!' : good() ? 'right first time' : 'A tough set' }), all || pat ? null : el('small', { textContent: marks.some((m, i) => m !== 'ok' && !queue[i].puzzle) ? 'Your own missed ones come back tomorrow' : 'New ones tomorrow' }), src === 'today' && days.n > 1 ? el('p', { className: 'fire' }, icon('fire'), D.inARow(days)) : null, /^slip:/.test(src) && H.LESSON[src.slice(5)] ? lesson(src.slice(5), `Learn it: ${named(H.LESSON[src.slice(5)]).name}`) : pat ? standing(pat) : top ? el('div', { className: 'proof' }, el('b', { textContent: `${top[0].text} less often` }), change(top[0].kind)) : aim ? el('div', { className: 'aim' }, el('small', { textContent: `Goal for your next ${H.RUN} games` }), el('b', { textContent: H.GOALS[aim.kind] }), pips(aim.run)) : null, away ? el('small', { textContent: 'Add Retrospect to your Home Screen. Your iPhone may clear your progress otherwise.' }) : null));
      act(btn('Done', () => app.back(home[1])), btn('Five more', () => app.open('drill', pat ? src : 'more', true), 'go fill'));
    }
    next();
  }
  const { scout, games: theirs } = scouting(app, { tally, wdl }); const { guess, ...lessons } = patterns({ ...app, practised: D.practised }); return { daily: daily(app, teach), level: level(app), persona: persona(app), warm, replay, guess: id => guess(id, replay), moments, scout, map: mapping(app, theirs), style, practice: menu, slips, chances, openings, opening, time, drill, dare, ...lessons, ...year(app) };
}
