// Décors : la mer et les falaises, les drakkars, la salle de sport viking
import * as THREE from 'three';
import { TEAM_COLORS } from './viking.js';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const WOOD = lam(0x7a4a22), WOOD_D = lam(0x4e2e14), WOOD_L = lam(0xb58850), STONE = lam(0x6f7378), GOLD = lam(0xe0b030), BRONZE = lam(0xa8743a);

// ---------------------------------------------------------------- panneau de texte
export class Board {
  constructor(w, h, pxW = 1024, pxH = 512) {
    this.c = document.createElement('canvas'); this.c.width = pxW; this.c.height = pxH;
    this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true }));
    this.last = '';
  }
  // lines : [{t, size, color}]
  set(lines, bg = 'rgba(30,18,8,0.92)') {
    const key = JSON.stringify(lines) + bg;
    if (key === this.last) return; this.last = key;
    const x = this.x, W = this.c.width, H = this.c.height;
    x.clearRect(0, 0, W, H);
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = '#c9963a'; x.lineWidth = 10; x.strokeRect(5, 5, W - 10, H - 10); }
    let total = 0; for (const l of lines) total += (l.size || 44) * 1.3;
    let y = (H - total) / 2;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const l of lines) {
      const s = l.size || 44; y += s * 0.65;
      x.font = (l.bold === false ? '' : 'bold ') + s + 'px system-ui, sans-serif';
      if (!bg) { x.lineWidth = s * 0.16; x.strokeStyle = 'rgba(0,0,0,0.9)'; x.strokeText(l.t, W / 2, y, W - 40); }
      x.fillStyle = l.color || '#f4e6c4'; x.fillText(l.t, W / 2, y, W - 40);
      y += s * 0.65;
    }
    this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- la mer
export function buildSea() {
  const g = new THREE.Group();
  const wgeo = new THREE.PlaneGeometry(320, 320, 56, 56); wgeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(wgeo, new THREE.MeshLambertMaterial({ color: 0x1c6a8c, flatShading: true }));
  g.add(water);
  const base = wgeo.attributes.position.array.slice();
  g.userData.wave = (t) => {
    const p = wgeo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = base[i], z = base[i + 2];
      p[i + 1] = Math.sin(x * 0.35 + t * 1.1) * 0.05 + Math.sin(z * 0.27 + t * 0.8) * 0.05 + Math.sin((x + z) * 0.11 + t * 0.5) * 0.06 - 0.07;
    }
    wgeo.attributes.position.needsUpdate = true;
    wgeo.computeVertexNormals();
  };
  // ciel
  const sgeo = new THREE.SphereGeometry(260, 20, 12);
  const col = [], pos = sgeo.attributes.position, c1 = new THREE.Color(0x3a86d8), c2 = new THREE.Color(0xcfe9f7), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const k = Math.max(0, Math.min(1, pos.getY(i) / 150)); c.copy(c2).lerp(c1, Math.pow(k, 0.6)); col.push(c.r, c.g, c.b); }
  sgeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false })); sun.position.set(90, 120, -160); g.add(sun);
  // fjord : falaises et rochers
  const rock = lam(0x5d646b, { flatShading: true }), snow = lam(0xf2f6fa, { flatShading: true }), grass = lam(0x4f7a3c, { flatShading: true });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + rnd() * 0.2, r = 75 + rnd() * 35, h = 22 + rnd() * 45, w = 18 + rnd() * 20;
    const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), i % 3 === 0 ? grass : rock);
    m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); m.rotation.y = rnd() * 3; g.add(m);
    if (h > 40) { const s = new THREE.Mesh(new THREE.ConeGeometry(w * 0.39, h * 0.36, 6), snow); s.position.set(m.position.x, h * 0.83 - 2, m.position.z); s.rotation.y = m.rotation.y; g.add(s); }
  }
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.28, r = 38 + rnd() * 20;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 + rnd() * 2.5, 0), rock); m.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r); m.rotation.set(rnd(), rnd(), rnd()); g.add(m);
  }
  // bouées de la zone de bataille
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.28; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 8), lam(i % 2 ? 0xe8e0d0 : 0xd04030));
    b.position.set(Math.cos(a) * 34, 0.2, Math.sin(a) * 34); g.add(b);
  }
  // ailerons de requin (décor, apparaissent quand il y a du sang)
  const sharks = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 4), lam(0x3c4650)); f.scale.z = 0.25; f.visible = false; g.add(f);
    sharks.push({ f, cx: 0, cz: 0, a: i * 2, r: 2.2 + i * 0.7, t: 0 });
  }
  g.userData.sharks = sharks;
  return g;
}

