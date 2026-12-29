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
    if (how === 'translate') g.translate(a, b); else if (how === 'rotate') { g.translate(b, c); g.rotate(a * Math.PI / 180); g.translate(-b, -c); }
  }
  if (id) {
    const m = g.getTransform(), size = Math.ceil(40 * m.a), at = m.transformPoint({ x: num(e, 'x'), y: num(e, 'y') });
    g.resetTransform(); g.drawImage(piece(id, m.a, size, tint), Math.round(at.x), Math.round(at.y));
  } else if (e.tagName === 'svg') { // a symbol inside the picture
    const [x, y, w] = e.getAttribute('viewBox').split(' ').map(Number), k = num(e, 'width') / w; g.translate(num(e, 'x'), num(e, 'y')); g.scale(k, k); g.translate(-x, -y);
    for (const c of e.children) draw(g, c, s, tint);
  } else if (e.tagName === 'g') for (const c of e.children) draw(g, c, s, tint);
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
// One piece, kept for the next time the same size is needed. Black pieces get a rim around their whole outline first.
function piece(id, scale, size, tint) {
  const [body, rim] = id[0] === 'w' ? ['--white-piece', '--white-rim'] : ['--black-piece', '--black-rim'], own = [tint(`var(${body})`), tint(`var(${rim})`)], key = [id, scale, ...own].join();
  let c = pieces.get(key); if (c) return c; if (pieces.size > 300) pieces.clear();
  let g; [c, g] = sheet(size, size); g.scale(scale, scale); const from = document.getElementById(id), white = id[0] === 'w';
  if (!white) { const wide = 1.5 + 2 * Math.max(1, .8 / scale), all = () => own[1], rims = e => [...e.children].forEach(k => k.tagName === 'g' ? rims(k) : g.stroke(outline(k)));
    const [, x, y] = /translate\(([\d.]+), ([\d.]+)\)/.exec(from.getAttribute('transform')); g.save(); g.translate(+x, +y); g.strokeStyle = all(); g.lineWidth = wide; g.lineCap = g.lineJoin = 'round'; rims(from); g.restore(); }
  draw(g, from, {}, v => /^#f/i.test(v) === white ? own[0] : own[1]);
  pieces.set(key, c); return c;
}
const watch = new ResizeObserver(list => { for (const { target: c, devicePixelContentBoxSize: [b] } of list) { c.size = [b.inlineSize, b.blockSize]; c.paint(); } });
export function crisp(svg) {
  const [c, g] = sheet(0, 0), [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
  c.className = `${svg.getAttribute('class') || ''} crisp`.trim(); c.style.aspectRatio = `${w}/${h}`; for (const a of ['role', 'aria-label', 'aria-hidden']) if (svg.hasAttribute(a)) c.setAttribute(a, svg.getAttribute(a));
  c.paint = () => {
    const [W, H] = c.size || []; if (!W || !H) return; const css = getComputedStyle(c);
    const tint = v => { const name = /^var\((--[\w-]+)\)$/.exec(v)?.[1]; return name ? css.getPropertyValue(name).trim() : v; }; tint.font = css.fontFamily;
    c.width = W; c.height = H; g.scale(W / w, H / h); for (const k of svg.children) draw(g, k, {}, tint);
  };
  watch.observe(c, { box: 'device-pixel-content-box' }); return c;
}
export const repaint = () => document.querySelectorAll('canvas.crisp').forEach(c => c.paint());
