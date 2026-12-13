// NEON FORGE sound: tiny WebAudio synth — servo steps, pulse shots, EMP
// crackle, repair chime, reactor alarm. No audio files, no network.
let ctx = null, master = null;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'square', slideTo = null, vol = 1, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.7, delay = 0, low = 400) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}
export const sfx = {
  select() { tone(880, 0.07, 'sine', 1320, 0.5); },
  move() { tone(140, 0.12, 'triangle', 90, 0.7); tone(180, 0.1, 'triangle', 110, 0.5, 0.09); },
  shot() { tone(1200, 0.16, 'sawtooth', 180, 0.8); noise(0.12, 0.4, 0, 2400); },
  hit() { noise(0.2, 0.9, 0, 700); tone(90, 0.22, 'square', 45, 0.9); },
  miss() { tone(1600, 0.14, 'sine', 2400, 0.35); },
  kill() { noise(0.55, 1, 0, 500); tone(70, 0.6, 'square', 32, 1); tone(440, 0.3, 'sawtooth', 55, 0.5, 0.05); },
  emp() { tone(2200, 0.3, 'sawtooth', 220, 0.6); noise(0.3, 0.5, 0, 5000); },
  repair() { tone(660, 0.14, 'sine', null, 0.6); tone(990, 0.18, 'sine', null, 0.6, 0.1); },
  buff() { tone(330, 0.25, 'square', 990, 0.55); },
  alarm() { tone(520, 0.18, 'square', null, 0.7); tone(520, 0.18, 'square', null, 0.7, 0.22); },
  turn() { tone(523, 0.12, 'triangle', null, 0.6); tone(784, 0.16, 'triangle', null, 0.6, 0.1); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', null, 0.7, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', null, 0.7, i * 0.16)); },
};
