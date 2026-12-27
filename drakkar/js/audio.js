// Sons fabriqués à la volée (aucun fichier audio)
let ctx = null, noiseBuf = null, master = null, seaNode = null;
// Vrais sons enregistrés (dossier sons/, « Oculus Audio Pack 01 », CC BY 4.0) ; tant qu'ils ne sont pas chargés, le son fabriqué sert de secours.
const bank = {}; let spot = null, spotTick = 0, loops = {};
function loadBank() {
  fetch('./sons/sons.json').then(r => r.json()).then((man) => {
    for (const k of Object.keys(man)) { bank[k] = []; for (const f of man[k]) fetch('./sons/' + f).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => { bank[k].push(buf); }).catch(() => {}); }
  }).catch(() => {});
}
// Son en relief : at(position) place les sons joués juste après à cet endroit du monde.
export function at(pos) { if (pos) { spot = { x: pos.x, y: pos.y, z: pos.z }; const k = ++spotTick; Promise.resolve().then(() => { if (spotTick === k) spot = null; }); } else spot = null; return sfx; }
export function setListener(p, f, u) {
  if (!ctx) return; const l = ctx.listener;
  if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
  else if (l.setPosition) { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
}
function out() {
  if (!spot) return master;
  const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 0.9; p.maxDistance = 80;
  if (p.positionX) { p.positionX.value = spot.x; p.positionY.value = spot.y; p.positionZ.value = spot.z; } else p.setPosition(spot.x, spot.y, spot.z);
  p.connect(master); return p;
}
// joue un vrai son (prise au hasard, hauteur légèrement variée) ; renvoie false s'il n'est pas encore chargé
function smp(name, vol = 1, rate = 1, delay = 0, vary = 0.07) {
  const a = bank[name]; if (!ctx || !a || !a.length) return false;
  const s = ctx.createBufferSource(); s.buffer = a[Math.floor(Math.random() * a.length)]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
  const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(out()); s.start(ctx.currentTime + delay); return true;
}
function loop(name, on, vol) {
  if (!ctx) return false;
  if (on && !loops[name]) { const a = bank[name]; if (!a || !a.length) return false; const s = ctx.createBufferSource(); s.buffer = a[0]; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, ctx.currentTime + 2); s.connect(g); g.connect(master); s.start(); loops[name] = { s, g }; }
  else if (!on && loops[name]) { const l = loops[name]; loops[name] = null; try { l.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2); l.s.stop(ctx.currentTime + 1.3); } catch (e) {} }
  return true;
}
export function ambience(name, on, vol = 0.3) { return loop(name, on, vol); }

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
    loadBank();
  } catch (e) { ctx = null; }
}

