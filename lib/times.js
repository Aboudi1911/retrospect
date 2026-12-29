// Seconds spent on each move, from the clock notes in the PGN. Null where the PGN has none.
export function timesSpent(game, comments) {
  const control = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(game.tags.TimeControl || ''), left = { w: control ? +control[1] : null, b: control ? +control[1] : null }, bonus = +(control?.[2] || 0);
  return game.moves.map((m, i) => {
    const note = comments.get(game.fens[i + 1]) || '', spent = /\[%timestamp (\d+)\]/.exec(note), clock = /\[%clk (\d+):(\d+):([\d.]+)\]/.exec(note);
    const now = clock ? +clock[1] * 3600 + +clock[2] * 60 + +clock[3] : null, before = left[m.color]; left[m.color] = now;
    if (spent) return +spent[1] / 10; // tenths of a second
    if (!control || now === null || before === null) return null; // Daily games have no running clock
    return Math.max(0, Math.round((before - now + bonus) * 10) / 10);
  });
}
export const clockText = s => s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
