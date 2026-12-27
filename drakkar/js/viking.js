// Le viking : tête cabossable, casque, armure qui se casse, bras articulés, deux pagaies.
// Pour rester fluide dans le casque, chaque partie fixe est fusionnée en un seul maillage coloré.
import * as THREE from 'three';
import { sfx } from './audio.js';
import { MH_POS, MH_IDX } from './mhhead.js';
import { MHB } from './mhbody.js';
import { toon, VCOL, VCOL2, VMETAL, bake, M4, shieldTex, EYEMAT } from './gfx.js';

export const PADDLE_LEN = 1.5;
export const TEAM_COLORS = [0x2a62c9, 0xc9382a, 0x2f9a44, 0xd89a1c];
const HAIR = [0xd8962a, 0xb5651d, 0xe9e2d2, 0x8a3b12, 0x3a2a1a, 0xe07020, 0x2f7fe0, 0x35b060, 0xe060b0];
const HAIR_BASE = 6;
// teinte du métal (casque, armure) : acier, bronze, or, fer noir, rubis
export const METALS = [0xffffff, 0xd89058, 0xffd24a, 0x5a606a, 0xff6a6a];
export const HAIRS = HAIR;
const BONE = toon(0xf2ead6), FLESH = new THREE.MeshBasicMaterial({ color: 0x7a0a10 }), FLESH2 = toon(0xd8566a);
// Main à trois doigts (pouce, index, majeur) : chaque doigt se plie tout seul. bits : 1 pouce, 2 index, 4 majeur.
const FG = new THREE.CapsuleGeometry(0.0135, 0.036, 3, 8); FG.translate(0, 0.025, 0);
const FG2 = new THREE.CapsuleGeometry(0.012, 0.028, 3, 8); FG2.translate(0, 0.02, 0);
const PALM = new THREE.SphereGeometry(0.05, 12, 10); PALM.scale(0.92, 0.42, 1);
const _b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const _mg = {};
function mg(name, mirror = false) { // morceau du corps humain MakeHuman (domaine public) ; mirror : main droite
  const key = name + (mirror ? 'R' : ''); if (_mg[key]) return _mg[key];
  const pos = new Float32Array(_b64(MHB[name][0])), idx = new Uint16Array(_b64(MHB[name][1]));
  if (mirror) { for (let i = 0; i < pos.length; i += 3) pos[i] = -pos[i]; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  return (_mg[key] = g);
}
function cuirass() { // plastron moulé sur le torse humain : la face avant du torse, décollée de 1,5 cm
  const src = mg('torso'), P = src.attributes.position, I = src.index, n = P.count, pos = new Float32Array(n * 3), tmp = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i) * 1.35; }
  tmp.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tmp.setIndex(I.clone()); tmp.computeVertexNormals(); const N = tmp.attributes.normal, idx = [];
  const ok = (i) => pos[i * 3 + 2] < -0.03 && pos[i * 3 + 1] > -0.2 && pos[i * 3 + 1] < 0.265 && Math.abs(pos[i * 3]) < 0.3;
  for (let k = 0; k < I.count; k += 3) { const a = I.getX(k), b = I.getX(k + 1), c = I.getX(k + 2); if (ok(a) && ok(b) && ok(c)) idx.push(a, b, c); }
  for (let i = 0; i < n; i++) { pos[i * 3] += N.getX(i) * 0.016; pos[i * 3 + 1] += N.getY(i) * 0.016; pos[i * 3 + 2] += N.getZ(i) * 0.016; }
  tmp.setIndex(idx); tmp.computeVertexNormals(); return tmp;
}
// ---- barbe et moustache en mèches : des centaines de petites bandes plantées sur la mâchoire, avec une texture de poils découpée
let _strandTex = null;
function strandTex() {
  if (_strandTex) return _strandTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) { // chaque poil : un trait ondulé, épais à la racine, qui s'efface vers la pointe
    const x0 = Math.random() * 256, len = 150 + Math.random() * 106, wob = (Math.random() - 0.5) * 16, sh = 150 + Math.random() * 105 | 0, w = 1.6 + Math.random() * 2.2;
    const g = x.createLinearGradient(0, 0, 0, len); g.addColorStop(0, `rgba(${sh},${sh},${sh},0)`); g.addColorStop(0.09, `rgba(${sh},${sh},${sh},1)`); g.addColorStop(0.7, `rgba(${sh},${sh},${sh},0.95)`); g.addColorStop(1, `rgba(${sh},${sh},${sh},0)`);
    x.strokeStyle = g; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, -2);
    x.bezierCurveTo(x0 + wob * 0.3, len * 0.33, x0 + wob, len * 0.66, x0 + wob * 0.6 + (Math.random() - 0.5) * 8, len); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return (_strandTex = t);
}
const _beardMats = {};
function beardMat(color) { return _beardMats[color] || (_beardMats[color] = new THREE.MeshStandardMaterial({ color, map: strandTex(), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78, metalness: 0 })); }
let _beardGeo = null;
function beardGeo() {
  if (_beardGeo) return _beardGeo;
  const src = mhHead(), P = src.attributes.position, N = src.attributes.normal, pos = [], nor = [], uv = [], col = [], idx = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), d0 = new THREE.Vector3(), d1 = new THREE.Vector3();
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const card = (L, wid, d0v, d1v, dens) => {
    for (let c = 0; c < dens; c++) {
      const base = pos.length / 3, u0 = rnd() * 0.75, br = 0.72 + rnd() * 0.4, SEG = 3;
      q.copy(p).addScaledVector(n, -0.004).add(w.set((rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012));
      for (let k = 0; k <= SEG; k++) {
        const t = k / SEG; d.copy(d0v).lerp(d1v, t).normalize(); w.crossVectors(d, n); if (w.lengthSq() < 1e-6) w.set(1, 0, 0); w.normalize().multiplyScalar(wid * (1 - 0.35 * t) * 0.5);
        if (k) q.addScaledVector(d, L / SEG * (0.8 + rnd() * 0.4));
        pos.push(q.x - w.x, q.y - w.y, q.z - w.z, q.x + w.x, q.y + w.y, q.z + w.z);
        for (let s = 0; s < 2; s++) { nor.push(n.x * 0.8, n.y * 0.8 + 0.25, n.z * 0.8); col.push(br * (0.62 + 0.38 * t), br * (0.62 + 0.38 * t), br * (0.62 + 0.38 * t)); }
        uv.push(u0, 1 - t, u0 + 0.25, 1 - t);
        if (k) { const a = base + (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
  };
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
    const ax = Math.abs(p.x), sx = p.x < 0 ? -1 : 1;
    if (p.z > 0.03 || n.z > 0.5) continue;
    if (p.y < -0.085 && p.y > -0.112 && ax < 0.075 && p.z < -0.19) {            // moustache : les poils partent sur les côtés et retombent
      d0.set(sx * 0.9, -0.25, -0.2).normalize(); d1.set(sx * 0.7, -0.75, 0).normalize(); card(0.075, 0.022, d0, d1, 2); continue;
    }
    const chin = p.y < -0.127 && ax < 0.085, jaw = p.y < -0.105 && ax >= 0.045, cheek = p.y < -0.05 && ax > 0.085, burn = p.y < 0.01 && ax > 0.125;
    if (!(chin || jaw || cheek || burn)) continue;
    if (p.y > -0.127 && ax < 0.045) continue;                                     // on laisse les lèvres visibles
    const L = chin ? 0.17 + rnd() * 0.07 : (jaw ? 0.11 + rnd() * 0.05 : (cheek ? 0.06 + rnd() * 0.03 : 0.035));
    d0.copy(n).multiplyScalar(0.55).addScaledVector(down, 0.55).normalize(); d1.copy(down).addScaledVector(n, 0.08).normalize(); d1.z -= chin ? 0.12 : 0.03;
    card(L, 0.024, d0, d1, chin ? 2 : 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.normalizeNormals(); return (_beardGeo = g);
}
let _furGeo = null;
function furGeo() { // col de fourrure brune posé sur les épaules : quatre rangs de poils qui retombent vers l'extérieur
  if (_furGeo) return _furGeo;
  const pos = [], nor = [], uv = [], col = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3(), d0 = new THREE.Vector3(), d1 = new THREE.Vector3();
  let seed = 29; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 5; row++) for (let i = 0; i < 60; i++) {
    const a = (i + row * 0.5 + rnd() * 0.5) / 60 * Math.PI * 2, rx = 0.1 + row * 0.03, rz = 0.08 + row * 0.027;
    p.set(Math.sin(a) * rx, 0.345 - row * 0.022, Math.cos(a) * rz); n.set(Math.sin(a), 0.45, Math.cos(a)).normalize();
    d0.set(Math.sin(a) * 0.85, 0.05, Math.cos(a) * 0.85).normalize(); d1.set(Math.sin(a) * 0.45, -0.9, Math.cos(a) * 0.45).normalize();
    const L = 0.085 + rnd() * 0.05, wid = 0.04, base = pos.length / 3, u0 = rnd() * 0.75, br = 0.6 + rnd() * 0.6, SEG = 3; q.copy(p);
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG; d.copy(d0).lerp(d1, t).normalize(); w.crossVectors(d, n).normalize().multiplyScalar(wid * (1 - 0.3 * t) * 0.5);
      if (k) q.addScaledVector(d, L / SEG);
      pos.push(q.x - w.x, q.y - w.y, q.z - w.z, q.x + w.x, q.y + w.y, q.z + w.z);
      for (let s = 0; s < 2; s++) { nor.push(n.x, n.y, n.z); const c = br * (0.55 + 0.6 * t); col.push(c, c, c * 0.96); }
      uv.push(u0, 1 - t, u0 + 0.25, 1 - t);
      if (k) { const b0 = base + (k - 1) * 2; idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return (_furGeo = g);
}
const HANDMAT = new THREE.MeshStandardMaterial({ color: 0xf2b98f, roughness: 0.62, metalness: 0 });
export function makeHand(sg) {
  const g = new THREE.Group(), R = sg > 0, mx = R ? -1 : 1;
  const palm = new THREE.Mesh(mg('palm', R), HANDMAT); palm.castShadow = true; g.add(palm);
  const fingers = [{ k: 1 }, { k: 1 }, { k: 1 }], all = [];
  for (let k = 1; k <= 5; k++) {
    const P = MHB['f' + k + 'P'], Q = MHB['f' + k + 'Q'], p = new THREE.Group(), q = new THREE.Group();
    p.position.set(P[0] * mx, P[1], P[2]); q.position.set(Q[0] * mx, Q[1], Q[2]);
    p.add(new THREE.Mesh(mg('f' + k + 'A', R), HANDMAT), q); q.add(new THREE.Mesh(mg('f' + k + 'B', R), HANDMAT)); g.add(p);
    all.push({ p, q, c: k === 1 ? 0 : (k === 2 ? 1 : 2), thumb: k === 1 });
  }
  g.userData.fingers = fingers; g.userData.all = all; g.userData.sg = sg; g.userData.bits = 7;
  return g;
}
export function makeBow() {
  const g = new THREE.Group(), parts = [];
  for (let i = -5; i <= 5; i++) { const t = i / 5, y = t * 0.62, z = -0.02 - (1 - t * t) * 0.14; parts.push([new THREE.CylinderGeometry(0.014 - Math.abs(t) * 0.006, 0.014 - Math.abs(t) * 0.006, 0.14, 6), 0x6a4424, M4(0, y, z, -t * 0.55, 0, 0)]); }
  parts.push([new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), 0x2a1a10, M4(0, 0, -0.16)]);
  const m = new THREE.Mesh(bake(parts), VCOL); m.castShadow = true; g.add(m);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.26, 4), new THREE.MeshBasicMaterial({ color: 0xf0e8d0 })); str.position.z = -0.02; g.add(str); g.userData.str = str;
  return g;
}
export function stepHand(g, dt) { // bit à 1 = doigt tendu ; à 0 = doigt replié vers la paume
  const F = g.userData.fingers, sg = g.userData.sg;
  for (let i = 0; i < 3; i++) { const want = ((g.userData.eff != null ? g.userData.eff : g.userData.bits) >> i) & 1; F[i].k += (want - F[i].k) * Math.min(1, dt * 18); }
  for (const f of g.userData.all) { const c = 1 - F[f.c].k; f.p.rotation.z = -sg * c * (f.thumb ? 0.45 : 1.15); f.q.rotation.z = -sg * c * (f.thumb ? 0.7 : 1.35); }
}
// Cosmétiques : chapeaux (remplacent le casque) et accessoires de visage
const Cy = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
export const HATS = [null,
  () => [[new THREE.ConeGeometry(0.19, 0.36, 12), 0xd01818, M4(0.03, 0.34, 0.02, 0.2, 0, -0.25)], [Cy(0.205, 0.205, 0.07), 0xffffff, M4(0, 0.15, 0)], [S(0.05, 8, 6), 0xffffff, M4(0.09, 0.5, 0.06)]],          // bonnet de Noël
  () => [[Cy(0.17, 0.16, 0.09, 10), 0xffd24a, M4(0, 0.2, 0)], ...[0, 1, 2, 3, 4].map(i => [new THREE.ConeGeometry(0.03, 0.08, 4), 0xffd24a, M4(Math.cos(i * 1.257) * 0.15, 0.28, Math.sin(i * 1.257) * 0.15)]), [S(0.022, 6, 5), 0xe02030, M4(0, 0.2, -0.17)]], // couronne
  () => [[Cy(0.34, 0.34, 0.016, 16), 0xe0c060, M4(0, 0.16, 0)], [S(0.18, 12, 8), 0xe0c060, M4(0, 0.17, 0, 0, 0, 0, 1, 0.6, 1)], [Cy(0.182, 0.182, 0.03), 0x8a3018, M4(0, 0.19, 0)]],   // chapeau de paille
  () => [[Cy(0.15, 0.15, 0.25), 0x141414, M4(0, 0.31, 0)], [Cy(0.26, 0.26, 0.016, 16), 0x141414, M4(0, 0.18, 0)], [Cy(0.153, 0.153, 0.04), 0xb01818, M4(0, 0.21, 0)]],             // haut-de-forme
  () => [[S(0.208, 12, 8), 0xc02020, M4(0, 0.06, 0, 0, 0, 0, 1, 0.75, 1)], [S(0.04, 6, 5), 0xc02020, M4(0.15, 0.08, 0.14)], [S(0.02, 5, 4), 0xffffff, M4(-0.08, 0.16, -0.13)], [S(0.02, 5, 4), 0xffffff, M4(0.1, 0.17, -0.1)]], // bandana de pirate
  () => [[S(0.2, 12, 8), 0x2f8ae0, M4(0, 0.09, 0, 0, 0, 0, 1, 0.6, 1)], [Cy(0.008, 0.008, 0.1, 5), 0x808890, M4(0, 0.25, 0)], [new THREE.BoxGeometry(0.3, 0.008, 0.035), 0xffd24a, M4(0, 0.3, 0, 0, 0.6, 0)], [new THREE.BoxGeometry(0.035, 0.008, 0.3), 0xe02030, M4(0, 0.3, 0, 0, 0.6, 0)]], // casquette à hélice
];
export const FACES = [null,
  () => [[new THREE.BoxGeometry(0.095, 0.055, 0.02), 0x0a0a0a, M4(-0.075, 0.065, -0.2)], [new THREE.BoxGeometry(0.095, 0.055, 0.02), 0x0a0a0a, M4(0.075, 0.065, -0.2)], [new THREE.BoxGeometry(0.06, 0.012, 0.015), 0x0a0a0a, M4(0, 0.08, -0.205)], [new THREE.BoxGeometry(0.41, 0.012, 0.012), 0x0a0a0a, M4(0, 0.075, -0.1, 0, 0, 0, 1, 1, 14)]], // lunettes de soleil
  () => [[Cy(0.045, 0.045, 0.012, 10), 0x0a0a0a, M4(-0.075, 0.065, -0.2, Math.PI / 2)], [new THREE.BoxGeometry(0.42, 0.012, 0.42), 0x0a0a0a, M4(0, 0.1, 0, 0, 0, 0.25, 1, 1, 1)]],                                   // cache-œil
  () => [[S(0.05, 10, 8), 0xe01818, M4(0, 0.0, -0.225)]],                                                                                                                            // nez rouge
  () => [[new THREE.TorusGeometry(0.04, 0.007, 6, 14), 0xffd24a, M4(0.075, 0.065, -0.205)], [Cy(0.003, 0.003, 0.2, 4), 0xffd24a, M4(0.12, -0.04, -0.2)]],                               // monocle
  () => [[new THREE.BoxGeometry(0.3, 0.05, 0.02), 0x2a1a10, M4(0, -0.05, -0.215)], [S(0.04, 6, 5), 0x2a1a10, M4(-0.17, -0.03, -0.2)], [S(0.04, 6, 5), 0x2a1a10, M4(0.17, -0.03, -0.2)]],  // moustache géante
];
const metalMats = new Map();
function metalMat(i) { if (!i) return VMETAL; if (!metalMats.has(i)) { const m = VMETAL.clone(); m.color.set(METALS[i] || 0xffffff); metalMats.set(i, m); } return metalMats.get(i); }
const IRIS = [0x3a7ad0, 0x5a3a1a, 0x3a9a5a, 0x6a6a7a];
const SKIN = 0xf2b98f, METAL = 0xa9b4be, GOLD = 0xe0b030, IVORY = 0xf4ecd4, LEATHER = 0x4a3020, WOOD = 0x8b5a2b;
const M = {
  white: toon(0xffffff, { roughness: 0.25 }), black: new THREE.MeshBasicMaterial({ color: 0x111111 }),
  bump: toon(0xe0506a), purple: toon(0x4a2a6a), gore: new THREE.MeshBasicMaterial({ color: 0xb00012 }),
  bruise: toon(0x5a3a7a), ivory: toon(IVORY),
};
const S = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
const C = (rt, rb, h, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
// ---- formes organiques (moins « jouet ») : on sculpte les sphères, on ajoute des irrégularités et des nuances de couleur
const _sv3 = new THREE.Vector3(), _kc = new THREE.Color();
function sculpt(g, fn) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { _sv3.fromBufferAttribute(p, i); fn(_sv3); p.setXYZ(i, _sv3.x, _sv3.y, _sv3.z); } g.computeVertexNormals(); return g; }
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
function lumpy(g, amp, f = 16) { return sculpt(g, (q) => { const n = (Math.sin(q.x * f * 1.3 + q.y * f) + Math.sin(q.y * f * 1.7 + q.z * f * 1.1) + Math.sin(q.z * f * 1.9 + q.x * f * 0.7)) / 3; q.multiplyScalar(1 + n * amp); }); }
// tête : mâchoire carrée, menton en avant, arcades, orbites, pommettes
const b64buf = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const HS = 0.84; // tête ramenée vers les proportions du corps humain
const EX = 0.0554; // demi-écart des yeux
let _mh = null;
function mhHead() { // vraie tête humaine (MakeHuman, domaine public), normales lissées
  if (!_mh) { _mh = new THREE.BufferGeometry(); _mh.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b64buf(MH_POS)), 3)); _mh.setIndex(new THREE.BufferAttribute(new Uint16Array(b64buf(MH_IDX)), 1)); _mh.computeVertexNormals(); }
  return _mh;
}
function headGeo() {
  return sculpt(S(0.2, 30, 22), (q) => {
    const front = Math.max(0, -q.z / 0.2), y = q.y;
    if (y < 0) { const t = Math.min(1, -y / 0.2); q.x *= 1 + 0.14 * Math.sin(t * Math.PI * 0.9); q.z -= 0.034 * t * front; q.y *= 1.07; } else q.x *= 1 - 0.05 * Math.min(1, y / 0.2);
    q.z -= 0.02 * front * gauss(y - 0.078, 0.034);
    for (const s of [-1, 1]) {
      if (front > 0.4) q.z += 0.013 * gauss(Math.hypot(q.x - s * EX, y - 0.012), 0.05);
      if (front > 0.3) { const k = gauss(Math.hypot(q.x - s * 0.115, y + 0.05), 0.06); q.z -= 0.016 * k; q.x += s * 0.008 * k; }
    }
    if (q.z > 0) q.z *= 1.06;
  });
}
// couleurs nuancées
const skinCol = (() => { const base = new THREE.Color(SKIN), red = new THREE.Color(0xdf8672), dark = new THREE.Color(0xc48a64); return (x, y, z) => { _kc.copy(base); const fr = Math.max(0, -z / 0.2); let k = 0; for (const s of [-1, 1]) k += gauss(Math.hypot(x - s * 0.115, y + 0.055), 0.065); _kc.lerp(red, Math.min(0.5, k * 0.5 * fr)); if (y < -0.1) _kc.lerp(dark, Math.min(0.5, (-y - 0.1) * 4)); return _kc.offsetHSL(0, 0, (hash(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) - 0.5) * 0.035); }; })();
const strands = (hex, amt = 0.13) => { const base = new THREE.Color(hex); return (x, y, z) => _kc.copy(base).offsetHSL(0, 0, (hash(Math.round(x * 110), Math.round(y * 6), Math.round(z * 110)) - 0.5) * amt); };
const cloth = (hex) => { const base = new THREE.Color(hex); return (x, y, z) => _kc.copy(base).offsetHSL(0, 0, Math.sin(Math.atan2(x, z) * 13 + y * 5) * 0.035 - Math.max(0, -y - 0.2) * 0.12 + (hash(Math.round(x * 60), Math.round(y * 60), Math.round(z * 60)) - 0.5) * 0.03); };
// torse : un profil tourné (épaules, poitrine en tonneau, ventre, bas de tunique effiloché) au lieu d'un cylindre
function torsoGeo() {
  const pts = new THREE.SplineCurve([[0.001, 0.37], [0.12, 0.36], [0.215, 0.3], [0.268, 0.2], [0.288, 0.05], [0.3, -0.12], [0.31, -0.27], [0.326, -0.42], [0.338, -0.54], [0.24, -0.55], [0.001, -0.53]].map(p => new THREE.Vector2(p[0], p[1]))).getPoints(30);
  return sculpt(new THREE.LatheGeometry(pts, 26), (q) => {
    const y = q.y, a = Math.atan2(q.x, q.z);
    if (q.z > 0) q.z *= 0.9; else q.z *= 1 + 0.05 * gauss(y + 0.12, 0.17);
    q.x *= 1 + 0.09 * gauss(y - 0.2, 0.13);
    if (y < -0.44 && y > -0.56 && Math.hypot(q.x, q.z) > 0.2) q.y -= hash(Math.round(a * 9), 1, 2) * 0.07; // bas de tunique effiloché
    const f = Math.sin(a * 13 + y * 5) * 0.006 * Math.min(1, Math.max(0, 0.3 - y) * 3); q.x *= 1 + f; q.z *= 1 + f; // plis du tissu
  });
}
// bras : un vrai galbe (biceps, avant-bras) au lieu de tubes
function limbGeo(r0, r1, r2) { return sculpt(new THREE.CylinderGeometry(1, 1, 1, 12, 8), (q) => { const t = q.y + 0.5, r = t < 0.4 ? r0 + (r1 - r0) * Math.sin(t / 0.4 * Math.PI / 2) : r1 + (r2 - r1) * ((t - 0.4) / 0.6); q.x *= r; q.z *= r; q.y += 0.5; }); }
// corne courbe et effilée
function hornParts() { const out = []; let y = 0, x = 0, ang = 0; for (let i = 0; i < 6; i++) { const r0 = 0.052 * (1 - i / 6.4), r1 = 0.052 * (1 - (i + 1) / 6.4), h = 0.062; out.push([C(r1, r0, h, 9), IVORY, M4(x - Math.sin(ang) * h / 2, y + Math.cos(ang) * h / 2, 0, 0, 0, ang)]); x -= Math.sin(ang) * h * 0.92; y += Math.cos(ang) * h * 0.92; ang -= 0.2; } out.push([C(0.058, 0.058, 0.03, 10), GOLD, M4(0, 0, 0)]); return out; }
const G = {
  tooth: (() => { const g = S(0.015, 8, 6); g.scale(0.85, 1.2, 0.6); return g; })(),
  bump: S(0.058, 8, 6),
  ring: new THREE.TorusGeometry(0.062, 0.022, 6, 12),
  socket: S(0.042, 8, 6),
  neck: C(0.1, 0.1, 0.03, 8),
  wound: S(0.07, 8, 6),
  blade: (() => { const g = C(0.105, 0.105, 0.028, 14); g.scale(1, 1, 2.25); g.translate(0, 0, -(PADDLE_LEN - 0.24)); return g; })(),
  paddle: bake([
    [C(0.022, 0.022, PADDLE_LEN - 0.2, 7), WOOD, M4(0, 0, -(PADDLE_LEN - 0.2) / 2, Math.PI / 2)],
    [C(0.03, 0.03, 0.2, 8), 0x3a2616, M4(0, 0, -0.06, Math.PI / 2)],
    [C(0.03, 0.022, 0.12, 8), WOOD, M4(0, 0, -(PADDLE_LEN - 0.5), Math.PI / 2)],
    [S(0.062, 10, 8), SKIN, null],
    [S(0.032, 8, 6), 0x3a2616, M4(0, 0, 0.07)],
  ]),
  eye: (iris) => bake([[S(0.056, 12, 10), 0xffffff, M4(0, 0, 0, 0, 0, 0, 1, 1, 0.8)], [S(0.031, 10, 8), iris, M4(0, 0, -0.032, 0, 0, 0, 1, 1, 0.6)], [S(0.016, 8, 6), 0x050505, M4(0, 0, -0.046, 0, 0, 0, 1, 1, 0.6)], [S(0.006, 6, 5), 0xffffff, M4(0.012, 0.014, -0.054)]]),
  horn: bake(hornParts()),
  helmet: bake([
    [lumpy(new THREE.SphereGeometry(0.219, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0.012, 9), METAL, M4(0, 0.07, 0)],
    [new THREE.TorusGeometry(0.219, 0.022, 8, 24), GOLD, M4(0, 0.075, 0, Math.PI / 2)],
    [new THREE.TorusGeometry(0.219, 0.014, 6, 18, Math.PI), GOLD, M4(0, 0.075, 0, 0, Math.PI / 2, 0)],
    [B(0.036, 0.13, 0.02), METAL, M4(0, 0.02, -0.222)],
  ]),
  armUp: bake([[mg('armUp'), 0xffffff, null], [S(0.062, 10, 8), 0xffffff, M4(0, 1, 0, 0, 0, 0, 1, 3.2, 1)]]),
  armFore: bake([[mg('armFore'), SKIN, null], [C(0.064, 0.06, 0.34, 8), LEATHER, M4(0, 0.72, 0)], [C(0.067, 0.067, 0.04, 8), GOLD, M4(0, 0.56, 0)]]),
  chestPlate: bake([[cuirass(), METAL, null], [S(0.04, 8, 6), GOLD, M4(0, 0.1, -0.268, 0, 0, 0, 1, 1, 0.45)]]),
  pauldron: bake([[new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), METAL, null], [new THREE.TorusGeometry(0.15, 0.02, 5, 12), GOLD, M4(0, 0, 0, Math.PI / 2)], [new THREE.ConeGeometry(0.03, 0.09, 6), GOLD, M4(0, 0.17, 0)]]),
  fist: bake([[lumpy(S(0.062, 12, 10), 0.05, 30), SKIN, null]]),
  buckler: (() => { const g = C(0.26, 0.26, 0.035, 18); g.rotateZ(Math.PI / 2); return g; })(),
  shield: (() => { const g = C(0.3, 0.3, 0.04, 18); g.rotateX(Math.PI / 2); return g; })(),
};

