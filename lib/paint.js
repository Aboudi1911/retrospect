// Draws a small SVG picture on a canvas, with every curve smoothed in full by the processor. Many graphics cards smooth
// SVG curves with only four samples a pixel, which leaves pieces with rough, stepped edges. The canvas has exactly as many
// pixels as the screen gives it, at any size and any zoom, and it is drawn again whenever that number or the theme changes.
const paths = new WeakMap(), pieces = new Map();
const num = (e, a, or = 0) => { const v = parseFloat(e.getAttribute(a)); return Number.isNaN(v) ? or : v; };
function outline(e) {
  let p = paths.get(e); if (p) return p; p = new Path2D(e.tagName === 'path' ? e.getAttribute('d') : undefined);
  const n = a => num(e, a), round = (rx, ry) => { p.ellipse(n('cx'), n('cy'), rx, ry, 0, 0, 7); p.closePath(); };
  if (e.tagName === 'rect') p.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx'));
  else if (e.tagName === 'circle') round(n('r'), n('r')); else if (e.tagName === 'ellipse') round(n('rx'), n('ry'));
  else if (e.tagName === 'line') { p.moveTo(n('x1'), n('y1')); p.lineTo(n('x2'), n('y2')); }
  else if (/^poly/.test(e.tagName)) { e.getAttribute('points').trim().split(/[\s,]+/).map(Number).forEach((v, i, all) => { if (i % 2) p.lineTo(all[i - 1], v); }); if (e.tagName === 'polygon') p.closePath(); }
  paths.set(e, p); return p;
}
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }; // the option keeps it off the graphics card
const LOOK = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'fill-opacity'];
function draw(g, e, look, tint) {
  const s = { ...look }; for (const a of LOOK) if (e.hasAttribute(a)) s[a] = e.getAttribute(a);
  const id = e.tagName === 'use' && e.getAttribute('href').slice(1), faint = num(e, 'opacity', 1);
  if (faint < 1 && e.children.length) { // a see-through group is drawn whole first, so its parts do not show through each other
    const [c, layer] = sheet(g.canvas.width, g.canvas.height); layer.setTransform(g.getTransform()); for (const k of e.children) draw(layer, k, s, tint);
    g.save(); g.resetTransform(); g.globalAlpha *= faint; g.drawImage(c, 0, 0); g.restore(); return;
  }
  g.save(); g.globalAlpha *= faint;
  for (const [, how, list] of (e.getAttribute('transform') || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a, b = 0, c = 0] = list.trim().split(/[\s,]+/).map(Number);
    if (how === 'translate') g.translate(a, b); else if (how === 'rotate') { g.translate(b, c); g.rotate(a * Math.PI / 180); g.translate(-b, -c); } else if (how === 'scale') g.scale(a, a);
  }
  if (id) {
    const m = g.getTransform(), size = Math.ceil(40 * m.a), at = m.transformPoint({ x: num(e, 'x'), y: num(e, 'y') });
    g.resetTransform(); g.drawImage(piece(id, m.a, size, tint), Math.round(at.x), Math.round(at.y));
  } else if (e.tagName === 'svg') { // a symbol inside the picture
    const [x, y, w] = e.getAttribute('viewBox').split(' ').map(Number), k = num(e, 'width') / w; g.translate(num(e, 'x'), num(e, 'y')); g.scale(k, k); g.translate(-x, -y);
    for (const c of e.children) draw(g, c, s, tint);
  } else if (e.hasAttribute('squares')) { const m = g.getTransform(); g.resetTransform(); g.drawImage(squares(m.a * num(e, 'squares'), m.d * num(e, 'squares'), tint(e.getAttribute('light')), tint(e.getAttribute('dark'))), Math.round(m.e), Math.round(m.f)); }
  else if (e.tagName === 'g') for (const c of e.children) draw(g, c, s, tint);
  else if (e.tagName === 'text') { g.font = `${e.getAttribute('font-weight') || 400} ${num(e, 'font-size')}px ${tint.font}`; g.textAlign = e.getAttribute('text-anchor') === 'middle' ? 'center' : 'left'; g.fillStyle = tint(s.fill); g.fillText(e.textContent, num(e, 'x'), num(e, 'y')); }
  else if (e.tagName === 'rect' && !e.hasAttribute('rx') && !s.stroke) { // squares end on whole pixels
    const m = g.getTransform(), a = m.transformPoint({ x: num(e, 'x'), y: num(e, 'y') }), b = m.transformPoint({ x: num(e, 'x') + num(e, 'width'), y: num(e, 'y') + num(e, 'height') }), [l, t, r, u] = [a.x, a.y, b.x, b.y].map(Math.round);
    g.resetTransform(); g.fillStyle = tint(s.fill); g.fillRect(l, t, r - l, u - t);
  } else {
    const p = outline(e);
    if (s.fill !== 'none' && s['fill-opacity'] !== '0') { g.fillStyle = tint(s.fill || '#000000'); g.fill(p); }
    if (s.stroke && s.stroke !== 'none') { g.strokeStyle = tint(s.stroke); g.lineWidth = s['stroke-width'] || 1; g.lineCap = s['stroke-linecap'] || 'butt'; g.lineJoin = s['stroke-linejoin'] || 'miter'; g.setLineDash((s['stroke-dasharray'] || '').split(/[\s,]+/).filter(Boolean).map(Number)); g.stroke(p); }
  }
  g.restore();
}
// An empty board, kept in the same way. Its squares end on whole pixels.
function squares(w, h, light, dark) {
  const key = [w, h, light, dark].join(); let c = pieces.get(key); if (c) return c; let g; [c, g] = sheet(Math.round(w * 8), Math.round(h * 8)); g.fillStyle = light; g.fillRect(0, 0, c.width, c.height); g.fillStyle = dark;
  for (let y = 0; y < 8; y++) for (let x = 1 - y % 2; x < 8; x += 2) { const l = Math.round(x * w), t = Math.round(y * h); g.fillRect(l, t, Math.round((x + 1) * w) - l, Math.round((y + 1) * h) - t); } pieces.set(key, c); return c;
}
// One piece, kept for the next time the same size is needed. White and black are the same drawing with the colours swapped.
// Black also gets a thin dark edge outside its light outline, so the outline shows on light squares too.
function piece(id, scale, size, tint) {
  const white = id[0] !== 'b', [body, rim, edge] = (white ? ['white-piece', 'white-rim'] : ['black-piece', 'black-rim', 'black-edge']).map(n => tint(`var(--${n})`)), tile = id === 'ln' && tint('var(--solid)'), key = [id, scale, body, rim, edge, tile].join();
  let c = pieces.get(key); if (c) return c; if (pieces.size > 300) pieces.clear();
  let g; [c, g] = sheet(size, size); // (the logo on a dark tile, below, is a plain light shape: a dark outline would only eat into it)
  const k = scale * 40 / 108; g.scale(k, k); g.translate(4, 6); g.lineCap = g.lineJoin = 'round';
  const from = document.getElementById(id[1]), all = part => [...from.querySelectorAll(`.${part} > *`)].map(outline), shapes = all('shape');
  const ink = (paths, fill, line, width) => { g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = width; for (const p of paths) { if (fill) g.fill(p); g.stroke(p); } };
  if (tile) { // the foot of the knight, and the gap above it, start and end on whole pixels
    const px = v => Math.round(v * k) / k, top = px(86) - 6, end = Math.max(px(97), px(86) + 3 / k) - 6, gap = Math.max(1, Math.round(3 * k)) / k;
    g.fillStyle = body; g.fill(shapes[0]); g.globalCompositeOperation = 'destination-out'; ink(all('line'), null, tile, 5); g.fillRect(-9, top - gap, 130, 40); g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.roundRect(px(26) - 4, top, px(82) - px(26), end - top, 8); g.fillStyle = body; g.fill(); pieces.set(key, c); return c;
  }
  if (!white) ink(shapes, edge, edge, 8.4);
  ink(shapes, body, rim, white ? 5 : Math.min(3.8, Math.max(2.8, .9 / k))); ink(all('line'), null, rim, white ? 4.5 : 3.4);
  pieces.set(key, c); return c;
}
// Safari can't tell a picture's size in the screen's own pixels, and refuses to be asked, so there it is worked out.
const later = new Set(); let soon = 0; // what is out of sight is drawn in small portions, so that a long list opens at once
const rest = () => { const t = performance.now(); for (const c of later) { later.delete(c); if (c.isConnected) c.paint(); if (performance.now() - t > 5) break; } soon = later.size ? setTimeout(rest, 12) : 0; };
const sized = (list, size) => { for (const e of list) { const c = e.target; if (!c.paint) continue; c.size = size(e); if (list.length > 8 && c.getBoundingClientRect().top > innerHeight) { later.add(c); soon ||= setTimeout(rest, 60); } else { later.delete(c); c.paint(); } } // (Safari still reports pictures that are long gone)
  if (list.some(e => e.target.matches('.logo'))) snap(); };
