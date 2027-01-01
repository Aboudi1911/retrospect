// A number that rolls into place, digit by digit, like the wheels of a counter, and settles with a small bounce.
// After "Spinning counter" on https://transitions.dev, written for Retrospect with its timings: nothing is copied from there.
const TURN = 50 * Math.PI / 180, STAGGER = 90, ROLL = 720, LAND = 740, SHORT = .6, clamp = n => Math.max(0, Math.min(1, n));
// Where a wheel is after ms, counted in digits: a quick roll that stops just short, then a spring over the last bit.
export function wheel(ms, steps) {
  if (ms <= 0) return 0; const k = ms / ROLL, near = steps - Math.min(SHORT, steps); if (k < 1) return near * k * (1.4 - .4 * k);
  const u = clamp((ms - ROLL) / LAND); return u === 1 ? steps : steps - (steps - near) * Math.exp(-5.5 * u) * Math.cos(9 * u);
}
// Rolls `n` in `box`, an element laid over the ring just before it, and answers when it is there. Drawing stops at once if the box goes away.
export function roll(box, n) {
  const ring = box.previousElementSibling, wide = ring.offsetWidth || ring.getBoundingClientRect().width; box.style.height = `${wide}px`; box.style.fontSize = `${wide * 32 / 120}px`; // as big as the number drawn in the ring
  const digits = [...String(n)], wheels = digits.map((d, i) => { const w = document.createElement('span'), steps = +d + 10 * i, near = [0, 1, 2].map(() => w.appendChild(document.createElement('i'))); w.className = 'wheel'; box.append(w); return { w, steps, near }; }), all = ROLL + LAND + STAGGER * (digits.length - 1), began = performance.now();
  const draw = ms => wheels.forEach(({ w, steps, near }, i) => {
    const t = ms - i * STAGGER, at = wheel(t, steps), mid = Math.round(at), settled = clamp((t - ROLL) / 200); w.style.opacity = i ? clamp(t / 120) : 1;
    near.forEach((d, j) => {
      const step = mid + j - 1, far = step - at, off = Math.abs(far), a = Math.max(-1.5, Math.min(1.5, far * TURN)); d.textContent = step < 0 || step > steps + 1 ? '' : step % 10;
      d.style.transform = `translateY(${(Math.sin(a) * .95).toFixed(3)}em) scale(${(1 - .3 * clamp(off) + (off < .5 ? .03 * Math.sin(Math.PI * clamp((t - ROLL) / 420)) : 0)).toFixed(3)})`;
      d.style.opacity = off < .5 ? 1 - off * .6 : Math.max(0, .7 - off * .55) * (1 - settled); d.style.filter = settled === 1 ? '' : `blur(${(.05 * clamp(off + (t > 0 && t < ROLL ? .5 : 0)) * (1 - settled)).toFixed(3)}em)`;
    });
  });
  draw(0); return new Promise(done => { const end = () => { clearTimeout(late); box.remove(); done(); }, late = setTimeout(end, all + 400), tick = () => { const ms = performance.now() - began; if (!box.isConnected || document.hidden || ms >= all) return end(); draw(ms); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
}
