// Le viking : tête cabossable, torse, deux pagaies. Style simple "à la Gorilla Tag" (pas de jambes).
import * as THREE from 'three';
import { sfx } from './audio.js';

export const PADDLE_LEN = 1.5;
export const TEAM_COLORS = [0x2a62c9, 0xc9382a];
const HAIR = [0xd8a12a, 0xb5651d, 0xe8e0d0, 0x8a3b12, 0x3a2a1a, 0xe07020];
const M = {
  skin: new THREE.MeshLambertMaterial({ color: 0xf0b890 }),
  nose: new THREE.MeshLambertMaterial({ color: 0xe89a7a }),
  metal: new THREE.MeshLambertMaterial({ color: 0x9aa4ad }),
  ivory: new THREE.MeshLambertMaterial({ color: 0xf2ead2 }),
  white: new THREE.MeshLambertMaterial({ color: 0xffffff }),
  black: new THREE.MeshBasicMaterial({ color: 0x111111 }),
  wood: new THREE.MeshLambertMaterial({ color: 0x8b5a2b }),
  bump: new THREE.MeshLambertMaterial({ color: 0xe0506a }),
  purple: new THREE.MeshLambertMaterial({ color: 0x4a2a6a }),
  gore: new THREE.MeshBasicMaterial({ color: 0xb00012 }),
  leather: new THREE.MeshLambertMaterial({ color: 0x4a3020 }),
};
const G = {
  skull: new THREE.SphereGeometry(0.2, 14, 10),
  helmet: new THREE.SphereGeometry(0.214, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
  horn: new THREE.ConeGeometry(0.045, 0.24, 6),
  eye: new THREE.SphereGeometry(0.05, 10, 8),
  pupil: new THREE.SphereGeometry(0.024, 8, 6),
  nose: new THREE.SphereGeometry(0.042, 8, 6),
  tooth: new THREE.BoxGeometry(0.016, 0.03, 0.014),
  beard: new THREE.ConeGeometry(0.17, 0.34, 7),
  bump: new THREE.SphereGeometry(0.055, 8, 6),
  ring: new THREE.TorusGeometry(0.058, 0.02, 6, 12),
  fist: new THREE.SphereGeometry(0.06, 8, 6),
  shaft: new THREE.CylinderGeometry(0.022, 0.022, PADDLE_LEN, 6),
  blade: new THREE.BoxGeometry(0.18, 0.026, 0.44),
  torso: new THREE.CylinderGeometry(0.2, 0.27, 0.6, 10),
  skirt: new THREE.CylinderGeometry(0.27, 0.31, 0.42, 10),
  shoulder: new THREE.SphereGeometry(0.1, 8, 6),
  neck: new THREE.CylinderGeometry(0.09, 0.09, 0.03, 8),
};
G.shaft.rotateX(Math.PI / 2); G.shaft.translate(0, 0, -PADDLE_LEN / 2);
G.blade.translate(0, 0, -(PADDLE_LEN - 0.2));

const FWD = new THREE.Vector3(0, 0, -1);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion();
export function quatFromDir(dir, out) { return (out || new THREE.Quaternion()).setFromUnitVectors(FWD, dir); }

export function makePaddle() {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0xa87440 });
  g.add(new THREE.Mesh(G.shaft, M.wood));
  g.add(new THREE.Mesh(G.blade, bladeMat));
  g.add(new THREE.Mesh(G.fist, M.skin));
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
  s.scale.set(0.8, 0.15, 1);
  return s;
}

