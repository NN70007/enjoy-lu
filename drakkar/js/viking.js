// Le viking : tête cabossable, casque, armure qui se casse, bras articulés, deux pagaies.
// Pour rester fluide dans le casque, chaque partie fixe est fusionnée en un seul maillage coloré.
import * as THREE from 'three';
import { sfx } from './audio.js';
import { toon, VCOL, VCOL2, VMETAL, bake, M4, shieldTex } from './gfx.js';

export const PADDLE_LEN = 1.5;
export const TEAM_COLORS = [0x2a62c9, 0xc9382a, 0x2f9a44, 0xd89a1c];
const HAIR = [0xd8962a, 0xb5651d, 0xe9e2d2, 0x8a3b12, 0x3a2a1a, 0xe07020, 0x2f7fe0, 0x35b060, 0xe060b0];
const HAIR_BASE = 6;
// teinte du métal (casque, armure) : acier, bronze, or, fer noir, rubis
export const METALS = [0xffffff, 0xd89058, 0xffd24a, 0x5a606a, 0xff6a6a];
export const HAIRS = HAIR;
const BONE = toon(0xf2ead6), FLESH = new THREE.MeshBasicMaterial({ color: 0x7a0a10 }), FLESH2 = toon(0xd8566a);
// Main à trois doigts (pouce, index, majeur) : chaque doigt se plie tout seul. bits : 1 pouce, 2 index, 4 majeur.
const FG = new THREE.CylinderGeometry(0.0115, 0.0125, 0.05, 6); FG.translate(0, 0.025, 0);
const FG2 = new THREE.CylinderGeometry(0.01, 0.0115, 0.04, 6); FG2.translate(0, 0.02, 0);
const PALM = new THREE.BoxGeometry(0.085, 0.032, 0.09);
export function makeHand(sg) {
  const g = new THREE.Group(), skin = toon(SKIN);
  const palm = new THREE.Mesh(PALM, skin); palm.position.set(0, -0.034, 0); g.add(palm);
  const fingers = [];
  for (const [x, z, dir] of [[sg * 0.04, 0.005, -sg], [-sg * 0.04, -0.03, sg], [-sg * 0.04, 0.03, sg]]) { // pouce d'un côté, index et majeur de l'autre
    const p = new THREE.Group(); p.position.set(x, -0.03, z);
    const a = new THREE.Mesh(FG, skin), q = new THREE.Group(); q.position.y = 0.05; const b = new THREE.Mesh(FG2, skin); q.add(b); p.add(a, q); g.add(p);
    fingers.push({ p, q, dir, k: 1 });
  }
  g.userData.fingers = fingers; g.userData.bits = 7;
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
export function stepHand(g, dt) { for (let i = 0; i < 3; i++) { const f = g.userData.fingers[i], want = (g.userData.bits >> i) & 1; f.k += (want - f.k) * Math.min(1, dt * 18); f.p.rotation.z = f.dir * (-0.25 + f.k * 1.25); f.q.rotation.z = f.dir * f.k * 1.3; } }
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
const G = {
  tooth: B(0.022, 0.034, 0.016),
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
  eye: (iris) => bake([[S(0.056, 12, 10), 0xffffff, M4(0, 0, 0, 0, 0, 0, 1, 1, 0.8)], [S(0.031, 10, 8), iris, M4(0, 0, -0.032, 0, 0, 0, 1, 1, 0.6)], [S(0.016, 8, 6), 0x050505, M4(0, 0, -0.046, 0, 0, 0, 1, 1, 0.6)]]),
  horn: bake([[new THREE.ConeGeometry(0.05, 0.17, 7), IVORY, M4(0, 0.07, 0)], [new THREE.ConeGeometry(0.036, 0.15, 7), IVORY, M4(0.03, 0.2, 0, 0, 0, -0.45)], [C(0.056, 0.056, 0.03, 8), GOLD, M4(0, 0, 0)]]),
  helmet: bake([
    [new THREE.SphereGeometry(0.219, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), METAL, M4(0, 0.03, 0)],
    [new THREE.TorusGeometry(0.219, 0.022, 6, 18), GOLD, M4(0, 0.035, 0, Math.PI / 2)],
    [new THREE.TorusGeometry(0.219, 0.014, 5, 14, Math.PI), GOLD, M4(0, 0.035, 0, 0, Math.PI / 2, 0)],
    [B(0.04, 0.14, 0.022), METAL, M4(0, -0.02, -0.218)],
  ]),
  armUp: bake([[C(0.068, 0.06, 1, 8), 0xffffff, M4(0, 0.5, 0)]]),
  armFore: bake([[C(0.058, 0.05, 1, 8), SKIN, M4(0, 0.5, 0)], [S(0.064, 8, 6), SKIN, M4(0, 0, 0, 0, 0, 0, 1, 0.25, 1)], [C(0.064, 0.06, 0.34, 8), LEATHER, M4(0, 0.72, 0)], [C(0.067, 0.067, 0.04, 8), GOLD, M4(0, 0.56, 0)]]),
  chestPlate: bake([
    [new THREE.CylinderGeometry(0.295, 0.33, 0.44, 12, 1, true, Math.PI * 0.56, Math.PI * 0.88), METAL, null],
    [new THREE.CylinderGeometry(0.299, 0.302, 0.05, 12, 1, true, Math.PI * 0.56, Math.PI * 0.88), GOLD, M4(0, 0.2, 0)],
    [new THREE.CylinderGeometry(0.33, 0.334, 0.05, 12, 1, true, Math.PI * 0.56, Math.PI * 0.88), GOLD, M4(0, -0.2, 0)],
    [S(0.05, 8, 6), GOLD, M4(0, 0.03, -0.312, 0, 0, 0, 1, 1, 0.5)],
  ]),
  pauldron: bake([[new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), METAL, null], [new THREE.TorusGeometry(0.15, 0.02, 5, 12), GOLD, M4(0, 0, 0, Math.PI / 2)], [new THREE.ConeGeometry(0.03, 0.09, 6), GOLD, M4(0, 0.17, 0)]]),
  fist: bake([[S(0.062, 10, 8), SKIN, null]]),
  buckler: (() => { const g = C(0.26, 0.26, 0.035, 18); g.rotateZ(Math.PI / 2); return g; })(),
  shield: (() => { const g = C(0.3, 0.3, 0.04, 18); g.rotateX(Math.PI / 2); return g; })(),
};

