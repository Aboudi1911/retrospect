// Your best move as a short upright video: the 3D board, their move, a moment to think, then yours. Every picture is drawn and packed on your computer.
// The film is the same as on the website (phone/src/clip.js there); only the screen around it differs.
import { board3d } from './lib/board3d.js';
import { KINDS, label } from './lib/kinds.js';
import { crisp } from './lib/paint.js';
import { say } from './lib/words.js';
import { places, travel } from './scene.js';
import { mp4 } from './mp4.js';
const FPS = 30, W = 1080, H = 1920, RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t)), ease = t => t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3, out = t => 1 - (1 - t) ** 3, part = (t, a, b) => clamp((t - a) / (b - a)), back = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f'], REEL = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

// What the video shows at any moment, `t` in seconds.
async function film(R, i, sprite, who) {
  const moves = R.full || R.game.moves, m = moves[i], mate = m.san.includes('#'), k = mate && !/brilliant|great/.test(R.kinds[i]) ? 'best' : R.kinds[i], word = k === 'brilliant' ? 'Brilliant!' : mate ? 'Checkmate!' : 'Great move!', black = R.me === 'b', { all, white } = places(moves, R.game.fens[0]), xy = q => ['abcdefgh'.indexOf(q[0]), q[1] - 1];
  const sheet = document.createElement('canvas'), scene = await board3d(sheet, sprite), css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim(), light = v('--on-field'), more = Math.min(3, moves.length - 1 - i), from = Math.max(0, i - 1);
  // The times of everything: their move, yours, what came after, and the end.
  const THEIRS = i ? .7 : 0, ASK = i ? 1.5 : .6, GO = ASK + 2.6, LAND = GO + .75, AFTER = LAND + 1.9, EACH = .85, LAST = AFTER + more * EACH + .5, END = LAST + 2.3;
  const badge = crisp(label(k, { viewBox: '0 0 24 24' }, true)); badge.style.cssText = 'position:fixed;left:-999px;top:0;width:160px;height:160px'; document.body.append(badge); badge.size = [320, 320]; badge.paint(); badge.remove(); await Promise.all(['700 100px Fraunces', '600 40px Inter', '700 40px Inter'].map(f => document.fonts.load(f)));
  const field = document.createElement('canvas'); field.width = W; field.height = H; { const g = field.getContext('2d'), glow = (x, y, r, c, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, v(c)); f.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(0, 0, W, H); }; g.fillStyle = v('--field'); g.fillRect(0, 0, W, H); glow(80, 90, 1000, '--board-dark', .5); glow(W, 720, 950, '--accent', .5); glow(250, H, 950, '--board-dark', .38); }
  scene.size(W, H, 1);
  const color = KINDS[k].color, tint = c => /^var/.test(c) ? v(c.slice(4, -1)) : c, ink = tint(color), last = v('--last'), [tx, ty] = xy(m.to), [fx, fy] = xy(m.from), prior = i ? moves[i - 1] : null;
  const cam = t => { // it drifts all the time, comes closer while you think, and dips to the square where the piece lands
    const near = ease(part(t, GO - .3, LAND)) * (1 - ease(part(t, AFTER - .4, AFTER + .7))), wide = ease(part(t, LAST - .2, LAST + 1)), start = 1 - out(part(t, 0, 1.3)), think = ease(part(t, ASK, GO)), dist = 15 - think * 1.2 - near * 4.4 + wide * 3 - start * 5, size = W / 11.5 * (1 + think * .05 + near * .3 - wide * .12 + start * .3);
    return { x: lerp(4, tx + .5, near * .62), y: lerp(4, ty + .5, near * .62), z: 0, dist, zoom: size * dist, sx: W / 2, sy: H * .535, pitch: 44 - near * 7 - start * 16 + wide * 4, turn: (black ? 225 : 45) - 16 + t * 2.6 - start * 34 }; };
  const men = t => { let a = all[from], b = a, e = 0, hop = .35; if (prior && t < ASK + .2) { b = all[i]; e = ease(part(t, THEIRS, THEIRS + .65)); } else if (t < AFTER) { a = all[i]; b = all[i + 1]; e = ease(part(t, GO, LAND)); hop = .95; } else { const s = Math.min(more, (t - AFTER) / EACH), j = Math.min(more - 1, Math.floor(s)); if (more) { a = all[i + 1 + j]; b = all[i + 2 + j]; e = ease(clamp((s - j) / .72)); } else a = b = all[i + 1]; } return travel(a, b, e, hop).map(([x, y, z, al, id], n) => [id, x, y, white[n], z, al]).filter(p => p[5] > .01); };
  const write = (g, t, y, font, a = 1, most = W - 130) => { if (a <= 0) return; let size = +/(\d+)px/.exec(font)[1]; g.font = font; while (g.measureText(t).width > most) { size -= 3; g.font = font.replace(/\d+px/, size + 'px'); } g.globalAlpha = a; g.fillStyle = light; g.textAlign = 'center'; g.fillText(t, W / 2, y); g.globalAlpha = 1; };
  const mover = m.color === 'w' ? 'White' : 'Black', frame = (g, t) => {
    const c = cam(t), lit = []; if (prior && t > THEIRS && t < GO) for (const q of [prior.from, prior.to]) lit.push([...xy(q), last, .45 * part(t, THEIRS + .3, THEIRS + .7)]); if (t > GO && t < AFTER + .2) lit.push([fx, fy, ink, .55 * part(t, GO, GO + .3)], [tx, ty, ink, .75 * part(t, LAND - .1, LAND + .1)]);
    scene.draw(c, false, men(t), lit); g.globalAlpha = 1; g.drawImage(field, 0, 0); g.drawImage(sheet, 0, 0, W, H);
    // A ring runs out from the square, and the label lands on it.
    if (t > LAND - .05 && t < AFTER + .1) { const [x, y, s] = scene.spot(c, tx + .5, ty + .5), r = part(t, LAND - .05, LAND + .6), b = part(t, LAND, LAND + .4), gone = part(t, AFTER - .2, AFTER + .1); if (r < 1) { g.globalAlpha = (1 - r) * .9; g.strokeStyle = ink; g.lineWidth = 16 * (1 - r) + 2; g.beginPath(); g.ellipse(x, y, s * (.5 + r * 2.2), s * (.5 + r * 2.2) * .62, 0, 0, 7); g.stroke(); }
      if (b > 0) { const z = 150 * back(b) * (1 - gone); g.globalAlpha = 1; if (z > 1) g.drawImage(badge, x + s * .1, y - s * 1.15 - z / 2, z, z); } }
    const ask = part(t, .25, .7) * (1 - part(t, GO - .2, GO + .05)), yes = part(t, LAND, LAND + .3), end = part(t, LAST, LAST + .5), rise = (1 - out(yes)) * 60;
    write(g, `${mover} to move`, 300, '600 44px Inter', ask * .85); write(g, 'Can you find it?', 402, '700 104px Fraunces', ask);
    if (t > ASK && t < GO) { const p = part(t, ASK, GO), w = 420; g.globalAlpha = .28 * ask; g.fillStyle = light; g.beginPath(); g.roundRect(W / 2 - w / 2, 452, w, 12, 6); g.fill(); g.globalAlpha = ask; g.beginPath(); g.roundRect(W / 2 - w / 2, 452, w * (1 - p), 12, 6); g.fill(); g.globalAlpha = 1; }
    if (yes) { write(g, word, 372 + rise, '700 132px Fraunces', yes * (1 - end)); write(g, say(m, true), 456 + rise, '600 48px Inter', yes * .9 * (1 - end)); }
    const foot = 1 - end - part(t, GO - .2, GO + .1) * (1 - part(t, AFTER + .3, AFTER + .7)); write(g, `Played by ${who}`, H - 210, '600 40px Inter', .9 * part(t, .4, .9) * foot); write(g, 'Retrospect', H - 138, '700 50px Fraunces', .9 * foot); // out of the way while the board comes close
    if (end) { g.globalAlpha = .82 * end; g.fillStyle = v('--field'); g.fillRect(0, 0, W, H); const up = (1 - out(end)) * 70; write(g, 'Retrospect', 850 + up, '700 148px Fraunces', end); write(g, 'Look back at your game', 944 + up, '600 52px Inter', end * .92); write(g, 'aboudirazzo.uk/retrospect', 1076 + up, '700 46px Inter', part(t, LAST + .3, LAST + .8)); }
  };
  return { frame, n: Math.round(END * FPS) };
}
// Packs every picture as fast as the computer can, so the video never stutters.
async function pack(movie, canvas, size, told, stopped) {
  const g = canvas.getContext('2d'), k = canvas.width / W; let config = null; if ('VideoEncoder' in window) for (const codec of CODECS) { const c = { codec, width: size[0], height: size[1], bitrate: 9e6 * k * k, framerate: FPS, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch {} }
  const paint = i => { g.setTransform(k, 0, 0, k, 0, 0); movie.frame(g, i / FPS); };
  if (!config) return record(movie, canvas, paint, told, stopped);
  const frames = []; let setup = null, wrong = null; const coder = new VideoEncoder({ output: (c, more) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); frames.push({ data, key: c.type === 'key', at: Math.round(c.timestamp * FPS / 1e6) }); const d = more?.decoderConfig?.description; if (d && !setup) setup = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d); }, error: e => { wrong = e; } }); coder.configure(config);
  for (let i = 0; i < movie.n; i++) { if (stopped()) { coder.close(); return null; } if (wrong) break; paint(i); const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); coder.encode(f, { keyFrame: i % 60 === 0 }); f.close(); told((i + 1) / movie.n); do await new Promise(r => setTimeout(r)); while (coder.encodeQueueSize > 4 && !wrong && !stopped()); }
  if (!wrong) try { await coder.flush(); } catch (e) { wrong = e; } if (coder.state !== 'closed') coder.close(); if (stopped()) return null; if (wrong || !setup || !frames.length) return record(movie, canvas, paint, told, stopped); return mp4(frames, { width: size[0], height: size[1], fps: FPS, setup });
}
// The older way, for browsers that can't do that: it plays once, and is recorded as it does.
async function record(movie, canvas, paint, told, stopped) {
  const type = REEL.find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type) throw new Error('This browser cannot make videos.'); paint(0); const tape = new MediaRecorder(canvas.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 8e6 }), bits = [], done = new Promise(r => { tape.onstop = r; }); tape.ondataavailable = e => { if (e.data.size) bits.push(e.data); }; tape.start();
  const t0 = performance.now(); await new Promise(r => { const tick = () => { const i = Math.min(movie.n - 1, Math.floor((performance.now() - t0) / 1000 * FPS)); if (stopped()) return r(); paint(i); told((i + 1) / movie.n); i < movie.n - 1 ? requestAnimationFrame(tick) : setTimeout(r, 120); }; tick(); }); tape.stop(); await done; return stopped() ? null : new Blob(bits, { type: type.split(';')[0] });
}

