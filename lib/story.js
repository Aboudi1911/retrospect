// The game in one sentence, by fixed rules, from your side. `w` is your share of the winning chances before the first move and after every move.
// Empty when there is nothing worth saying, or too little to go on.
export function story(w, result) {
  const n = w.length - 1, turn = i => Math.ceil(i / 2); if (n < 10) return '';
  // A lead counts once it lasts three moves of either side; then it is somebody's until the other one has it.
  const lasts = (i, test) => [0, 1, 2].every(k => i + k > n || test(w[i + k])), runs = []; for (let i = 1; i <= n; i++) { const who = lasts(i, v => v > .72) ? 1 : lasts(i, v => v < .28) ? -1 : 0; if (who && runs.at(-1)?.who !== who) runs.push({ who, i }); }
  const first = runs[0], last = runs.at(-1), swaps = runs.length - 1, best = Math.max(...w.slice(1)), worst = Math.min(...w.slice(1)), at = v => turn(w.indexOf(v, 1)), gone = (test, end) => { let i = end; while (i > 1 && !test(w[i])) i--; return turn(i + 1); }, late = i => i / n > .6 && turn(i) > 15;
  if (swaps > 2) return `A wild one: the lead changed hands ${swaps} times`;
  if (result === 'won') {
    if (swaps && last.who > 0) return `You were losing, and turned it round at move ${gone(v => v < .28, last.i)}`; if (!first) return worst < .28 ? 'You got away with one' : 'Level on the board until the very end';
    return first.who < 0 ? 'You were losing, and still won' : late(first.i) ? `Level until move ${turn(first.i)}. Then you took over` : `Ahead from move ${turn(first.i)}, and you never let go`;
  }
  if (result === 'lost') {
    if (swaps && last.who < 0) return `You were winning until move ${gone(v => v > .72, last.i)}`; if (!first) return best > .85 ? `You had your chance at move ${at(best)}` : 'Level on the board until the very end';
    return first.who > 0 ? 'You were winning, and it got away' : late(first.i) ? `You held on until move ${turn(first.i)}` : `Behind from move ${turn(first.i)}, and never quite back`;
  }
  if (!first) return best > .85 ? `You had a win at move ${at(best)}` : 'Level from start to finish'; if (swaps) return 'Both of you had the win';
  return first.who > 0 ? `You were winning from move ${turn(first.i)}` : `Losing at move ${turn(first.i)}, and you saved it`;
}
