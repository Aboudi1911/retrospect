// How long each move stays on the board on the way to the next mistake. The last four before it are slow enough to follow, and a long gap
// goes by faster, so that it never takes much more than a few seconds. `still`: for someone who asked for less movement, only those last four.
const SLOW = 640, LAST = 4;
export const between = (n, still) => { const fast = Math.max(150, Math.min(460, 2600 / Math.max(1, n - LAST))); return Array.from({ length: Math.max(0, n) }, (_, i) => i >= n - LAST ? SLOW : still ? 0 : fast); };
