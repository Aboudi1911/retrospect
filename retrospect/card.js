// Your playing style as a picture to send to a friend. It is made on your phone.
export async function card(o, user) {
  const W = 1080, H = 1350, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim(), id = document.documentElement.dataset.theme, art = new Image(), light = v('--on-field');
  const glow = (x, y, r, color, pct) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, v(color)); f.addColorStop(1, 'transparent'); g.globalAlpha = pct; g.fillStyle = f; g.fillRect(0, 0, W, H); g.globalAlpha = 1; };
  art.src = `art/${id}.webp`; await Promise.all([art.decode(), document.fonts.load('700 100px Fraunces'), document.fonts.load('600 40px Inter')]);
  g.fillStyle = v('--field'); g.fillRect(0, 0, W, H); glow(90, 50, 800, '--board-dark', .5); glow(W, 480, 800, '--accent', .5); const k = 1380 / art.width; g.drawImage(art, W / 2 - 700, 800, 1380, art.height * k);
  const text = (t, x, y, font, alpha = 1, most = W - 160) => { g.font = font; g.globalAlpha = alpha; g.fillStyle = light; let size = +/(\d+)px/.exec(font)[1]; while (g.measureText(t).width > most) { size -= 2; g.font = font.replace(/\d+px/, size + 'px'); } g.fillText(t, x, y); g.globalAlpha = 1; };
  text('Retrospect', 80, 130, '700 54px Fraunces'); text(user, 80, 262, '600 38px Inter', .8); text(o.name, 76, 382, '700 124px Fraunces'); text(o.why, 80, 452, '500 42px Inter', .9);
  const w = (W - 160 - 40) / 3; o.parts.forEach((p, i) => { const x = 80 + i * (w + 20); g.globalAlpha = p === o.best ? .24 : .12; g.fillStyle = light; g.beginPath(); g.roundRect(x, 510, w, 168, 28); g.fill(); text(String(p.score), x + 28, 604, '700 78px Inter'); text(p.name, x + 28, 650, '600 30px Inter', .85, w - 50); });
  const facts = [o.up > 1 && `Won ${o.closed} of ${o.up} when clearly ahead`, o.down > 1 && `Saved ${o.saved} of ${o.down} when clearly behind`].filter(Boolean); facts.forEach((t, i) => text(t, 80, 748 + i * 54, '600 36px Inter', .92));
  g.textAlign = 'right'; text('aboudirazzo.uk/retrospect', W - 80, 126, '600 30px Inter', .8); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The picture could not be made.')), 'image/png'));
}
export async function send(blob, name) {
  const file = new File([blob], 'how-i-play.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
