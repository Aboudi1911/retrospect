// The opening, played once each time the site is opened: close on the white knight, then the camera backs off, climbs and turns to the first screen's picture.
import { board3d, FINAL } from './lib/board3d.js';
const lerp = (a, b, t) => a + (b - a) * t, glide = t => t < .5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4, TIME = 2500, WORDS = 1750;
export async function opening(view, pieces) {
  const img = view.querySelector('.art'); if (!img || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const canvas = document.createElement('canvas'); canvas.className = 'scene'; canvas.setAttribute('aria-hidden', 'true'); img.after(canvas); view.classList.add('opening');
  let ended = false; const words = () => view.classList.add('in'), end = () => { if (ended) return; ended = true; words(); img.decode().catch(() => {}).then(() => { img.style.visibility = 'visible'; canvas.classList.add('gone'); setTimeout(() => { canvas.remove(); view.classList.remove('opening', 'in'); img.style.visibility = ''; }, 1700); }); };
  try {
    const board = await board3d(canvas, pieces), W = view.clientWidth, H = view.clientHeight, box = img.getBoundingClientRect(), at = view.getBoundingClientRect(), s = box.width / 1200;
    // The last frame lies exactly on the picture, wherever the page has put it.
    const last = { ...FINAL, sx: box.left - at.left + 600.5 * s, sy: box.top - at.top + 708 * s, zoom: 1937.4 * s }, near = 3.1; board.size(W, H, Math.min(2.5, devicePixelRatio || 1));
    const shot = t => { const e = glide(t), dist = near * Math.pow(last.dist / near, e), far = (dist - near) / (last.dist - near); return { x: lerp(6.5, last.x, far), y: lerp(.5, last.y, far), z: lerp(.62, 0, far), sx: lerp(W * .5, last.sx, far), sy: lerp(H * .5, last.sy, far), zoom: lerp(Math.min(W, H * .75) * 2.75, last.zoom, e), dist, pitch: lerp(7, last.pitch, e), turn: lerp(-6, last.turn, e) }; };
    canvas.onpointerdown = () => { board.draw(last, true); end(); }; // a tap skips it
    let first; const frame = now => { if (ended || !canvas.isConnected) return; first ??= now; const ms = now - first, t = Math.min(1, ms / TIME); board.draw(shot(t), t === 1); if (ms >= WORDS) words(); t < 1 ? requestAnimationFrame(frame) : end(); };
    board.draw(shot(0)); requestAnimationFrame(frame);
  } catch (e) { console.warn(e); end(); }
}