// ---------------------------------------------------------------- le drakkar
const HW = 0.82; // demi-largeur
function hullShape(L, k = 1) {
  const s = new THREE.Shape(); const n = 14;
  for (let i = 0; i <= n; i++) { const t = i / n; const x = HW * k * Math.pow(Math.sin(Math.PI * t), 0.6); const y = (t - 0.5) * L * (k < 1 ? 0.96 : 1); if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
  for (let i = n; i >= 0; i--) { const t = i / n; const x = -HW * k * Math.pow(Math.sin(Math.PI * t), 0.6); const y = (t - 0.5) * L * (k < 1 ? 0.96 : 1); s.lineTo(x, y); }
  return s;
}
function stripes(color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f1e8d2' : '#' + new THREE.Color(color).getHexString(); x.fillRect(i * 16, 0, 16, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const DECK_Y = 0.45;

export class Boat {
  constructor(team, crew) {
    this.team = team; this.crew = crew;
    const rows = crew <= 3 ? crew : Math.ceil(crew / 2);
    const L = this.length = 2.7 + rows * 1.1;
    this.group = new THREE.Group();
    const vis = this.vis = new THREE.Group(); this.group.add(vis);
    const hull = new THREE.ExtrudeGeometry(hullShape(L), { depth: 0.65, bevelEnabled: false }); hull.rotateX(-Math.PI / 2); hull.translate(0, -0.2, 0);
    vis.add(new THREE.Mesh(hull, WOOD));
    const deck = new THREE.ShapeGeometry(hullShape(L, 0.9)); deck.rotateX(-Math.PI / 2);
    const dm = new THREE.Mesh(deck, WOOD_L); dm.position.y = DECK_Y + 0.004; vis.add(dm);
    const col = TEAM_COLORS[team];
    // proue à tête de dragon et poupe
    const bow = new THREE.Group(); bow.position.set(0, 0.3, -L / 2 + 0.1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.5, 6), WOOD_D); post.position.set(0, 0.6, -0.22); post.rotation.x = -0.4; bow.add(post);
    const headD = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.46), lam(col)); headD.position.set(0, 1.36, -0.62); headD.rotation.x = 0.25; bow.add(headD);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffe14a })); e.position.set(s * 0.125, 1.42, -0.7); bow.add(e);
      const hn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 5), lam(0xf2ead2)); hn.position.set(s * 0.1, 1.55, -0.5); hn.rotation.x = -0.5; bow.add(hn);
    }
    vis.add(bow);
    const stern = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 1.3, 6), WOOD_D); stern.position.set(0, 0.85, L / 2 + 0.1); stern.rotation.x = 0.45; vis.add(stern);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 10, Math.PI * 1.4), WOOD_D); curl.position.set(0, 1.5, L / 2 + 0.28); curl.rotation.y = Math.PI / 2; vis.add(curl);
    // boucliers le long des flancs
    const sg = new THREE.CylinderGeometry(0.23, 0.23, 0.04, 12); sg.rotateZ(Math.PI / 2);
    const nSh = Math.max(2, Math.round(L / 0.62) - 2);
    for (let i = 0; i < nSh; i++) {
      const t = (i + 1) / (nSh + 1); const x = HW * Math.pow(Math.sin(Math.PI * t), 0.6) + 0.02; const z = -(t - 0.5) * L;
      for (const s of [-1, 1]) {
        const sh = new THREE.Mesh(sg, lam(i % 2 ? 0xf1e8d2 : col)); sh.position.set(s * x, 0.3, z); vis.add(sh);
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), GOLD); boss.position.set(s * (x + 0.03), 0.3, z); vis.add(boss);
      }
    }
    // mât à l'arrière, voile haute (ne cache pas la vue)
    const mz = L / 2 - 0.75;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.6, 6), WOOD_D); mast.position.set(0, DECK_Y + 2.3, mz); vis.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 5), WOOD_D); yard.rotation.z = Math.PI / 2; yard.position.set(0, DECK_Y + 4.3, mz); vis.add(yard);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.5), new THREE.MeshLambertMaterial({ map: stripes(col), side: THREE.DoubleSide })); sail.position.set(0, DECK_Y + 3.5, mz - 0.03); vis.add(sail);
    this.stains = new THREE.Group(); this.stains.position.y = DECK_Y + 0.012; vis.add(this.stains);
    // places
    this.seats = [];
    for (let i = 0; i < crew; i++) {
      if (crew <= 3) this.seats.push(new THREE.Vector3(0, DECK_Y, (i - (crew - 1) / 2) * 1.1 - 0.2));
      else { const r = Math.floor(i / 2); this.seats.push(new THREE.Vector3(i % 2 ? 0.36 : -0.36, DECK_Y, (r - (rows - 1) / 2) * 1.1 - 0.2)); }
    }
    this.x = 0; this.z = 0; this.yaw = 0; this.v = 0; this.w = 0;
    this.net = null; this.sink = -1;
  }
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.v = 0; this.w = 0; this.apply(); }
  apply() { this.group.position.set(this.x, 0, this.z); this.group.rotation.y = this.yaw; }
  forward(out) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  right(out) { return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }
  circles() {
    const n = Math.max(2, Math.round(this.length / 1.1)); const out = [];
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    for (let i = 0; i < n; i++) { const d = (i / (n - 1) - 0.5) * (this.length - 1.4); out.push([this.x + fx * d, this.z + fz * d]); }
    return out;
  }
  addStain(lx, lz, r) {
    if (this.stains.children.length > 40) return;
    const g = new THREE.CircleGeometry(r, 9); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x8a0008, transparent: true, opacity: 0.85, depthWrite: false })); m.position.set(lx, this.stains.children.length * 0.0004, lz); this.stains.add(m);
  }
  // physique (propriétaire) ou lissage réseau (les autres)
  step(dt, owner) {
    if (owner) {
      this.v *= Math.exp(-0.55 * dt); this.w *= Math.exp(-1.7 * dt);
      this.v = Math.max(-1.5, Math.min(3.6, this.v)); this.w = Math.max(-0.9, Math.min(0.9, this.w));
      this.x += -Math.sin(this.yaw) * this.v * dt; this.z += -Math.cos(this.yaw) * this.v * dt; this.yaw += this.w * dt;
      const r = Math.hypot(this.x, this.z);
      if (r > 32) { const k = (r - 32) * 0.8 * dt / r; this.x -= this.x * k; this.z -= this.z * k; }
    } else if (this.net) {
      const k = 1 - Math.exp(-dt * 10);
      this.x += (this.net[0] - this.x) * k; this.z += (this.net[1] - this.z) * k;
      let d = this.net[2] - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k;
      this.v = this.net[3]; this.w = this.net[4];
    }
    if (this.sink >= 0) {
      this.sink += dt;
      this.vis.position.y = -Math.min(2.6, this.sink * this.sink * 0.22);
      this.vis.rotation.z = Math.min(0.5, this.sink * 0.12); this.vis.rotation.x = Math.min(0.35, this.sink * 0.07);
    }
    this.apply();
  }
}

