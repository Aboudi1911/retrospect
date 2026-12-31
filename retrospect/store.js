// What this phone remembers: your name, the theme, pasted games and finished analyses. Nothing leaves the browser.
const PRE = 'retrospect:';
export function get(key, or = null) { try { const v = localStorage.getItem(PRE + key); return v === null ? or : JSON.parse(v); } catch { return or; } }
export function set(key, value) { try { localStorage.setItem(PRE + key, JSON.stringify(value)); return true; } catch { return false; } }
export function remove(key) { try { localStorage.removeItem(PRE + key); } catch {} }
export function all(kind) { // newest first
  try { return Object.keys(localStorage).filter(k => k.startsWith(PRE + kind)).map(k => [k.slice(PRE.length), get(k.slice(PRE.length))]).filter(e => e[1]).sort((a, b) => b[1].at - a[1].at); } catch { return []; }
}
// Keeps the newest `most` of a kind. When the browser is out of room, the oldest make way.
export function keep(kind, id, value, most) {
  all(kind).filter(e => e[0] !== kind + id).slice(most - 1).forEach(e => remove(e[0]));
  while (!set(kind + id, value)) { const old = all(kind).at(-1); if (!old) return; remove(old[0]); }
}
const KINDS = /^(user|theme|streak|today|weeks|level|seen|goal|(game|done|look|habit|drill|won):.+)$/;
export const dump = () => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith(PRE) && KINDS.test(k.slice(PRE.length))).map(k => [k.slice(PRE.length), get(k.slice(PRE.length))]));
export function restore(saved) { let n = 0; for (const [k, v] of Object.entries(saved || {})) if (KINDS.test(k) && v !== null && set(k, v)) n++; return n; }