function noise(dur, freq, q, vol, type = 'bandpass', freqEnd) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(out());
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out()); o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  thwack(i = 1) { if (smp(i > 0.85 ? 'punchhard' : 'punch', Math.min(1, 0.5 + i * 0.5))) return; noise(0.12, 900, 0.8, 0.5 * i, 'lowpass', 200); tone('sine', 150, 55, 0.14, 0.6 * i); },
  squish() { if (smp('squish', 0.8)) return; noise(0.22, 500, 3, 0.45, 'bandpass', 180); tone('sawtooth', 220, 70, 0.18, 0.12); },
  clang() { if (smp(Math.random() < 0.4 ? 'clash' : 'metal', 0.9)) return; tone('triangle', 1250, 820, 0.22, 0.3); tone('square', 2100, 1500, 0.12, 0.08, 0.01); noise(0.1, 4200, 1.5, 0.35, 'highpass'); },
  click() { if (smp('uiok', 0.7)) return; tone('square', 620, 240, 0.07, 0.3); noise(0.05, 1800, 2, 0.25); },
  buzzer() { smp('hatch', 0.9); smp('uierr', 0.6); tone('sawtooth', 150, 95, 0.7, 0.35); tone('square', 155, 98, 0.7, 0.12); },
  thunder() { noise(0.12, 5000, 0.7, 0.8, 'highpass'); noise(1.6, 220, 0.6, 0.9, 'lowpass', 60); tone('sine', 70, 35, 1.2, 0.5, 0.05); },
  chomp() { noise(0.09, 900, 2, 0.6, 'bandpass', 300); tone('square', 180, 70, 0.1, 0.25); noise(0.08, 700, 2, 0.5, 'bandpass', 250); },
  tink() { tone('triangle', 2300, 1700, 0.09, 0.25); tone('triangle', 3100, 2500, 0.07, 0.15, 0.03); },
  crack() { if (smp('bone', 0.9)) return; noise(0.09, 2500, 1, 0.5, 'highpass'); tone('square', 320, 90, 0.08, 0.2); },
  splash(i = 1) { noise(0.45, 1400, 0.7, 0.3 * i, 'bandpass', 500); },
  swish() { if (smp('whoosh', 0.35)) return; noise(0.14, 700, 1.2, 0.1, 'bandpass', 1900); },
  gong() { smp('anvil', 0.35, 0.6); for (const [f, v] of [[110, 0.5], [163, 0.3], [221, 0.25], [334, 0.15], [447, 0.1]]) tone('sine', f, f * 0.985, 1.8, v); noise(0.2, 3000, 1, 0.15, 'highpass'); },
  drum() { tone('sine', 120, 45, 0.25, 0.8); noise(0.07, 400, 1, 0.3, 'lowpass'); },
  horn() { tone('sawtooth', 98, 104, 1.6, 0.22); tone('sawtooth', 147, 156, 1.6, 0.14); tone('sine', 196, 208, 1.6, 0.14, 0.1); },
  scream() { if (smp(Math.random() < 0.5 ? 'scream' : 'death', 0.9)) return; tone('sawtooth', 620, 170, 0.9, 0.16); tone('square', 640, 150, 0.9, 0.05, 0.02); },
  // poulet : petit « cot » (durée courte) ou long hurlement de poulet lancé
  chicken(dur = 0.4) { if (bank.chicken && bank.chicken.length) { if (dur > 1) { smp('chicken', 1, 1.35); smp('chicken', 0.8, 1.7, 0.5); smp('boing', 0.25); } else smp('chicken', Math.min(0.9, 0.3 + dur), 1.05 + Math.random() * 0.25); return; } const n = Math.max(1, Math.round(dur / 0.13)); for (let k = 0; k < n; k++) { const d = k * 0.13, f = 900 + Math.random() * 500 + (dur > 1 ? k * 60 : 0); tone('sawtooth', f, f * (1.5 + Math.random() * 0.5), 0.07, 0.13, d); tone('square', f * 1.9, f * 1.2, 0.055, 0.05, d + 0.06); } if (dur > 1) { tone('sawtooth', 1500, 2300, dur * 0.45, 0.1); tone('sawtooth', 2300, 900, dur * 0.5, 0.1, dur * 0.45); } },
  ouch() { if (smp('hurt', 0.8)) return; tone('sawtooth', 300, 190, 0.2, 0.2); },
  pop() { if (smp('uiopen', 0.7)) return; tone('sine', 520, 1100, 0.07, 0.4); noise(0.1, 600, 4, 0.3); },
  win() { if (smp('victory', 0.9, 1, 0, 0)) return; [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.35, 0.3, i * 0.16)); },
  lose() { if (smp('loss', 0.9, 1, 0, 0)) return; [330, 277, 220, 165].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.4, 0.14, i * 0.22)); },
  // nouveaux sons (uniquement enregistrés)
  row() { if (!smp('row', 0.55, 1.1)) noise(0.3, 900, 0.8, 0.12, 'bandpass', 400); },
  kick() { if (!smp('kick', 0.9)) sfx.thwack(0.8); },
  wood() { if (!smp('wood', 0.8)) noise(0.2, 300, 1, 0.5, 'lowpass', 90); },
  armor() { if (!smp('axe', 0.7, 1.3)) sfx.crack(); smp('metal', 0.5); },
  laugh() { smp('laugh', 0.8); },
  groan() { if (!smp('ogrehurt', 0.7)) sfx.ouch(); },
  ogreDeath() { if (!smp('ogredeath', 0.9)) sfx.scream(); },
  levelup() { if (!smp('levelup', 0.9, 1, 0, 0)) sfx.win(); },
  banjo() { smp('banjo', 0.8, 1, 0, 0); },
  burp() { smp('burp', 0.8); },
  boing() { smp('boing', 0.6); },
  lever() { if (!smp('lever', 0.8)) sfx.click(); },
  magic() { if (!smp('magic', 0.7)) sfx.tink(); },
  coin() { if (!smp('coin', 0.8)) sfx.tink(); },
  powerup() { if (!smp('powerup', 0.7)) sfx.pop(); },
  uiback() { if (!smp('uiclose', 0.6)) sfx.click(); },
  creak() { smp('creak', 0.25); },
  tick() { tone('square', 880, 880, 0.06, 0.15); },
};

export function seaAmbience(on) {
  if (!ctx) return;
  if (bank.ocean && bank.ocean.length) { loop('ocean', on, 0.32); if (on) { if (seaNode) { try { seaNode.s.stop(); seaNode.lfo.stop(); } catch (e) {} seaNode = null; } return; } }
  if (on && !seaNode && !loops.ocean) {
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