// ---------------------------------------------------------------- la salle de sport viking
export const SPOT_R = 3.4;
export function spotTransform(i, out) {
  const a = i / 8 * Math.PI * 2;
  out.position.set(Math.sin(a) * SPOT_R, 0, Math.cos(a) * SPOT_R); out.rotation.set(0, a, 0);
}

export function buildHall() {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9.5, 28), lam(0x6b4a2a)); floor.rotation.x = -Math.PI / 2; g.add(floor);
  for (let i = 0; i < 12; i++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(19, 0.05), new THREE.MeshBasicMaterial({ color: 0x3a2412 })); pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.004, -8.5 + i * 1.55); g.add(pl); }
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 4.2, 28, 1, true), lam(0x5a3a1e, { side: THREE.BackSide })); wall.position.y = 2.1; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(9.9, 4.2, 28, 1, true), lam(0x33200f, { side: THREE.BackSide })); roof.position.y = 6.3; g.add(roof);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 4.3, 7), WOOD_D); p.position.set(Math.sin(a) * 8.4, 2.15, Math.cos(a) * 8.4); g.add(p);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), lam(i % 2 ? TEAM_COLORS[0] : TEAM_COLORS[1])); sh.rotation.x = Math.PI / 2; sh.position.set(Math.sin(a) * 8.15, 2.6, Math.cos(a) * 8.15); sh.rotation.y = a; sh.rotation.order = 'YXZ'; g.add(sh);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), GOLD); b.position.set(Math.sin(a) * 8.1, 2.6, Math.cos(a) * 8.1); g.add(b);
    const torch = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), new THREE.MeshBasicMaterial({ color: 0xffa030 })); torch.position.set(Math.sin(a) * 8.0, 1.9, Math.cos(a) * 8.0); g.add(torch);
  }
  // feu central
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), STONE); s.position.set(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62); g.add(s); }
  const flames = [];
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.03, 0.7 + i * 0.12, 6), new THREE.MeshBasicMaterial({ color: [0xff5a10, 0xff8a18, 0xffb020, 0xffd040, 0xfff0a0][i] })); f.position.set((i % 2 - 0.5) * 0.25, 0.4, (i % 3 - 1) * 0.16); g.add(f); flames.push(f); }
  const fire = new THREE.PointLight(0xff9040, 30, 24, 1.6); fire.position.set(0, 1.5, 0); g.add(fire);
  g.userData.tick = (t) => {
    flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (7 + i * 1.7) + i) * 0.25; f.scale.x = 1 + Math.sin(t * 9 + i * 2) * 0.12; });
    fire.intensity = 28 + Math.sin(t * 11) * 3 + Math.sin(t * 23) * 2;
  };
  // un poteau à chaque place
  for (let i = 0; i < 8; i++) { const o = new THREE.Object3D(); spotTransform(i, o); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 16), lam(0x8a6a3a)); m.position.copy(o.position); m.position.y = 0.01; g.add(m); }
  return g;
}

