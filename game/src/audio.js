// Lantern Dock — WebAudio sound synthesis. No audio files: every effect is a
// few oscillators/noise bursts shaped by envelopes, created lazily on the
// first user gesture so the browser's autoplay policy is respected. All
// functions are safe to call before init (they no-op), which keeps the
// simulation free of audio bookkeeping.

let ctx = null;
let master = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { vol = 0.25, freq = 900, q = 0.8, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

// The named effects the simulation triggers at each beat of the loop.
export const sfx = {
  cast()   { noise(0.25, { vol: 0.12, freq: 1600, q: 0.5 }); tone(500, 0.18, { type: 'sine', vol: 0.08, slide: -260 }); },
  splash() { noise(0.3, { vol: 0.3, freq: 700, q: 0.6 }); noise(0.18, { vol: 0.15, freq: 1800, delay: 0.04 }); },
  nibble() { tone(880, 0.07, { type: 'triangle', vol: 0.15 }); },
  bite()   { tone(1240, 0.1, { type: 'square', vol: 0.16 }); tone(1240, 0.1, { type: 'square', vol: 0.16, delay: 0.12 }); noise(0.2, { vol: 0.2, freq: 600 }); },
  reel()   { tone(210 + Math.random() * 60, 0.06, { type: 'sawtooth', vol: 0.05 }); },
  creak()  { tone(140, 0.16, { type: 'sawtooth', vol: 0.09, slide: -50 }); },
  snap()   { noise(0.12, { vol: 0.4, freq: 2400, q: 2 }); tone(180, 0.3, { type: 'triangle', vol: 0.2, slide: -120, delay: 0.03 }); },
  escape() { noise(0.35, { vol: 0.25, freq: 500 }); tone(320, 0.35, { vol: 0.12, slide: -160 }); },
  caught() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.22, delay: i * 0.09 })); noise(0.4, { vol: 0.2, freq: 800 }); },
  coin()   { tone(1320, 0.08, { type: 'square', vol: 0.1 }); tone(1760, 0.16, { type: 'square', vol: 0.1, delay: 0.07 }); },
  buy()    { sfx.coin(); tone(880, 0.2, { type: 'triangle', vol: 0.15, delay: 0.14 }); },
  deny()   { tone(160, 0.18, { type: 'square', vol: 0.12 }); },
  ui()     { tone(660, 0.06, { type: 'triangle', vol: 0.1 }); },
};
