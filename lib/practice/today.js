// What you practise: Today's five and every other set. Your own mistakes come first, and puzzles fill the gaps.
// The puzzles are a small pack of Lichess's (CC0), picked for the slips in habits.js. Nothing here needs the engine.
import { Chess } from '../chess.js';
import * as H from './habits.js';
import * as store from '../../store.js';
import { practised } from './days.js';
export const FIVE = 5;
const day = (t = Date.now()) => new Date(t).toLocaleDateString('sv'), SEEN = 700;
let pack = null;
const puzzles = () => pack ??= fetch(new URL('puzzles.json', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { pack = null; return []; });
let drawer = null; // the ones for Tactics, one pattern each
const sorted = () => drawer ??= fetch(new URL('patterns.json', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { drawer = null; return []; });
// Which puzzles train which slip.
const TRAINS = { taken: ['threat', 'free'], trade: ['trade'], threat: ['threat'], fork: ['fork'], mated: ['mate', 'threat'], mate: ['mate'], free: ['free'], lead: ['lead'] };

// ---------- How hard: starts from your Chess.com rating, then follows how you do ----------
const clamp = n => Math.max(450, Math.min(2350, Math.round(n)));
const level = start => store.get('level') ?? clamp((start || 900) - 50);
export const harder = (e, ok) => { if (e.puzzle) store.set('level', clamp(level(e.rating) + (ok ? 35 : -45))); };

// A puzzle as something to solve: their move, then your answer, and sometimes a little more.
function solve(raw) {
  const [id, start, moves, rating, kind] = raw;
  const c = new Chess(start), [first, ...line] = moves.split(' '), before = c.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] });
  return { puzzle: true, raw, id, rating, kind, before, fen: c.fen(), best: line[0], line, me: c.turn() };
}
// ---------- A position as a link: the board and its good answers, and nothing about you ----------
const pack64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), open64 = s => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
export const link = (e, good) => `${/^http/.test(location.protocol) ? location.origin + location.pathname : 'https://aboudirazzo.uk/retrospect/'}#try=${pack64(e.puzzle ? 'z' + JSON.stringify(e.raw) : JSON.stringify([e.fen, good?.length ? good : [e.best]]))}`;
export function dare(text) {
  try { const s = open64(text); if (s[0] === 'z') { const e = solve(JSON.parse(s.slice(1))), c = new Chess(e.fen); e.line.forEach(u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); return { ...e, dare: true }; }
    const [fen, good] = JSON.parse(s), c = new Chess(fen); good.forEach(u => { new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); }); return { dare: true, fen, best: good[0], line: [good[0]], good, me: c.turn() }; } catch { return null; }
}
// ---------- A puzzle you missed comes back: the next day, then after 3 and 10 more, until it has gone right each time ----------
const DAY = 864e5, WAIT = [3, 10], owed = () => store.get('again', []);
export function tried(e, ok) {
  if (!e.puzzle || e.dare) return; const list = owed(), was = list.find(x => x.z[0] === e.id), rest = list.filter(x => x !== was);
  if (!ok) store.set('again', [...rest, { z: e.raw, n: 0, at: Date.now() + DAY }].slice(-40)); else if (was && was.at <= Date.now() + DAY / 2) store.set('again', was.n < WAIT.length ? [...rest, { z: was.z, n: was.n + 1, at: Date.now() + WAIT[was.n] * DAY }] : rest);
}
const back = n => owed().filter(x => day(x.at) <= day()).sort((a, b) => a.at - b.at).slice(0, Math.max(0, n)).map(x => x.z);
const own = e => ({ ...e, me: e.g.me, line: [e.best] });
// The unseen puzzles nearest your level: up to `most` for your weak spot, then whatever is nearest.
async function pick(n, kinds, start, not = new Set(), most = n, from) {
  if (n < 1) return []; const all = from || await puzzles(), seen = new Set(store.get('seen', [])), at = level(start), out = [], near = list => list.sort((a, b) => Math.abs(a[3] - at) - Math.abs(b[3] - at)).slice(0, 14);
  const take = list => { if (list.length) { const [one] = list.splice(Math.random() * list.length | 0, 1); out.push(one); not.add(one[0]); } }, free = () => all.filter(p => !seen.has(p[0]) && !not.has(p[0]));
  const weak = near(free().filter(p => kinds?.includes(p[4]))); while (weak.length && out.length < most && out.length < n) take(weak);
  const rest = near(free()); while (rest.length && out.length < n) take(rest);
  store.set('seen', [...seen, ...out.map(p => p[0])].slice(-SEEN)); return out.sort((a, b) => a[3] - b[3]);
}
const weakest = list => TRAINS[H.habits(list)[0]?.kind];

