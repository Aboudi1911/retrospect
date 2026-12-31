// Nothing on a screen changes with a jump: new words and buttons come up softly, ones that stay put stay still, and ones that move glide there.
// Timings after "Text states swap", "Page side-by-side" and "Error state shake" on https://transitions.dev; the code is our own.
const still = matchMedia('(prefers-reduced-motion:reduce)'), EASE = 'cubic-bezier(.22,1,.36,1)', last = new WeakMap();
const calm = n => still.matches || !n.isConnected || !!n.closest('.leave,.flowing') || document.documentElement.classList.contains('flow') || document.hidden;
const looks = n => n.nodeType !== 1 ? `#${n.textContent}` : [n.tagName, n.className.baseVal ?? n.className, n.textContent, n.querySelectorAll('canvas,svg').length].join('|');
const up = (n, far = 5, wait = 0, ms = 240) => n.animate([{ opacity: 0, transform: `translateY(${far}px)`, filter: far < 9 ? 'blur(2px)' : 'none' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: ms, delay: wait, easing: EASE, fill: 'backwards' });
// Puts `kids` in the box in place of what was there. Stepping fast through moves skips the show.
export function swap(box, ...kids) {
  kids = kids.flat().filter(k => k != null && k !== false); if (calm(box)) return box.replaceChildren(...kids);
  const now = performance.now(), soon = box.children.length > 0 && now - (last.get(box) ?? -1e9) < 230, was = new Map([...box.children].map(n => [looks(n), n.getBoundingClientRect()])); last.set(box, now); box.replaceChildren(...kids); if (soon) return;
  let i = 0; for (const n of box.children) { const a = was.get(looks(n)); if (!a) { up(n, box.children.length > 3 ? 14 : 5, box.children.length > 3 ? Math.min(6, i++) * 35 : 0, box.children.length > 3 ? 420 : 240); continue; } const b = n.getBoundingClientRect(), x = a.left - b.left, y = a.top - b.top; if (Math.abs(x) + Math.abs(y) > 1) n.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 320, easing: EASE }); }
}
// Changes the words of one thing.
export function tell(n, text) { if (n.textContent === text) return; n.textContent = text; const now = performance.now(), soon = now - (last.get(n) ?? -1e9) < 230; last.set(n, now); if (text && !soon && !calm(n)) up(n); }
// Opens or closes something in the middle of a screen, and what is below it makes room.
export function open(n, on = n.hidden) {
  if (on !== n.hidden) return; n.closing?.cancel(); if (on) n.hidden = false; if (calm(n)) { n.hidden = !on; return; }
  const css = getComputedStyle(n), full = { height: `${n.offsetHeight}px`, opacity: 1, marginTop: css.marginTop, marginBottom: css.marginBottom, paddingTop: css.paddingTop, paddingBottom: css.paddingBottom, minHeight: 0 }, none = { height: 0, opacity: 0, marginTop: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0, minHeight: 0 };
  n.style.overflow = 'hidden'; const a = n.closing = n.animate(on ? [none, full] : [full, none], { duration: 300, easing: EASE }); a.finished.then(() => { n.style.overflow = ''; if (!on) n.hidden = true; }, () => { n.style.overflow = ''; });
}
// One thing after another in the same place: the old one leaves to the left as the new one comes in from the right.
export function next(box, now) {
  const old = box.firstElementChild; if (!old || calm(box)) return box.replaceChildren(now); const a = old.getBoundingClientRect(), b = box.getBoundingClientRect(); old.inert = true; old.style.cssText += `;position:absolute;pointer-events:none;margin:0;width:${a.width}px;height:${a.height}px;left:${a.left - b.left}px;top:${a.top - b.top}px`; if (getComputedStyle(box).position === 'static') box.style.position = 'relative'; box.replaceChildren(now, old);
  old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-28px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.then(() => old.remove(), () => old.remove()); now.animate([{ opacity: 0, transform: 'translateX(36px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 90, easing: EASE, fill: 'backwards' });
}
export const shake = n => { if (!calm(n)) n.animate([0, -6, 5, -3, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 320, easing: 'ease-out' }); };
