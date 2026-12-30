// Seconds spent on each move, from the clock notes in the PGN. Null where the PGN has none.
export function timesSpent(game, comments) {
  const control = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(game.tags.TimeControl || ''), left = { w: control ? +control[1] : null, b: control ? +control[1] : null }, bonus = +(control?.[2] || 0), daily = /^\d+\/\d+$/.test(game.tags.TimeControl || ''); // Daily games have no running clock
  return game.moves.map((m, i) => {
    const note = comments.get(game.fens[i + 1]) || '', spent = /\[%timestamp (\d+)\]/.exec(note), clock = /\[%clk (\d+):(\d+):([\d.]+)\]/.exec(note);
    const now = clock ? +clock[1] * 3600 + +clock[2] * 60 + +clock[3] : null, before = left[m.color]; left[m.color] = now;
    if (spent) return +spent[1] / 10; // tenths of a second
    if (now === null || before === null) return null;
    if (!control) return daily || now === before ? null : Math.round(Math.abs(before - now) * 10) / 10; // a clock without a stated limit, as in some games against bots
    return Math.max(0, Math.round((before - now + bonus) * 10) / 10);
  });
}
export const clockText = s => s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
