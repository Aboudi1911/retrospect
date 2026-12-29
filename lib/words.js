// Moves in plain words: "Bishop to c3", "Queen takes pawn on g2".
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export function say(m, short = false) {
  const cap = s => s[0].toUpperCase() + s.slice(1);
  let s = m.san.startsWith('O-O-O') ? 'Castle queenside' : m.san.startsWith('O-O') ? 'Castle kingside'
    : m.captured ? `${cap(NAME[m.piece])} takes ${NAME[m.captured]}${short ? '' : ' on ' + m.to}` : `${cap(NAME[m.piece])} to ${m.to}`;
  const up = /=([QRBN])/.exec(m.san)?.[1]; if (up) s += `, becomes a ${NAME[up.toLowerCase()]}`;
  if (short) return s;
  return s + (m.san.includes('#') ? ', checkmate' : m.san.includes('+') ? ', check' : '');
}
