// Big words never break in the middle and never run off their line: they get smaller until they fit the room that is really there, also while the panel is being resized.
// Short lines that end in dots (names) get a little smaller first, and only then end in dots.
const BIG = 'h1,.huge,.name,.said,.done-all b,.sum p b,.runs b,.plays b,.phases b,.who-card b,.reading b,.trio b,.who b,.turned b,.strip b,.rings b,.me b,#site b', LEAST = 12, set = new WeakMap(), of = (n, a, b) => parseFloat(n[a]) + parseFloat(n[b]);
const inner = (n, css = getComputedStyle(n)) => n.clientWidth - of(css, 'paddingLeft', 'paddingRight');
// How much room there is, and how much the words would take, at the size the stylesheet asks for.
function ask(n) {
  const css = getComputedStyle(n), p = n.parentElement; if (!p || css.display === 'inline' || !n.clientWidth) return null; const side = getComputedStyle(p), room = Math.min(inner(n, css), /flex|grid/.test(side.display) && !/column/.test(side.flexDirection) ? Infinity : inner(p, side));
  return { n, size: parseFloat(css.fontSize), line: css.whiteSpace === 'nowrap', room, need: Math.max(n.scrollWidth - of(css, 'paddingLeft', 'paddingRight'), n.clientWidth - of(css, 'paddingLeft', 'paddingRight')) };
}
// A username can be one very long word. It may go on to a second line where its parts meet: after _ or -, or where small letters meet a capital or a number.
const PARTS = /(?<=[_\-.])(?=.)|(?<=[a-z])(?=[A-Z\d])/, join = n => { n.querySelectorAll('wbr').forEach(b => b.remove()); n.normalize(); };
const loosen = n => { if (n.children.length || !PARTS.test(n.textContent)) return false; n.replaceChildren(...n.textContent.split(PARTS).flatMap((t, i) => i ? [document.createElement('wbr'), t] : [t])); return true; };
export function fitting(root) {
  const seen = new Set(), all = () => [...root.querySelectorAll(BIG)];
  // `data-full` holds the last words of something that counts up, so its size is right from the start.
  const fit = list => {
    list = list.filter(n => n.isConnected && n.textContent); if (!list.length) return; const swapped = [];
    for (const n of list) { if (set.has(n)) { n.style.fontSize = ''; n.classList.remove('tight', 'two'); join(n); set.delete(n); } if (n.dataset.full && n.textContent !== n.dataset.full) { swapped.push([n, n.textContent]); n.textContent = n.dataset.full; } }
    let left = list.map(ask).filter(Boolean); const first = new Map(left.map(a => [a.n, a.size]));
    for (const a of left) if (!a.line && a.size * a.room / a.need < Math.max(14, a.size * .55) && a.need > a.room + .5 && loosen(a.n)) set.set(a.n, a.size); left = left.map(a => set.has(a.n) ? ask(a.n) : a).filter(Boolean);
    for (let i = 0; i < 4 && left.length; i++) {
      left = left.filter(a => a.need > a.room + .5 && a.room > 0); const least = a => Math.min(first.get(a.n), a.line ? Math.max(13, first.get(a.n) * .65) : LEAST);
      for (const a of left) { const to = Math.max(least(a), Math.floor(a.size * a.room / a.need * 4 - (i ? 1 : 0)) / 4); a.end = to >= a.size || to <= least(a); if (to < a.size) { a.n.style.fontSize = `${to}px`; set.set(a.n, to); } }
      for (const a of left) if (a.end && a.line && a.n.matches('.head h1') && ask(a.n)?.need > a.room + .5) { a.n.style.fontSize = `${Math.min(13, first.get(a.n))}px`; a.n.classList.add('two'); } // a long move goes on to a second line
      for (const a of left) if (a.end && !a.line && ask(a.n)?.need > a.room + .5) { a.n.classList.add('tight'); set.set(a.n, a.size); } left = left.filter(a => !a.end).map(a => ask(a.n)).filter(Boolean);
    }
    for (const [n, t] of swapped) n.textContent = t; watch.takeRecords();
  };
  const wide = new WeakMap(), sizes = new ResizeObserver(es => { const now = es.map(e => e.target).filter(n => wide.get(n) !== n.clientWidth); for (const n of now) wide.set(n, n.clientWidth); if (now.length) fit([...new Set(now.flatMap(n => n.matches(BIG) ? [n] : [...n.children].filter(k => k.matches(BIG))))]); });
  const meet = () => { for (const n of seen) if (!n.isConnected) { sizes.unobserve(n); seen.delete(n); } const now = all(); for (const n of now) for (const x of [n, n.parentElement]) if (x && !seen.has(x)) { seen.add(x); sizes.observe(x); } return now; };
  const watch = new MutationObserver(ms => { const now = meet(), old = n => n.dataset.full && done.has(n), hit = now.filter(n => ms.some(m => m.target === n ? !old(n) : n.contains(m.target) || [...m.addedNodes].some(k => k.contains(n) || k.parentElement === n.parentElement))); fit(hit); for (const n of hit) done.add(n); }), done = new WeakSet();
  watch.observe(root, { childList: true, characterData: true, subtree: true }); document.fonts.addEventListener('loadingdone', () => fit(all())); fit(meet());
}