let watch, box = 'device-pixel-content-box'; try { watch = new ResizeObserver(list => sized(list, ({ devicePixelContentBoxSize: [b] }) => [b.inlineSize, b.blockSize])); watch.observe(document.documentElement, { box }); watch.unobserve(document.documentElement); }
catch { box = 'content-box'; watch = new ResizeObserver(list => sized(list, ({ contentRect: r }) => [r.width, r.height].map(v => Math.round(v * devicePixelRatio)))); }
export function crisp(svg) {
  const [c, g] = sheet(0, 0), [left, top, w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
  c.className = `${svg.getAttribute('class') || ''} crisp`.trim(); c.style.aspectRatio = `${w}/${h}`; for (const a of ['role', 'aria-label', 'aria-hidden']) if (svg.hasAttribute(a)) c.setAttribute(a, svg.getAttribute(a));
  c.paint = () => {
    const [W, H] = c.size || []; if (!W || !H) return; const css = getComputedStyle(c);
    const known = {}, tint = v => known[v] ??= (name => name ? css.getPropertyValue(name).trim() : v)(/^var\((--[\w-]+)\)$/.exec(v)?.[1]); tint.font = css.fontFamily;
    c.width = W; c.height = H; g.scale(W / w, H / h); g.translate(-left, -top); for (const k of svg.children) draw(g, k, {}, tint);
  };
  watch.observe(c, { box }); return c;
}
// On a screen zoomed to, say, 125%, a picture can start between two pixels, and the browser then blurs it. This starts each logo on a
// whole one, by moving its padding by less than a pixel.
export const snap = () => document.querySelectorAll('canvas.logo').forEach(c => {
  c.style.padding = ''; const b = c.getBoundingClientRect(), pad = parseFloat(getComputedStyle(c).paddingLeft), d = devicePixelRatio, off = v => Math.round((v + pad) * d) / d - v; if (!b.width) return;
  const x = off(b.left), y = off(b.top); c.style.padding = `${y}px ${2 * pad - x}px ${2 * pad - y}px ${x}px`;
});
export const repaint = () => document.querySelectorAll('canvas.crisp').forEach(c => c.paint());