const FWD = new THREE.Vector3(0, 0, -1);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export function quatFromDir(dir, out) { return (out || new THREE.Quaternion()).setFromUnitVectors(FWD, dir); }

// ---- bras : épaule -> coude -> main (deux segments, le coude plie vers le bas et l'extérieur)
const UPPER = 0.335, FORE = 0.335, YAX = new THREE.Vector3(0, 1, 0);
const _as = new THREE.Vector3(), _ae = new THREE.Vector3(), _ad = new THREE.Vector3(), _ab = new THREE.Vector3();
const _rq = new THREE.Quaternion(), ZAX = new THREE.Vector3(0, 0, 1);
const _sv = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sq2 = new THREE.Quaternion(), _e2 = new THREE.Euler(0, 0, 0, 'YXZ');
export function makeArm(mat) {
  const up = new THREE.Mesh(G.armUp, mat), fore = new THREE.Mesh(G.armFore, VCOL);
  up.castShadow = true;
  return { up, fore, el: new THREE.Object3D() };
}
function seg(mesh, a, b) {
  _ad.copy(b).sub(a); const l = Math.max(0.001, _ad.length());
  mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(YAX, _ad.divideScalar(l)); mesh.scale.set(1, l, 1);
}
export function poseArm(arm, shoulder, hand, sideX, sideZ, sg = 1) {
  _ad.copy(hand).sub(shoulder); const d = _ad.length();
  if (d >= UPPER + FORE - 0.005 || d < 0.02) _ae.copy(shoulder).addScaledVector(_ad, 0.5);
  else {
    const a = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
    _ad.divideScalar(d);
    // position naturelle du coude (règle d'angle de pivot utilisée en VR) : vers le bas et un peu en arrière ;
    // il s'écarte et monte quand la main passe au-dessus de l'épaule ou croise devant le corps
    const lat = (hand.x - shoulder.x) * sideX + (hand.z - shoulder.z) * sideZ, up01 = Math.min(1, Math.max(0, (hand.y - shoulder.y + 0.05) / 0.45)), cr01 = Math.min(1, Math.max(0, (0.05 - lat) / 0.3));
    const out = 0.25 + 0.9 * up01 + 0.5 * cr01, back = 0.55;
    _ab.set(sideX * out - sg * sideZ * back, -1, sideZ * out + sg * sideX * back);
    _ab.addScaledVector(_ad, -_ab.dot(_ad)); if (_ab.lengthSq() < 1e-4) _ab.set(sideX, 0, sideZ); _ab.normalize();
    _ae.copy(shoulder).addScaledVector(_ad, a).addScaledVector(_ab, h);
  }
  // orientation anatomique : le biceps et le pli du coude regardent du côté où l'avant-bras se replie
  _hu.copy(_ae).sub(shoulder); _hf.copy(hand).sub(_ae); _hn.crossVectors(_hu, _hf);
  if (!arm.h) arm.h = new THREE.Vector3(sideZ, 0, -sideX);
  if (_hn.lengthSq() > 1e-6) { _hn.normalize(); if (_hn.dot(arm.h) < -0.2 && d > UPPER + FORE - 0.06) _hn.negate(); arm.h.lerp(_hn, 0.3).normalize(); } // bras presque tendu : on garde l'axe précédent
  segH(arm.up, shoulder, _ae, arm.h, UPPER); segH(arm.fore, _ae, hand, arm.h, FORE);
}
const _hu = new THREE.Vector3(), _hf = new THREE.Vector3(), _hn = new THREE.Vector3(), _bx = new THREE.Vector3(), _bz = new THREE.Vector3(), _bm = new THREE.Matrix4();
function segH(mesh, a, b, h, rest) {
  _ad.copy(b).sub(a); const l = Math.max(0.001, _ad.length()); _ad.divideScalar(l);
  _bz.crossVectors(h, _ad); if (_bz.lengthSq() < 1e-6) return seg(mesh, a, b); _bz.normalize(); _bx.crossVectors(_ad, _bz);
  _bm.makeBasis(_bx, _ad, _bz); mesh.quaternion.setFromRotationMatrix(_bm); mesh.position.copy(a);
  const k = l / rest, thin = k > 1 ? 1 / Math.sqrt(k) : 1; mesh.scale.set(thin, l, thin); // un bras étiré s'affine au lieu de gonfler
}

