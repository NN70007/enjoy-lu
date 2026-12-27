// Effets : particules (sang, confettis, éclaboussures), taches, débris volants
import * as THREE from 'three';

const N = 420;
const tmpM = new THREE.Matrix4();
const tmpC = new THREE.Color();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const CONFETTI = [0xffd23f, 0x3fc1ff, 0xff5fa2, 0x7dff6a, 0xffffff, 0xb07dff];
const BLOOD = [0xc40010, 0x9e0010, 0xe01020, 0x7a0008];

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.gore = true;
    this.mode = 'hall';
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, N);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.p = [];
    for (let i = 0; i < N; i++) {
      this.p.push({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 0.02, stain: false });
      tmpM.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, tmpM); this.mesh.setColorAt(i, tmpC.set(0xffffff));
    }
    this.next = 0;
    scene.add(this.mesh);
    // taches au sol / sur l'eau
    this.stains = [];
    const sg = new THREE.CircleGeometry(1, 10); sg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x8a0008, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; m.renderOrder = 2; scene.add(m);
      this.stains.push({ m, life: 0, max: 1 });
    }
    this.nextStain = 0;
    this.debris = [];
    this.emitters = [];
    // ronds dans l'eau
    this.rings = []; const rg = new THREE.RingGeometry(0.82, 1, 24); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.visible = false; m.renderOrder = 2; scene.add(m); this.rings.push({ m, t: 0 }); }
    this.nextRing = 0;
  }

  _spawn(x, y, z, vx, vy, vz, s, color, life, stain) {
    const i = this.next; this.next = (this.next + 1) % N;
    const p = this.p[i];
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.life = life; p.stain = stain;
    this.mesh.setColorAt(i, tmpC.set(color));
    this.mesh.instanceColor.needsUpdate = true;
  }

  burst(pos, n, colors, speed, size, life, stain, dir) {
    if (this.off) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u);
      const sp = speed * (0.35 + Math.random() * 0.9);
      let vx = r * Math.cos(a) * sp, vy = Math.abs(u) * sp * 1.1 + 0.6, vz = r * Math.sin(a) * sp;
      if (dir) { vx += dir.x * speed * 0.7; vy += dir.y * speed * 0.4; vz += dir.z * speed * 0.7; }
      this._spawn(pos.x, pos.y, pos.z, vx, vy, vz, size * (0.6 + Math.random() * 0.9), colors[(Math.random() * colors.length) | 0], life * (0.6 + Math.random() * 0.7), stain);
    }
  }
  blood(pos, n, dir) {
    if (this.gore) this.burst(pos, n, BLOOD, 2.6, 0.03, 1.5, true, dir);
    else this.burst(pos, Math.ceil(n * 0.7), CONFETTI, 2.4, 0.028, 1.4, false, dir);
  }
  splash(pos, n) {
    this.burst(pos, n, [0xffffff, 0xdff4ff, 0x9fdcf0], 2.4, 0.04, 0.95, false);
    if (this.mode === 'sea' && pos.y < 0.4) { const r = this.rings[this.nextRing]; this.nextRing = (this.nextRing + 1) % this.rings.length; r.m.position.set(pos.x, 0.04, pos.z); r.m.visible = true; r.t = 1.1; r.max = n > 20 ? 2.6 : 1.1; }
  }
  confettiAt(pos, n) { this.burst(pos, n, CONFETTI, 3.2, 0.035, 2.2, false); }
  sparks(pos, n) { this.burst(pos, n, [0xffe9a0, 0xffc040, 0xffffff], 2.0, 0.02, 0.5, false); }

  stain(x, z, r, y, life) {
    const s = this.stains[this.nextStain]; this.nextStain = (this.nextStain + 1) % this.stains.length;
    s.m.position.set(x, y, z); s.m.scale.setScalar(r); s.m.visible = true;
    s.m.material.color.set(this.mode === 'sea' ? 0xa00010 : 0x7a0008);
    s.life = s.max = life;
  }

  // fontaine continue (cou tranché, etc.) : obj = Object3D dont on suit la position monde
  fountain(obj, seconds) { this.emitters.push({ obj, t: seconds, acc: 0 }); }

  // débris : un Object3D qui vole, rebondit un peu, puis flotte (mer) ou reste au sol (salle)
  addDebris(obj, pos, vel, life = 14, radius = 0.05) {
    this.scene.add(obj);
    obj.position.copy(pos);
    this.debris.push({ obj, vx: vel.x, vy: vel.y, vz: vel.z, rx: (Math.random() - 0.5) * 12, rz: (Math.random() - 0.5) * 12, life, radius, rest: false, ph: Math.random() * 6 });
    if (this.debris.length > 60) { const d = this.debris.shift(); this.scene.remove(d.obj); }
  }

  removeDebris(obj) {
    const i = this.debris.findIndex(d => d.obj === obj);
    if (i >= 0) this.debris.splice(i, 1);
  }

  clear() {
    for (const d of this.debris) this.scene.remove(d.obj);
    this.debris.length = 0; this.emitters.length = 0;
    for (const s of this.stains) { s.life = 0; s.m.visible = false; }
    for (const p of this.p) p.life = 0;
    for (const r of this.rings) { r.t = 0; r.m.visible = false; }
  }

  update(dt, time) {
    const v = new THREE.Vector3();
    for (let k = this.emitters.length - 1; k >= 0; k--) {
      const e = this.emitters[k]; e.t -= dt; e.acc += dt;
      if (e.t <= 0 || !e.obj.parent) { this.emitters.splice(k, 1); continue; }
      while (e.acc > 0.02) {
        e.acc -= 0.02; e.obj.getWorldPosition(v);
        const col = this.gore ? BLOOD : CONFETTI;
        this._spawn(v.x, v.y, v.z, (Math.random() - 0.5) * 1.2, 3.2 + Math.random() * 1.8, (Math.random() - 0.5) * 1.2, 0.03 + Math.random() * 0.02, col[(Math.random() * col.length) | 0], 1.6, this.gore);
      }
    }
    const sea = this.mode === 'sea';
    for (let i = 0; i < N; i++) {
      const p = this.p[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02 || p.life <= 0) {
        if (p.stain && p.y < 0.02 && Math.random() < 0.3) this.stain(p.x, p.z, 0.05 + Math.random() * 0.12, sea ? 0.03 : 0.012, sea ? 7 : 40);
        p.life = 0;
        tmpM.makeScale(0, 0, 0);
      } else {
        tmpM.compose(v.set(p.x, p.y, p.z), tmpQ.identity(), tmpS.setScalar(p.s));
      }
      this.mesh.setMatrixAt(i, tmpM);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) { if (r.t <= 0) continue; r.t -= dt; if (r.t <= 0) { r.m.visible = false; continue; } const k = 1 - r.t / 1.1; r.m.scale.setScalar(0.15 + k * r.max); r.m.material.opacity = 0.75 * (1 - k); }
    for (const s of this.stains) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.m.visible = false; continue; }
      s.m.material.opacity = Math.min(0.85, s.life / s.max * 1.6);
      if (sea) s.m.scale.multiplyScalar(1 + dt * 0.15);
    }
    for (let k = this.debris.length - 1; k >= 0; k--) {
      const d = this.debris[k]; d.life -= dt;
      if (d.life <= 0) { this.scene.remove(d.obj); this.debris.splice(k, 1); continue; }
      const o = d.obj;
      if (!d.rest) {
        d.vy -= 9.8 * dt;
        o.position.x += d.vx * dt; o.position.y += d.vy * dt; o.position.z += d.vz * dt;
        o.rotation.x += d.rx * dt; o.rotation.z += d.rz * dt;
        if (o.position.y < d.radius) {
          o.position.y = d.radius;
          if (sea) { d.rest = true; this.splash(o.position, 6); }
          else if (Math.abs(d.vy) > 1.2) { d.vy = -d.vy * 0.35; d.vx *= 0.6; d.vz *= 0.6; d.rx *= 0.5; d.rz *= 0.5; }
          else d.rest = true;
        }
      } else if (sea) {
        o.position.y = d.radius * 0.3 + Math.sin(time * 2 + d.ph) * 0.03;
        o.rotation.z += dt * 0.4;
      }
      if (d.life < 1) o.scale.setScalar(Math.max(0.01, d.life) * (o.userData.baseScale || 1));
    }
  }
}
