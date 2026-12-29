import { finishedGames, latestGames, runningGames, isGame } from './lib/games.js';

// Every chess.com page gets a small tab on its right edge. It sits idle until it is pulled out, or until the game in that
// browser tab has ended. "Ended" means Chess.com lists it as finished in its published data. Nothing is analysed before that.
// Besides a tab's address and title, one thing is noticed on the page: that the end-of-game pop-up is showing (only that it is there, see OVER).
const PAGE = chrome.runtime.getURL('overlay.html');
const TAB = 52; // width of the tab that stays on the edge of the screen; the same number is in overlay.css

const frame = async (tabId, mode, src = '') => {
  const { size } = await chrome.storage.local.get('size'); // the size you dragged it to, as shares of the window
  return (await chrome.scripting.executeScript({ target: { tabId }, func: place, args: [mode, src, TAB, size || null] }))[0]?.result;
};
// Runs in the browser tab. Adds, slides or removes one frame on top of the page and touches nothing else.
// The frame is a drawer on the right edge: pushed in, only its tab shows. When a review is ready
// or a game ends it peeks out with just the numbers. Returns its size: 'full', 'peek', 'small' or 'none'.
// 'open' is the size it last had, 'remove' takes it away. 'icon', the toolbar button, hides it, tab and all,
// until it is pressed again or the next game ends.
function place(mode, src, tab, saved) {
  const here = location.origin + location.pathname;
  let f = document.getElementById('retrospect-overlay');
  if (f && f.dataset.at !== here) { f.remove(); f = null; } // left over from the page before
  if (saved && !(saved.w > 0 && saved.h > 0)) saved = null; // version 1.2 kept it in another form
  const least = { w: 480 + tab, h: 640 }, most = 'calc(100vh - 20px)';
  // Chess.com's end-of-game pop-up. Never matched to anything inside it, or to the board.
  const OVER = '.game-over-modal-shell-container,.game-over-modal-content,.game-over-modal-container,.game-over-modal-component,.game-over-modal,[data-cy="game-over-modal"],[data-cy="game-over-modal-content"]';
  const snug = () => `clamp(240px,${f.dataset.fit || 600}px,${most})`; // the small panel is as tall as what is in it
  // Slides like a spring with no bounce. It keeps the speed your hand left it with, and a new grab can stop it anywhere.
  let at = 0, frame = 0;
  const settle = (away, speed = 0) => {
    cancelAnimationFrame(frame); const rest = away ? `translateX(calc(100% - ${tab}px))` : 'none', to = away ? f.offsetWidth - tab : 0;
    if (!f.isConnected || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { f.style.transform = rest; return; }
    const w = 20, a = at - to, b = speed + w * a, from = performance.now();
    const step = now => {
      const t = Math.max(0, now - from) / 1000, off = (a + b * t) * Math.exp(-w * t); at = Math.max(0, to + off);
      if (t > .1 && Math.abs(off) < .5 || t > 1) f.style.transform = rest; else { f.style.transform = `translateX(${at}px)`; frame = requestAnimationFrame(step); }
    };
    frame = requestAnimationFrame(step);
  };
  const slide = (size, speed) => {
    const shown = f.style.display === 'none' ? 0 : f.isConnected ? f.offsetWidth - new DOMMatrix(getComputedStyle(f).transform).m41 : tab;
    f.style.display = ''; if (size !== 'small') f.dataset.last = size;
    if (size === 'peek') { f.style.width = `min(${440 + tab}px,98vw)`; f.style.height = snug(); }
    if (size === 'full') { f.style.width = saved ? `clamp(${least.w}px,${saved.w * 100}vw,98vw)` : `min(${1180 + tab}px,98vw)`; f.style.height = saved ? `clamp(${least.h}px,${saved.h * 100}vh,${most})` : most; }
f.dataset.size = size; if (f.isConnected) { at = f.offsetWidth - shown; f.style.transform = `translateX(${at}px)`; } // carry on from where it is
    settle(size === 'small', speed); if (size === 'full') f.focus(); else if (size === 'small') f.blur();
  };
  if (f) {
    if (mode === 'remove') { f.remove(); return 'none'; }
    if (mode === 'icon' && f.style.display !== 'none') { f.style.display = 'none'; return f.dataset.size = 'none'; }
    if (mode === 'where') f.dataset.ready = 1; // its script is running and can be told things
    if (mode === 'open' || mode === 'icon') slide(f.dataset.last); else if (['full', 'small', 'peek'].includes(mode)) slide(mode);
    return f.dataset.size;
  }
  if (mode !== 'icon' && mode !== 'auto') return 'none';
  f = document.createElement('iframe'); f.id = 'retrospect-overlay'; f.src = src; f.title = 'Retrospect'; f.dataset.at = here;
  // The outline is the tab plus the panel, so the page stays clickable everywhere else.
  const top = 'calc(50% - 118px)', end = 'calc(50% + 118px)', x = tab + 'px';
  f.style.cssText = `position:fixed;top:0;bottom:0;right:0;margin:auto 0;border:0;background:none;color-scheme:normal;z-index:2147483647;clip-path:polygon(0 ${top},${x} ${top},${x} 0,100% 0,100% 100%,${x} 100%,${x} ${end},0 ${end})`;
  slide('peek'); if (mode === 'auto') slide('small');
  f.onload = () => { if (f.dataset.size !== 'small') f.focus(); }; // so the arrow keys work straight away
  document.documentElement.append(f);
  // Dragging the tab or an edge. The pointer soon leaves the frame, so a clear sheet over the page follows it from there.
  let start = null, by = 0; const sheet = document.createElement('div'); sheet.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none';
  const pull = ([x, y]) => {
    if (!start || !(by || Math.abs(x - start.x) > 5 || Math.abs(y - start.y) > 5)) return;
    const first = !by; by = x - start.x || by || 1;
    if (start.edge) { // resizing: the right side stays put and the panel stays centred, so height changes by twice the distance
      if (start.edge !== 'bottom') f.style.width = `clamp(${least.w}px,${start.w + start.x - x}px,98vw)`;
      if (start.edge !== 'left') f.style.height = `clamp(${least.h}px,${start.h + 2 * (y - start.y)}px,${most})`;
      return;
    }
    const room = f.offsetWidth - tab, now = performance.now();
    if (first) { cancelAnimationFrame(frame); start.at = new DOMMatrix(getComputedStyle(f).transform).m41; start.path = []; } // grabbed wherever it is now
    at = Math.max(0, Math.min(room, start.at + by)); f.style.transform = `translateX(${at}px)`; start.path = [...start.path.filter(p => now - p[0] < 80), [now, at]];
  };
  const drop = () => {
    if (!start) return; const { edge, path = [] } = start; start = null; sheet.remove(); if (!by) return;
    if (edge) { saved = { w: f.offsetWidth / innerWidth, h: f.offsetHeight / innerHeight }; chrome.storage.local.set({ size: saved }); return; }
    // A flick counts for where it was heading, not only for how far it got.
    const now = performance.now(), [a, z] = [path[0], path.at(-1)], speed = a && now - z[0] < 80 && z[0] - a[0] > 8 ? (z[1] - a[1]) / (z[0] - a[0]) * 1000 : 0, end = at + speed * .099, room = f.offsetWidth - tab;
    if (f.dataset.size === 'small') slide(end < room - 80 ? f.dataset.last : 'small', speed); else slide(end > 80 ? 'small' : by < -80 ? 'full' : f.dataset.size, speed); chrome.runtime.sendMessage({ size: f.dataset.size }).catch(() => {});
  };
  sheet.onpointermove = e => e.buttons ? pull([e.screenX, e.screenY]) : drop(); sheet.onpointerup = sheet.onpointercancel = drop;
  const hear = msg => {
    if (msg?.grab) { start = { x: msg.grab[0], y: msg.grab[1], edge: msg.edge, w: f.offsetWidth, h: f.offsetHeight }; by = 0; sheet.style.cursor = { left: 'ew-resize', bottom: 'ns-resize', corner: 'nesw-resize' }[msg.edge] || 'grabbing'; f.before(sheet); }
    else if (msg?.pull) pull(msg.pull); else if (msg?.drop) drop();
    else if (msg?.fit) { f.dataset.fit = msg.fit; if (f.dataset.size === 'peek') f.style.height = snug(); }
    else if (msg?.reset) { saved = null; chrome.storage.local.remove('size'); slide('full'); }
  };
  chrome.runtime.onMessage.addListener(hear);
  // Moving to another page, such as a new game, switches it off. A fresh tab takes its place.
  // The same timer notices the end-of-game pop-up. It must be gone for three seconds before it counts as a new one.
  let over = false, gone = 0;
  const timer = setInterval(() => {
    if (f.isConnected && location.origin + location.pathname !== here) f.remove();
    if (!f.isConnected) { clearInterval(timer); sheet.remove(); chrome.runtime.onMessage.removeListener(hear); return; }
    if (!f.dataset.ready) return;
    if ([...document.querySelectorAll(OVER)].some(e => e.offsetWidth > 99 && e.offsetHeight > 99)) { gone = 0; if (!over) { over = true; chrome.runtime.sendMessage({ over: true }).catch(() => {}); } }
    else if (over && ++gone > 9) over = false;
  }, 300);
  return f.dataset.size;
}

// The game a chess.com address points to, or null when it is not a chess.com page.
function locate(address) {
  let url; try { url = new URL(address); } catch { return null; }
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
  if (!['small', 'peek', 'full', 'open', 'where'].includes(msg) || !sender.tab) return;
  frame(sender.tab.id, msg).then(answer, () => answer('none')); return true;
});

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
  if (user) for (const [key, t] of Object.entries(tabs)) {
    if (t.done) continue;
    const tabId = +key, tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || locate(tab.url)?.id !== t.id) continue; // moved on, and its own event is on the way
    if (Date.now() - t.since > GIVE_UP) { t.done = true; continue; }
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
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (tab.url && (info.url || info.status === 'complete')) inTurn(() => follow(tabId, tab.url)); });
chrome.tabs.onRemoved.addListener(tabId => inTurn(async () => { const tabs = await watched(); if (tabs[tabId]) { delete tabs[tabId]; await keep(tabs); } }));
// The alarm can only ring every 30 seconds, so each one looks three times, 10 seconds apart.
chrome.alarms.onAlarm.addListener(async () => {
  for (let n = 0; n < 3; n++) {
    if (n) await new Promise(ok => setTimeout(ok, 10000));
    await inTurn(check); if (!Object.values(await watched()).some(t => !t.done)) return;
  }
});
chrome.runtime.onInstalled.addListener(() => inTurn(async () => { for (const t of await chrome.tabs.query({ url: 'https://www.chess.com/*' })) { await frame(t.id, 'remove').catch(() => {}); await follow(t.id, t.url); } }));
