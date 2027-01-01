// Practice in the panel. The screens are the phone site's own (lib/practice), kept apart from the panel's styles in a shadow root,
// and sized by the panel in place of the window.
import * as C from './lib/core.js';
import * as store from './store.js';
import { fitting } from './lib/fit.js';
import { el, calm } from './lib/practice/draw.js';
import { practice } from './lib/practice/practice.js';
import { playing } from './lib/practice/play.js';
import { exploring } from './lib/practice/explore.js';
import { foe, when, gameCard } from './lib/practice/cards.js';
import { next } from './lib/swap.js';
import { book } from './lib/openings.js';
import { learn, knows } from './lib/practice/habits.js';
const host = el('div', { className: 'practice-host' }), root = host.attachShadow({ mode: 'open' }), box = el('div', { id: 'app' });
// The phone's stylesheet, with the panel's size where it asks for the screen's.
const ready = Promise.all([store.ready, book(), fetch('lib/practice/site.css').then(r => r.text()).then(css => {
  css = css.replace(/:root\{/g, ':host{').replace(/html,body\{[^}]*\}|(^|\n)html\{[^}]*\}/g, '\n').replace(/\bbody\{/g, ':host{').replace(/(\d)dvh/g, '$1cqh').replace(/(\d)vw/g, '$1cqw').replace(/100vh/g, '100cqh')
    .replace(/@media\(orientation:landscape\) and \(max-height:539px\)/g, '@container(min-width:700px)').replace(/@media\(min-height:540px\),\(orientation:portrait\)/, '@container(max-width:699px)').replace(/@media\((min|max)-(height|width):/g, '@container($1-$2:');
  const own = `:host{display:block;height:100%;container-type:size}#app{height:100%!important}.view{max-width:none!important;padding-top:4px!important;box-shadow:none!important}.top{display:none}.top:has(.of){display:flex;height:26px;justify-content:flex-end}
    .practice .band{margin:4px 0 0;border-radius:18px;padding:16px 18px 18px}.practice .band h1{margin:0}.list,.menu{scrollbar-width:thin}button{transition:scale .15s,background-color .2s,border-color .2s}button:hover:not(:disabled){border-color:var(--accent)}
    @container(max-width:699px) and (max-height:580px){.slide{max-width:none;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-flow:row;column-gap:20px;align-content:center}.slide>*{grid-column:1}.slide>:nth-last-child(1):not(button,p,h1),.slide>:nth-last-child(2):not(p,small,h1){grid-area:1/2/6/3;align-self:center}.slide .huge{font-size:48px}.slide .long{font-size:32px}.bars{height:min(190px,38cqh);margin:0}.bestwin{width:min(200px,40cqh);margin:0}.slide>p{font-size:15px}.hero canvas,.persona .hero canvas{width:min(150px,34cqh);height:min(150px,34cqh);margin:0}.duo canvas{width:80px;height:80px}.runs{margin:0}.plays{gap:12px}.plays canvas{width:48px;height:48px}.plays b{font-size:20px}.slide>button,.slide>p button{margin-top:10px}}@container(max-width:699px) and (max-height:450px){.slide{gap:2px}.slide>.like,.slide>.ends{margin:0;font-size:13px}.slide>p button{min-height:40px;margin-top:6px}.slide .long{font-size:26px}.slide>p{font-size:14px;line-height:1.3}.plays b{font-size:16px}.plays small{font-size:13px}.plays canvas{width:40px;height:40px}.slide>small{font-size:15px}}
    @container(max-width:699px){.drill.drill{--b:min(100cqw - 32px,100cqh - 248px)}.drill.level.level{--b:min(100cqw - 32px,100cqh - 318px)}}@container(max-width:699px){.map.map.map{--b:min(100cqw - 32px,46cqh)}}
    @container(min-width:700px){.list,.menu{width:min(100%,760px);margin:0 auto}.scout>.quiet,.scout>.problem,.scout>.ask{width:min(100%,728px);margin-inline:auto!important}.view>h1{width:min(100%,728px);margin-inline:auto}.practice .band{width:min(100%,728px);margin-inline:auto}.drill.drill{--b:min(100cqh - 48px,100cqw - 400px);padding-inline:18px;grid-template:auto auto auto 1fr auto/calc(var(--b) + 32px) minmax(0,1fr)}.drill>.hold{background:var(--scene);border-radius:22px}.hold>.done-all{color:var(--on-field)}.done-all .aim,.done-all .proof{color:var(--ink)}.hold>.done-all small{color:inherit;opacity:.8}.drill>.acts{grid-row:5}.two-sides.two-sides{width:min(100%,728px);margin-inline:auto}.map.map.map{grid-template:auto auto auto auto minmax(0,1fr) auto/calc(var(--b) + 32px) minmax(0,1fr)}.map.map>.hold{grid-row:1/7}.map.map>.branches{grid-row:5;margin-inline:0;padding:0 2px 0 0}.map.map>.acts{grid-row:6}.slide.slide{max-width:880px;column-gap:56px}.slide .huge{font-size:92px}.slide .long{font-size:54px}.slide .bars{height:300px}.slide .bestwin{width:min(400px,56cqh);justify-self:end}.year .acts{width:min(100%,640px);margin-inline:auto}.drill .acts{align-self:end;padding-bottom:16px}}`;
  const sheet = new CSSStyleSheet(); sheet.replaceSync(css + own); root.adoptedStyleSheets = [sheet]; })]);
root.append(box); fitting(box);
export const repaint = () => root.querySelectorAll('canvas.crisp').forEach(c => c.paint());
// `lend` is what the panel gives: show, back, getEngine, games, look, pick. Answers with what opens a screen.
export function panel(lend) {
  let turn = 0, trail = [], games = null, leave = null; // where Back goes from the first screen, when not to the list of games
  const out = () => leave ? leave() : lend.pick(); const SCREENS = {};
  const app = {
    show(name, cls, ...kids) { turn++; const now = el('div', { className: `view ${name} ${cls}` }, ...kids); now.style.height = '100%'; lend.show(host); if (box.isConnected && box.firstElementChild && !calm.matches) next(box, now); else box.replaceChildren(now); },
    // Every new set on the board asks again whether a game has started since.
    async open(name, arg, replace) { if (name === 'games' || name === 'home') return lend.pick(); if (/^(drill|play|warm|replay|explore|ending|pattern|map|scout|guess|fame|squares|daily|level)$/.test(name)) { const was = turn; if (!await lend.free() || turn !== was) return; } if (replace) trail.pop(); trail.push([name, arg]); run(); }, back() { trail.pop(); trail.length ? run() : out(); },
    top: (text, to, cog) => { lend.back(trail.length > 1 ? 'Practice' : leave ? 'Review' : 'Other games', app.back); return el('div', { className: 'top' }); },
    lastView: () => box.firstElementChild, foe, when, gameCard: g => gameCard(g, x => lend.look(x)), look: (g, p) => { const was = [...trail]; lend.look(g, p, () => { trail = was; run(); }); },
    finish: lend.finish, source: lend.source, yearGames: lend.yearGames, user: lend.user, fetchGames: async () => games ??= await lend.games(), everyGame: () => games || [], rating: () => games?.find(g => g.rating)?.rating, getEngine: lend.getEngine, turn: () => turn,
    backfill(all, then) { let some = false; const rest = all.filter(g => !knows(g.key)), one = () => { const g = rest.shift(); if (!g) { if (some) then?.(); return; } try { const game = C.loadGame(g.pgn), had = store.get('look:' + C.gameId(game)); if (had) { learn(lend.judged(g, game, had.positions)); some = true; } } catch {} setTimeout(one, 20); }; setTimeout(one, 50); },
    answers(g, p) { try { const all = store.get('look:' + C.gameId(C.loadGame(g.pgn))).positions[p - 1], good = s => g.me === 'w' ? C.whiteChance(s) : 1 - C.whiteChance(s); return all.filter(s => good(all[0]) - good(s) < .03).map(s => s.pv[0]); } catch { return null; } },
    card: async o => { const { card, send } = await import('./lib/practice/card.js'); await send(await card(o, lend.user()), o.name, 'chess-personality', 'https://aboudirazzo.uk/retrospect/', `My chess personality: ${o.name}. What is yours?`); },
  };
  app.playing = playing(app); SCREENS.play = app.playing.play; SCREENS.explore = exploring(app); Object.assign(SCREENS, practice(app)); const { moments } = SCREENS; delete SCREENS.moments;
  const run = () => { const [name, arg] = trail.at(-1); (SCREENS[name] || SCREENS.practice)(arg); };
  return Object.assign(async (name = 'practice', arg, from) => { await ready; games = null; leave = from || null; trail = [[name, arg]]; box.replaceChildren(); run(); }, { moments });
}