const GONG_DEFS = [
  { key: 'crew-', label: 'ÉQUIPAGE −', a: -50, r: 0.2 },
  { key: 'crew+', label: 'ÉQUIPAGE +', a: -80, r: 0.2 },
  { key: 'bots', label: 'ROBOTS', a: -110, r: 0.2 },
  { key: 'voice', label: 'VOIX', a: -140, r: 0.2 },
  { key: 'go', label: 'DÉPART !', a: 50, r: 0.3, gold: true },
  { key: 'dummy', label: 'NOUVEL ENNEMI', a: 82, r: 0.2 },
  { key: 'level', label: 'FORCE ROBOTS', a: 112, r: 0.2 },
  { key: 'gore', label: 'GORE', a: 142, r: 0.2 },
];
export const TROUGH = { x0: 0.68, x1: 1.25, z0: -0.75, z1: 0.75, y: 0.42 };

// Le poste d'entraînement personnel (repère local : joueur à l'origine, regarde vers -Z)
export function buildSpot() {
  const g = new THREE.Group();
  const gongs = [];
  for (const d of GONG_DEFS) {
    const a = d.a * Math.PI / 180, R = 1.45, y = d.gold ? 1.35 : 1.25;
    const holder = new THREE.Group(); holder.position.set(Math.sin(a) * R, y, -Math.cos(a) * R); holder.lookAt(0, y, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, 0.03, 18), d.gold ? GOLD : BRONZE); disc.rotation.x = Math.PI / 2; holder.add(disc);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(d.r * 0.3, 8, 6), d.gold ? lam(0xfff0a0) : GOLD); boss.scale.z = 0.4; boss.position.z = 0.02; holder.add(boss);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, y + d.r + 0.15, 5), WOOD_D); p.position.set(s * (d.r + 0.08), -(y - (d.r + 0.15)) / 2, 0); holder.add(p); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(d.r * 2 + 0.24, 0.04, 0.04), WOOD_D); bar.position.y = d.r + 0.12; holder.add(bar);
    const lb = new Board(0.62, 0.15, 512, 124); lb.set([{ t: d.label, size: 62, color: d.gold ? '#ffe680' : '#f4e6c4' }]); lb.mesh.position.set(0, -d.r - 0.14, 0.03); holder.add(lb.mesh);
    g.add(holder);
    gongs.push({ key: d.key, holder, disc, r: d.r, cool: 0, wob: 0, label: lb, name: d.label, gold: !!d.gold });
  }
  // auges à ramer
  for (const s of [-1, 1]) {
    const cx = s * (TROUGH.x0 + TROUGH.x1) / 2, w = TROUGH.x1 - TROUGH.x0, l = TROUGH.z1 - TROUGH.z0;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, TROUGH.y, l + 0.12), WOOD); box.position.set(cx, TROUGH.y / 2, 0); g.add(box);
    const wat = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: 0x2a8ab8 })); wat.rotation.x = -Math.PI / 2; wat.position.set(cx, TROUGH.y + 0.004, 0); g.add(wat);
  }
  // socle de l'ennemi d'entraînement
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.12, 12), STONE); ped.position.set(0, 0.06, -1.75); g.add(ped);
  const board = new Board(2.7, 1.35); board.mesh.position.set(0, 3.05, -3.3); board.mesh.rotation.x = 0.3; g.add(board.mesh);
  return { group: g, gongs, board };
}
