// Puts the pictures of a finished video track into an MP4 file. Only what one silent H.264 track needs.
const text = s => [...s].map(c => c.charCodeAt(0)), u16 = n => [n >> 8 & 255, n & 255], u32 = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255], flat = list => { const n = list.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let i = 0; for (const p of list) { out.set(p, i); i += p.length; } return out; };
const box = (name, ...parts) => { const body = flat(parts); return flat([u32(body.length + 8), text(name), body]); }, full = (name, v, flags, ...parts) => box(name, [v, 0, 0, flags], ...parts);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
// `frames` are { data, key, at } in the order they were made, `at` being the picture's place in the video. `setup` is the decoder's own description.
export function mp4(frames, { width, height, fps, setup }) {
  const n = frames.length, scale = 1000 * fps, step = 1000, long = n * step, sizes = frames.map(f => f.data.length), shift = frames.map((f, i) => (f.at - i) * step), low = Math.min(...shift), keys = frames.flatMap((f, i) => f.key ? [i + 1] : []);
  const build = at => box('moov',
    full('mvhd', 0, 0, u32(0), u32(0), u32(scale), u32(long), u32(0x10000), u16(0x100), Array(10).fill(0), MATRIX, Array(24).fill(0), u32(2)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(long), Array(8).fill(0), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(width * 65536), u32(height * 65536)),
      ...(low < 0 || shift.some(Boolean) ? [box('edts', full('elst', 0, 0, u32(1), u32(long), u32(-low), u16(1), u16(0)))] : []),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(long), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), text('vide'), Array(12).fill(0), text('Video\0')),
        box('minf', full('vmhd', 0, 1, Array(8).fill(0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), box('avc1', Array(6).fill(0), u16(1), Array(16).fill(0), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), Array(32).fill(0), u16(24), [255, 255], box('avcC', setup))),
            full('stts', 0, 0, u32(1), u32(n), u32(step)), ...(shift.some(Boolean) ? [full('ctts', 0, 0, u32(n), shift.flatMap(s => [...u32(1), ...u32(s - low)]))] : []),
            full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)), full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)), full('stsz', 0, 0, u32(0), u32(n), sizes.flatMap(u32)), full('stco', 0, 0, u32(1), u32(at)))))));
  const head = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41')), at = head.length + build(0).length + 8;
  return new Blob([head, build(at), flat([u32(sizes.reduce((a, b) => a + b, 8)), text('mdat')]), ...frames.map(f => f.data)], { type: 'video/mp4' });
}
