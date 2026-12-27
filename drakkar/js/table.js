// LA TABLE AUX BOUTONS ROUGES — jeu de chance au tour par tour : chacun sur sa chaise au-dessus de l'eau.
// À son tour, on appuie sur UN bouton, n'importe où sur la table. La plupart ne font rien ; certains donnent un bouclier,
// lancent la foudre sur un autre… ou ouvrent la trappe. Le dernier assis gagne.
import * as THREE from 'three';
import { Viking, quatFromDir } from './viking.js';
import { Board } from './world.js';
import { toon, VCOL, VMETAL, bake, M4, woodTex } from './gfx.js';
import { sfx } from './audio.js';

const PY = 2.4;                       // hauteur du plancher au-dessus de l'eau
const BX = [-0.36, -0.12, 0.12, 0.36], BY = 0.955, BZ = -0.52;   // quatre boutons devant chaque chaise, plus deux vers le centre : six par joueur
const V3 = THREE.Vector3;
const LABEL = { gone: ['PARTI', '#d8c8a8'], none: ['RIEN', '#d8c8a8'], shield: ['BOUCLIER !', '#7fd0ff'], zap: ['FOUDRE !', '#ffe14a'], fall: ['TRAPPE !', '#ff6a5a'] };

export function createTable(ctx) {
  const { S, rig, camera, hands, fx, seaG } = ctx;
  const T = { group: null, seats: [], N: 0, R: 1.7, vik: new Map(), my: -1, out: false, events: [], time: 0, deadline: 0, round: 0, sent: false, lastTick: -1, shark: null, active: false, btn: [], deal: 0, turn: null };
  const mats = {};
  const wood = () => mats.w || (mats.w = new THREE.MeshStandardMaterial({ map: woodTex(0x8a5c30, 0x3a2010, [5, 5]), roughness: 0.85 }));
  const red = () => mats.r || (mats.r = new THREE.MeshStandardMaterial({ color: 0xe01818, roughness: 0.3, emissive: 0x500000 }));
  const usedM = () => mats.u || (mats.u = new THREE.MeshStandardMaterial({ color: 0x3a1010, roughness: 0.8 }));
  // position d'un bouton dans le repère de sa chaise
  function btnLocal(id, out) { const k = id % 6; if (k < 4) return out.set(BX[k], BY, BZ); return out.set(k === 4 ? -0.15 : 0.15, BY, -(T.R - (T.R - 0.42) * 0.5)); }
  function btnWorld(id, out) { btnLocal(id, out); return toWorld(Math.floor(id / 6), out.x, out.y, out.z, out); }
  const fists = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), toon(0xf2b98f)); m.visible = false; return m; });
  hands[0].add(fists[0]); hands[1].add(fists[1]);
  const _a = new V3(), _b = new V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'); const _c = new V3();

  function seatXf(i) { const a = i / T.N * Math.PI * 2; return { x: Math.sin(a) * T.R, z: Math.cos(a) * T.R, a }; }
  function toWorld(i, lx, ly, lz, out) { const s = seatXf(i), c = Math.cos(s.a), sn = Math.sin(s.a); return out.set(s.x + lx * c + lz * sn, PY + ly, s.z - lx * sn + lz * c); }
  function yawQ(i, out) { _e.set(0, seatXf(i).a, 0); return out.setFromEuler(_e); }
  function at(delay, fn) { T.events.push({ t: T.time + delay, fn }); }

  function seatedPose(i, target, k) { // pose d'un viking assis (k : 0..1 avancée de la main droite vers le bouton visé)
    const q = yawQ(i, _q), a = [];
    toWorld(i, 0, 1.24 + Math.sin(T.time * 1.6 + i) * 0.008, 0.02 - (target ? k * 0.18 : 0), _a); a.push(_a.x, _a.y, _a.z, q.x, q.y, q.z, q.w);
    for (const sg of [-1, 1]) {
      toWorld(i, sg * 0.22, 0.99, -0.38, _a);
      if (sg === 1 && target) { _a.lerp(target, k); _a.y += Math.sin(k * Math.PI) * 0.12 + 0.06 * k; }
      a.push(_a.x, _a.y, _a.z, q.x, q.y, q.z, q.w);
    }
    return a;
  }

  function build(st) {
    dispose();
    const seats = st.tbl.seats; T.N = seats.length; T.R = Math.max(1.55, T.N * 0.4 + 0.35);
    const g = T.group = new THREE.Group(); seaG.add(g);
    const R = T.R, Rt = R - 0.42, Rd = R + 1.05;
    // plateforme sur pilotis + table
    // pas de plancher : juste une poutre en anneau sous les chaises et quelques traverses, pour voir l'eau et les requins sous ses pieds
    const deck = new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 6, 28), wood()); deck.rotation.x = Math.PI / 2; deck.position.y = PY - 0.1; g.add(deck);
    for (let k = 0; k < 4; k++) { const bm = new THREE.Mesh(new THREE.BoxGeometry(2 * R, 0.08, 0.1), wood()); bm.position.y = PY - 0.1; bm.rotation.y = k * Math.PI / 4; g.add(bm); }
    const parts = [
      [new THREE.CylinderGeometry(Rt, Rt, 0.09, 28), 0x9a6a3a, M4(0, PY + 0.9, 0)],
      [new THREE.TorusGeometry(Rt, 0.045, 6, 28), 0x4e2e14, M4(0, PY + 0.9, 0, Math.PI / 2)],
      [new THREE.CylinderGeometry(0.22, 0.34, 0.86, 10), 0x4e2e14, M4(0, PY + 0.43, 0)],
      [new THREE.TorusGeometry(Rd, 0.07, 6, 28), 0x4e2e14, M4(0, PY, 0, Math.PI / 2)],
    ];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; parts.push([new THREE.CylinderGeometry(0.14, 0.18, PY + 1.2, 7), 0x4e2e14, M4(Math.sin(a) * (Rd - 0.3), (PY - 1.2) / 2 - 0.1, Math.cos(a) * (Rd - 0.3), 0, 0, 0)]); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; parts.push([new THREE.CylinderGeometry(0.05, 0.05, Rd * 2.2, 5), 0x3a2010, M4(0, PY * 0.45, 0, Math.PI / 2 - 0.5, a, 0)]); }
    for (let i = 0; i < T.N; i++) { // chaises
      const s = seatXf(i);
      const chair = [[new THREE.BoxGeometry(0.5, 0.06, 0.46), 0x7a4a22, M4(0, 0.46, 0.05)], [new THREE.BoxGeometry(0.5, 0.75, 0.06), 0x7a4a22, M4(0, 0.82, 0.3)], [new THREE.BoxGeometry(0.56, 0.08, 0.08), 0x4e2e14, M4(0, 1.22, 0.3)]];
      for (const sx of [-0.21, 0.21]) for (const sz of [-0.14, 0.26]) chair.push([new THREE.CylinderGeometry(0.03, 0.03, 0.46, 5), 0x4e2e14, M4(sx, 0.23, sz)]);
      const m = M4(s.x, PY, s.z, 0, s.a, 0);
      for (const c of chair) parts.push([c[0], c[1], m.clone().multiply(c[2])]);
    }
    const st2 = new THREE.Mesh(bake(parts), VCOL); st2.castShadow = true; g.add(st2);
    T.seats = seats.map((s, i) => {
      const x = seatXf(i), sg = new THREE.Group(); sg.position.set(x.x, PY, x.z); sg.rotation.y = x.a; g.add(sg);
      const trap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.8), new THREE.MeshStandardMaterial({ color: 0x2a180a, roughness: 0.9 })); trap.geometry.translate(0, 0, -0.4); trap.position.set(0, 0.012, 0.52); sg.add(trap);
      const label = new Board(1.0, 0.3, 512, 154); label.mesh.position.set(0, 2.2, 0.1); label.mesh.rotation.y = Math.PI; label.mesh.visible = false; sg.add(label.mesh);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), VMETAL); shield.geometry = bake([[new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), 0x7fd0ff, M4(0, 0, 0, Math.PI / 2)], [new THREE.SphereGeometry(0.05, 8, 6), 0xe0b030, M4(0, 0, -0.02)]]); shield.position.set(0, 1.95, 0); shield.visible = false; sg.add(shield);
      return { id: s.id, name: s.name, human: s.human, pid: s.pid, alive: true, sg, trap, label, shield, target: null, pk: 0, trapK: 0, trapOpen: false, labelUntil: 0 };
    });
    // les boutons : six par joueur, tout autour de la table
    const nb = st.tbl.nb, bg = new THREE.SphereGeometry(0.07, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), bases = [];
    T.btn = [];
    for (let id = 0; id < nb; id++) { const m = new THREE.Mesh(bg, red()); btnWorld(id, m.position); m.position.y -= 0.025; m.userData.y = m.position.y; g.add(m); T.btn.push(m); bases.push([new THREE.CylinderGeometry(0.08, 0.09, 0.035, 12), 0x2a2a2e, M4(m.position.x, m.position.y - 0.015, m.position.z)]); }
    g.add(new THREE.Mesh(bake(bases), VCOL));
    T.laser = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 1), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.7 })); T.laser.visible = false; g.add(T.laser); T.aim = -1; T.trigPrev = [false, false];
    T.vik.clear(); T.my = -1;
    T.seats.forEach((s, i) => {
      if (s.id === 'p' + S.id) { T.my = i; return; }
      const vk = new Viking({ team: i % 2, name: s.name, seed: s.human ? s.pid : i * 5 + 2, look: s.look });
      vk.floorY = PY; vk.legs.visible = false; vk.seated = true; vk.setTools(false); vk.setPose(seatedPose(i, null, 0), true); g.add(vk.root); T.vik.set(s.id, vk);
    });
    // panneau central (tourne vers le joueur)
    T.center = new Board(1.5, 0.75, 768, 384); T.center.mesh.position.set(0, PY + 2.3, 0); g.add(T.center.mesh);
    // éclair
    T.bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1, 5), new THREE.MeshBasicMaterial({ color: 0xfff6a0, fog: false, toneMapped: false })); T.bolt.visible = false; g.add(T.bolt);
    T.out = false; T.events.length = 0; T.sent = false; T.round = 0; T.turn = null; T.deal = st.tbl.deal; T.active = true;
    seaG.userData.sharks.forEach((sh, i) => { sh.cx = 0; sh.cz = 0; sh.r = T.R * 0.5 + 0.8 + i * 0.9; sh.t = 99999; sh.f.visible = true; });
  }
  function dispose() {
    if (T.group) { for (const vk of T.vik.values()) vk.dispose(); seaG.remove(T.group); T.group = null; }
    T.vik.clear(); T.seats = []; T.active = false; T.events.length = 0;
    seaG.userData.sharks.forEach((sh) => { sh.t = 0; sh.f.visible = false; });
    fists.forEach(f => { f.visible = false; });
  }
  function sitMe() {
    const x = seatXf(T.my); seaG.add(rig); rig.position.set(x.x, PY, x.z); rig.rotation.set(0, x.a, 0); T.out = false; S.skip = 3;
    ctx.raft.visible = false;
  }

  function begin(st) {
    ctx.fadeThen(() => {
      ctx.clearMatch(); build(st);
      S.mode = 'table'; ctx.setEnv('sea'); ctx.shadowFocus(0, 0);
      ctx.paddles.forEach(p => { p.visible = false; }); ctx.mini.root.visible = false; ctx.hpBar.visible = false;
      if (S.spec || T.my < 0) { ctx.scene.add(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); }
      else { sitMe(); fists.forEach(f => { f.visible = true; }); }
      sfx.horn(); onState(st);
      ctx.setHud([{ t: 'LA TABLE AUX BOUTONS ROUGES', size: 76, color: '#ffd76a' }, { t: 'Chacun son tour : appuie sur un bouton, n\'importe où sur la table.', size: 42 }, { t: 'Le dernier assis gagne !', size: 42 }], 5);
    });
  }
  function leave() { ctx.fadeThen(() => { dispose(); ctx.returnToHall(); }); }

  function onState(st) {
    if (!T.active || !st.tbl) return;
    const tb = st.tbl;
    if (tb.deal !== T.deal) { T.deal = tb.deal; sfx.pop(); ctx.setHud([{ t: 'Nouveaux boutons !', size: 70, color: '#ffd76a' }], 1.6); }
    tb.used.forEach((u, id) => { const m = T.btn[id]; if (!m) return; m.material = u ? usedM() : red(); m.position.y = m.userData.y - (u ? 0.04 : 0); });
    if (tb.stage === 'turn' && (tb.turn !== T.turn || tb.round !== T.round)) {
      T.turn = tb.turn; T.round = tb.round; T.sent = false; T.lastTick = -1; T.deadline = T.time + tb.ms / 1000;
      if (T.my >= 0 && !T.out && T.seats[T.my].id === tb.turn) { ctx.setHud([{ t: 'À TOI !', size: 120, color: '#ffd76a' }, { t: 'Vise un bouton et appuie sur la gâchette (ou touche-le)', size: 44 }], 2.5); ctx.pulse(undefined, 0.8, 150); sfx.tick(); }
    }
    tb.seats.forEach((s, i) => { const l = T.seats[i]; if (l) { l.shield.visible = s.shield && s.alive; l.aliveSrv = s.alive; } });
  }
  function myTurn() { const tb = S.st && S.st.tbl; return !!(T.active && tb && tb.stage === 'turn' && T.my >= 0 && !T.out && T.seats[T.my].id === tb.turn && !T.sent); }
  function pressLocal(id) {
    if (!myTurn() || !T.btn[id] || S.st.tbl.used[id]) return;
    T.sent = true; ctx.send({ t: 'press', b: id }); sfx.lever(); ctx.pulse(undefined, 0.9, 70);
    T.btn[id].position.y = T.btn[id].userData.y - 0.04;
  }
  function onPress() {}

  function fall(i) {
    const s = T.seats[i]; if (!s) return;
    s.trapOpen = true; s.alive = false; s.shield.visible = false; sfx.crack();
    const splash = (pos) => {
      pos.y = 0.1; fx.splash(pos, 40); sfx.splash(1.6);
      T.shark = { x: pos.x, z: pos.z, until: T.time + 5 };
      at(0.5, () => { if (fx.gore) { fx.blood(pos, 46); fx.stain(pos.x, pos.z, 1.3, 0.03, 16); } else fx.confettiAt(pos, 20); sfx.chomp(); });
      at(1.0, () => { if (fx.gore) fx.blood(pos, 30); sfx.chomp(); });
    };
    if (i === T.my) {
      T.out = true; ctx.pulse(undefined, 1, 300); sfx.scream(); fists.forEach(f => { f.visible = false; });
      ctx.fadeThen(() => {
        if (!T.active) return;
        const x = seatXf(i); splash(new V3(x.x, 0, x.z));
        ctx.scene.add(rig); rig.position.set(Math.sin(x.a) * (T.R + 6.5), 0.12, Math.cos(x.a) * (T.R + 6.5)); rig.rotation.set(0, x.a, 0); ctx.raft.visible = true; S.skip = 3;
        ctx.setHud([{ t: 'PLOUF !', size: 120, color: '#9fd0ff' }, { t: fx.gore ? 'Les requins t\'ont croqué. Regarde la suite depuis ton radeau.' : 'Tu es tombé à l\'eau. Regarde la suite depuis ton radeau.', size: 42 }], 4);
      });
    } else { const vk = T.vik.get(s.id); if (vk) vk.drop(fx, splash); }
  }
  function zap(i) {
    const x = seatXf(i); _a.set(x.x, PY + 1.3, x.z);
    T.bolt.visible = true; T.bolt.position.set(x.x, PY + 1.3 + 9, x.z); T.bolt.scale.set(1, 18, 1); T.boltUntil = T.time + 0.3;
    fx.sparks(_a, 30); sfx.thunder(); ctx.flash(0xffffff, 0.5);
  }
  function onRes(m) {
    if (!T.active) return;
    const name = (id) => { const s = T.seats.find(x => x.id === id); return s ? s.name : '?'; };
    const i = T.seats.findIndex(s => s.id === m.seat), s = T.seats[i], lb = LABEL[m.out] || LABEL.none;
    if (m.b >= 0 && T.btn[m.b]) { const bm = T.btn[m.b]; bm.material = usedM(); bm.position.y = bm.userData.y - 0.04; if (s && i !== T.my) { s.target = btnWorld(m.b, new V3()); s.pk = 0; } }
    if (i !== T.my) sfx.click();
    if (s && m.out !== 'gone') { s.label.set([{ t: m.out === 'zap' && m.target ? 'FOUDRE → ' + name(m.target) : lb[0], size: 70, color: lb[1] }]); s.label.mesh.visible = true; s.labelUntil = T.time + 3.2; if (m.out === 'shield') s.shield.visible = true; }
    if (i === T.my) {
      const txt = { none: 'Rien… ouf.', shield: 'Un bouclier ! Il te sauvera une fois.', zap: 'La foudre va frapper ' + (m.target ? name(m.target) : 'personne') + ' !', fall: 'LA TRAPPE !' }[m.out];
      if (txt) ctx.setHud([{ t: txt, size: 64, color: lb[1] }], 2.4);
      if (m.out === 'shield') sfx.magic(); else if (m.out === 'fall') sfx.buzzer(); else if (m.out === 'none') sfx.tink();
    } else if (m.out === 'fall') sfx.buzzer();
    if (m.out === 'zap' && m.target) { const ti = T.seats.findIndex(x => x.id === m.target); at(0.7, () => zap(ti)); }
    for (const id of m.saved) { const k = T.seats.findIndex(x => x.id === id); at(1.3, () => { const x = T.seats[k]; if (!x) return; x.shield.visible = false; fx.sparks(x.shield.getWorldPosition(new V3()), 26); sfx.clang(); x.label.set([{ t: 'SAUVÉ PAR LE BOUCLIER', size: 44, color: '#7fd0ff' }]); x.label.mesh.visible = true; x.labelUntil = T.time + 3; if (k === T.my) ctx.setHud([{ t: 'Ton bouclier te sauve !', size: 70, color: '#7fd0ff' }], 2.5); }); }
    for (const id of m.fell) { const k = T.seats.findIndex(x => x.id === id); at(m.out === 'gone' ? 0.1 : 1.4, () => fall(k)); }
  }
  function end(st) {
    const w = st.tbl && st.tbl.winner, i = T.seats.findIndex(s => s.id === w);
    if (i >= 0) {
      const me = i === T.my;
      ctx.setHud([{ t: me ? 'TU AS GAGNÉ !' : T.seats[i].name + ' A GAGNÉ !', size: 104, color: '#ffd76a' }, { t: 'Dernier viking assis au-dessus des requins', size: 44 }], 10);
      if (me) sfx.win(); else sfx.lose();
      for (let k = 0; k < 9; k++) at(k * 0.45, () => { toWorld(i, (Math.random() - 0.5) * 1.2, 2.3 + Math.random() * 0.6, (Math.random() - 0.5) * 1.2, _a); fx.confettiAt(_a, 34); if (k % 3 === 0) sfx.pop(); });
    } else ctx.setHud([{ t: 'Personne n\'a gagné', size: 96, color: '#ffd76a' }], 8);
  }

  function step(dt, t) {
    if (!T.active) return;
    T.time += dt;
    for (let k = T.events.length - 1; k >= 0; k--) if (T.events[k].t <= T.time) { const e = T.events.splice(k, 1)[0]; try { e.fn(); } catch (err) { console.error(err); } }
    const tb = S.st && S.st.tbl;
    // mes mains : à mon tour, toucher un bouton libre l'enfonce
    if (T.my >= 0 && !T.out && !S.spec) {
      if (!S.xr) { camera.position.set(0, 1.28, 0.02); for (let i = 0; i < 2; i++) { hands[i].position.set((i ? 1 : -1) * 0.22, 0.99, -0.38); hands[i].quaternion.identity(); } }
      else if (myTurn()) {
        // viser de loin : un rayon part de chaque main ; le bouton visé s'allume, la gâchette l'enfonce
        const trig = ctx.triggers(); let aim = -1, aimHand = 0, best = 0.07;
        for (let i = 0; i < 2; i++) {
          hands[i].getWorldPosition(_a); _c.set(0, 0, -1).applyQuaternion(hands[i].getWorldQuaternion(_q));
          for (let id = 0; id < T.btn.length; id++) { if (tb.used[id]) continue; btnWorld(id, _b).sub(_a); const d = _b.length(); if (d < 0.2) continue; const ang = Math.acos(Math.min(1, _b.dot(_c) / d)); if (ang < best) { best = ang; aim = id; aimHand = i; } }
        }
        if (aim !== T.aim) { if (T.aim >= 0 && T.btn[T.aim] && !tb.used[T.aim]) T.btn[T.aim].scale.setScalar(1); T.aim = aim; if (aim >= 0) { T.btn[aim].scale.setScalar(1.5); ctx.pulse(aimHand, 0.25, 20); } }
        T.laser.visible = aim >= 0;
        if (aim >= 0) { hands[aimHand].getWorldPosition(_a); btnWorld(aim, _b); T.laser.position.copy(_a).lerp(_b, 0.5); T.laser.scale.set(1, 1, _a.distanceTo(_b)); T.laser.lookAt(_b); if (trig[aimHand] && !T.trigPrev[aimHand]) pressLocal(aim); }
        T.trigPrev = trig;
        for (let i = 0; i < 2 && !T.sent; i++) { hands[i].getWorldPosition(_a); for (let id = 0; id < T.btn.length; id++) { if (tb.used[id]) continue; btnWorld(id, _b); _b.y += 0.02; if (_a.distanceTo(_b) < 0.115) { pressLocal(id); break; } } }
      }
    }
    if (!myTurn() && T.laser && T.laser.visible) { T.laser.visible = false; if (T.aim >= 0 && T.btn[T.aim]) T.btn[T.aim].scale.setScalar(1); T.aim = -1; }
    // les autres vikings
    T.seats.forEach((s, i) => {
      if (s.target) { s.pk += dt * 2.6; if (s.pk >= 2) { s.target = null; s.pk = 0; } }
      const vk = T.vik.get(s.id);
      if (vk) { if (vk.alive && !s.human) vk.setPose(seatedPose(i, s.target, s.target ? (s.pk < 1 ? s.pk : 2 - s.pk) : 0), true); vk.update(dt); }
      const tk = s.trapOpen ? 1 : 0; s.trapK += (tk - s.trapK) * Math.min(1, dt * 9); s.trap.rotation.x = -s.trapK * 1.45;
      if (s.label.mesh.visible && T.time > s.labelUntil) s.label.mesh.visible = false;
      if (s.shield.visible) s.shield.rotation.y += dt * 2.2;
    });
    if (T.bolt.visible && T.time > T.boltUntil) T.bolt.visible = false;
    // panneau central
    if (tb) {
      const left = tb.seats.filter(x => x.alive).length, sec = Math.max(0, Math.ceil(T.deadline - T.time));
      const cur = tb.seats.find(x => x.id === tb.turn), mine = T.my >= 0 && cur && T.seats[T.my].id === cur.id;
      const lines = [{ t: mine ? 'À TOI DE JOUER' : 'Au tour de ' + (cur ? cur.name : '…'), size: 72, color: mine ? '#ffd76a' : '#f4e6c4' }];
      if (tb.stage === 'turn') { lines.push({ t: sec + ' s', size: 64, color: sec <= 3 ? '#ff7a5a' : '#f4e6c4' }); if (mine && sec <= 3 && sec !== T.lastTick && sec > 0) { T.lastTick = sec; sfx.tick(); } }
      else if (tb.stage === 'reveal') lines.push({ t: 'Verdict…', size: 64 });
      lines.push({ t: left + ' viking' + (left > 1 ? 's' : '') + ' encore assis', size: 50, color: '#bfe3a0' });
      T.center.set(lines);
      camera.getWorldPosition(_a); T.center.mesh.lookAt(_a.x, T.center.mesh.position.y, _a.z);
    }
    // requins : ils foncent là où quelqu'un vient de tomber
    const sh = seaG.userData.sharks, focus = T.shark && T.time < T.shark.until;
    sh.forEach((s, i) => { s.cx = focus ? T.shark.x : 0; s.cz = focus ? T.shark.z : 0; s.r = focus ? 0.7 + i * 0.35 : T.R * 0.5 + 0.8 + i * 0.9; if (focus) s.a += dt * 2.2; });
  }
  function key(code) { const k = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 }[code]; if (k === undefined || T.my < 0 || !myTurn()) return; const used = S.st.tbl.used; let id = T.my * 6 + k; if (used[id]) id = used.findIndex(u => !u); if (id >= 0) pressLocal(id); }
  return { T, begin, leave, onState, onPress, onRes, end, step, key, dispose };
}
