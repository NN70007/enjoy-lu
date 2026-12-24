// Sons fabriqués à la volée (aucun fichier audio)
let ctx = null, noiseBuf = null, master = null, seaNode = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.95;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
}

function noise(dur, freq, q, vol, type = 'bandpass', freqEnd) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  thwack(i = 1) { noise(0.12, 900, 0.8, 0.5 * i, 'lowpass', 200); tone('sine', 150, 55, 0.14, 0.6 * i); },
  squish() { noise(0.22, 500, 3, 0.45, 'bandpass', 180); tone('sawtooth', 220, 70, 0.18, 0.12); },
  clang() { tone('triangle', 1250, 820, 0.22, 0.3); tone('square', 2100, 1500, 0.12, 0.08, 0.01); noise(0.1, 4200, 1.5, 0.35, 'highpass'); },
  click() { tone('square', 620, 240, 0.07, 0.3); noise(0.05, 1800, 2, 0.25); },
  buzzer() { tone('sawtooth', 150, 95, 0.7, 0.35); tone('square', 155, 98, 0.7, 0.12); },
  thunder() { noise(0.12, 5000, 0.7, 0.8, 'highpass'); noise(1.6, 220, 0.6, 0.9, 'lowpass', 60); tone('sine', 70, 35, 1.2, 0.5, 0.05); },
  chomp() { noise(0.09, 900, 2, 0.6, 'bandpass', 300); tone('square', 180, 70, 0.1, 0.25); noise(0.08, 700, 2, 0.5, 'bandpass', 250); },
  tink() { tone('triangle', 2300, 1700, 0.09, 0.25); tone('triangle', 3100, 2500, 0.07, 0.15, 0.03); },
  crack() { noise(0.09, 2500, 1, 0.5, 'highpass'); tone('square', 320, 90, 0.08, 0.2); },
  splash(i = 1) { noise(0.45, 1400, 0.7, 0.3 * i, 'bandpass', 500); },
  swish() { noise(0.14, 700, 1.2, 0.1, 'bandpass', 1900); },
  gong() { for (const [f, v] of [[110, 0.5], [163, 0.3], [221, 0.25], [334, 0.15], [447, 0.1]]) tone('sine', f, f * 0.985, 1.8, v); noise(0.2, 3000, 1, 0.15, 'highpass'); },
  drum() { tone('sine', 120, 45, 0.25, 0.8); noise(0.07, 400, 1, 0.3, 'lowpass'); },
  horn() { tone('sawtooth', 98, 104, 1.6, 0.22); tone('sawtooth', 147, 156, 1.6, 0.14); tone('sine', 196, 208, 1.6, 0.14, 0.1); },
  scream() { tone('sawtooth', 620, 170, 0.9, 0.16); tone('square', 640, 150, 0.9, 0.05, 0.02); },
  ouch() { tone('sawtooth', 300, 190, 0.2, 0.2); },
  pop() { tone('sine', 520, 1100, 0.07, 0.4); noise(0.1, 600, 4, 0.3); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.35, 0.3, i * 0.16)); },
  lose() { [330, 277, 220, 165].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.4, 0.14, i * 0.22)); },
  tick() { tone('square', 880, 880, 0.06, 0.15); },
};

export function seaAmbience(on) {
  if (!ctx) return;
  if (on && !seaNode) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.07;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = 0.04;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    s.connect(f); f.connect(g); g.connect(master); s.start();
    seaNode = { s, lfo };
  } else if (!on && seaNode) {
    try { seaNode.s.stop(); seaNode.lfo.stop(); } catch (e) {}
    seaNode = null;
  }
}

// flux audio des bruitages, pour l'enregistrement vidéo
let recDest = null;
export function audioStream() {
  if (!ctx) return null;
  if (!recDest) { recDest = ctx.createMediaStreamDestination(); master.connect(recDest); }
  return recDest.stream;
}
