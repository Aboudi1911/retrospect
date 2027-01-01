// Small sounds, made on the spot: a piece on wood, a soft note when you are right. Nothing is downloaded, and nothing sounds unless the page turned it on.
let on = () => false, ctx = null, hiss = null, rest = 0;
export function listen(wanted) {
  on = wanted; const unlock = () => { if (!on()) return; removeEventListener('click', unlock, true); wake(); }; addEventListener('click', unlock, true); // browsers only allow sound after a tap
}
function wake() {
  try {
    if (!ctx) { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; /* beside your music, and silent when an iPhone is */ ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); const n = ctx.sampleRate * .1, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; hiss = b; }
    if (ctx.state !== 'running') ctx.resume().catch(() => {}); clearTimeout(rest); rest = setTimeout(() => ctx.suspend().catch(() => {}), 5000);
  } catch { on = () => false; }
}
const fade = (at, top, ms) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(top, at + .003); g.gain.exponentialRampToValueAtTime(.0001, at + ms / 1000); g.connect(ctx.destination); return g; };
function knock(at, loud = 1, high = 1) {
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), o = ctx.createOscillator(); n.buffer = hiss; f.type = 'bandpass'; f.frequency.value = 1500 * high; f.Q.value = 1.1; n.connect(f).connect(fade(at, .3 * loud, 38)); n.start(at); n.stop(at + .05);
  o.frequency.setValueAtTime(330 * high, at); o.frequency.exponentialRampToValueAtTime(150 * high, at + .05); o.connect(fade(at, .32 * loud, 75)); o.start(at); o.stop(at + .09);
}
function note(at, hz, loud, ms) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz; o.connect(fade(at, loud, ms)); o.start(at); o.stop(at + ms / 1000 + .02); }
const PLAY = {
  move: t => knock(t), take: t => { knock(t, .8, 1.5); knock(t + .045, 1.05, .9); }, check: t => { knock(t); note(t + .03, 622, .07, 260); }, mate: t => { knock(t, 1.1, .85); [392, 494, 587].forEach((hz, i) => note(t + .06 + i * .07, hz, .07, 620)); },
  right: t => { note(t, 659, .13, 200); note(t + .085, 988, .13, 340); }, wrong: t => { note(t, 233, .1, 190); note(t + .09, 196, .09, 260); }, tick: t => note(t, 880, .1, 110),
};
const HUM = { right: 14, wrong: [18, 50, 18] };
export function sound(name) { if (!name || !on() || document.hidden) return; if (HUM[name] && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(HUM[name]); wake(); if (!ctx) return; try { PLAY[name](ctx.currentTime + .005); } catch {} }
// What a move sounds like, from how it is written.
export const tone = san => !san ? '' : /#/.test(san) ? 'mate' : /\+/.test(san) ? 'check' : /x/.test(san) ? 'take' : 'move';
