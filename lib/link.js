// A finished game as a link. The whole game is in the link itself: nothing is stored anywhere, and the friend's own phone does the review.
import { Chess } from './chess.js';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', START = new Chess().fen(), at = q => A[(q.charCodeAt(0) - 97) + 8 * (q[1] - 1)], square = c => { const n = A.indexOf(c); return n < 0 ? '' : 'abcdefgh'[n % 8] + ((n >> 3) + 1); };
const END = { '1-0': 'w', '0-1': 'b', '1/2-1/2': 'd' }, SITE = { chess: 'c', lichess: 'l' }, name = n => encodeURIComponent((n || '').replace(/~/g, '').slice(0, 40)).replace(/~/g, '');
export function pack({ g, game }, site) {
  if (!END[g.result] || game.fens[0] !== START || game.moves.length > 400) return null; const d = g.at ? new Date(g.at).toISOString().slice(2, 10).replace(/-/g, '') : '000000';
  return `1${g.me}${END[g.result]}${SITE[site] || 'x'}${d}${game.moves.map(m => at(m.uci) + at(m.uci.slice(2)) + (m.uci[4] && m.uci[4] !== 'q' ? '.' + m.uci[4] : '')).join('')}~${name(g.white)}~${name(g.black)}`;
}
// Back to a game, or null when the link is broken. Every move is played on a board, so nothing impossible comes through.
export function unpack(text) {
  try {
    const m = /^1([wb])([wbd])([clx])(\d{6})([\w.-]+)~([^~]*)~([^~]*)$/.exec(text); if (!m) return null; const [, me, end, site, day, moves, w, b] = m, c = new Chess(), san = [];
    for (let i = 0; i < moves.length;) { const from = square(moves[i]), to = square(moves[i + 1]); i += 2; let promotion = 'q'; if (moves[i] === '.') { promotion = moves[i + 1]; i += 2; } san.push(c.move({ from, to, promotion }).san); } if (san.length < 2 || san.length > 400) return null;
    const clean = s => decodeURIComponent(s).replace(/["\\\]\[\n\r]/g, '').slice(0, 40), white = clean(w) || 'White', black = clean(b) || 'Black', result = Object.keys(END).find(k => END[k] === end), date = day === '000000' ? '' : `20${day.slice(0, 2)}.${day.slice(2, 4)}.${day.slice(4)}`;
    const pgn = `[White "${white}"]\n[Black "${black}"]\n${date ? `[Date "${date}"]\n` : ''}[Result "${result}"]\n\n${san.map((s, i) => i % 2 ? s : `${i / 2 + 1}. ${s}`).join(' ')} ${result}`;
    return { pgn, me, white, black, result, fen: c.fen(), at: date ? Date.parse(date.replace(/\./g, '-') + 'T12:00') : 0, site: { c: 'chess', l: 'lichess' }[site] || null };
  } catch { return null; }
}
