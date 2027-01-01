// Your best move as a short upright video: the 3D board, their move, a moment to think, then yours. Every picture is drawn and packed on your computer.
// The film itself is in lib/film.js.
import { film, FPS, W, H } from './lib/film.js';
import { places, travel } from './scene.js';
import { mp4 } from './mp4.js';
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f'], REEL = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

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

// The move worth a clip, of yours or of theirs: a brilliant one, else the checkmate, else a great one. -1 when there is none, or no way to make a video here.
export function gem(R, color = R.me) {
  if (!('VideoEncoder' in window || 'MediaRecorder' in window)) return -1; const last = k => R.kinds.findLastIndex((x, i) => x === k && R.game.moves[i].color === color), n = R.game.moves.length - 1, b = last('brilliant');
  return b >= 0 ? b : R.game.moves[n]?.san.includes('#') && R.game.moves[n].color === color ? n : last('great');
}
// Can this move be a clip by itself?
export const clippable = (R, i) => ('VideoEncoder' in window || 'MediaRecorder' in window) && (/brilliant|great/.test(R.kinds[i]) || R.game.moves[i].san.includes('#'));
let made = null; // the last one, so that coming back to it does not start again
// Makes the clip of move `i` on `canvas`. Answers with { url, name }, or null when it was stopped.
export async function clip(R, i, sprite, canvas, told, stopped) {
  const key = [R.g.key, i, R.me, document.documentElement.dataset.theme].join(); if (made?.key === key) return made; canvas.width = W; canvas.height = H;
  const own = R.game.moves[i].color === R.me, who = (R.game.moves[i].color === 'w' ? R.g.white : R.g.black) || (own ? 'me' : 'my opponent'), movie = await film(R, i, sprite, /^You$/.test(who) ? 'me' : who, { places, travel }); if (stopped()) return null;
  const blob = await pack(movie, canvas, [W, H], told, stopped); if (!blob || stopped()) return null; if (made) URL.revokeObjectURL(made.url);
  return made = { key, url: URL.createObjectURL(blob), name: `${own ? 'my-' : ''}best-move.${/mp4/.test(blob.type) ? 'mp4' : 'webm'}` };
}