const FWD = new THREE.Vector3(0, 0, -1);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export function quatFromDir(dir, out) { return (out || new THREE.Quaternion()).setFromUnitVectors(FWD, dir); }

// ---- bras : épaule -> coude -> main (deux segments, le coude plie vers le bas et l'extérieur)
const UPPER = 0.31, FORE = 0.31, YAX = new THREE.Vector3(0, 1, 0);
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
export function poseArm(arm, shoulder, hand, sideX, sideZ) {
  _ad.copy(hand).sub(shoulder); const d = _ad.length();
  if (d >= UPPER + FORE - 0.005 || d < 0.02) _ae.copy(shoulder).addScaledVector(_ad, 0.5);
  else {
    const a = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
    _ad.divideScalar(d);
    _ab.set(sideX * 0.6, -1, sideZ * 0.6); _ab.addScaledVector(_ad, -_ab.dot(_ad)); if (_ab.lengthSq() < 1e-4) _ab.set(sideX, 0, sideZ); _ab.normalize();
    _ae.copy(shoulder).addScaledVector(_ad, a).addScaledVector(_ab, h);
  }
  seg(arm.up, shoulder, _ae); seg(arm.fore, _ae, hand);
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
    const parts = [
      [S(0.2, 18, 14), SKIN, null],
      [S(0.05, 8, 6), SKIN, M4(-0.2, -0.005, 0, 0, 0, 0, 0.6, 1, 0.8)], [S(0.05, 8, 6), SKIN, M4(0.2, -0.005, 0, 0, 0, 0, 0.6, 1, 0.8)],
      [new THREE.SphereGeometry(0.209, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hair, M4(0, 0, 0, 0.62, 0, 0)],
      [S(0.052, 10, 8), 0xe8957a, M4(0, -0.035, -0.205, 0, 0, 0, 1, 0.9, 1.1)],
      [B(0.105, 0.034, 0.045), hairDark, M4(-0.082, 0.088, -0.182, 0, 0, -0.42)], [B(0.105, 0.034, 0.045), hairDark, M4(0.082, 0.088, -0.182, 0, 0, 0.42)],
      [B(0.13, 0.062, 0.03), 0x2a0808, M4(0, -0.128, -0.17)],
      [S(0.045, 8, 6), 0xc8404e, M4(0, -0.146, -0.168, 0, 0, 0, 1.2, 0.45, 0.6)],
      [S(0.19, 12, 10), hair, M4(0, -0.25, -0.055, 0, 0, 0, 1, 1.12, 0.8)],
      [new THREE.ConeGeometry(0.11, 0.3, 8), hair, M4(0, -0.47, -0.08, Math.PI)],
      [C(0.036, 0.026, 0.2, 7), hair, M4(-0.11, -0.44, -0.11, 0, 0, 0.12)], [C(0.036, 0.026, 0.2, 7), hair, M4(0.11, -0.44, -0.11, 0, 0, -0.12)],
      [S(0.034, 7, 5), GOLD, M4(-0.122, -0.545, -0.11)], [S(0.034, 7, 5), GOLD, M4(0.122, -0.545, -0.11)],
      [new THREE.ConeGeometry(0.04, 0.18, 7), hair, M4(-0.085, -0.088, -0.198, 0, 0, 1.95)], [new THREE.ConeGeometry(0.04, 0.18, 7), hair, M4(0.085, -0.088, -0.198, 0, 0, -1.95)],
    ];
    const hm = new THREE.Mesh(bake(parts), VCOL); hm.castShadow = true; h.add(hm);
    this.eyes = []; this.sockets = []; this.rings = [];
    this.eyeGeo = G.eye(IRIS[sd % IRIS.length]);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(this.eyeGeo, VCOL); eye.position.set(s * 0.082, 0.012, -0.162); eye.rotation.y = -s * 0.12;
      h.add(eye); this.eyes.push(eye);
      const so = new THREE.Mesh(G.socket, M.gore); so.position.set(s * 0.082, 0.012, -0.158); so.visible = false; h.add(so); this.sockets.push(so);
      const ring = new THREE.Mesh(G.ring, M.purple); ring.position.set(s * 0.082, 0.012, -0.176); ring.rotation.y = s * 0.3; ring.visible = false; h.add(ring); this.rings.push(ring);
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
    for (const s of [-1, 1]) { const horn = new THREE.Mesh(G.horn, VCOL2); horn.position.set(s * 0.185, 0.13, 0); horn.rotation.z = -s * 0.62; horn.scale.x = s; this.helmet.add(horn); this.horns.push(horn); }
    h.add(this.helmet);
    this.tag = makeNameTag(name || ' ', team === 0 ? '#9fc4ff' : '#ffaa9f'); this.tag.position.y = 0.5; h.add(this.tag);
    this.root.add(h);

    // ---- corps (torse, ventre, col de fourrure, ceinture, jambes, bottes : un seul maillage)
    // le torse pivote aux hanches (il se penche avec le joueur) ; les jambes restent plantées et s'allongent jusqu'au sol
    this.torso = new THREE.Group();
    const t = this.chest = new THREE.Group(); t.position.y = 0.5; this.torso.add(t);
    const body = [
      [C(0.24, 0.29, 0.6, 14), tc, null],
      [S(0.27, 12, 10), tc, M4(0, -0.12, -0.04, 0, 0, 0, 1, 0.9, 0.95)],
      [S(0.115, 10, 8), tc, M4(-0.25, 0.22, 0)], [S(0.115, 10, 8), tc, M4(0.25, 0.22, 0)],
      [new THREE.TorusGeometry(0.17, 0.062, 6, 12), 0xd9cbab, M4(0, 0.3, 0, Math.PI / 2)],
      [C(0.3, 0.3, 0.07, 14), LEATHER, M4(0, -0.27, 0)],
      [B(0.1, 0.1, 0.03), GOLD, M4(0, -0.27, -0.3)],
      [C(0.3, 0.33, 0.25, 14), tcDark, M4(0, -0.42, 0)],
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
    this.neck = new THREE.Mesh(G.neck, M.gore); this.neck.position.y = 0.33; this.neck.visible = false; t.add(this.neck);
    // armure : épaulières, plastron, bouclier dans le dos — chaque pièce saute sous les coups
    const plate = new THREE.Mesh(G.chestPlate, MM); plate.position.set(0, -0.01, 0);
    const pl = new THREE.Mesh(G.pauldron, MM); pl.position.set(-0.27, 0.26, 0); pl.rotation.z = 0.45;
    const pr = new THREE.Mesh(G.pauldron, MM); pr.position.set(0.27, 0.26, 0); pr.rotation.z = -0.45;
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
    this.hand3 = this.hands.map((hd, i) => { const h = makeHand(i ? 1 : -1); h.visible = false; hd.add(h); return h; }); // les mains ne sont plus dessinées
    if (this.noHorns) for (const h of this.horns) h.visible = false;
    this.fists = this.hands.map((hd) => { const f = new THREE.Mesh(G.fist, VCOL); f.visible = false; hd.add(f); return f; });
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
      poseArm(this.arms[i], _as, this.hands[i].position, sg * c, -sg * s);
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
    if (this.giantT > 0 || this.giantK > 1.001) { // pouvoir « géant » : il grandit, entouré d'une lueur verte, puis rétrécit
      this.giantT = Math.max(0, (this.giantT || 0) - dt); const want = this.giantT > 0 ? 1.55 : 1; this.giantK = (this.giantK || 1) + (want - (this.giantK || 1)) * Math.min(1, dt * 5);
      const k = this.giantK; this.head.scale.setScalar(k); this.torso.scale.setScalar(k);
      if (!this.aura) { this.aura = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), new THREE.MeshBasicMaterial({ color: 0x40ff60, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); this.chest.add(this.aura); }
      this.aura.visible = this.giantT > 0; this.aura.scale.setScalar(1 + Math.sin(this.time * 9) * 0.06);
    }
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
  setHold(c0, c1) { // les vikings gardent toujours leurs deux pagaies ; le bouclier est sanglé à la main gauche
    this.holdCode = c0 | (c1 << 2); const c = [c0, c1];
    for (let i = 0; i < 2; i++) { this.hands[i].children[0].visible = c[i] === 1; this.hands[i].children[1].visible = c[i] === 1; }
    const b = this.buckler; if (b.parent !== this.hands[0]) { this.hands[0].add(b); b.position.set(-0.09, 0.02, -0.12); b.rotation.set(0, 0, 0); }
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
            const g = new THREE.Group(); g.add(new THREE.Mesh(this.eyeGeo, VCOL));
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
    this.head.scale.setScalar(1); this.head.rotation.set(0, 0, 0);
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
