// Pictures to send to a friend: your playing style, or one game. They are made on your phone.
import { copy } from '../copy.js';
import { board } from './draw.js';
import { KINDS } from '../kinds.js';
import { say } from '../words.js';
import { turningPoint } from '../core.js';
import { outcome, foe } from './cards.js';
async function paper() {
  const W = 1080, H = 1350, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim(), id = document.documentElement.dataset.theme, art = new Image(), light = v('--on-field');
  const glow = (x, y, r, color, pct) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, v(color)); f.addColorStop(1, 'transparent'); g.globalAlpha = pct; g.fillStyle = f; g.fillRect(0, 0, W, H); g.globalAlpha = 1; };
  art.src = `art/${id}.webp`; await Promise.all([art.decode(), document.fonts.load('700 100px Fraunces'), document.fonts.load('600 40px Inter')]);
  g.fillStyle = v('--field'); g.fillRect(0, 0, W, H); glow(90, 50, 800, '--board-dark', .5); glow(W, 480, 800, '--accent', .5);
  const text = (t, x, y, font, alpha = 1, most = W - 160) => { g.font = font; g.globalAlpha = alpha; g.fillStyle = light; let size = +/(\d+)px/.exec(font)[1]; while (g.measureText(t).width > most) { size -= 2; g.font = font.replace(/\d+px/, size + 'px'); } g.fillText(t, x, y); g.globalAlpha = 1; };
  text('Retrospect', 80, 130, '700 54px Fraunces'); g.textAlign = 'right'; text('aboudirazzo.uk/retrospect', W - 80, 126, '600 30px Inter', .8); g.textAlign = 'left';
  return { W, H, g, art, text, light, done: () => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The picture could not be made.')), 'image/png')) };
}
export async function card(o, user) {
  const { W, g, art, text, light, done } = await paper();
  const k = 1380 / art.width; g.drawImage(art, W / 2 - 700, 800, 1380, art.height * k);
  text(user, 80, 262, '600 38px Inter', .8); text(o.name, 76, 382, '700 124px Fraunces'); text(o.why, 80, 452, '500 42px Inter', .9); text(`Like ${o.like[0]}, ${o.like[1]}`, 80, 790, '600 32px Inter', .85);
  const w = (W - 160 - 40) / 3; o.parts.forEach((p, i) => { const x = 80 + i * (w + 20); g.globalAlpha = p === o.best ? .24 : .12; g.fillStyle = light; g.beginPath(); g.roundRect(x, 510, w, 168, 28); g.fill(); text(String(p.score), x + 28, 604, '700 78px Inter'); text(p.name, x + 28, 650, '600 30px Inter', .85, w - 50); });
  const facts = [o.up > 1 && `Won ${o.closed} of ${o.up} when clearly ahead`, o.down > 1 && `Saved ${o.saved} of ${o.down} when clearly behind`].filter(Boolean).slice(0, 1); facts.forEach(t => text(t, 80, 738, '600 36px Inter', .92));
  return done();
}
// Your year, for a friend (year.js).
export async function yearPicture(o, user) {
  const { W, g, art, text, light, done } = await paper(), k = 1380 / art.width; g.drawImage(art, W / 2 - 700, 830, 1380, art.height * k);
  text(`${user}  ·  my ${o.y} in chess`, 80, 250, '600 38px Inter', .8); text(o.type[0], 76, 362, '700 112px Fraunces'); text(o.type[2], 80, 430, '500 40px Inter', .9);
  const w = (W - 160 - 40) / 3; [[o.n.toLocaleString('en'), 'games'], [`${Math.round(o.won / o.n * 100)}%`, 'won'], o.rating ? [o.rating.peak, 'peak rating'] : [o.run, 'wins in a row']].forEach(([n, t], i) => { const x = 80 + i * (w + 20); g.globalAlpha = i ? .12 : .24; g.fillStyle = light; g.beginPath(); g.roundRect(x, 480, w, 168, 28); g.fill(); text(String(n), x + 28, 574, '700 72px Inter', 1, w - 50); text(t, x + 28, 620, '600 30px Inter', .85, w - 50); });
  [o.best && `Biggest win: ${o.best.name} (${o.best.foe})`, o.open && `Favourite opening: ${o.open.reduce((a, b) => a.n > b.n ? a : b).name}`].filter(Boolean).forEach((t, i) => text(t, 80, 722 + i * 56, '600 36px Inter', .92)); return done();
}
// The moment worth showing: your most brilliant move, else where the game turned, else how it ended.
function moment({ game, positions, grades, kinds, me }) {
  const mine = k => kinds.findLastIndex((x, i) => x === k && game.moves[i].color === me), star = [mine('brilliant'), mine('great')].find(i => i >= 0); if (star !== undefined) return [star, KINDS[kinds[star]].name];
  const turn = turningPoint(game, positions, grades, kinds.map((_, i) => i).filter(i => /inaccuracy|mistake|blunder/.test(kinds[i]))); return turn === null ? [game.moves.length - 1, game.moves.at(-1).san.includes('#') ? 'Checkmate' : 'The last move'] : [turn, 'Where it turned'];
}
export async function gamePicture(R) {
  const { W, g, text, light, done } = await paper(), { game, kinds, me, precision } = R, them = me === 'w' ? 'b' : 'w', [i, what] = moment(R), m = (R.full || game.moves)[i], [word] = outcome(R.g), name = me === 'w' ? R.g.white : R.g.black;
  text(`${{ Won: 'Won against', Lost: 'Lost to' }[word] || 'Drew with'} ${foe(R.g)}`, 78, 262, '700 84px Fraunces');
  const w = (W - 160 - 20) / 2; [[precision[me], name], [precision[them], foe(R.g)]].forEach(([n, who], i) => { const x = 80 + i * (w + 20); g.globalAlpha = i ? .12 : .24; g.fillStyle = light; g.beginPath(); g.roundRect(x, 306, w, 116, 26); g.fill(); text(n == null ? '–' : String(Math.round(n)), x + 28, 386, '700 66px Inter'); text(who, x + 150, 360, '600 32px Inter', 1, w - 176); text('accuracy', x + 150, 396, '500 26px Inter', .8); });
  // The board, drawn as in the review. It has to be on the page for a moment to know the theme's colours.
  const S = 744, k = KINDS[kinds[i]], b = board(game.fens[i + 1], { flip: me === 'b', letters: false, marks: { [m.from]: k.arrow, [m.to]: k.arrow }, badge: [m.to, kinds[i]] }); b.style.cssText = `position:fixed;left:-9999px;top:0;width:${S}px;height:${S}px`; document.body.append(b); b.size = [S, S]; b.paint();
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 18; g.beginPath(); g.roundRect((W - S) / 2, 462, S, S, 22); g.fill(); g.restore(); g.save(); g.beginPath(); g.roundRect((W - S) / 2, 462, S, S, 22); g.clip(); g.drawImage(b, (W - S) / 2, 462); g.restore(); b.remove();
  g.textAlign = 'center'; text(what, W / 2, 1256, '600 32px Inter', .8); text(say(m), W / 2, 1310, '700 46px Inter'); return done();
}
// `url` goes along with the picture where the phone allows it. On a computer the picture is saved and the link copied.
export async function send(blob, name, as = 'how-i-play', url, words = 'See the game move by move:') {
  const file = new File([blob], `${as}.png`, { type: 'image/png' }); if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { const all = { files: [file], title: name, ...(url ? { text: `${words} ${url}` } : {}) }; try { await navigator.share(all); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); if (!url) return ''; try { await copy(url); return 'Picture saved, and the link copied'; } catch { return 'Picture saved'; }
}
