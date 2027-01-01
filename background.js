import { finishedGames, latestGames, runningGames, isGame } from './lib/games.js';
import * as lichess from './lib/lichess.js';

// Every Chess.com and Lichess page gets a small tab on its right edge. It sits idle until it is pulled out, or until the game in that
// browser tab has ended. "Ended" means Chess.com lists it as finished in its published data. Nothing is analysed before that.
// Besides a tab's address and title, the page is used for two things. One is noticing that the end-of-game pop-up is showing
// (only that it is there, see OVER). The other is taking a finished
// game through Share, which is off until you turn it on in Settings and accept the risk (pageImport).
const PAGE = chrome.runtime.getURL('overlay.html');
const TAB = 52; // width of the column the tab stands in; the same number is in overlay.css
const SHAPES = { a: [52, 236], b: [52, 52], c: [52, 52], d: [34, 176], f: [50, 210] }; // width and height of each tab; the same as in overlay.js

const frame = async (tabId, mode, src = '') => {
  const { size, board, tab } = await chrome.storage.local.get(['size', 'board', 'tab']); // the size you dragged it to, as shares of the window, and which of the two larger sizes you last used
  return (await chrome.scripting.executeScript({ target: { tabId }, func: place, args: [mode, src, TAB, size || null, board || null, SHAPES[tab] || SHAPES.c] }))[0]?.result;
};
// Runs in the browser tab. Adds, slides or removes one frame on top of the page and touches nothing else.
// The frame is a drawer on the right edge: pushed in, only its tab shows. When a review is ready
// or a game ends it peeks out with just the numbers. Returns its size: 'max', 'full', 'mid', 'peek', 'small' or 'none'.
// 'mid' is one column with the board, 'full' has the board beside the moves, 'max' fills the window, and 'board' is whichever of those was last used.
// 'plan:' and a size only answers how large that would be, so the panel can prepare its own movement. 'still:' and a size goes there without one.
// 'open' is the size it last had, 'remove' takes it away. 'icon', the toolbar button, hides it, tab and all,
// until it is pressed again or the next game ends.
function place(mode, src, tab, saved, board, shape) {
  const here = location.origin + location.pathname;
  let f = document.getElementById('retrospect-overlay');
  if (f && f.dataset.at !== here) { f.remove(); f = null; } // left over from the page before
  if (saved && !(saved.w > 0 && saved.h > 0)) saved = null; // version 1.2 kept it in another form
  const least = { w: 480 + tab, h: 640 }, most = () => innerHeight - 20, widest = () => innerWidth * .98;
  // Chess.com's end-of-game pop-up. Never matched to anything inside it, or to the board.
  const OVER = '.game-over-modal-shell-container,.game-over-modal-content,.game-over-modal-container,.game-over-modal-component,.game-over-modal,[data-cy="game-over-modal"],[data-cy="game-over-modal-content"]';
  // The frame itself is always as large as the panel can get, and see-through. Only this much of it shows and takes clicks: the tab
  // and the panel, w by h, on its right side. So the frame never changes size, which the browser would show as a jump.
  const W = () => +f.dataset.w, H = () => +f.dataset.h;
  const cut = (w, h) => {
    const tw = +f.dataset.tw || shape[0], th = +f.dataset.th || shape[1];
    const x = `calc(100% - ${w - tab + tw}px)`, b = `calc(100% - ${w - tab}px)`, up = `calc(50% - ${h / 2}px)`, down = `calc(50% + ${h / 2}px)`, top = `calc(50% - ${th / 2}px)`, end = `calc(50% + ${th / 2}px)`;
    f.style.clipPath = `polygon(${x} ${top},${b} ${top},${b} ${up},100% ${up},100% ${down},${b} ${down},${b} ${end},${x} ${end})`;
  };
  const share = () => chrome.runtime.sendMessage({ box: [W(), H()] }).catch(() => {}); // the panel inside takes the same size
  const take = (w, h) => { f.dataset.w = w; f.dataset.h = h; cut(w, h); share(); };
  // Slides without the page's help, so it stays smooth while the page is busy. A press eases out; letting go of a drag carries on
  // at the speed your hand had, like a spring with no bounce. A new grab can stop it anywhere.
  let at = 0; const still = () => f.getAnimations().forEach(a => a.cancel()); // also one begun by an earlier call
  const halt = () => { at = new DOMMatrix(getComputedStyle(f).transform).m41; still(); f.style.transform = `translateX(${at}px)`; };
  const settle = (away, speed) => {
    const rest = away ? `translateX(${W() - tab}px)` : 'none', to = away ? W() - tab : 0; still(); f.style.transform = rest;
    if (!f.isConnected || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const w = 14, a = at - to, b = (speed || 0) + w * a, shift = v => ({ transform: `translateX(${v}px)` });
    const steps = speed === undefined ? [shift(at), shift(to)] : Array.from({ length: 31 }, (_, i) => { const t = i / 30 * .6; return shift(i === 30 ? to : Math.max(0, to + (a + b * t) * Math.exp(-w * t))); });
    f.animate(steps, speed === undefined ? { duration: away ? 320 : 520, easing: 'cubic-bezier(.22,1,.36,1)' } : { duration: 600 });
  };
  // A size you dragged it to stands in for the medium or the full one, whichever it is closer to.
  const wide = () => Math.min(1180 + tab, widest());
  const level = () => { const w = saved ? saved.w * innerWidth : 0; return !w ? 'full' : w > widest() - 24 && widest() > wide() + 24 ? 'max' : w < wide() * .85 ? 'mid' : 'full'; };
  const bigger = () => f.dataset.board || board || level(), held = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const measure = size => {
    const [w, h] = size === 'peek' ? [Math.min(440 + tab, widest()), held(+f.dataset.fit || 0, 640, most())] // as tall as what is in it; the same least height is in overlay.js
      : size === 'max' ? [widest(), most()] : saved && level() === size ? [held(saved.w * innerWidth, least.w, widest()), held(saved.h * innerHeight, least.h, most())] : [Math.min((size === 'mid' ? 560 : 1180) + tab, widest()), most()];
    return { size, w, h };
  };
  const wear = size => { const { w, h } = measure(size); take(w, h); };
  // The sizes from small to large, without those that would look the same as the one before.
  const stages = () => ['peek', 'mid', 'full', 'max'].map(measure).filter((s, i, all) => !i || s.w > all[i - 1].w + 24);
  const plan = want => {
    const all = stages(), now = Math.max(0, all.findIndex(s => s.size === f.dataset.size)), to = want === 'bigger' ? all[now + 1] : want === 'smaller' ? all[now - 1] : want === 'now' ? measure(f.dataset.size) : measure(want === 'board' ? bigger() : want);
    return to ? { ...to, more: all.some(s => s.w > to.w + 24), less: to.size !== 'peek' } : null;
  };
  const chosen = size => { f.dataset.size = f.dataset.last = size; if (size !== 'peek') { f.dataset.board = size; if (board !== size) chrome.storage.local.set({ board: board = size }); } };
  const slide = (size, speed) => {
    if (size === 'board') size = bigger();
    const shown = f.style.display === 'none' ? 0 : f.isConnected ? W() - new DOMMatrix(getComputedStyle(f).transform).m41 : tab;
    f.style.display = ''; if (size !== 'small') { wear(size); chosen(size); }
    f.dataset.size = size; if (f.isConnected) { at = W() - shown; f.style.transform = `translateX(${at}px)`; } // carry on from where it is
    settle(size === 'small', speed); if (size === 'small') f.blur(); else if (size !== 'peek') f.focus();
  };
  if (f) {
    if (mode === 'remove') { f.remove(); return 'none'; }
    if (mode === 'icon' && f.style.display !== 'none') { f.style.display = 'none'; return f.dataset.size = 'none'; }
    const [how, what] = mode.split(':'); if (how === 'plan') return plan(what);
    if (how === 'still') { still(); f.style.transform = 'none'; wear(what); chosen(what); return what; }
    if (mode === 'where') { f.dataset.ready = 1; share(); } // its script is running and can be told things
    if (mode === 'open' || mode === 'icon') slide(f.dataset.last); else if (['max', 'full', 'mid', 'board', 'small', 'peek'].includes(mode)) slide(mode);
    return f.dataset.size;
  }
  if (mode !== 'icon' && mode !== 'auto') return 'none';
  f = document.createElement('iframe'); f.id = 'retrospect-overlay'; f.src = src; f.title = 'Retrospect'; f.dataset.at = here;
  f.style.cssText = 'position:fixed;top:0;bottom:0;right:0;margin:auto 0;width:98vw;height:calc(100vh - 20px);border:0;background:none;color-scheme:normal;z-index:2147483647';
  slide('peek'); if (mode === 'auto') slide('small');
  f.onload = () => { if (f.dataset.size !== 'small') f.focus(); }; // so the arrow keys work straight away
  document.documentElement.append(f);
  // Dragging the tab or an edge. The pointer soon leaves the frame, so a clear sheet over the page follows it from there.
  let start = null, by = 0, due = 0; const sheet = document.createElement('div'); sheet.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none';
  const pull = ([x, y]) => {
    if (!start || !(by || Math.abs(x - start.x) > 5 || Math.abs(y - start.y) > 5)) return;
    const first = !by; by = x - start.x || by || 1;
    if (start.edge) { // resizing: the right side stays put and the panel stays centred, so height changes by twice the distance
      if (start.edge !== 'bottom') f.dataset.w = held(start.w + start.x - x, least.w, widest());
      if (start.edge !== 'left') f.dataset.h = held(start.h + 2 * (y - start.y), least.h, most());
      f.style.clipPath = 'none'; if (!due) due = requestAnimationFrame(() => { due = 0; share(); });
      return;
    }
    const room = W() - tab, now = performance.now();
    if (first) { halt(); start.at = new DOMMatrix(getComputedStyle(f).transform).m41; start.path = []; } // grabbed wherever it is now
    at = Math.max(0, Math.min(room, start.at + by)); f.style.transform = `translateX(${at}px)`; start.path = [...start.path.filter(p => now - p[0] < 80), [now, at]];
  };
  const drop = () => {
    if (!start) return; const { edge, path = [] } = start; start = null; sheet.remove(); if (!by) return;
    if (edge) { take(W(), H()); saved = { w: W() / innerWidth, h: H() / innerHeight }; chrome.storage.local.set({ size: saved }); chosen(level()); chrome.runtime.sendMessage({ size: f.dataset.size }).catch(() => {}); return; }
    // A flick counts for where it was heading, not only for how far it got.
    const now = performance.now(), [a, z] = [path[0], path.at(-1)], speed = a && now - z[0] < 80 && z[0] - a[0] > 8 ? (z[1] - a[1]) / (z[0] - a[0]) * 1000 : 0, end = at + speed * .099, room = W() - tab;
    if (f.dataset.size === 'small') slide(end < room - 80 ? f.dataset.last : 'small', speed); else { slide(end > 80 ? 'small' : f.dataset.size, speed); if (by < -80 && f.dataset.size === 'peek') { chrome.runtime.sendMessage({ flow: 'board' }).catch(() => {}); return; } } chrome.runtime.sendMessage({ size: f.dataset.size }).catch(() => {});
  };
  sheet.onpointermove = e => e.buttons ? pull([e.screenX, e.screenY]) : drop(); sheet.onpointerup = sheet.onpointercancel = drop;
  // While the tab shows its name: the panel is not always told that the pointer has left it, so a pointer moving over the page says so.
  const away = () => { removeEventListener('pointermove', away, true); chrome.runtime.sendMessage({ away: true }).catch(() => {}); };
  const hear = msg => {
    if (msg?.grab) { start = { x: msg.grab[0], y: msg.grab[1], edge: msg.edge, w: W(), h: H() }; by = 0; sheet.style.cursor = { left: 'ew-resize', bottom: 'ns-resize', corner: 'nesw-resize' }[msg.edge] || 'grabbing'; f.before(sheet); }
    else if (msg?.pull) pull(msg.pull); else if (msg?.drop) drop();
    else if (msg?.tab) { [f.dataset.tw, f.dataset.th] = msg.tab; removeEventListener('pointermove', away, true); if (msg.out) addEventListener('pointermove', away, true); if (f.style.clipPath !== 'none') cut(W(), H()); } // the shape of the tab
    else if (msg?.hold) cut(...msg.hold); // room for a movement inside the panel
    else if (msg?.fit) { f.dataset.fit = msg.fit; if (f.dataset.size === 'peek') wear('peek'); }
    else if (msg?.reset) { saved = null; chrome.storage.local.remove('size').then(() => chrome.runtime.sendMessage({ flow: 'now' })).catch(() => {}); }
  };
  chrome.runtime.onMessage.addListener(hear);
  const refit = () => { if (f.dataset.size === 'none') return; const small = f.dataset.size === 'small'; wear(small ? f.dataset.last : f.dataset.size); if (small) { still(); f.style.transform = `translateX(${W() - tab}px)`; } }; addEventListener('resize', refit);
  // Moving to another page, such as a new game, switches it off. A fresh tab takes its place.
  // The same timer notices the end-of-game pop-up. It must be gone for three seconds before it counts as a new one.
  let over = false, gone = 0;
  const timer = setInterval(() => {
    if (f.isConnected && location.origin + location.pathname !== here) f.remove();
    if (!f.isConnected) { clearInterval(timer); sheet.remove(); removeEventListener('pointermove', away, true); removeEventListener('resize', refit); chrome.runtime.onMessage.removeListener(hear); return; }
    if (!f.dataset.ready) return;
    if ([...document.querySelectorAll(OVER)].some(e => e.offsetWidth > 99 && e.offsetHeight > 99)) { gone = 0; if (!over) { over = true; chrome.runtime.sendMessage({ over: true }).catch(() => {}); } }
    else if (over && ++gone > 9) over = false;
  }, 300);
  return f.dataset.size;
}

// Pages on Lichess whose address looks like a game's: eight letters.
const PAGES = /^(analysis|practice|training|streamer|timeline|settings|password|features|tutorial|ublog|donation|patronage)$/i;
// The game an address points to, or null when it is on neither site.
function locate(address) {
  let url; try { url = new URL(address); } catch { return null; }
  if (url.hostname === 'lichess.org') { // a game is eight characters, or twelve when it is yours
    const id = /^\/([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(?:white|black))?\/?$/.exec(url.pathname)?.[1] || '', game = id && !PAGES.test(id) ? id : '';
    return { play: !!game, id: game, kind: 'lichess' };
  }
  if (!/^(www\.)?chess\.com$/.test(url.hostname)) return null;
  const play = /^\/(play|game|live)\b/.test(url.pathname), id = /\/(\d{6,})(?:[/?#]|$)/.exec(url.pathname + '/')?.[1] || '';
  return { play, id, kind: /daily/.test(url.pathname) ? 'daily' : /live/.test(url.pathname) ? 'live' : play && !id ? 'play' : '' }; // 'play': a board whose address does not say which game
}
const address = (at, begin) => `${PAGE}#${at.kind}-${at.id}${begin ? '-now' : ''}`;
const tell = msg => chrome.runtime.sendMessage(msg).catch(() => {}); // nobody listens while the frame is still loading

chrome.action.onClicked.addListener(async tab => {
  const at = locate(tab.url);
  if (!at) { chrome.tabs.create({ url: PAGE }); return; }
  tell({ size: await frame(tab.id, 'icon', address(at)), tabId: tab.id });
});
// The frame asks to move, or with 'where' only asks how it is placed. The answer is its new place.
chrome.runtime.onMessage.addListener((msg, sender, answer) => {
  if (msg === 'import' && sender.tab) {
    chrome.storage.local.get('pageImport').then(s => s.pageImport === true ? chrome.scripting.executeScript({ target: { tabId: sender.tab.id }, func: copyFromShare }) : [{ result: { missing: 'permission in Settings' } }]).then(r => answer(r[0]?.result), () => answer({ missing: 'page' })); return true;
  }
  if (!/^(small|open|where|((plan|still):)?(peek|mid|full|max|board)|plan:(bigger|smaller|now))$/.test(msg) || !sender.tab) return;
  frame(sender.tab.id, msg).then(answer, () => answer('none')); return true;
});

// Import current: run by its button, by Analyse, or after a game when Analyse automatically is on. Does what you would do by hand: opens Share, picks PGN, turns timestamps on,
// copies the text and closes Share again. Returns { pgn } or { missing: the part it could not find }.
async function copyFromShare() {
  const find = (list, ok = () => true) => [...document.querySelectorAll(list)].find(e => ok(e)), pause = ms => new Promise(done => setTimeout(done, ms));
  const until = async (look, ms = 4000) => { for (const end = Date.now() + ms; ;) { const got = look(); if (got || Date.now() > end) return got; await pause(80); } };
  // Best first. The icon and the data-cy names are the same in every language; the label "Share" is only there in English.
  const SHARE = ['[data-cy="sidebar-share-icon"]', '[data-cy="analysis-secondary-controls-menu-open-share"]', '[data-cy="share-button"]', 'button.share-button-component', '#shareMenuButton', 'button[aria-label="Share"]', 'button:has([data-glyph="graph-nodes-share"])'];
  const seen = e => e.checkVisibility(), shareButton = ok => SHARE.map(s => find(s, ok)).find(Boolean);
  const TEXT = 'textarea.share-menu-tab-pgn-textarea,.share-menu-tab-pgn-textarea textarea,textarea[name="pgn"],textarea[aria-label="PGN"]', TAB = '#tab-pgn,[data-cy="pgn-tab-button"],[data-tab="pgn"]';
  const box = () => find(TEXT), wasOpen = !!box();
  if (!wasOpen) {
    // The page may still be drawing its buttons, or keep Share in its "more" menu. One that is there but hidden comes last.
    let share = await until(() => shareButton(seen), 2000);
    if (!share) { find('.game-controls-secondary-more > button,.game-controls-secondary-button > button')?.click(); share = await until(() => shareButton(seen), 1500) || shareButton(); }
    if (!share) return { missing: 'Share button' };
    share.click();
    const tab = await until(() => box() || find(TAB) || find('dialog button,[role="dialog"] button,[role="tab"],[class*="share-menu"] button', e => e.textContent.trim() === 'PGN'));
    if (!tab) return { missing: 'PGN tab' };
    if (tab !== box()) tab.click();
  }
  const close = () => { if (!wasOpen) ['.share-menu-component [aria-label="Close"]', '[class*="share-menu"] [aria-label="Close"]', 'dialog [aria-label="Close"]', '[role="dialog"] [aria-label="Close"]', '.cc-close-button-component', '.ui_outside-close-component'].map(s => find(s)).find(Boolean)?.click(); }; // Share's own button first, not the pop-up's
  if (!await until(() => box()?.value.trim())) { close(); return { missing: 'PGN text' }; }
  const named = e => /time ?stamp/i.test([e.id, e.name, e.getAttribute('aria-label'), ...[...e.labels || []].map(l => l.textContent), e.closest('label,[class*="timestamp"]')?.textContent].join(' '));
  const timed = () => /\[%(clk|timestamp) /.test(box()?.value || ''), switchFor = () => find('#tab-pgn-timestamps') || find('input[type="checkbox"],[role="switch"],[role="checkbox"]', named), stamps = timed() ? null : await until(switchFor, 1200);
  if (stamps && !(stamps.checked ?? stamps.getAttribute('aria-checked') === 'true')) { stamps.click(); await until(timed, 2000); }
  const pgn = box()?.value || ''; close();
  return pgn.trim() ? { pgn } : { missing: 'PGN text' };
}

// ---------- Noticing that a game has ended ----------
const MINUTE = 60000, GIVE_UP = 180 * MINUTE;
let queue = Promise.resolve(); // one step at a time, so two events never overwrite each other's notes
const inTurn = step => queue = queue.then(step).catch(() => {});
const watched = async () => (await chrome.storage.session.get('tabs')).tabs || {};
async function keep(tabs) {
  await chrome.storage.session.set({ tabs });
  // Three dots on the toolbar icon mean it is waiting for this tab's game to end.
  for (const [id, t] of Object.entries(tabs)) chrome.action.setBadgeText({ tabId: +id, text: t.done ? '' : '…' }).catch(() => {});
  const busy = Object.values(tabs).some(t => !t.done), on = await chrome.alarms.get('check');
  if (busy && !on) await chrome.alarms.create('check', { periodInMinutes: .5 }); else if (!busy && on) await chrome.alarms.clear('check');
}
async function follow(tabId, url) {
  const at = locate(url), tabs = await watched(), was = tabs[tabId];
  if (at) await frame(tabId, 'auto', address(at)).catch(() => {});
  if (!at?.play || at.kind === 'daily') { if (!was) return; delete tabs[tabId]; chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}); }
  else if (was && was.id === at.id) return;
  else tabs[tabId] = { ...at, since: Date.now(), done: false };
  await keep(tabs);
}
async function check() {
  const tabs = await watched(), { user } = await chrome.storage.local.get('user');
  for (const [key, t] of Object.entries(tabs)) {
    if (t.done || !user && t.kind !== 'lichess') continue;
    const tabId = +key, tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || locate(tab.url)?.id !== t.id) continue; // moved on, and its own event is on the way
    if (Date.now() - t.since > GIVE_UP) { t.done = true; continue; }
    if (t.kind === 'lichess') { await ended(tabId, t); continue; }
    const recent = g => g.end_time * 1000 > t.since - 2 * MINUTE, here = g => t.id ? isGame(g, t.kind, t.id) : recent(g);
    const game = (await latestGames(user, here)).find(here); if (!game) continue;
    // A game that was over long before the page opened is one being looked back at, so it waits for you to pull the tab.
    if (game.rules === 'chess' && recent(game) && !(await runningGames(user)).length) {
      const now = locate((await chrome.tabs.get(tabId).catch(() => null))?.url);
      if (now?.id !== t.id) continue;
      if (t.id) { await frame(tabId, 'auto', address(t, true)); tell({ begin: true, tabId }); }
      // This address does not say which game is on the board, and a new one may have begun. So only the dot is shown.
      else { tell({ news: true, tabId }); t.since = Date.now() + 2 * MINUTE; continue; }
    }
    t.done = true;
  }
  await keep(tabs);
}
// On Lichess the address always says which game it is, so one question is enough: is that game over?
async function ended(tabId, t) {
  const game = await lichess.byId(t.id).catch(() => undefined); if (game === undefined || game && !game.over) return; // no answer, or still being played
  t.done = true; if (!game || game.rules !== 'chess' || game.end_time * 1000 < t.since - 2 * MINUTE) return; // not a game, or one being looked back at
  if (locate((await chrome.tabs.get(tabId).catch(() => null))?.url)?.id !== t.id) return;
  await frame(tabId, 'auto', address(t, true)); tell({ begin: true, tabId });
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (tab.url && (info.url || info.status === 'complete')) inTurn(() => follow(tabId, tab.url)); });
chrome.tabs.onRemoved.addListener(tabId => inTurn(async () => { const tabs = await watched(); if (tabs[tabId]) { delete tabs[tabId]; await keep(tabs); } }));
// The alarm can only ring every 30 seconds, so each one looks three times, 10 seconds apart.
chrome.alarms.onAlarm.addListener(async () => {
  for (let n = 0; n < 3; n++) {
    if (n) await new Promise(ok => setTimeout(ok, 10000));
    await inTurn(check); if (!Object.values(await watched()).some(t => !t.done)) return;
  }
});
chrome.runtime.onInstalled.addListener(() => inTurn(async () => { for (const t of await chrome.tabs.query({ url: ['https://www.chess.com/*', 'https://lichess.org/*'] })) { await frame(t.id, 'remove').catch(() => {}); await follow(t.id, t.url); } }));
