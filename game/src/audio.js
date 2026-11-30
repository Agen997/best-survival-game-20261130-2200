// audio.js — tiny synthesised sound effects (WebAudio, no audio files).

let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  return muted;
}

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Short blip: a sine/triangle tone sliding from f0 to f1. */
function blip(f0, f1, dur, type, vol) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Filtered noise burst (chop, hit, rustle). */
function noise(dur, freq, vol) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq || 900;
  const g = c.createGain();
  g.gain.value = vol || 0.15;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  chop()  { noise(0.09, 700, 0.2); blip(190, 90, 0.08, 'triangle', 0.1); },
  pickup(){ blip(520, 880, 0.12, 'sine', 0.12); },
  craft() { blip(300, 620, 0.18, 'triangle', 0.14); blip(620, 940, 0.14, 'sine', 0.08); },
  eat()   { blip(340, 260, 0.1, 'sine', 0.1); blip(420, 300, 0.1, 'sine', 0.08); },
  hit()   { noise(0.12, 500, 0.25); blip(140, 60, 0.12, 'sawtooth', 0.12); },
  hurt()  { blip(220, 70, 0.25, 'sawtooth', 0.16); },
  howl()  { blip(620, 980, 0.9, 'sine', 0.05); blip(620, 880, 0.9, 'sine', 0.04); },
  wolfDie(){ blip(300, 50, 0.4, 'sawtooth', 0.14); },
  dawn()  { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, f, 0.3, 'sine', 0.09), i * 140)); },
  dusk()  { [392, 330, 262].forEach((f, i) => setTimeout(() => blip(f, f * 0.9, 0.3, 'sine', 0.08), i * 150)); },
  win()   { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, f, 0.35, 'triangle', 0.12), i * 160)); },
  lose()  { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => blip(f, f * 0.9, 0.4, 'triangle', 0.1), i * 180)); },
  denied(){ blip(160, 120, 0.12, 'square', 0.07); },
};