export class Viking {
  constructor({ team = 0, name = '', seed = 0 } = {}) {
    this.team = team; this.name = name;
    this.root = new THREE.Group();
    this.alive = true; this.dying = -1; this.hp = 100; this.max = 100;
    this.tunicMat = new THREE.MeshLambertMaterial({ color: TEAM_COLORS[team] });
    const hairMat = new THREE.MeshLambertMaterial({ color: HAIR[Math.abs(seed) % HAIR.length] });

    // ---- tête
    const h = this.head = new THREE.Group();
    h.add(new THREE.Mesh(G.skull, M.skin));
    const helm = new THREE.Mesh(G.helmet, M.metal); helm.position.y = 0.03; h.add(helm);
    this.horns = [];
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(G.horn, M.ivory);
      horn.position.set(s * 0.215, 0.15, 0); horn.rotation.z = -s * 0.9; h.add(horn); this.horns.push(horn);
    }
    this.eyes = []; this.sockets = []; this.rings = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(s * 0.078, 0.005, -0.168);
      eye.add(new THREE.Mesh(G.eye, M.white));
      const pu = new THREE.Mesh(G.pupil, M.black); pu.position.z = -0.036; eye.add(pu);
      h.add(eye); this.eyes.push(eye);
      const so = new THREE.Mesh(G.pupil, M.gore); so.position.copy(eye.position); so.position.z += 0.012; so.scale.setScalar(1.7); so.visible = false; h.add(so); this.sockets.push(so);
      const ring = new THREE.Mesh(G.ring, M.purple); ring.position.copy(eye.position); ring.position.z -= 0.012; ring.rotation.y = s * 0.35; ring.visible = false; h.add(ring); this.rings.push(ring);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.03), hairMat);
      brow.position.set(s * 0.078, 0.07, -0.185); brow.rotation.z = s * 0.35; h.add(brow);
    }
    const nose = new THREE.Mesh(G.nose, M.nose); nose.position.set(0, -0.04, -0.2); h.add(nose);
    this.nosebleed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.075, 0.012), M.gore); this.nosebleed.position.set(0.008, -0.095, -0.203); this.nosebleed.visible = false; h.add(this.nosebleed);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.02), M.black); mouth.position.set(0, -0.118, -0.172); h.add(mouth);
    this.teeth = [];
    for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(G.tooth, M.white); t.position.set(-0.045 + i * 0.018, -0.107, -0.183); h.add(t); this.teeth.push(t); }
    const beard = new THREE.Mesh(G.beard, hairMat); beard.rotation.x = Math.PI; beard.position.set(0, -0.3, -0.07); h.add(beard);
    for (const s of [-1, 1]) { const mo = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.03), hairMat); mo.position.set(s * 0.06, -0.082, -0.19); mo.rotation.z = -s * 0.5; h.add(mo); }
    this.bumps = [];
    for (const p of [[0.08, 0.2, -0.09], [-0.1, 0.19, -0.03], [0.02, 0.23, 0.06], [-0.14, 0.09, -0.13], [0.14, 0.1, -0.12]]) {
      const b = new THREE.Mesh(G.bump, M.bump); b.position.set(p[0], p[1], p[2]); b.scale.setScalar(0.001); b.userData.s = 0; b.visible = false; h.add(b); this.bumps.push(b);
    }
    this.tag = makeNameTag(name || ' ', team === 0 ? '#9fc4ff' : '#ffaa9f'); this.tag.position.y = 0.42; this.tag.scale.set(0.6, 0.1125, 1); h.add(this.tag);
    this.root.add(h);

    // ---- torse
    const t = this.torso = new THREE.Group();
    t.add(new THREE.Mesh(G.torso, this.tunicMat));
    const sk = new THREE.Mesh(G.skirt, M.leather); sk.position.y = -0.5; t.add(sk);
    for (const s of [-1, 1]) { const sh = new THREE.Mesh(G.shoulder, M.skin); sh.position.set(s * 0.24, 0.24, 0); t.add(sh); }
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.06, 10), M.leather); belt.position.y = -0.27; t.add(belt);
    this.neck = new THREE.Mesh(G.neck, M.gore); this.neck.position.y = 0.31; this.neck.visible = false; t.add(this.neck);
    this.root.add(t);

    // ---- mains + pagaies
    this.hands = [makePaddle(), makePaddle()];
    this.root.add(this.hands[0], this.hands[1]);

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
    this.hasTgt = true;
    if (snap) this._torso();
  }
  _torso() {
    _e.setFromQuaternion(this.head.quaternion);
    this.torso.position.set(this.head.position.x, this.head.position.y - 0.52, this.head.position.z);
    this.torso.rotation.set(0, _e.y, 0);
  }

  headPos(out) { return this.head.getWorldPosition(out); }
  torsoPos(out) { return this.torso.getWorldPosition(out); }

  update(dt) {
    if (this.dying >= 0) { this._dieStep(dt); return; }
    if (!this.root.visible) return;
    const k = 1 - Math.exp(-dt * 20);
    for (let i = 0; i < 3; i++) { this.cur[i].position.lerp(this.tgt[i].p, k); this.cur[i].quaternion.slerp(this.tgt[i].q, k); }
    this._torso();
    for (const b of this.bumps) if (b.visible) { const s = b.scale.x + (b.userData.s - b.scale.x) * Math.min(1, dt * 10); b.scale.setScalar(s); }
  }

  // ---- dégâts visibles. fx peut être nul (portrait miniature : pas de particules)
  hitFx(kind, fx, dir, gore = true) {
    const hp = this.headPos(_v);
    const d = dir || _v2.set(0, 0.3, 0);
    switch (kind) {
      case 'bump': {
        let b = this.bumps.find(x => !x.visible) || this.bumps[(Math.random() * this.bumps.length) | 0];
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
          if (fx) { const m = new THREE.Mesh(G.tooth, M.white); m.scale.setScalar(2.2); m.userData.baseScale = 2.2; fx.addDebris(m, hp, _v2.set(d.x * 2 + (Math.random() - 0.5) * 2, 2.5 + Math.random() * 1.5, d.z * 2 + (Math.random() - 0.5) * 2), 25, 0.03); sfx.tink(); }
        }
        if (fx) fx.blood(hp, 10, d);
        break;
      }
      case 'eye': {
        const i = this.eyes.findIndex(x => x.visible);
        if (i >= 0) {
          this.eyes[i].visible = false; this.sockets[i].visible = true;
          if (fx) {
            const g = new THREE.Group(); g.add(new THREE.Mesh(G.eye, M.white));
            const pu = new THREE.Mesh(G.pupil, M.black); pu.position.z = -0.036; g.add(pu);
            const nerve = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.14, 5), M.gore); nerve.rotation.x = Math.PI / 2; nerve.position.z = 0.1; g.add(nerve);
            g.scale.setScalar(1.5); g.userData.baseScale = 1.5;
            fx.addDebris(g, hp, _v2.set(d.x * 2.5 + (Math.random() - 0.5) * 2, 3 + Math.random() * 1.5, d.z * 2.5 + (Math.random() - 0.5) * 2), 30, 0.07);
            sfx.pop(); sfx.squish();
          }
        }
        if (fx) fx.blood(hp, 22, d);
        break;
      }
      case 'horn': {
        const hn = this.horns.find(x => x.visible);
        if (hn) {
          hn.visible = false;
          if (fx) { const m = new THREE.Mesh(G.horn, M.ivory); fx.addDebris(m, hp, _v2.set((Math.random() - 0.5) * 3, 3.2, (Math.random() - 0.5) * 3), 25, 0.05); sfx.crack(); }
        } else if (fx) fx.blood(hp, 10, d);
        break;
      }
      default:
        if (fx) fx.blood(this.torsoPos(_v), 9, d);
    }
    if (!gore && fx && kind !== 'bump') fx.sparks(hp, 6);
  }

  die(fx, gore, onSplash) {
    if (this.dying >= 0 || !this.alive) return;
    this.alive = false; this.dying = 0; this.onSplash = onSplash || null;
    this.fallSide = this.head.position.x >= 0 ? 1 : -1;
    this.fallOff.set(0, 0, 0);
    this.tag.visible = false;
    if (fx) {
      sfx.scream();
      if (gore) {
        const hp = this.headPos(new THREE.Vector3());
        this.neck.visible = true;
        fx.blood(hp, 40);
        fx.fountain(this.neck, 2.2);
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
    const off = _v.set(this.fallSide * 1.15 * Math.min(1, t / 0.9), 0.5 * t - 2.4 * t * t, 0);
    const headAttached = this.head.parent === this.root;
    this.torso.position.copy(this.baseT).add(off);
    this.torso.rotation.z = -this.fallSide * Math.min(1.5, t * 2.2);
    for (let i = 0; i < 3; i++) { if (i === 0 && !headAttached) continue; this.cur[i].position.copy(this.base[i]).add(off); if (i > 0) this.cur[i].rotateX(dt * 5); }
    if (t > 1.15) {
      this.dying = -1;
      this.torso.visible = false; this.hands[0].visible = false; this.hands[1].visible = false;
      if (headAttached) this.head.visible = false;
      if (this.onSplash) this.onSplash(this.torsoPos(new THREE.Vector3()));
    }
  }

  reset(fx) {
    if (fx) fx.removeDebris && fx.removeDebris(this.head);
    if (this.head.parent !== this.root) this.root.add(this.head);
    this.head.scale.setScalar(1); this.head.rotation.set(0, 0, 0);
    this.alive = true; this.dying = -1; this.hp = this.max;
    this.head.visible = this.torso.visible = this.hands[0].visible = this.hands[1].visible = true;
    this.torso.rotation.set(0, 0, 0);
    this.neck.visible = false; this.nosebleed.visible = false; this.tag.visible = true;
    for (const e of this.eyes) e.visible = true;
    for (const s of this.sockets) s.visible = false;
    for (const r of this.rings) r.visible = false;
    for (const t of this.teeth) t.visible = true;
    for (const h of this.horns) h.visible = true;
    for (const b of this.bumps) { b.visible = false; b.userData.s = 0; b.scale.setScalar(0.001); }
    for (const hd of this.hands) hd.userData.bladeMat.color.set(0xa87440);
    this.hasTgt = false;
  }

  dispose() { if (this.root.parent) this.root.parent.remove(this.root); if (this.head.parent && this.head.parent !== this.root) this.head.parent.remove(this.head); }
}
