// Retrospect's board in 3D, drawn live, so that the camera can move. The last frame is the same picture as art/<theme>.webp.
const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;
export const FINAL = { x: 8, y: 0, z: 0, dist: 14, pitch: 41, turn: 45 }; // looks at the near corner, h1
export async function board3d(canvas, svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml'), css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
  const num = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => `rgb(${a.map((p, i) => Math.round(lerp(p, b[i], t)))})`;
  const light = v('--board-light'), dark = v('--board-dark'), rimW = v('--white-rim'), body = v('--black-piece'), rimB = v('--black-rim'), dk = num(dark), black = [0, 0, 0], white = [255, 255, 255];
  const A = dk.map(n => n * .42), B = dk.map(n => n * .84), low = mix(dk, black, .62), side = mix(dk, white, .42);
  const shape = (id, part) => [...doc.querySelectorAll(`#${id} .${part} > *`)].map(e => { const n = a => parseFloat(e.getAttribute(a) || 0), q = new Path2D(e.tagName === 'path' ? e.getAttribute('d') : undefined); if (e.tagName === 'rect') q.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx')); if (e.tagName === 'circle') { q.arc(n('cx'), n('cy'), n('r'), 0, 7); q.closePath(); } return q; });
  const parts = Object.fromEntries([...'prnbqk'].map(id => [id, [shape(id, 'shape'), shape(id, 'line')]]));
  // One piece, 100 units wide, with its foot at (50, 88).
  function man(c, id, w, plain) { const [S, L] = parts[id]; c.lineJoin = c.lineCap = 'round'; const layer = (fill, rim, n) => { c.strokeStyle = rim; c.fillStyle = fill; c.lineWidth = n; S.forEach(q => { c.fill(q); c.stroke(q); }); };
    const [face, rim, back, edge] = w ? ['#ffffff', rimW, side, rimW] : [body, rimB, '#080b08', '#080b08'];
    if (!plain) for (const [fill, n] of [[edge, 9], [back, 3]]) for (let i = 6; i >= 1; i--) { c.save(); c.translate(i, -i * .35); layer(fill, fill, n); c.restore(); }
    layer(face, rim, w ? 4.6 : 3.6); c.strokeStyle = rim; c.lineWidth = w ? 4.2 : 3.4; L.forEach(q => c.stroke(q)); }
  // Small copies of every piece at a few sizes, because drawing 32 pieces from their outlines each frame is too slow for a phone.
  const PAD = 14, SIZES = [48, 90, 170, 330, 640], copies = {}, paper = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const copy = (id, w, plain, s) => copies[id + w + plain + s] ??= (() => { const c = paper(s, s), g = c.getContext('2d'); g.scale(s / (100 + 2 * PAD), s / (100 + 2 * PAD)); g.translate(PAD, PAD); man(g, id, w, plain); return c; })(); // each made the first time it is needed
  const BOX = { k: [15, -6, 92, 99], q: [6, -1, 100, 99], r: [15, 11, 92, 99], b: [15, -2, 92, 99], n: [12, -1, 92, 99], p: [15, 12, 92, 99] }; // the part of its square that a piece fills: only that is drawn, less than half of it
  const dim = paper(64, 64); { const g = dim.getContext('2d'), r = g.createRadialGradient(32, 32, 10, 32, 32, 32); r.addColorStop(0, 'rgba(10,25,12,.46)'); r.addColorStop(.55, 'rgba(10,25,12,.34)'); r.addColorStop(1, 'rgba(10,25,12,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const men = []; [...'rnbqkbnr'].forEach((id, x) => men.push([id, x, 0, 1], ['p', x, 1, 1], ['p', x, 6, 0], [id, x, 7, 0]));
  const H = .5, corners = R => { const ring = []; for (const [x, y, from] of [[8 - R, R, -90], [8 - R, 8 - R, 0], [R, 8 - R, 90], [R, R, 180]]) for (let i = 0; i <= 14; i++) { const a = (from + i * 90 / 14) * RAD; ring.push([x + R * Math.cos(a), y + R * Math.sin(a), a]); } return ring; };
  const GROW = [0.61, 0.43, 0.31, 0.21, 0.1, 0], IN = .9, soft = paper(56, 56), g = canvas.getContext('2d'); let W = 0, HT = 0, D = 1;
  // `cam` looks at (x, y, z) from `dist` away and puts it at (sx, sy) on the canvas; `zoom` is the lens.
  const see = cam => { const P = cam.pitch * RAD, T = cam.turn * RAD, cP = Math.cos(P), sP = Math.sin(P), cT = Math.cos(T), sT = Math.sin(T); return (x, y, z = 0) => { const dx = cam.x - x, dy = y - cam.y, dz = z - cam.z, r = dx * cT - dy * sT, d = dx * sT + dy * cT, k = cam.zoom / Math.max(.4, cam.dist + d * cP - dz * sP); return [cam.sx - r * k, cam.sy - (d * sP + dz * cP) * k, k]; }; };
  return { men, spot: (cam, x, y, z) => see(cam)(x, y, z), size(w, h, d) { W = w; HT = h; D = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); },
    draw(cam, still, set = men, lit = [], under) { // `lit` are coloured squares: [x, y, colour, how solid]. A man is [piece, x, y, white, height above the board, how solid]
      const F = cam.flat || 0, ring = corners(lerp(.6, .24, F)), P = cam.pitch * RAD, T = cam.turn * RAD, cP = Math.cos(P), sP = Math.sin(P), cT = Math.cos(T), sT = Math.sin(T);
      const at = see(cam);
      const trace = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }, poly = (pts, fill) => { trace(g, pts); g.fillStyle = fill; g.fill(); }, slab = z => ring.map(([x, y]) => at(x, y, z));
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, HT); g.imageSmoothingQuality = still ? 'high' : 'low';
      // The shadow under the board: its outline, grown step by step, drawn small and stretched. The small sheet always lies the same way
      // around the board, so the shadow keeps its shape while the board moves, however sharp the rest is drawn.
      if (F < 1) { const under = ring.filter((_, i) => i % 15 % 7 === 0).map(([x, y]) => at(4 + (x - 4) * IN, 4 + (y - 4) * IN, -H - .35)), size = at(4, 4, -H)[2], far = size * (GROW[0] + .15), xs = under.map(p => p[0]), ys = under.map(p => p[1]), l = Math.max(-far, Math.min(...xs) - far), t = Math.max(-far, Math.min(...ys) - far), wide = Math.min(W + far, Math.max(...xs) + far) - l, tall = Math.min(HT + far, Math.max(...ys) + far) - t; if (wide > 0 && tall > 0) {
        const q = soft.getContext('2d'), N = soft.width; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, N, N); q.setTransform(N / wide, 0, 0, N / tall, -l * N / wide, -t * N / tall); q.fillStyle = q.strokeStyle = `rgba(6,18,8,${1 - (1 - .75 * (1 - F)) ** (1 / GROW.length)})`; q.lineJoin = 'round'; trace(q, under);
        for (const r of GROW) { q.lineWidth = 2 * size * r; q.fill(); q.stroke(); } g.drawImage(soft, l, t, wide, tall); } }
      if (F < 1) poly(slab(-H * (1 - F)), low);
      if (F < 1) ring.forEach(([x, y, a], i) => { if (!still && Math.cos(a) * sT - Math.sin(a) * cT < -.35) return; const [x2, y2] = ring[(i + 1) % ring.length], c = mix(A, B, .5 + .5 * Math.cos(a + 2)); poly([at(x, y), at(x2, y2), at(x2, y2, -H * (1 - F)), at(x, y, -H * (1 - F))], c); g.strokeStyle = c; g.lineWidth = .7; g.stroke(); });
      const top = slab(0); trace(g, top); g.fillStyle = dark; g.fill(); const net = Array.from({ length: 81 }, (_, i) => at(i % 9, i / 9 | 0)), cell = (x, y) => { const a = net[y * 9 + x], b = net[y * 9 + x + 1], c = net[y * 9 + x + 10], d = net[y * 9 + x + 9]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); };
      g.fillStyle = light; g.beginPath(); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2 && !(x === 7 && !y || !x && y === 7)) cell(x, y); g.fill(); g.save(); trace(g, top); g.clip(); g.beginPath(); cell(7, 0); cell(0, 7); g.fill(); g.restore(); // the two light corners are rounded
      for (const [x, y, c, a] of lit) { g.save(); trace(g, top); g.clip(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); cell(x, y); g.fill(); g.restore(); }
      trace(g, top); g.strokeStyle = 'rgba(244,242,236,.55)'; g.lineWidth = .8; g.stroke(); under?.(g, at);
      for (const [id, x, y, w, z = 0, a = 1, [GX, GY, gk]] of set.map(([id, x, y, w, z, a]) => [id, x, y, w, z, a, at(x + .5, y + .5)]).sort((a, b) => a[6][2] - b[6][2])) {
        const [X, Y, k] = z ? at(x + .5, y + .5, z) : [GX, GY, gk]; g.globalAlpha = a;
        const s = k * lerp(id === 'p' ? .0118 : .0142, .0093, F); if (X < -70 * s || X > W + 70 * s || Y < -20 * s || Y > HT + 110 * s) continue;
        const flat = Math.max(.12, sP) / .656; g.globalAlpha = a * (1 - F); if (F < 1) g.drawImage(dim, GX - gk * .47, GY - gk * .27 * flat, gk * 1.1, gk * .54 * flat);
        g.globalAlpha = a; g.save(); g.translate(X, Y); g.scale(s, s); g.translate(-50, lerp(-88, -49, F)); const px = s * (100 + 2 * PAD) * D, put = plain => { const near = still ? 0 : SIZES.find(s => s >= px * .92) || 640, c = near && copy(id, w, plain, near); if (c) { const [l, t, r, b] = BOX[id], q = near / (100 + 2 * PAD); g.drawImage(c, (l + PAD) * q, (t + PAD) * q, (r - l) * q, (b - t) * q, l, t, r - l, b - t); } else man(g, id, w, plain); }; if (F) { if (F < 1) { g.globalAlpha = a * (1 - F); put(''); g.globalAlpha = a; } put('flat'); } else put(''); g.restore();
      } g.globalAlpha = 1;
    } };
}
