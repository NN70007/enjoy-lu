// LES POULETS À LANCER et LE MENU (réglages + explication des commandes)
import * as THREE from 'three';
import { bake, M4, VCOL } from './gfx.js';
import { sfx, at } from './audio.js';
import { METALS, HAIRS } from './viking.js';

const V3 = THREE.Vector3;
const S_ = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
const WHITE = [0xffffff, 0xf2ead8, 0xe8dcc0];

function chickenMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(bake([
    [S_(0.11), 0xfaf6ec, M4(0, 0, 0, 0, 0, 0, 1, 0.95, 1.25)],
    [S_(0.065), 0xfaf6ec, M4(0, 0.11, -0.11)],
    [new THREE.ConeGeometry(0.022, 0.06, 6), 0xf0a020, M4(0, 0.1, -0.19, -Math.PI / 2)],
    [new THREE.BoxGeometry(0.02, 0.05, 0.07), 0xd01818, M4(0, 0.18, -0.1)],
    [S_(0.022, 6, 5), 0xd01818, M4(0, 0.06, -0.165)],
    [S_(0.012, 6, 5), 0x101010, M4(-0.045, 0.125, -0.15)], [S_(0.012, 6, 5), 0x101010, M4(0.045, 0.125, -0.15)],
    [S_(0.07, 8, 6), 0xece4d0, M4(-0.1, 0.01, 0.01, 0, 0, 0, 0.35, 0.8, 1.2)], [S_(0.07, 8, 6), 0xece4d0, M4(0.1, 0.01, 0.01, 0, 0, 0, 0.35, 0.8, 1.2)],
    [new THREE.ConeGeometry(0.05, 0.12, 6), 0xfaf6ec, M4(0, 0.06, 0.15, 0.9)],
    [new THREE.CylinderGeometry(0.008, 0.008, 0.09, 5), 0xf0a020, M4(-0.04, -0.12, 0)], [new THREE.CylinderGeometry(0.008, 0.008, 0.09, 5), 0xf0a020, M4(0.04, -0.12, 0)],
  ]), VCOL);
  m.castShadow = true; g.add(m); return g;
}

function fishMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(bake([
    [S_(0.1), 0x6f8fa8, M4(0, 0, 0, 0, 0, 0, 0.45, 0.8, 2.1)],
    [S_(0.09), 0xd8e2e8, M4(0, -0.025, 0, 0, 0, 0, 0.4, 0.6, 1.9)],
    [new THREE.ConeGeometry(0.08, 0.14, 4), 0x4f6f88, M4(0, 0, 0.26, Math.PI / 2, 0, 0, 0.3, 1, 1)],
    [new THREE.ConeGeometry(0.04, 0.1, 4), 0x4f6f88, M4(0, 0.09, 0, 0, 0, 0, 0.3, 1, 1)],
    [S_(0.014, 6, 5), 0x101010, M4(-0.04, 0.02, -0.15)], [S_(0.014, 6, 5), 0x101010, M4(0.04, 0.02, -0.15)],
  ]), VCOL);
  m.castShadow = true; g.add(m); return g;
}
function axeMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(bake([
    [new THREE.CylinderGeometry(0.016, 0.02, 0.42, 7), 0x7a5230, M4(0, 0, 0, Math.PI / 2)],
    [new THREE.BoxGeometry(0.02, 0.2, 0.13), 0xb8c2cc, M4(0, 0.09, -0.15)],
    [new THREE.BoxGeometry(0.012, 0.26, 0.05), 0xe8eef4, M4(0, 0.13, -0.15)],
    [new THREE.BoxGeometry(0.045, 0.05, 0.07), 0x5a606a, M4(0, 0, -0.15)],
  ]), VCOL);
  m.castShadow = true; g.add(m); return g;
}
function tomatoMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(bake([
    [S_(0.085, 12, 10), 0xe02018, M4(0, 0, 0, 0, 0, 0, 1, 0.88, 1)],
    [new THREE.ConeGeometry(0.035, 0.03, 5), 0x2f9a30, M4(0, 0.075, 0)],
    [new THREE.CylinderGeometry(0.006, 0.006, 0.03, 4), 0x2a7a28, M4(0, 0.1, 0)],
  ]), VCOL);
  m.castShadow = true; g.add(m); return g;
}
// objets à lancer : dégâts, couleur d'éclats, tache laissée
const KINDS = [{ n: 'poulet', dmg: 10 }, { n: 'poisson', dmg: 9 }, { n: 'hache', dmg: 20 }, { n: 'tomate', dmg: 7, stain: 1 }, { n: 'flèche', dmg: 34 }, { n: 'boule de feu', dmg: 26 }];
const RED = [0xe02018, 0xc01810, 0xff5040];
function arrowMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(bake([
    [new THREE.CylinderGeometry(0.007, 0.007, 0.75, 5), 0xd8c49a, M4(0, 0, 0, Math.PI / 2)],
    [new THREE.ConeGeometry(0.02, 0.07, 6), 0xb8c2cc, M4(0, 0, 0.41, Math.PI / 2)],
    [new THREE.BoxGeometry(0.05, 0.003, 0.1), 0xd02020, M4(0, 0, -0.32)], [new THREE.BoxGeometry(0.003, 0.05, 0.1), 0xd02020, M4(0, 0, -0.32)],
  ]), VCOL);
  g.add(m); return g;
}
function fireMesh() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(S_(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff6a10, toneMapped: false })));
  g.add(new THREE.Mesh(S_(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe060, toneMapped: false })));
  const halo = new THREE.Mesh(S_(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff8020, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(halo);
  return g;
}
const TITLES = [[1, 'Mousse'], [2, 'Rameur'], [4, 'Guerrier'], [6, 'Berserker'], [9, 'Jarl'], [13, 'Roi des mers']];
const METAL_NAMES = ['Acier', 'Bronze', 'Or', 'Fer noir', 'Rubis'], METAL_LV = [1, 2, 4, 6, 9];
const HAIR_LV = [1, 1, 1, 1, 1, 1, 3, 5, 7];
export const levelOf = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1;
export const titleOf = (lv) => { let t = TITLES[0][1]; for (const [l, n] of TITLES) if (lv >= l) t = n; return t; };

export function createExtras(ctx) {
  const { S, rig, camera, hands, paddles, scene, fx, send, pulse, buzz, setHud, pad } = ctx;
  if (0) award;
  const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _f = new V3(), _q = new THREE.Quaternion();

  // ------------------------------------------------------------------ poulets
  // Un cageot posé devant à droite ; un poulet dessus. Gâchette latérale (grip) près du poulet : on l'attrape.
  // On relâche en lançant : il part loin, en hurlant. Il repousse 3 secondes après.
  const nest = new THREE.Group(); nest.position.set(0.46, 0, -0.3); rig.add(nest);
  const crate = new THREE.Mesh(bake([
    [new THREE.BoxGeometry(0.34, 0.5, 0.34), 0x8a6238, M4(0, 0.25, 0)],
    [new THREE.BoxGeometry(0.36, 0.04, 0.36), 0x5a3c1e, M4(0, 0.5, 0)], [new THREE.BoxGeometry(0.36, 0.04, 0.36), 0x5a3c1e, M4(0, 0.02, 0)],
    [new THREE.CylinderGeometry(0.15, 0.17, 0.05, 10), 0xd8b860, M4(0, 0.545, 0)],
  ]), VCOL); crate.castShadow = true; nest.add(crate);
  const sitter = new THREE.Group(); sitter.position.set(0, 0.69, 0); sitter.rotation.y = Math.PI * 0.8; nest.add(sitter);
  const sitC = chickenMesh(), sitF = fishMesh(), sitA = axeMesh(), sitT = tomatoMesh(); sitF.position.y = -0.06; sitF.rotation.z = Math.PI / 2; sitA.position.y = -0.08; sitA.rotation.set(0, 0.6, 0.2); sitT.position.y = -0.05;
  const sits = [sitC, sitF, sitA, sitT]; sits.forEach((o, i) => { o.visible = i === 0; sitter.add(o); });
  let kind = 0; // 0 poulet, 1 poisson, 2 hache, 3 tomate
  const MK = [chickenMesh, fishMesh, axeMesh, tomatoMesh, arrowMesh, fireMesh], mk = (k) => (MK[k] || chickenMesh)();
  const cry = (k, d) => { if (k === 5) { sfx.swish(); sfx.thunder(); } else if (k === 4) sfx.swish(); else if (k === 0) sfx.chicken(d); else if (k === 2) { sfx.swish(); if (d > 1) sfx.creak(); } else if (d > 1) { sfx.swish(); if (k === 1) sfx.boing(); } else sfx.squish(); };
  const held = [null, null], hv = [new V3(), new V3()], hp = [new V3(), new V3()], gripPrev = [false, false];
  const CH = { respawn: 0, flying: [], bok: 0, told: false };
  function canUse() { return !ctx.arc() && (S.mode === 'hall' || (S.mode === 'match' && S.alive && !S.spectator && !S.gull)) && !S.spec; }
  function grab(i) {
    if (!sitter.visible || held[i]) return false;
    held[i] = mk(kind); held[i].userData.k = kind; held[i].position.set(0, 0.02, -0.1); hands[i].add(held[i]);
    sitter.visible = false; paddles[i].visible = false; cry(kind, 0.35); pulse(i, 0.7, 60); note('grab');
    if (!CH.told) { CH.told = true; setHud([{ t: 'Lance-le sur l\'ennemi et relâche !', size: 60, color: '#ffd76a' }], 2.2); }
    return true;
  }
  function spawnFly(p, v, mine, k = 0, side = -1, pw = 1) { // pw : force du lancer (0,4 à 1,5), les dégâts en dépendent
    k = KINDS[k] ? k : 0;
    const m = mk(k); m.position.copy(p); scene.add(m);
    CH.flying.push({ m, v: v.clone(), mine, t: 0, sq: 0, k, side, pw: Math.min(1.5, Math.max(0.3, +pw || 1)) });
    at(p); cry(k, 1.3); if (!k) fx.burst(p, 6, WHITE, 1.2, 0.025, 0.8, false);
  }
  function release(i, auto) {
    const c = held[i]; if (!c) return;
    const hk = c.userData.k | 0; c.getWorldPosition(_a); hands[i].remove(c); held[i] = null; paddles[i].visible = true; CH.respawn = 3; note('throw');
    const v = _b.copy(hv[i]).multiplyScalar(2.3); let sp = v.length();
    const pw = auto ? 1 : Math.min(1.5, Math.max(0.4, sp / 7)); // un lancer mou fait moins mal, un lancer violent davantage
    // aide à la visée : si on lance à peu près vers un ennemi, le poulet y va, même de loin
    let best = null, ba = auto ? 9 : 0.4;
    if (sp > 1.6 || auto) for (const tg of ctx.targets()) { if (tg.side === ctx.mySide()) continue; tg.vk.headPos(_c).sub(_a); const d = _c.length(); const ang = auto ? d : Math.acos(Math.min(1, _c.dot(v) / (d * sp || 1))); if (ang < ba) { ba = ang; best = tg; } }
    if (best) {
      best.vk.headPos(_c); _c.y -= 0.15; const d = _c.distanceTo(_a), T = Math.max(0.35, d / Math.max(sp, 9));
      v.copy(_c).sub(_a).divideScalar(T); v.y += 0.5 * 7 * T;
    } else if (sp < 1.2) v.set(0, 1.5, 0).add(_d.set(0, 0, -1.5).applyQuaternion(camera.getWorldQuaternion(_q)));
    spawnFly(_a, v, true, hk, ctx.mySide(), pw); pulse(i, 0.9, 90);
    send({ t: 'fx', k: 'chick', h: hk, w: +pw.toFixed(2), team: ctx.myTeam(), p: [+_a.x.toFixed(2), +_a.y.toFixed(2), +_a.z.toFixed(2)], v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] });
  }
  function onFx(m) { if (m.k === 'chick' && Array.isArray(m.p) && Array.isArray(m.v) && CH.flying.length < 12) spawnFly(_a.fromArray(m.p), _b.fromArray(m.v), false, m.h | 0, ctx.sideOfTeam(m.team === undefined ? -1 : m.team), m.w || 1); }
  // tir balistique vers un point (robots, et renvoi « baseball »)
  function ballistic(from, to, speed, out, g = 7) { const d = to.distanceTo(from), T = Math.max(0.4, d / speed); return out.copy(to).sub(from).divideScalar(T).setY((to.y - from.y) / T + 0.5 * g * T); }
  function shoot(from, vel) { const pw = Math.min(1, Math.max(0.3, 0.3 + (vel.length() - 14) / 40 * 0.7)); spawnFly(from, vel, true, 4, ctx.mySide(), pw); send({ t: 'fx', k: 'chick', h: 4, w: +pw.toFixed(2), team: ctx.myTeam(), p: [+from.x.toFixed(2), +from.y.toFixed(2), +from.z.toFixed(2)], v: [+vel.x.toFixed(2), +vel.y.toFixed(2), +vel.z.toFixed(2)] }); }
  function fire(from, vel) { spawnFly(from, vel, true, 5, ctx.mySide()); send({ t: 'fx', k: 'chick', h: 5, team: ctx.myTeam(), p: [+from.x.toFixed(2), +from.y.toFixed(2), +from.z.toFixed(2)], v: [+vel.x.toFixed(2), +vel.y.toFixed(2), +vel.z.toFixed(2)] }); }
  function throwFrom(from, to, k, team, err = 0.5, speed = 10) { if (CH.flying.length >= 12) return; _c.copy(to); _c.x += (Math.random() - 0.5) * 2 * err; _c.z += (Math.random() - 0.5) * 2 * err; _c.y -= 0.1; ballistic(from, _c, speed, _b, k === 4 ? 9.8 : 7); spawnFly(from, _b, true, k, ctx.sideOfTeam(team)); send({ t: 'fx', k: 'chick', h: k, team, p: [+from.x.toFixed(2), +from.y.toFixed(2), +from.z.toFixed(2)], v: [+_b.x.toFixed(2), +_b.y.toFixed(2), +_b.z.toFixed(2)] }); }
  function throwAuto() {
    if (ctx.arc()) { let best = null, bd = 1e9; camera.getWorldPosition(_a); for (const tg of ctx.targets()) { if (tg.side === ctx.mySide()) continue; const d = tg.vk.headPos(_c).distanceTo(_a); if (d < bd) { bd = d; best = tg; } } if (best) { _a.y += 0.1; throwFrom(_a.clone(), best.vk.headPos(new V3()), 4, ctx.myTeam(), 0.05, 34); } return; }
    if (!canUse()) return; if (!held[1]) { if (!grab(1)) return; } hv[1].set(0, 0, 0); release(1, true); }
  function feathers(p, k) { at(p); if (k === 5) { fx.sparks(p, 40); fx.burst(p, 26, [0xff6a10, 0xffc040, 0x802000], 3.2, 0.05, 0.9, true); sfx.wood(); sfx.thunder(); } else if (k === 4) { fx.sparks(p, 6); sfx.squish(); } else if (k === 3) { fx.burst(p, 30, RED, 2.6, 0.035, 1.2, true); sfx.squish(); } else if (k === 2) { fx.sparks(p, 16); sfx.armor(); } else if (k) { fx.splash(p, 8); sfx.squish(); } else { fx.burst(p, 26, WHITE, 2.4, 0.03, 1.3, false); sfx.chicken(0.5); } }
  function chickStep(dt, t) {
    const ok = canUse();
    nest.visible = ok;
    // dans la salle, le cageot reste à sa place (on va le chercher) ; sur un drakkar il est à côté de soi
    if (S.mode === 'hall') { _a.set(2.4, 0, -1.4); rig.worldToLocal(_a); nest.position.copy(_a); nest.quaternion.copy(rig.quaternion).invert(); } else { nest.position.set(0.46, 0, -0.3); nest.quaternion.identity(); }
    if (ok) {
      if (!sitter.visible && !held[0] && !held[1]) { CH.respawn -= dt; if (CH.respawn <= 0) { { const r = Math.random(); kind = r < 0.42 ? 0 : (r < 0.68 ? 3 : (r < 0.84 ? 1 : 2)); } sits.forEach((o, i) => { o.visible = i === kind; }); sitter.visible = true; fx.burst(sitter.getWorldPosition(_a), 8, WHITE, 1, 0.02, 0.6, false); } }
      sitter.rotation.z = Math.sin(t * 7) * 0.06; sitter.position.y = 0.69 + Math.abs(Math.sin(t * 3.1)) * 0.012;
      CH.bok -= dt; if (CH.bok <= 0 && sitter.visible) { CH.bok = 5 + Math.random() * 7; if (!kind) sfx.chicken(0.12); }
      if (sitter.visible) { // un coup de pagaie sur l'objet posé sur son support l'écrase ; pour le prendre, il faut l'attraper à la main
        const pts = ctx.padPts(); sitter.getWorldPosition(_b);
        for (let q = 0; q < 6; q++) if (pts[q] && pts[q].distanceTo(_b) < 0.26 && ctx.padSpeed(q > 2 ? 1 : 0) > 1.4) {
          feathers(_b, kind); if (kind === 3) fx.burst(_b, 40, RED, 3.4, 0.045, 1.4, true); cry(kind, 1.2); buzz(q > 2 ? 1 : 0, [[0.9, 70]]);
          setHud([{ t: kind === 3 ? 'ÉCRASÉE !' : 'ÉCRASÉ !', size: 80, color: '#ff9a5a' }], 0.9); sitter.visible = false; CH.respawn = 1.6; break;
        }
      }
      for (let i = 0; i < 2; i++) {
        hands[i].getWorldPosition(_a);
        if (dt > 0) { _b.copy(_a).sub(hp[i]).divideScalar(dt); if (_b.length() < 30) hv[i].lerp(_b, 0.45); } hp[i].copy(_a);
        const g = S.xr ? pad(i, 1) : false;
        if (g && !gripPrev[i] && sitter.visible && _a.distanceTo(sitter.getWorldPosition(_b)) < 0.34) grab(i);
        else if (!g && gripPrev[i] && held[i]) release(i, false);
        gripPrev[i] = g;
        if (held[i]) { held[i].rotation.z = Math.sin(t * 22) * 0.25; if (Math.random() < dt * 2) pulse(i, 0.25, 25); } // il se débat dans la main
        else if (sitter.visible && S.xr && _a.distanceTo(sitter.getWorldPosition(_b)) < 0.34 && Math.random() < dt * 6) pulse(i, 0.12, 15);
      }
    } else for (let i = 0; i < 2; i++) if (held[i]) { hands[i].remove(held[i]); held[i] = null; sitter.visible = true; }
    // poulets en vol
    for (let k = CH.flying.length - 1; k >= 0; k--) {
      const f = CH.flying[k]; f.t += dt; (f.pp || (f.pp = new V3())).copy(f.m.position); f.v.y -= (f.k === 4 ? 9.8 : (f.k === 5 ? 1.2 : 7)) * dt; f.m.position.addScaledVector(f.v, dt);
      // une flèche va vite : on teste tout le trajet parcouru pendant l'image, pas seulement le point d'arrivée
      const sd = (pt) => { _e.copy(f.m.position).sub(f.pp); const L = _e.lengthSq(); let u = L > 0 ? _f.copy(pt).sub(f.pp).dot(_e) / L : 0; u = Math.max(0, Math.min(1, u)); return _f.copy(f.pp).addScaledVector(_e, u).distanceTo(pt); };
      if (f.k === 4) f.m.lookAt(_c.copy(f.m.position).add(f.v)); else if (f.k === 2) f.m.rotation.x -= dt * 16; else { f.m.rotation.x -= dt * 13; f.m.rotation.z += dt * 5; if (f.k) f.m.rotation.y += dt * 9; }
      f.sq -= dt; if (f.sq <= 0) { f.sq = 0.09; if (!f.k) fx.burst(f.m.position, 1, WHITE, 0.5, 0.022, 0.7, false); else if (f.k === 5) fx.burst(f.m.position, 3, [0xff6a10, 0xffc040], 0.8, 0.04, 0.5, false); }
      let done = f.t > 7;
      const p = f.m.position, K = KINDS[f.k];
      // (0) mon propre objet, lancé en l'air : je peux taper dedans avec la pagaie, comme dans une balle
      f.bat = (f.bat || 0) - dt;
      if (!done && f.mine && f.side === ctx.mySide() && f.k < 4 && f.t > 0.22 && f.bat <= 0) {
        const pts = ctx.padPts(); let hitK = -1; for (let q = 0; q < 6; q++) if (pts[q] && pts[q].distanceTo(p) < 0.32) { hitK = q; break; }
        if (hitK >= 0) { const hand = hitK > 2 ? 1 : 0, spd = ctx.padSpeed(hand);
          if (spd > 1.3) {
            _d.copy(ctx.padVel(hand)).multiplyScalar(1.35); _d.y += 1.2; const sp = Math.max(5, _d.length());
            let best = null, ba = 0.6; for (const tg of ctx.targets()) { if (tg.side === ctx.mySide()) continue; tg.vk.headPos(_c).sub(p); const dd = _c.length(), ang = Math.acos(Math.max(-1, Math.min(1, _c.dot(_d) / (dd * _d.length() || 1)))); if (ang < ba) { ba = ang; best = tg; } }
            if (best) { best.vk.headPos(_c); _c.y -= 0.15; ballistic(p, _c, Math.max(sp, 9), f.v); } else f.v.copy(_d);
            f.pw = Math.min(1.5, Math.max(0.5, spd / 6)); f.bat = 0.35; f.t = 0.23; sfx.wood(); cry(f.k, 1.3); buzz(hand, [[1, 80]]); fx.sparks(p, 8); setHud([{ t: 'BIEN TAPÉ !', size: 80, color: '#ffd76a' }], 0.8);
            send({ t: 'fx', k: 'chick', h: f.k, w: +f.pw.toFixed(2), team: ctx.myTeam(), p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], v: [+f.v.x.toFixed(2), +f.v.y.toFixed(2), +f.v.z.toFixed(2)] });
          } }
      }
      // (1) l'objet vient d'un autre camp et arrive sur MOI : c'est moi qui décide (bouclier, pagaie ou figure)
      if (!done && f.t > 0.06 && ctx.amTarget() && f.side !== ctx.mySide()) {
        if (f.k === 4) { // flèche : pas de bouclier au tir à l'arc ; la tête fait bien plus mal que le corps
          camera.getWorldPosition(_c); const dh = sd(_c); _c.y -= 0.5;
          if (dh < 0.3) { feathers(p, 4); ctx.hitMe(Math.round(60 * f.pw), f.v, 0); done = true; } else if (sd(_c) < 0.4) { feathers(p, 4); ctx.hitMe(Math.round(K.dmg * f.pw), f.v, 0); done = true; }
        } else if (ctx.shieldPos(_c).distanceTo(p) < 0.48) { feathers(p, f.k); sfx.boing(); ctx.blockFx(_c, 0); done = true; } // bouclier : large, pour arrêter un poulet sans viser au millimètre
        else {
          const pts = ctx.padPts(); let hitK = -1; for (let q = 0; q < 6; q++) if (pts[q] && pts[q].distanceTo(p) < 0.34) { hitK = q; break; }
          if (hitK >= 0) {
            const hand = hitK > 2 ? 1 : 0;
            if (ctx.padSpeed(hand) > 1.3) { // coup de batte : l'objet repart chez l'ennemi
              const pvl = ctx.padVel(hand); _d.copy(f.v).multiplyScalar(-0.6).addScaledVector(pvl, 1.2); const sp = Math.max(6, _d.length());
              let best = null, ba = 0.9; for (const tg of ctx.targets()) { if (tg.side === ctx.mySide()) continue; tg.vk.headPos(_c).sub(p); const dd = _c.length(), ang = Math.acos(Math.max(-1, Math.min(1, _c.dot(_d) / (dd * _d.length() || 1)))); if (ang < ba) { ba = ang; best = tg; } }
              if (best) { best.vk.headPos(_c); _c.y -= 0.15; ballistic(p, _c, Math.max(sp, 10), f.v); } else f.v.copy(_d);
              f.side = ctx.mySide(); f.mine = true; f.t = 0; sfx.wood(); cry(f.k, 1.3); buzz(hand, [[1, 90]]); fx.sparks(p, 10); setHud([{ t: 'RENVOYÉ !', size: 84, color: '#ffd76a' }], 0.9); award('chicken');
              send({ t: 'fx', k: 'chick', h: f.k, team: ctx.myTeam(), p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], v: [+f.v.x.toFixed(2), +f.v.y.toFixed(2), +f.v.z.toFixed(2)] });
            } else { feathers(p, f.k); ctx.blockFx(_c.copy(p), hand); done = true; }
          } else {
            camera.getWorldPosition(_c); const dh = _c.distanceTo(p); _c.y -= 0.5;
            if (dh < 0.4 || _c.distanceTo(p) < 0.42) { feathers(p, f.k); ctx.hitMe(Math.round(K.dmg * f.pw), f.v, K.stain ? (dh < 0.4 ? 1 : 2) : 0); done = true; }
          }
        }
      }
      // (2) les robots ennemis et le mannequin : c'est celui qui simule l'objet qui décide
      if (!done && f.mine && f.t > 0.06) for (const tg of ctx.targets()) {
        if (tg.human || tg.side === f.side) continue;
        if (f.k === 4) { tg.vk.headPos(_c); tg.vk.torsoPos(_d); const hd = sd(_c) < 0.3; if (hd || sd(_d) < 0.42) { feathers(p, 4); ctx.chickHit(tg.id, f.v, Math.round((hd ? 60 : K.dmg) * f.pw), 0); if (f.side === ctx.mySide() || tg.id === 'dummy') award('chicken'); done = true; break; } continue; }
        if (tg.vk.shieldPos(_c).distanceTo(p) < 0.3) { feathers(p, f.k); sfx.boing(); ctx.parried(tg.id, _c); done = true; break; }
        tg.vk.headPos(_c); const dh = _c.distanceTo(p); tg.vk.torsoPos(_d);
        if (dh < 0.46 || _d.distanceTo(p) < 0.5) { feathers(p, f.k); ctx.chickHit(tg.id, f.v, Math.round(K.dmg * f.pw), K.stain ? (dh < 0.46 ? 1 : 2) : 0); if (f.side === ctx.mySide() || tg.id === 'dummy') award('chicken'); done = true; break; }
      }
      // (3) les autres joueurs : simple effet visuel, c'est eux qui décident chez eux
      if (!done && f.t > 0.1) for (const tg of ctx.targets()) { if (!tg.human || tg.side === f.side) continue; if (tg.vk.headPos(_c).distanceTo(p) < 0.4) { feathers(p, f.k); done = true; break; } }
      if (!done && p.y < (S.mode === 'hall' ? 0.1 : 0.05)) { if (S.mode === 'hall') feathers(p, f.k); else { at(p); fx.splash(p, 10); sfx.splash(0.5); sfx.chicken(0.3); } done = true; }
      if (done) { scene.remove(f.m); CH.flying.splice(k, 1); }
    }
  }
  function clearChickens() { for (const f of CH.flying) scene.remove(f.m); CH.flying.length = 0; }

  // ------------------------------------------------------------------ profil et progression (gardés dans le casque)
  const PR = { xp: 0, wins: 0, games: 0, hits: 0, chickens: 0, hair: -1, metal: 0, tuto: false, coins: 0, hat: 0, face: 0, ownH: [0], ownF: [0], name: '' };
  try { Object.assign(PR, JSON.parse(localStorage.getItem('drakkar-profil') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('drakkar-profil', JSON.stringify(PR)); } catch (e) {} };
  const XP = { hit: 2, chicken: 6, played: 15, win: 45, twin: 35, kill: 10 };
  const COINS = { hit: 1, chicken: 3, played: 5, win: 50, twin: 40, kill: 20 }; // pièces : tuer et gagner rapportent le plus
  const HAT_N = ['Casque', 'Bonnet de Noël', 'Couronne', 'Paille', 'Haut-de-forme', 'Pirate', 'Hélice'], HAT_P = [0, 150, 400, 120, 250, 100, 300];
  const FACE_N = ['Rien', 'Lunettes de soleil', 'Cache-œil', 'Nez rouge', 'Monocle', 'Moustache'], FACE_P = [0, 120, 90, 60, 200, 150];
  const NAME_A = ['Bjorn', 'Ragnar', 'Olaf', 'Sven', 'Freya', 'Ivar', 'Thor', 'Loki', 'Helga', 'Gunnar', 'Astrid', 'Erik'], NAME_B = ['le Rouge', 'Sans-Peur', 'Pagaie-Folle', 'le Barbu', 'Tape-Dur', 'le Terrible', 'Mange-Poulet', 'la Hache', 'Pied-Mouillé', 'Brise-Crâne'];
  function sendLook() { send({ t: 'look', l: [PR.hair < 0 ? 30 : PR.hair, PR.metal, PR.hat | 0, PR.face | 0], lv: levelOf(PR.xp) }); if (PR.name) send({ t: 'name', n: PR.name }); }
  function award(kind) {
    const before = levelOf(PR.xp); PR.xp += XP[kind] || 0; PR.coins = (PR.coins | 0) + (COINS[kind] || 0); if (kind === 'kill') setHud([{ t: '+20 pièces', size: 60, color: '#ffd76a' }], 1);
    if (kind === 'hit') PR.hits++; else if (kind === 'chicken') PR.chickens++; else if (kind === 'win' || kind === 'twin') { PR.wins++; PR.games++; } else if (kind === 'played') PR.games++;
    save(); const lv = levelOf(PR.xp);
    if (lv > before) {
      const news = []; METAL_LV.forEach((l, i) => { if (l > before && l <= lv) news.push('armure ' + METAL_NAMES[i].toLowerCase()); }); if (HAIR_LV.some(l => l > before && l <= lv)) news.push('nouvelle couleur de barbe');
      setTimeout(() => { sfx.levelup(); pulse(undefined, 0.8, 300); setHud([{ t: 'NIVEAU ' + lv + ' — ' + titleOf(lv) + ' !', size: 96, color: '#ffd76a' }, { t: news.length ? 'Débloqué au vestiaire : ' + news.join(', ') : 'Continue comme ça !', size: 44 }], 5); }, kind === 'hit' || kind === 'chicken' ? 0 : 3500);
      sendLook(); M.key = '';
    }
  }
  // ------------------------------------------------------------------ tutoriel joué (première visite, ou depuis le menu)
  const TB = { c: document.createElement('canvas'), on: false, step: 0, n: 0, last: '' };
  TB.c.width = 1024; TB.c.height = 300; TB.x = TB.c.getContext('2d'); TB.tex = new THREE.CanvasTexture(TB.c); TB.tex.colorSpace = THREE.SRGBColorSpace;
  TB.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.44), new THREE.MeshBasicMaterial({ map: TB.tex, transparent: true, toneMapped: false })); TB.mesh.position.set(0, 2.05, -1.55); TB.mesh.rotation.x = 0.12; TB.mesh.visible = false; rig.add(TB.mesh);
  const STEPS = [
    { say: 'Bienvenue, viking ! Pose une main par terre et pousse pour avancer. Ou sers-toi du stick gauche.', ev: 'move', n: 3 },
    { say: 'Va voir l\'ennemi au milieu de la salle et frappe-le à la tête avec ta pagaie. Plus tu tapes fort, plus ça fait mal.', ev: 'hit:h', n: 1 },
    { say: 'Va au cageot, attrape le poulet avec la gâchette latérale, et lance-le.', ev: 'throw', n: 1 },
    { say: 'Parfait. Va frapper le gros gong doré DRAKKARS pour lancer la partie.', ev: 'vote', n: 1 },
  ];
  function speak(t) { try { const sy = window.speechSynthesis; if (!sy) return; sy.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; u.rate = 1.05; u.pitch = 0.7; sy.speak(u); } catch (e) {} }
  function tutoDraw() {
    const st = STEPS[TB.step], key = TB.step + ':' + TB.n; if (key === TB.last) return; TB.last = key;
    const X = TB.x; X.clearRect(0, 0, 1024, 300); X.fillStyle = 'rgba(30,18,8,0.92)'; X.beginPath(); X.roundRect(4, 4, 1016, 292, 24); X.fill(); X.strokeStyle = '#c9963a'; X.lineWidth = 6; X.stroke();
    X.fillStyle = '#ffd76a'; X.font = 'bold 34px system-ui, sans-serif'; X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText('LEÇON ' + (TB.step + 1) + ' / ' + STEPS.length + (st.n > 1 ? '   —   ' + TB.n + ' / ' + st.n : ''), 40, 52);
    X.fillStyle = '#fff4d8'; X.font = '40px system-ui, sans-serif'; let line = '', y = 120; for (const w of st.say.split(' ')) { const t = line ? line + ' ' + w : w; if (X.measureText(t).width > 940 && line) { X.fillText(line, 40, y); line = w; y += 50; } else line = t; } X.fillText(line, 40, y);
    TB.tex.needsUpdate = true;
  }
  function tutoStart() { TB.on = true; TB.step = 0; TB.n = 0; TB.last = ''; TB.mesh.visible = true; tutoDraw(); speak(STEPS[0].say); closeMenu(); }
  function tutoStop(done) { TB.on = false; TB.mesh.visible = false; if (done) { PR.tuto = true; save(); } }
  function note(ev) {
    if (!TB.on || STEPS[TB.step].ev !== ev) return;
    TB.n++; pulse(undefined, 0.4, 40);
    if (TB.n >= STEPS[TB.step].n) {
      sfx.powerup(); TB.step++; TB.n = 0;
      if (TB.step >= STEPS.length) { tutoStop(true); setHud([{ t: 'Tu es prêt. Bon combat !', size: 80, color: '#ffd76a' }], 2.5); return; }
      speak(STEPS[TB.step].say);
    }
    tutoDraw();
  }

  // ------------------------------------------------------------------ menu
  // Un panneau devant soi (bouton A ou X) : on vise une case avec la manette, gâchette pour valider.
  const PW = 1.24, PH = 0.93, CW = 1024, CH_ = 768;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH_; const x = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true }));
  panel.visible = false; panel.renderOrder = 20; scene.add(panel);
  const laser = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, 1), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.75 })); laser.visible = false; scene.add(laser);
  const dot = new THREE.Mesh(S_(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false })); dot.visible = false; dot.renderOrder = 21; scene.add(dot);
  const M = { open: false, tab: 'look', hover: null, regions: [], key: '', trigPrev: [false, false], aPrev: [false, false], auto: false };
  const HELP = [
    ['RAMER', 'plonge la pagaie dans l\'eau le long du bateau et tire vers l\'arrière. Un seul côté : le bateau tourne.'],
    ['FRAPPER', 'un coup rapide de pagaie sur la tête, le corps ou les jambes (les jambes déséquilibrent).'],
    ['FRAPPER FORT', 'un coup mou ne fait rien ; plus tu tapes fort, plus ça fait de dégâts.'],
    ['LANCER', 'gâchette latérale près du cageot pour attraper le poulet, le poisson, la tomate ou la hache ; lance le bras et relâche.'],
    ['TAMBOUR', 'frappe le tambour devant toi : tes robots rament plus fort.'],
    ['SELFIE', 'main droite : bouton A (de face) ou B (de dos).'],
    ['CAMÉRA', 'bouton X : une caméra apparaît. Attrape-la, gâchette pour changer de vue, stick pour zoomer.'],
    ['MOUETTE', 'tombé à l\'eau, tu voles : gâchette pour avancer là où tu pointes.'],
    ['POUVOIRS', 'FOUDRE : les deux mains en l\'air une demi-seconde, puis abats-les. BOULE DE FEU : mains jointes devant la poitrine, puis pousse en avant. GÉANT : croise les bras, puis écarte-les d\'un coup. Un pouvoir toutes les 20 secondes.'],
    ['VOTE', 'gong doré DRAKKARS pour lancer. Les autres gongs : vikings par drakkar et robots. 20 secondes.'],
    ['MENU', 'bouton Y : personnage, boutique et commandes.'],
    ['BOUCLIER', 'il est sanglé à ta main gauche : mets-le entre toi et le coup.'],
  ];
  function rr(X, Y, W, H, r, fill, stroke) { x.beginPath(); x.roundRect(X, Y, W, H, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 5; x.stroke(); } }
  function btn(id, X, Y, W, H, label, opt = {}) {
    const hot = M.hover === id;
    rr(X, Y, W, H, 18, opt.gold ? (hot ? '#ffe27a' : '#e0a82a') : (opt.on ? (hot ? '#7fd08a' : '#4a9a58') : (hot ? '#7a5a34' : '#4a3620')), hot ? '#ffffff' : '#c9963a');
    x.fillStyle = opt.gold ? '#2a1808' : '#fff4d8'; x.font = 'bold ' + (opt.size || 40) + 'px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, X + W / 2, Y + H / 2 + 2);
    M.regions.push({ id, X, Y, W, H });
  }
  function label(t, X, Y, size = 38, color = '#f4e6c4', align = 'left', bold = false) { x.fillStyle = color; x.font = (bold ? 'bold ' : '') + size + 'px system-ui, sans-serif'; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(t, X, Y); }
  function wrap(t, X, Y, maxW, size, lh) { x.font = size + 'px system-ui, sans-serif'; x.textAlign = 'left'; x.fillStyle = '#f4e6c4'; let line = '', n = 0; for (const w of t.split(' ')) { const test = line ? line + ' ' + w : w; if (x.measureText(test).width > maxW && line) { x.fillText(line, X, Y + n * lh); line = w; n++; } else line = test; } x.fillText(line, X, Y + n * lh); return n + 1; }
  function draw() {
    const st = S.st, s = st ? st.settings : { crew: 1, bots: true, level: 1 };
    const key = [PR.xp, PR.coins, PR.hat, PR.face, PR.name, PR.hair, PR.metal, M.tab, M.hover, s.boats, s.coop, s.crew, s.bots, s.level, st && st.phase, st && st.votes && st.votes.boats, st && st.votes && st.votes.table, ...Object.values(ctx.G || {})].join('|');
    if (key === M.key) return; M.key = key; M.regions.length = 0;
    x.clearRect(0, 0, CW, CH_); rr(4, 4, CW - 8, CH_ - 8, 28, 'rgba(30,18,8,0.95)', '#c9963a');
    btn('tab:look', 24, 26, 236, 78, 'PERSONNAGE', { on: M.tab === 'look', size: 28 });
    btn('tab:help', 270, 26, 236, 78, 'COMMANDES', { on: M.tab === 'help', size: 28 });
    btn('tab:set', 516, 26, 262, 78, 'GRAPHISMES', { on: M.tab === 'set', size: 28 });
    btn('close', 794, 26, 206, 78, 'FERMER ✕', { size: 30 });
    if (M.tab === 'set') {
      const L = [['noise', 'Textures de détail'], ['normal', 'Relief des matières'], ['rough', 'Rugosité variable'], ['ao', 'Ombrage des creux'], ['hdri', 'Reflets du ciel'], ['shadows', 'Ombres douces'], ['refl', 'Reflet sur l\'eau'], ['sss', 'Lumière sous la peau'], ['parts', 'Particules'], ['rays', 'Rayons de soleil'], ['grade', 'Couleurs cinéma']];
      label('Coupe un effet si l\'image saccade dans le casque.', 40, 140, 30, '#ffd76a');
      L.forEach(([k, t], i) => { const cx = i % 2, r = Math.floor(i / 2), X = 40 + cx * 480, Y = 176 + r * 92; label(t, X, Y + 38, 32); btn('gx:' + k, X + 330, Y, 130, 74, ctx.G[k] ? 'OUI' : 'NON', { on: !!ctx.G[k], size: 34 }); });
      label('Flou de mouvement : volontairement absent, il rend malade en VR.', 40, 742, 26, '#c9b48a');
    } else if (M.tab === 'zzz') {
      const nb = s.boats || 2, R = (k) => 122 + k * 84;
      label('Drakkars sur l\'eau', 50, R(0) + 36, 38);
      btn('boats-', 600, R(0), 100, 72, '−', { size: 58 }); label(String(nb), 755, R(0) + 38, 60, '#ffd76a', 'center', true); btn('boats+', 810, R(0), 100, 72, '+', { size: 58 });
      label('Vikings par drakkar', 50, R(1) + 36, 38);
      btn('crew-', 600, R(1), 100, 72, '−', { size: 58 }); label(String(Math.min(s.crew, Math.floor(12 / nb))), 755, R(1) + 38, 60, '#ffd76a', 'center', true); btn('crew+', 810, R(1), 100, 72, '+', { size: 58 });
      label('Les joueurs sont', 50, R(2) + 36, 38);
      btn('coop', 440, R(2), 470, 72, s.coop ? 'ENSEMBLE contre les robots' : 'ADVERSAIRES', { on: !!s.coop, size: 32 });
      label('Robots pour compléter', 50, R(3) + 36, 38);
      btn('bots', 600, R(3), 310, 72, s.bots ? 'OUI' : 'NON', { on: s.bots, size: 40 });
      label('Force des robots', 50, R(4) + 36, 38);
      btn('level', 600, R(4), 310, 72, ctx.levels[s.level] + '  ▸', { size: 36 });
      label(st && st.phase === 'vote' ? 'Vote en cours : drakkars ' + st.votes.boats + ' · table ' + st.votes.table : 'Choisis ton jeu (vote de 20 secondes) :', 50, 566, 32, '#ffd76a');
      btn('go', 40, 594, 462, 142, 'LES DRAKKARS', { gold: true, size: 50 });
      btn('table', 522, 594, 462, 142, 'LA TABLE AUX BOUTONS', { gold: true, size: 38 });
    } else if (M.tab === 'look') {
      const lv = levelOf(PR.xp), base = (lv - 1) * (lv - 1) * 60, next = lv * lv * 60;
      label('Niveau ' + lv + ' — ' + titleOf(lv), 44, 150, 46, '#ffd76a', 'left', true);
      rr(520, 132, 460, 36, 12, '#2a1c0e', '#c9963a'); rr(524, 136, Math.max(8, 452 * (PR.xp - base) / (next - base)), 28, 9, '#e0a82a');
      label(PR.wins + ' victoire' + (PR.wins > 1 ? 's' : '') + ' · ' + PR.games + ' parties · ' + PR.hits + ' coups · ' + PR.chickens + ' lancers réussis', 44, 206, 28, '#d8c8a8');
      label('pièces illimitées (essai)', 980, 206, 30, '#ffd76a', 'right', true);
      label('Barbe', 44, 268, 28);
      for (let i = -1; i < HAIRS.length; i++) {
        const X = 150 + (i + 1) * 84, ok = true, id = 'hair:' + i, hot = M.hover === id;
        rr(X, 238, 74, 60, 12, i < 0 ? '#4a3620' : '#' + HAIRS[i].toString(16).padStart(6, '0'), PR.hair === i ? '#ffffff' : (hot ? '#ffe27a' : '#c9963a'));
        if (i < 0) label('auto', X + 37, 268, 22, '#fff4d8', 'center');
        if (!ok) { rr(X, 238, 74, 60, 12, 'rgba(10,6,2,0.72)'); label('niv ' + HAIR_LV[i], X + 37, 268, 20, '#ffd76a', 'center', true); } else M.regions.push({ id, X, Y: 238, W: 74, H: 60 });
        if (PR.hair === i) label('✓', X + 37, 268, 36, i === 2 ? '#2a1808' : '#ffffff', 'center', true);
      }
      label('Métal', 44, 344, 28);
      for (let i = 0; i < METALS.length; i++) {
        const X = 150 + i * 168, ok = true, id = 'metal:' + i, hot = M.hover === id, col = new THREE.Color(0xa9b4be).multiply(new THREE.Color(METALS[i]));
        rr(X, 314, 156, 60, 12, '#' + col.getHexString(), PR.metal === i ? '#ffffff' : (hot ? '#ffe27a' : '#c9963a'));
        label(METAL_NAMES[i], X + 78, 344, 26, '#1a1008', 'center', true);
        if (!ok) { rr(X, 314, 156, 60, 12, 'rgba(10,6,2,0.72)'); label('niveau ' + METAL_LV[i], X + 78, 344, 24, '#ffd76a', 'center', true); } else M.regions.push({ id, X, Y: 314, W: 156, H: 60 });
      }
      // boutique : chapeaux et accessoires, achetés avec les pièces gagnées
      const shop = (title, names, prices, own, cur, key, Y) => {
        label(title, 44, Y + 44, 28); const W = Math.floor(830 / names.length) - 6;
        names.forEach((n, i) => { const X = 150 + i * (W + 6), has = own.includes(i), id = key + ':' + i, hot = M.hover === id;
          rr(X, Y, W, 88, 12, cur === i ? '#4a9a58' : (has ? '#4a3620' : '#2a1c0e'), hot ? '#ffffff' : '#c9963a');
          const parts = n.split(' '); label(parts[0], X + W / 2, Y + 24, 20, '#fff4d8', 'center', true); if (parts.length > 1) label(parts.slice(1).join(' '), X + W / 2, Y + 46, 18, '#fff4d8', 'center');
          label(cur === i ? 'porté' : (has ? 'à toi' : prices[i] + ' p.'), X + W / 2, Y + 70, 20, has ? '#bfe3a0' : '#ffd76a', 'center', true);
          M.regions.push({ id, X, Y, W, H: 88 }); });
      };
      shop('Tête', HAT_N, HAT_P, PR.ownH, PR.hat | 0, 'hat', 392);
      shop('Visage', FACE_N, FACE_P, PR.ownF, PR.face | 0, 'face', 496);
      label('Nom : ' + (PR.name || 'celui du casque'), 44, 640, 30);
      btn('name', 560, 606, 424, 68, 'AUTRE NOM AU HASARD ↻', { size: 28 });
      label('Tuer un ennemi : 20 pièces · gagner : 50 · les autres voient ta tenue à la partie suivante.', 44, 712, 22, '#d8c8a8');
    } else {
      btn('tuto', 640, 664, 344, 76, 'REFAIRE LE TUTORIEL', { gold: true, size: 28 });
      label('Sons : Oculus Audio Pack 01, Oculus VR, CC BY 4.0', 44, 704, 22, '#a89878');
      let y = 142; x.textBaseline = 'middle';
      for (const [k, t] of HELP) { label(k, 44, y, 30, '#ffd76a', 'left', true); const n = wrap(t, 240, y, 740, 22, 24); y += Math.max(1, n) * 24 + 7; }
    }
    tex.needsUpdate = true;
  }
  function openMenu(tab) {
    if (S.mode !== 'hall' || S.spec) return;
    M.open = true; if (tab) M.tab = tab; M.key = ''; M.hover = null;
    camera.getWorldPosition(_a); camera.getWorldDirection(_b); _b.y = 0; if (_b.lengthSq() < 0.01) _b.set(0, 0, -1); _b.normalize();
    panel.position.copy(_a).addScaledVector(_b, 1.15); panel.position.y = Math.max(1.0, _a.y - 0.12);
    panel.lookAt(_a.x, panel.position.y, _a.z); panel.visible = true; sfx.pop(); draw(); note('menu');
  }
  function closeMenu() { M.open = false; panel.visible = laser.visible = dot.visible = false; }
  function toggleMenu() { if (M.open) closeMenu(); else openMenu(); }
  function click(id) {
    if (!id) return; sfx.click();
    if (id === 'close') { sfx.uiback(); return closeMenu(); }
    if (id === 'tuto') return tutoStart();
    if (id === 'name') { PR.name = NAME_A[Math.floor(Math.random() * NAME_A.length)] + ' ' + NAME_B[Math.floor(Math.random() * NAME_B.length)]; save(); sendLook(); M.key = ''; return draw(); }
    if (id.startsWith('hat:') || id.startsWith('face:')) {
      const hat = id[0] === 'h', i = +id.split(':')[1], own = hat ? PR.ownH : PR.ownF, price = (hat ? HAT_P : FACE_P)[i];
      PR.coins = 999999; // pièces illimitées pendant la période d'essai
      if (!own.includes(i)) { if (PR.coins < price) { sfx.uiback(); setHud([{ t: 'Il te manque ' + (price - PR.coins) + ' pièces', size: 56, color: '#ff9a5a' }], 1.5); return; } PR.coins -= price; own.push(i); sfx.coin(); sfx.powerup(); }
      if (hat) PR.hat = i; else PR.face = i; save(); sendLook(); ctx.lookChanged(); M.key = ''; return draw();
    }
    if (id.startsWith('hair:')) { PR.hair = +id.slice(5); save(); sendLook(); ctx.lookChanged(); sfx.coin(); M.key = ''; return draw(); }
    if (id.startsWith('metal:')) { PR.metal = +id.slice(6); save(); sendLook(); ctx.lookChanged(); sfx.coin(); M.key = ''; return draw(); }
    if (id.startsWith('gx:')) { const k = id.slice(3); ctx.G[k] = !ctx.G[k]; ctx.gfxApply(); sfx.coin(); M.key = ''; return draw(); }
    if (id.startsWith('tab:')) { M.tab = id.slice(4); M.key = ''; return draw(); }
    ctx.action(id); if (id === 'go' || id === 'table') closeMenu();
  }
  function menuStep(dt) {
    if (S.xr) {
      { const a = pad(0, 5); if (a && !M.aPrev[0] && S.mode === 'hall') toggleMenu(); M.aPrev[0] = a; } // bouton Y (main gauche)
      if (!M.auto && S.mode === 'hall' && S.st) { M.auto = true; sendLook(); if (!PR.tuto) tutoStart(); }
    }
    if (TB.on && S.mode !== 'hall') tutoStop(false);
    if (!M.auto && !S.xr && S.st) { M.auto = true; sendLook(); }
    if (!M.open) return;
    if (S.mode !== 'hall') return closeMenu();
    let hover = null, hand = -1;
    if (S.xr) for (let i = 0; i < 2 && !hover; i++) {
      hands[i].getWorldPosition(_a); _b.set(0, 0, -1).applyQuaternion(hands[i].getWorldQuaternion(_q)).add(_a);
      panel.worldToLocal(_c.copy(_a)); panel.worldToLocal(_d.copy(_b)); _d.sub(_c);
      if (Math.abs(_d.z) < 1e-4) continue; const k = -_c.z / _d.z; if (k < 0 || k > 6) continue;
      const lx = _c.x + _d.x * k, ly = _c.y + _d.y * k; if (Math.abs(lx) > PW / 2 || Math.abs(ly) > PH / 2) continue;
      const px = (lx / PW + 0.5) * CW, py = (0.5 - ly / PH) * CH_;
      const r = M.regions.find(r => px >= r.X && px <= r.X + r.W && py >= r.Y && py <= r.Y + r.H);
      hand = i; _b.set(lx, ly, 0.004); panel.localToWorld(_b); dot.position.copy(_b); dot.visible = true;
      laser.position.copy(_a).lerp(_b, 0.5); laser.scale.set(1, 1, _a.distanceTo(_b)); laser.lookAt(_b); laser.visible = true;
      hover = r ? r.id : '';
    }
    if (hand < 0) { laser.visible = dot.visible = false; }
    const h = hover || null;
    if (h !== M.hover) { M.hover = h; if (h && hand >= 0) pulse(hand, 0.25, 20); }
    draw();
    for (let i = 0; i < 2; i++) { const tr = S.xr ? pad(i, 0) : false; if (tr && !M.trigPrev[i] && i === hand && M.hover) { pulse(i, 0.8, 50); click(M.hover); } M.trigPrev[i] = tr; }
  }
  function step(dt, t) { chickStep(dt, t); menuStep(dt); }
  const look = () => [PR.hair < 0 ? 30 : PR.hair, PR.metal, PR.hat | 0, PR.face | 0];
  return { fire, throwFrom, shoot, holding: (i) => !!held[i], step, onFx, throwAuto, toggleMenu, openMenu, closeMenu, click, clearChickens, M, CH, PR, TB, award, note, tutoStart, look, sendLook };
}