export function makePaddle() {
  const g = new THREE.Group();
  const bladeMat = toon(0xb07a42);
  const shaft = new THREE.Mesh(G.paddle, VCOL), blade = new THREE.Mesh(G.blade, bladeMat);
  blade.castShadow = true;
  g.add(shaft, blade);
  g.userData.bladeMat = bladeMat;
  return g;
}

export function makeNameTag(text, color = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.font = 'bold 60px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(text, 256, 50);
  x.fillStyle = color; x.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(0.6, 0.1125, 1);
  return s;
}

const shieldMats = {};
function shieldMat(team, variant) { const k = team + '_' + (variant % 3); return shieldMats[k] || (shieldMats[k] = new THREE.MeshStandardMaterial({ map: shieldTex(TEAM_COLORS[team], variant), roughness: 0.6, metalness: 0.15 })); }

export class Viking {
  constructor({ team = 0, name = '', seed = 0, look = null } = {}) {
    const lk = Array.isArray(look) ? look : null, MM = metalMat(lk ? lk[1] | 0 : 0); this.lookKey = lk ? lk.join(',') : '';
    this.team = team; this.name = name;
    this.root = new THREE.Group();
    this.alive = true; this.dying = -1; this.hp = 100; this.max = 100;
    const sd = Math.abs(seed | 0);
    const hair = lk && HAIR[lk[0]] !== undefined ? HAIR[lk[0]] : HAIR[sd % HAIR_BASE], tc = TEAM_COLORS[team];
    const tcDark = new THREE.Color(tc).multiplyScalar(0.62).getHex(), hairDark = new THREE.Color(hair).multiplyScalar(0.7).getHex();
    this.tunicMat = toon(tc);

    // ---- tête (un seul maillage pour tout ce qui ne bouge pas)
    const h = this.head = new THREE.Group();
    const hs = strands(hair), hd = strands(hairDark, 0.1), parts = [
      [mhHead(), skinCol, null],
      // cheveux : calotte irrégulière et mèches dans la nuque
      [lumpy(new THREE.SphereGeometry(0.21, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), 0.03, 22), hs, M4(0, 0, 0, 0.62, 0, 0)],
      ...[-0.13, -0.065, 0, 0.065, 0.13].map((x, k) => [lumpy(S(0.07, 10, 8), 0.08, 26), hs, M4(x, -0.17 - (k % 2) * 0.04, 0.15 - Math.abs(x) * 0.35, 0.25, 0, x * 1.2, 0.9, 2.1 + (k % 2) * 0.5, 0.8)]),

      // sourcils broussailleux (trois touffes par côté) et paupières
      ...[-1, 1].flatMap(s => [0, 1, 2].map(k => [lumpy(S(0.03, 8, 6), 0.12, 40), hd, M4(s * (0.04 + k * 0.04), 0.066 + k * 0.004 - (k === 2 ? 0.012 : 0), -0.196 + k * 0.014, 0, 0, s * (0.36 - k * 0.12), 1.25, 0.6, 0.8)])),
      // bouche : intérieur sombre arrondi, lèvre du bas
      [S(0.07, 12, 8), 0x2a0808, M4(0, -0.128, -0.162, 0, 0, 0, 1, 0.5, 0.36)],
      [S(0.05, 10, 8), 0xc4505a, M4(0, -0.158, -0.168, 0, 0, 0, 1.25, 0.4, 0.6)],
      // barbe : un fond sombre et compact sous le menton ; les poils eux-mêmes sont des mèches texturées (voir beardGeo), deux tresses à anneaux d'or
      [lumpy(S(0.1, 14, 10), 0.05, 20), hd, M4(0, -0.215, -0.1, 0, 0, 0, 1.0, 1.15, 0.78)],
      [C(0.022, 0.014, 0.16, 8), hs, M4(-0.045, -0.4, -0.15, 0, 0, 0.06)], [C(0.022, 0.014, 0.16, 8), hs, M4(0.045, -0.4, -0.15, 0, 0, -0.06)],
      [S(0.022, 8, 6), GOLD, M4(-0.05, -0.485, -0.15)], [S(0.022, 8, 6), GOLD, M4(0.05, -0.485, -0.15)],
    ];
    const hm = new THREE.Mesh(bake(parts), VCOL); hm.castShadow = true; h.add(hm);
    h.add(new THREE.Mesh(beardGeo(), beardMat(hair)));
    this.eyes = []; this.sockets = []; this.rings = [];
    this.eyeGeo = G.eye(IRIS[sd % IRIS.length]);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(this.eyeGeo, EYEMAT); eye.position.set(s * EX, 0.012, -0.172); eye.scale.setScalar(0.4); eye.rotation.y = -s * 0.12; eye.userData.ry = -s * 0.12;
      h.add(eye); this.eyes.push(eye);
      const so = new THREE.Mesh(G.socket, M.gore); so.position.set(s * EX, 0.012, -0.158); so.visible = false; h.add(so); this.sockets.push(so);
      const ring = new THREE.Mesh(G.ring, M.purple); ring.position.set(s * EX, 0.012, -0.176); ring.rotation.y = s * 0.3; ring.visible = false; h.add(ring); this.rings.push(ring);
    }
    this.nosebleed = new THREE.Mesh(B(0.034, 0.08, 0.012), M.gore); this.nosebleed.position.set(0.01, -0.098, -0.212); this.nosebleed.visible = false; h.add(this.nosebleed);
    this.teeth = [];
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(G.tooth, M.white); t.position.set(-0.042 + i * 0.028, -0.112, -0.186); h.add(t); this.teeth.push(t); }
    this.bumps = [];
    for (const p of [[0.08, 0.2, -0.09], [-0.1, 0.19, -0.03], [0.02, 0.23, 0.06], [-0.14, 0.09, -0.13], [0.14, 0.1, -0.12]]) {
      const b = new THREE.Mesh(G.bump, M.bump); b.position.set(p[0], p[1], p[2]); b.scale.setScalar(0.001); b.userData.s = 0; b.visible = false; h.add(b); this.bumps.push(b);
    }
    // casque (peut s'envoler d'un coup de pagaie) et cornes (peuvent casser)
    this.helmet = new THREE.Group();
    const helm = new THREE.Mesh(G.helmet, MM); helm.castShadow = true; this.helmet.add(helm);
    this.horns = [];
    const hatI = lk ? lk[2] | 0 : 0, faceI = lk ? lk[3] | 0 : 0;
    if (HATS[hatI]) { helm.visible = false; const hm = new THREE.Mesh(bake(HATS[hatI]()), VCOL); hm.castShadow = true; this.helmet.add(hm); this.noHorns = true; }
    if (FACES[faceI]) { this.faceItem = new THREE.Mesh(bake(FACES[faceI]()), VCOL); h.add(this.faceItem); }
    for (const s of [-1, 1]) { const horn = new THREE.Mesh(G.horn, VCOL2); horn.position.set(s * 0.185, 0.17, 0); horn.rotation.z = -s * 0.62; horn.scale.x = s; this.helmet.add(horn); this.horns.push(horn); }
    h.add(this.helmet);
    this.tag = makeNameTag(name || ' ', team === 0 ? '#9fc4ff' : '#ffaa9f'); this.tag.position.y = 0.5; h.add(this.tag);
    h.scale.setScalar(HS);
    this.root.add(h);

    // ---- corps (torse, ventre, col de fourrure, ceinture, jambes, bottes : un seul maillage)
    // le torse pivote aux hanches (il se penche avec le joueur) ; les jambes restent plantées et s'allongent jusqu'au sol
    this.torso = new THREE.Group();
    const t = this.chest = new THREE.Group(); t.position.y = 0.5; this.torso.add(t);
    const tcc = cloth(tc), fur = strands(0xd9cbab, 0.16);
    const body = [
      [mg('torso'), tcc, M4(0, 0, 0, 0, 0, 0, 1, 1, 1.35)],
      [C(0.2, 0.275, 0.26, 20), tcc, M4(0, -0.46, 0.0, 0, 0, 0, 1, 1, 0.85)],
      [S(0.092, 12, 10), tcc, M4(-0.265, 0.2, 0)], [S(0.092, 12, 10), tcc, M4(0.265, 0.2, 0)],
      // col de fourrure : un fond sombre ; les poils sont des mèches texturées (voir furGeo)
      [new THREE.TorusGeometry(0.15, 0.036, 8, 20), 0x6b5843, M4(0, 0.295, 0.0, Math.PI / 2, 0, 0, 1.15, 0.9, 1)],
      [new THREE.TorusGeometry(0.212, 0.028, 8, 22), LEATHER, M4(0, -0.3, 0.0, Math.PI / 2, 0, 0, 1, 0.9, 1)],
      [lumpy(S(0.05, 10, 8), 0.04, 30), GOLD, M4(0, -0.3, -0.205, 0, 0, 0, 1.1, 1.1, 0.4)],
    ];

    this.legs = new THREE.Mesh(bake([
      [C(0.095, 0.08, 0.4, 8), 0x5a4632, M4(-0.125, -0.2, 0)], [C(0.095, 0.08, 0.4, 8), 0x5a4632, M4(0.125, -0.2, 0)],
      [S(0.085, 8, 6), 0x5a4632, M4(-0.125, -0.21, -0.01)], [S(0.085, 8, 6), 0x5a4632, M4(0.125, -0.21, -0.01)],
      [B(0.16, 0.11, 0.28), 0x3a2616, M4(-0.125, -0.435, -0.05)], [B(0.16, 0.11, 0.28), 0x3a2616, M4(0.125, -0.435, -0.05)],
      [C(0.1, 0.1, 0.05, 8), 0xd9cbab, M4(-0.125, -0.37, 0)], [C(0.1, 0.1, 0.05, 8), 0xd9cbab, M4(0.125, -0.37, 0)],
    ]), VCOL); this.legs.castShadow = true; this.root.add(this.legs);
    this.legs.visible = false; // plus de jambes : les vikings flottent et se déplacent sur les mains
    this.hip = new THREE.Vector3(); this.hipInit = false; this.floorY = 0; this.wob = 0; this.yaw = 0; this.time = Math.random() * 9;
    const bm = new THREE.Mesh(bake(body), VCOL); bm.castShadow = true; t.add(bm);
    t.add(new THREE.Mesh(furGeo(), beardMat(0xa98f6e)));
    this.neck = new THREE.Mesh(G.neck, M.gore); this.neck.position.y = 0.33; this.neck.visible = false; t.add(this.neck);
    // armure : épaulières, plastron, bouclier dans le dos — chaque pièce saute sous les coups
    const plate = new THREE.Mesh(G.chestPlate, MM); plate.position.set(0, 0, 0);
    const pl = new THREE.Mesh(G.pauldron, MM); pl.position.set(-0.285, 0.25, 0); pl.rotation.z = 0.5; pl.scale.setScalar(0.72);
    const pr = new THREE.Mesh(G.pauldron, MM); pr.position.set(0.285, 0.25, 0); pr.rotation.z = -0.5; pr.scale.setScalar(0.72);
    const sh = new THREE.Mesh(G.shield, shieldMat(team, sd)); sh.position.set(0, 0, 0.31);
    this.armor = [pl, plate, pr, sh];
    for (const a of this.armor) { a.castShadow = true; t.add(a); }
    this.wounds = [];
    for (const p of [[0.1, 0.1, -0.235], [-0.12, -0.06, -0.265], [0.21, -0.02, -0.16], [-0.04, 0.2, -0.215], [-0.22, 0.08, -0.12]]) {
      const w = new THREE.Mesh(G.wound, M.gore); w.position.set(p[0], p[1], p[2]); w.scale.set(1, 1.2, 0.3); w.lookAt(p[0] * 3, p[1], p[2] * 3); w.visible = false; t.add(w); this.wounds.push(w);
    }
    this.root.add(this.torso);

    // ---- mains + pagaies, bras
    this.hands = [makePaddle(), makePaddle()];
    this.root.add(this.hands[0], this.hands[1]);
    this.buckler = new THREE.Mesh(G.buckler, shieldMat(team, sd + 1)); this.buckler.position.set(-0.05, 0.02, -0.2); this.buckler.castShadow = true; this.hands[0].add(this.buckler);
    this.hand3 = this.hands.map((hd, i) => { const h = makeHand(i ? 1 : -1); hd.add(h); return h; });
    if (this.noHorns) for (const h of this.horns) h.visible = false;
    this.fists = this.hands.map((hd) => { const f = new THREE.Mesh(G.fist, VCOL); f.visible = false; f.scale.setScalar(0.001); hd.add(f); return f; });
    this.arms = [makeArm(this.tunicMat), makeArm(this.tunicMat)];
    for (const a of this.arms) this.root.add(a.up, a.fore);

    this.cur = [this.head, this.hands[0], this.hands[1]];
    this.tgt = [0, 1, 2].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() }));
    this.hasTgt = false;
    this.fallOff = new THREE.Vector3(); this.fallSide = 1; this.onSplash = null;
    this.setPose([0, 1.6, 0, 0, 0, 0, 1, -0.3, 1.1, -0.3, 0.38, 0, 0, 0.92, 0.3, 1.1, -0.3, 0.38, 0, 0, 0.92], true);
  }

  setPose(a, snap) {
    for (let i = 0; i < 3; i++) {
      const o = i * 7;
      this.tgt[i].p.set(a[o], a[o + 1], a[o + 2]); this.tgt[i].q.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]);
      if (snap || !this.hasTgt) { this.cur[i].position.copy(this.tgt[i].p); this.cur[i].quaternion.copy(this.tgt[i].q); }
    }
    if (a.length > 21) { this.hand3[0].userData.bits = a[21] & 7; this.hand3[1].userData.bits = (a[21] >> 3) & 7; }
    if (a.length > 22 && a[22] !== this.holdCode) this.setHold(a[22] & 3, (a[22] >> 2) & 3);
    this.hasTgt = true;
    if (snap) { this.hipInit = false; this._torso(0); }
  }
  _torso(dt = 0) {
    _e.setFromQuaternion(this.head.quaternion); const hy = _e.y, hp = this.head.position, hip = this.hip;
    if (!this.hipInit) { hip.set(hp.x, 0, hp.z); this.hipInit = true; }
    // les hanches suivent la tête avec retard : quand on se penche pour frapper, le torse s'incline
    let dx = hp.x - hip.x, dz = hp.z - hip.z; const d = Math.hypot(dx, dz);
    if (d > 0.32) { const k = 1 - 0.32 / d; hip.x += dx * k; hip.z += dz * k; }
    const f = Math.min(1, dt * 0.9); hip.x += (hp.x - hip.x) * f; hip.z += (hp.z - hip.z) * f;
    const hipY = Math.max(this.floorY + 0.28, hp.y - 1.02);
    this.torso.position.set(hip.x, hipY, hip.z);
    // les épaules suivent un peu les mains
    let yaw = hy; const mx = (this.hands[0].position.x + this.hands[1].position.x) / 2 - hip.x, mz = (this.hands[0].position.z + this.hands[1].position.z) / 2 - hip.z;
    if (mx * mx + mz * mz > 0.04) { let a = Math.atan2(-mx, -mz) - hy; a = Math.atan2(Math.sin(a), Math.cos(a)); yaw = hy + Math.max(-0.7, Math.min(0.7, a)) * 0.35; }
    this.yaw = yaw;
    _sv.set(hp.x - hip.x, hp.y - 0.52 - hipY, hp.z - hip.z); if (_sv.y < 0.2) _sv.y = 0.2; _sv.normalize();
    _sq.setFromUnitVectors(YAX, _sv); _e2.set(0, yaw, this.wob > 0 ? Math.sin(this.time * 15) * 0.26 * Math.min(1, this.wob) : 0); _sq2.setFromEuler(_e2);
    this.torso.quaternion.copy(_sq).multiply(_sq2);
    this.legs.position.set(hip.x, hipY, hip.z); this.legs.rotation.set(0, yaw, this.wob > 0 ? Math.sin(this.time * 15 + 1) * 0.12 : 0);
    this.legs.scale.y = Math.max(0.45, Math.min(2.1, (hipY - this.floorY) / 0.49));
    this._arms(yaw);
  }
  _arms(yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < 2; i++) {
      const sg = i ? 1 : -1;
      _as.set(sg * 0.25, 0.72, 0).applyQuaternion(this.torso.quaternion).add(this.torso.position);
      poseArm(this.arms[i], _as, this.hands[i].position, sg * c, -sg * s, sg);
    }
  }
  // sans pagaies (jeu de la table) : on ne garde que les poings
  setTools(on) { this.buckler.visible = on; for (let i = 0; i < 2; i++) { this.hands[i].children[0].visible = on; this.hands[i].children[1].visible = on; this.fists[i].visible = !on; } }
  // chute à la verticale (trappe)
  drop(fx, onSplash) {
    if (this.dying >= 0 || !this.alive) return;
    this.alive = false; this.dying = 0; this.dropMode = true; this.onSplash = onSplash || null; this.tag.visible = false;
    this.base = this.cur.map(o => o.position.clone()); this.baseT = this.torso.position.clone();
    if (fx) sfx.scream();
  }
  setArmsVisible(v) { for (const a of this.arms) a.up.visible = a.fore.visible = v; }

  headPos(out) { return this.head.getWorldPosition(out); }
  torsoPos(out) { return this.chest.getWorldPosition(out); }
  legsPos(out) { return this.legs.getWorldPosition(out).setY(out.y - 0.22 * this.legs.scale.y); }
  shieldPos(out) { return this.buckler.getWorldPosition(out); }

  update(dt) {
    if (this.dying >= 0) { this._dieStep(dt); return; }
    if (!this.root.visible) return;
    const k = 1 - Math.exp(-dt * 20);
    for (let i = 0; i < 3; i++) { this.cur[i].position.lerp(this.tgt[i].p, k); this.cur[i].quaternion.slerp(this.tgt[i].q, k); }
    this.time += dt; if (this.wob > 0) this.wob -= dt;
    { // un peu de vie : clignement des yeux, regard qui bouge, respiration
      const L = this.life || (this.life = { blink: 1 + Math.random() * 4, gz: 0, gx: 0, gy: 0, tx: 0, ty: 0, ph: Math.random() * 6 });
      L.blink -= dt; if (L.blink < -0.13) L.blink = 1.5 + Math.random() * 4.5; const shut = L.blink < 0;
      L.gz -= dt; if (L.gz < 0) { L.gz = 0.4 + Math.random() * 2.2; L.tx = (Math.random() - 0.5) * 0.5; L.ty = (Math.random() - 0.5) * 0.24; }
      L.gx += (L.tx - L.gx) * Math.min(1, dt * 18); L.gy += (L.ty - L.gy) * Math.min(1, dt * 18);
      for (const e of this.eyes) { e.rotation.y = (e.userData.ry || 0) + L.gx; e.rotation.x = L.gy; e.scale.y = shut ? 0.04 : 0.4; }
      if (!(this.giantT > 0) && !(this.giantK > 1.001)) { const br = 1 + Math.sin(this.time * 1.7 + L.ph) * 0.014; this.torso.scale.set(br, 1 + (br - 1) * 0.5, br * br); }
    }
    if (this.giantT > 0 || this.giantK > 1.001) { // géant : il grandit, entouré d'une lueur verte, puis rétrécit
      this.giantT = Math.max(0, (this.giantT || 0) - dt); const want = this.giantT > 0 ? 1.55 : 1; this.giantK = (this.giantK || 1) + (want - (this.giantK || 1)) * Math.min(1, dt * 5);
      const k = this.giantK; this.head.scale.setScalar(k * HS); this.torso.scale.setScalar(k); this.hands[0].scale.setScalar(k); this.hands[1].scale.setScalar(k);
      if (!this.aura) { this.aura = new THREE.Mesh(S(0.62, 14, 10), new THREE.MeshBasicMaterial({ color: 0x40ff60, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); this.chest.add(this.aura); }
      this.aura.visible = this.giantT > 0; this.aura.scale.setScalar(1 + Math.sin(this.time * 9) * 0.06);
    } for (let i = 0; i < 2; i++) { const hh = this.hand3[i], c = this.hands[i].children; hh.userData.eff = (c[0] && c[0].visible) ? 0 : null; stepHand(hh, dt); } // la main se referme sur ce qu'elle tient
    this._torso(dt);
    for (const b of this.bumps) if (b.visible) { const s = b.scale.x + (b.userData.s - b.scale.x) * Math.min(1, dt * 10); b.scale.setScalar(s); }
  }

  _fly(mesh, fx, from, life = 22, radius = 0.1) { // une pièce saute : copie qui vole, original caché
    const d = new THREE.Mesh(mesh.geometry, mesh.material);
    mesh.getWorldQuaternion(d.quaternion);
    fx.addDebris(d, from, _v2.set((Math.random() - 0.5) * 4, 3 + Math.random() * 2, (Math.random() - 0.5) * 4), life, radius);
  }

  // ---- dégâts visibles. fx peut être nul (portrait miniature : pas de particules)
  // ce que tient chaque main : 0 rien, 1 pagaie, 2 bouclier, 3 arc. Le bouclier non tenu est rangé dans le dos.
  setHold(c0, c1) {
    this.holdCode = c0 | (c1 << 2); const c = [c0, c1];
    for (let i = 0; i < 2; i++) { this.hands[i].children[0].visible = c[i] === 1; this.hands[i].children[1].visible = c[i] === 1; }
    const sh = c0 === 2 ? 0 : (c1 === 2 ? 1 : -1), b = this.buckler;
    if (sh >= 0) { this.hands[sh].add(b); b.position.set(sh ? 0.09 : -0.09, 0.02, -0.12); b.rotation.set(0, 0, 0); }
    else { this.chest.add(b); b.position.set(0, 0.08, 0.31); b.rotation.set(0, Math.PI / 2, 0); }
    const bw = c0 === 3 ? 0 : (c1 === 3 ? 1 : -1);
    if (bw >= 0) { if (!this.bow) this.bow = makeBow(); this.hands[bw].add(this.bow); this.bow.visible = true; b.visible = false; } else if (this.bow) this.bow.visible = false;
  }
  // trou dans la peau à l'endroit du coup : chair à vif, et l'os (crâne ou côtes) qu'on voit dedans
  hole(onHead, dir) {
    if (!this.holes) this.holes = []; if (this.holes.length >= 7) return;
    const host = onHead ? this.head : this.chest;
    _v.set(dir ? -dir.x : 0, 0, dir ? -dir.z : -1); if (_v.lengthSq() < 0.01) _v.set(0, 0, -1); _v.normalize();
    host.getWorldQuaternion(_rq).invert(); _v.applyQuaternion(_rq);
    _v.x += (Math.random() - 0.5) * 0.5; _v.z += (Math.random() - 0.5) * 0.3; _v.y = onHead ? 0.05 + Math.random() * 0.55 : (Math.random() - 0.4) * 0.6; _v.normalize();
    const g = new THREE.Group(), s = 0.8 + Math.random() * 0.6; g.position.copy(_v).multiplyScalar(onHead ? 0.2 : 0.265); g.quaternion.setFromUnitVectors(ZAX, _v);
    const fl = new THREE.Mesh(G.fist, FLESH); fl.scale.set(1.5 * s, 1.3 * s, 0.3); g.add(fl);
    if (onHead) { const b = new THREE.Mesh(G.fist, BONE); b.scale.set(1.05 * s, 0.9 * s, 0.36); b.position.z = 0.004; g.add(b); const c = new THREE.Mesh(G.fist, M.black); c.scale.set(0.9 * s, 0.05, 0.4); c.rotation.z = Math.random() * 3; c.position.z = 0.006; g.add(c); } // le crâne, fêlé
    else for (let i = -1; i <= 1; i++) { const b = new THREE.Mesh(G.fist, BONE); b.scale.set(1.15 * s, 0.16, 0.36); b.position.set(0, i * 0.03 * s, 0.006); g.add(b); } // les côtes
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(G.fist, FLESH2), a = Math.random() * 6.28; r.scale.set(0.35, 0.3, 0.3); r.position.set(Math.cos(a) * 0.085 * s, Math.sin(a) * 0.075 * s, 0.004); g.add(r); } // lambeaux de peau
    host.add(g); this.holes.push(g);
  }
  // morceaux de chair et d'os qui volent
  gibs(fx, pos, n, dir) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(G.fist, i % 3 === 0 ? BONE : (i % 3 === 1 ? FLESH : FLESH2)); m.scale.set(0.5 + Math.random(), 0.4 + Math.random() * 0.6, 0.5 + Math.random());
      fx.addDebris(m, pos, new THREE.Vector3((dir ? dir.x : 0) * 1.5 + (Math.random() - 0.5) * 3.2, 1.6 + Math.random() * 3.2, (dir ? dir.z : 0) * 1.5 + (Math.random() - 0.5) * 3.2), 7, 0.04);
    }
  }
  // tache qui reste (fiente blanche, tomate rouge) jusqu'à la fin de la partie
  splat(color = 0xffffff, onBody = false) {
    if (!this.splats) this.splats = [];
    if (this.splats.length > 14) return;
    const mat = toon(color), host = onBody ? this.chest : this.head, n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(G.fist, mat), a = Math.random() * Math.PI * 2, s = 0.5 + Math.random() * 0.9;
      if (onBody) { m.position.set(Math.cos(a) * 0.16, 0.1 - Math.random() * 0.3, -0.26 - Math.random() * 0.03); m.scale.set(s, s * (1 + Math.random()), 0.3); }
      else { const top = i === 0 || Math.random() < 0.5; if (top) { m.position.set(Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1); m.scale.set(s * 1.2, 0.35, s * 1.2); } else { m.position.set((Math.random() - 0.5) * 0.24, 0.02 + Math.random() * 0.14, -0.2); m.scale.set(s * 0.7, s * (1.1 + Math.random()), 0.3); } }
      host.add(m); this.splats.push(m);
    }
  }
  // recul : la tête et les mains partent dans le sens du coup, puis reviennent toutes seules
  recoil(dir, amt = 0.2) {
    if (!dir || !this.alive) return;
    _v.set(dir.x, 0, dir.z); if (_v.lengthSq() < 0.01) return; _v.normalize();
    if (this.root.parent) { this.root.getWorldQuaternion(_rq).invert(); _v.applyQuaternion(_rq); }
    this.head.position.addScaledVector(_v, amt); this.head.position.y -= amt * 0.25;
    this.hands[0].position.addScaledVector(_v, amt * 0.6); this.hands[1].position.addScaledVector(_v, amt * 0.6);
    _e.set(-_v.z * amt * 2.2, 0, _v.x * amt * 2.2); _rq.setFromEuler(_e); this.head.quaternion.premultiply(_rq);
  }
  hitFx(kind, fx, dir, gore = true) {
    this.recoil(dir, kind === 'leg' ? 0.08 : (kind === 'armor' || kind === 'helm' ? 0.14 : 0.24));
    if (gore && kind !== 'armor' && kind !== 'helm' && kind !== 'leg') { const onHead = ['bump', 'black', 'nose', 'tooth', 'eye', 'horn'].includes(kind); this.hole(onHead, dir); if (fx) { this.gibs(fx, onHead ? this.headPos(new THREE.Vector3()) : this.torsoPos(new THREE.Vector3()), 3, dir); fx.blood(onHead ? this.headPos(new THREE.Vector3()) : this.torsoPos(new THREE.Vector3()), 14, dir); } }
    const hp = this.headPos(_v);
    const d = dir || _v2.set(0, 0.3, 0);
    const helmOn = this.helmet.visible;
    switch (kind) {
      case 'helm': {
        if (helmOn) {
          this.helmet.visible = false;
          if (fx) {
            const g = new THREE.Group(); g.add(new THREE.Mesh(G.helmet, VMETAL));
            this.horns.forEach((hn) => { if (hn.visible) { const c = new THREE.Mesh(G.horn, VCOL2); c.position.copy(hn.position); c.rotation.copy(hn.rotation); c.scale.copy(hn.scale); g.add(c); } });
            fx.addDebris(g, hp, new THREE.Vector3(d.x * 2.5 + (Math.random() - 0.5) * 2, 4.2, d.z * 2.5 + (Math.random() - 0.5) * 2), 26, 0.15);
            fx.sparks(hp, 16); sfx.clang();
          }
        } else if (fx) fx.blood(hp, 8, d);
        break;
      }
      case 'armor': {
        const tp = this.torsoPos(new THREE.Vector3());
        const a = this.armor.find(x => x.visible);
        if (a) { a.visible = false; if (fx) { this._fly(a, fx, a.getWorldPosition(new THREE.Vector3()), 22, 0.12); fx.sparks(tp, 18); sfx.clang(); } }
        else if (fx) fx.blood(tp, 10, d);
        break;
      }
      case 'bump': {
        const b = this.bumps.find(x => !x.visible) || this.bumps[(Math.random() * this.bumps.length) | 0];
        b.visible = true; b.userData.s = Math.min(2.6, b.userData.s + 1);
        if (fx) { fx.sparks(hp, 8); sfx.pop(); }
        break;
      }
      case 'black': {
        const r = this.rings.find(x => !x.visible) || this.rings[0]; r.visible = true;
        if (fx) fx.blood(hp, 6, d);
        break;
      }
      case 'nose': this.nosebleed.visible = true; if (fx) fx.blood(hp, 14, d); break;
      case 'tooth': {
        const t = this.teeth.find(x => x.visible);
        if (t) {
          t.visible = false;
          if (fx) { const m = new THREE.Mesh(G.tooth, M.white); m.scale.setScalar(2.2); m.userData.baseScale = 2.2; fx.addDebris(m, hp, new THREE.Vector3(d.x * 2 + (Math.random() - 0.5) * 2, 2.5 + Math.random() * 1.5, d.z * 2 + (Math.random() - 0.5) * 2), 25, 0.03); sfx.tink(); }
        }
        if (fx) fx.blood(hp, 10, d);
        break;
      }
      case 'eye': {
        const i = this.eyes.findIndex(x => x.visible);
        if (i >= 0) {
          this.eyes[i].visible = false; this.sockets[i].visible = true;
          if (fx) {
            const g = new THREE.Group(); g.add(new THREE.Mesh(this.eyeGeo, EYEMAT));
            const nerve = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.004, 0.16, 5), M.gore); nerve.rotation.x = Math.PI / 2; nerve.position.z = 0.11; g.add(nerve);
            g.scale.setScalar(1.5); g.userData.baseScale = 1.5;
            fx.addDebris(g, hp, new THREE.Vector3(d.x * 2.5 + (Math.random() - 0.5) * 2, 3 + Math.random() * 1.5, d.z * 2.5 + (Math.random() - 0.5) * 2), 30, 0.07);
            sfx.pop(); sfx.squish();
          }
        }
        if (fx) fx.blood(hp, 22, d);
        break;
      }
      case 'horn': {
        const hn = helmOn ? this.horns.find(x => x.visible) : null;
        if (hn) { hn.visible = false; if (fx) { this._fly(hn, fx, hp.clone(), 25, 0.05); sfx.crack(); } }
        else if (fx) fx.blood(hp, 10, d);
        break;
      }
      case 'leg': { this.wob = 1.7; if (fx) { fx.sparks(this.legsPos(new THREE.Vector3()), 14); sfx.crack(); } break; }
      default: { // coup au corps sans armure : plaie (ou bleu si le gore est coupé)
        const w = this.wounds.find(x => !x.visible);
        if (w) { w.material = gore ? M.gore : M.bruise; w.visible = true; }
        if (fx) fx.blood(this.torsoPos(new THREE.Vector3()), 12, d);
      }
    }
    if (!gore && fx && kind !== 'bump') fx.sparks(hp, 6);
  }

  die(fx, gore, onSplash) {
    if (this.dying >= 0 || !this.alive) return;
    this.alive = false; this.dying = 0; this.onSplash = onSplash || null;
    this.fallSide = this.head.position.x >= 0 ? 1 : -1;
    this.tag.visible = false;
    if (fx) {
      sfx.scream();
      if (gore) {
        const hp = this.headPos(new THREE.Vector3());
        this.neck.visible = true;
        fx.blood(hp, 70);
        fx.fountain(this.neck, 3);
        this.gibs(fx, hp, 10); this.gibs(fx, this.torsoPos(new THREE.Vector3()), 6);
        // une fois sur deux, il est coupé en deux : les jambes restent plantées là, la colonne à l'air, et ça gicle
        this.split = false;
        if (this.split) { if (!this.spine) { this.spine = new THREE.Group(); const sp = new THREE.Mesh(G.fist, BONE); sp.scale.set(0.5, 2.2, 0.5); sp.position.y = 0.1; const fl = new THREE.Mesh(G.fist, FLESH); fl.scale.set(3.6, 0.5, 3); this.spine.add(sp, fl); this.legs.add(this.spine); } this.spine.visible = true; fx.fountain(this.spine, 3.5); fx.blood(this.legs.getWorldPosition(new THREE.Vector3()), 50); }
        fx.addDebris(this.head, hp, new THREE.Vector3(-this.fallSide * (1 + Math.random()), 5.2, (Math.random() - 0.5) * 2.5), 16, 0.2);
        sfx.squish();
      } else fx.sparks(this.headPos(_v), 30);
    }
    this.base = this.cur.map(o => o.position.clone());
    this.baseT = this.torso.position.clone();
  }
  _dieStep(dt) {
    this.dying += dt;
    const t = this.dying;
    if (this.dropMode) {
      const y = -4.9 * t * t;
      this.torso.position.copy(this.baseT); this.torso.position.y += y; this.torso.rotation.x = Math.min(0.9, t * 0.8); if (!this.split) this.legs.position.copy(this.torso.position);
      for (let i = 0; i < 3; i++) { this.cur[i].position.copy(this.base[i]); this.cur[i].position.y += y + (i > 0 ? Math.min(0.5, t * 1.6) : 0); }
      this._arms(this.yaw);
      if (this.torsoPos(_v).y < 0.25 || t > 2.5) {
        this.dying = -1; this.dropMode = false;
        this.torso.visible = this.legs.visible = this.head.visible = this.hands[0].visible = this.hands[1].visible = false; this.setArmsVisible(false);
        if (this.onSplash) this.onSplash(this.torsoPos(new THREE.Vector3()));
      }
      return;
    }
    const off = _v.set(this.fallSide * 1.15 * Math.min(1, t / 0.9), 0.5 * t - 2.4 * t * t, 0);
    const headAttached = this.head.parent === this.root;
    this.torso.position.copy(this.baseT).add(off);
    this.torso.rotation.z = -this.fallSide * Math.min(1.5, t * 2.2); if (!this.split) this.legs.position.copy(this.torso.position); if (!this.split) this.legs.rotation.z = this.torso.rotation.z;
    for (let i = 0; i < 3; i++) { if (i === 0 && !headAttached) continue; this.cur[i].position.copy(this.base[i]).add(off); if (i > 0) this.cur[i].rotateX(dt * 5); }
    this._arms(this.yaw);
    if (t > 1.15) {
      this.dying = -1;
      this.torso.visible = false; this.legs.visible = false; this.hands[0].visible = false; this.hands[1].visible = false; this.setArmsVisible(false);
      if (headAttached) this.head.visible = false;
      if (this.onSplash) this.onSplash(this.torsoPos(new THREE.Vector3()));
    }
  }

  reset(fx) {
    if (fx && fx.removeDebris) fx.removeDebris(this.head);
    if (this.head.parent !== this.root) this.root.add(this.head);
    this.head.scale.setScalar(HS); this.head.rotation.set(0, 0, 0);
    this.alive = true; this.dying = -1; this.dropMode = false; this.hp = this.max; this.torso.rotation.set(0, 0, 0);
    this.head.visible = this.torso.visible = this.hands[0].visible = this.hands[1].visible = true; this.legs.visible = false;
    this.torso.rotation.set(0, 0, 0); this.legs.rotation.set(0, 0, 0); this.wob = 0; this.hipInit = false; this.setArmsVisible(true); if (this.splats) { for (const m of this.splats) m.parent && m.parent.remove(m); this.splats.length = 0; } if (this.holes) { for (const m of this.holes) m.parent && m.parent.remove(m); this.holes.length = 0; } this.split = false; if (this.spine) this.spine.visible = false;
    this.neck.visible = false; this.nosebleed.visible = false; this.tag.visible = true; this.helmet.visible = true;
    for (const e of this.eyes) e.visible = true;
    for (const s of this.sockets) s.visible = false;
    for (const r of this.rings) r.visible = false;
    for (const t of this.teeth) t.visible = true;
    for (const h of this.horns) h.visible = true;
    for (const a of this.armor) a.visible = true;
    for (const w of this.wounds) w.visible = false;
    for (const b of this.bumps) { b.visible = false; b.userData.s = 0; b.scale.setScalar(0.001); }
    for (const hd of this.hands) hd.userData.bladeMat.color.set(0xb07a42);
    this.hasTgt = false;
  }

  dispose() { if (this.root.parent) this.root.parent.remove(this.root); if (this.head.parent && this.head.parent !== this.root) this.head.parent.remove(this.head); }
}
