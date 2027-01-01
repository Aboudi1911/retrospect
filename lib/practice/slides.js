// One thing at a time on a dark screen, tapped through like a story: your year, and your chess personality.
import { tell, next as onward } from '../swap.js';
import { el, btn, icon, calm } from './draw.js';
// `all` is a list of { label, head, text, pic, more }. `done` is where the last one leads, `turned` hears which one is shown.
export function slideshow(view, all, done, first = 0, turned = () => {}, last = 'Done') {
  const dots = el('div', { className: 'dots', 'aria-hidden': 'true' }, all.map(() => el('i'))), hold = el('div', { className: 'hold' }), prev = btn(icon('caret-left'), () => go(at - 1), 'shade square', 'Back one'), on = btn('Next', () => at + 1 < all.length ? go(at + 1) : done(), 'light fill'), acts = el('div', { className: 'acts' }, prev, on); let at = -1;
  view.append(dots, hold, acts); hold.onclick = e => { if (e.target.closest('button')) return; go(e.clientX < innerWidth * .3 ? at - 1 : at + 1); };
  view.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); go(at + d); } };
  function go(i) {
    if (i < 0 || i >= all.length || i === at) return; at = i; turned(i); const s = all[i], num = typeof s.head === 'number', h = s.head === null ? null : el('h1', { className: `serif huge${String(s.head).length > 9 ? ' long' : ''}`, textContent: num ? s.head.toLocaleString('en') : s.head }), card = el('div', { className: 'slide' }, el('small', { textContent: s.label }), h, s.text ? el('p', { textContent: s.text }) : null, s.pic(), s.more?.());
    onward(hold, card); [...dots.children].forEach((d, k) => { d.className = k <= i ? 'on' : ''; }); prev.disabled = !i; tell(on, i + 1 < all.length ? 'Next' : last);
    if (num && !calm.matches) { h.dataset.full = s.head.toLocaleString('en'); const end = s.head, t0 = performance.now(), tick = t => { const k = Math.min(1, (t - t0) / 900), e = 1 - (1 - k) ** 4; h.textContent = Math.round(end * e).toLocaleString('en'); if (k < 1 && h.isConnected) requestAnimationFrame(tick); }; h.setAttribute('aria-label', end); requestAnimationFrame(tick); }
  } go(Math.min(first, all.length - 1));
}