// The move worth a clip: a brilliant one of yours, else your checkmate, else a great one. -1 when there is none, or no way to make a video here.
export function gem(R) {
  if (!('VideoEncoder' in window || 'MediaRecorder' in window)) return -1; const own = k => R.kinds.findLastIndex((x, i) => x === k && R.game.moves[i].color === R.me), n = R.game.moves.length - 1, b = own('brilliant');
  return b >= 0 ? b : R.game.moves[n]?.san.includes('#') && R.game.moves[n].color === R.me ? n : own('great');
}
let made = null; // the last one, so that coming back to it does not start again
// Makes the clip of move `i` on `canvas`. Answers with { url, name }, or null when it was stopped.
export async function clip(R, i, sprite, canvas, told, stopped) {
  const key = [R.g.key, i, R.me, document.documentElement.dataset.theme].join(); if (made?.key === key) return made; canvas.width = W; canvas.height = H;
  const who = (R.me === 'w' ? R.g.white : R.g.black) || 'me', movie = await film(R, i, sprite, /^You$/.test(who) ? 'me' : who); if (stopped()) return null;
  const blob = await pack(movie, canvas, [W, H], told, stopped); if (!blob || stopped()) return null; if (made) URL.revokeObjectURL(made.url);
  return made = { key, url: URL.createObjectURL(blob), name: `my-best-move.${/mp4/.test(blob.type) ? 'mp4' : 'webm'}` };
}