// ---------- Today's five. The same ones all day, and it remembers how far you got. ----------
const kept = who => { const t = store.get('today'); return t && t.day === day() && t.who === who ? t : null; };
// How many are left today, without choosing them yet.
export const left = who => { const t = kept(who); return t ? t.items.length - t.marks.length : FIVE; };
export const mark = (who, i, cls) => { const t = kept(who); if (t && i === t.marks.length) { t.marks.push(cls); store.set('today', t); if (t.marks.length === t.items.length) practised(); } };
export async function set(src, who, list, start) {
  const [what, arg] = [src.split(':')[0], src.slice(src.indexOf(':') + 1)], find = i => { if (i.z) return { ...solve(i.z), again: i.again }; const r = list.find(r => r.g.key === i.g), e = r?.errs.find(e => e.p === i.p); return e?.best ? own({ ...e, g: r.g, r }) : null; };
  if (what === 'pattern') { const all = (await sorted()).filter(p => p[4] === arg), seen = new Set(store.get('seen', [])); if (all.every(p => seen.has(p[0]))) { const own = new Set(all.map(p => p[0])); store.set('seen', [...seen].filter(id => !own.has(id))); } return { items: (await pick(FIVE, [arg], start, new Set(), FIVE, all)).map(solve), marks: [] }; }
  if (what === 'streak') return { items: await climb(start), marks: [] };
  if (what === 'today') {
    let t = kept(who); if (t && !t.marks.length && H.drills(list).slice(0, FIVE).some(e => !t.items.some(i => i.g === e.g.key && i.p === e.p))) t = null; // not begun yet, and you have reviewed a game since
    if (!t || !t.items.length) {
      const mine = H.drills(list).slice(0, FIVE), again = back(Math.min(2, FIVE - mine.length)), fill = await pick(FIVE - mine.length - again.length, weakest(list), start, new Set(again.map(z => z[0])), 3); t = { day: day(), who, items: [...mine.map(e => ({ g: e.g.key, p: e.p })), ...again.map(z => ({ z, again: true })), ...fill.map(z => ({ z }))], marks: [] }; if (t.items.length) store.set('today', t);
    }
    const all = t.items.map(find); if (all.includes(null)) { t.items = t.items.filter((_, i) => all[i]); t.marks = t.marks.filter((_, i) => all[i]); store.set('today', t); } // a game that is no longer kept
    return { items: all.filter(Boolean), marks: t.marks };
  }
  if (what === 'game') return { items: (list.find(r => r.g.key === arg)?.errs || []).map(e => find({ g: arg, p: e.p })).filter(Boolean), marks: [] };
  const today = new Set((kept(who)?.items || []).filter(i => i.g).map(i => i.g + '#' + i.p)), mine = (what === 'slip' ? H.habits(list).find(s => s.kind === arg)?.all || [] : what === 'missed' ? H.chances(list).missed : what === 'early' ? H.early(list) : H.drills(list).filter(e => !today.has(e.g.key + '#' + e.p))).filter(e => e.best).sort((a, b) => H.last(a) - H.last(b) || b.worth - a.worth).slice(0, FIVE).map(own);
  const fill = /^(missed|early)$/.test(what) ? [] : await pick(FIVE - mine.length, what === 'slip' ? TRAINS[arg] : weakest(list), start, new Set(), what === 'slip' ? FIVE : 3); return { items: [...mine, ...fill.map(solve)], marks: [] };
}

// ---------- Streak: one after another, each a little harder, until you miss one ----------
export const best = () => store.get('best-run', 0);
export const beat = n => n > best() && (store.set('best-run', n), true);
export const met = e => store.set('seen', [...store.get('seen', []), e.id].slice(-SEEN));
async function climb(start) {
  const all = await puzzles(), seen = new Set(store.get('seen', [])), out = [], used = new Set(); let at = Math.max(450, level(start) - 450);
  while (out.length < 60 && at < 2400) { const near = all.filter(p => !used.has(p[0]) && Math.abs(p[3] - at) < 90), fresh = near.filter(p => !seen.has(p[0])), from = fresh.length ? fresh : near; if (from.length) { const p = from[Math.random() * from.length | 0]; used.add(p[0]); out.push(p); } at += 45; }
  return out.map(solve);
}
