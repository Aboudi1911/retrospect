// Known chess opening positions: inBook(fen) says whether a position is one of them.
// Source: github.com/lichess-org/chess-openings (public domain, CC0). Made by make-openings.mjs.
// Stored as one string: a 30-bit hash per position (pieces, turn, castling), 5 characters each.
// It is loaded on its own, so that the first screen does not have to wait for it. `book()` is done once it is here; nothing may be judged before that.
let BOOK = null, coming = null; export const book = () => coming ??= import('./openings-data.js').then(m => { BOOK = new Set(m.default.match(/.{5}/g)); }); export const known = () => !!BOOK;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 2;
}
const encode = (n) => [24, 18, 12, 6, 0].map((b) => ABC[(n >>> b) & 63]).join('');

export function inBook(fen) {
  return BOOK.has(encode(hash(fen.split(' ').slice(0, 3).join(' '))));
}
