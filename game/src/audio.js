// audio.js — synthesized Web Audio: a slow aurora pad loop (two detuned
// triangle waves through a lowpass, chord changes every 4 seconds) plus
// small tactical SFX. No audio files, nothing from the network.
let ctx = null, master = null, muted = false, padTimer = null, chordIdx = 0;
const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    startPad();
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}
function startPad() {
  const play = () => {
    if (!ctx) return;
    const chord = CHORDS[chordIdx++ % CHORDS.length];
    for (const f of chord) {
      const o = ctx.createOscillator(), g = ctx.createGain(), flt = ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 6;
      flt.type = 'lowpass'; flt.frequency.value = 900;
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 1.6);
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 4.4);
      o.connect(flt); flt.connect(g); g.connect(master);
      o.start(); o.stop(ctx.currentTime + 4.5);
    }
    // Sparse aurora chime on top.
    if (Math.random() < 0.7) tone(chord[2] * 2, 1.4, 'sine', 0.03, null, Math.random() * 2);
  };
  play();
  padTimer = setInterval(play, 4200);
}
export const sfx = {
  select: () => tone(660, 0.09, 'sine', 0.12, 880),
  move: () => { noise(0.16, 0.06, 700); tone(330, 0.14, 'triangle', 0.05, 440); },
  hit: () => { noise(0.14, 0.22, 500); tone(150, 0.18, 'square', 0.1, 70); },
  crit: () => { noise(0.2, 0.26, 900); tone(880, 0.3, 'sawtooth', 0.1, 220); },
  bow: () => { noise(0.2, 0.14, 2600); tone(1200, 0.16, 'sine', 0.05, 500); },
  zap: () => { tone(1400, 0.28, 'sawtooth', 0.09, 180); noise(0.24, 0.16, 3400); },
  heal: () => { tone(523, 0.35, 'sine', 0.1); tone(784, 0.45, 'sine', 0.09, null, 0.12); },
  guard: () => tone(392, 0.3, 'triangle', 0.12, 523),
  fall: () => tone(320, 0.55, 'triangle', 0.14, 80),
  turn: () => tone(494, 0.14, 'sine', 0.08, 659),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.12, null, i * 0.17)),
  denied: () => tone(180, 0.16, 'square', 0.07, 140),
};
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;
