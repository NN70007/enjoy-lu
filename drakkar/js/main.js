// DRAKKAR BASTON — jeu principal (WebXR + mode écran)
import * as THREE from 'three';
import { FX } from './fx.js';
import { initAudio, sfx, seaAmbience, audioStream, at, setListener, ambience } from './audio.js';
import { createExtras } from './extras.js';
import { Viking, PADDLE_LEN, makePaddle, quatFromDir, makeArm, poseArm, makeHand, stepHand, makeBow } from './viking.js';
import { createTable } from './table.js';
import { bake, M4, VCOL as GVCOL, toon as gtoon, shieldTex, VCOL, VCOL2, detailTex, detailNormal, roughTex, FXU } from './gfx.js';
import { Board, buildSea, Boat, DECK_Y, buildHall, buildSpot, spotTransform, TROUGH, SUN_DIR, HORIZON, makeSky } from './world.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const LEVELS = ['mousse', 'guerrier', 'berserker'];

// ---------------------------------------------------------------- rendu
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
try { renderer.xr.setFoveation(1); } catch (e) {}
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 600);
camera.rotation.order = 'YXZ';
const rig = new THREE.Group();
rig.add(camera);
const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x8a7456, 1.5); scene.add(hemi);
const sunL = new THREE.DirectionalLight(0xffe6b8, 2.7); sunL.position.copy(SUN_DIR).multiplyScalar(40); scene.add(sunL, sunL.target);
sunL.shadow.mapSize.set(1024, 1024); sunL.shadow.bias = -0.0008; sunL.shadow.normalBias = 0.03;
{ const c = sunL.shadow.camera; c.left = -8; c.right = 8; c.top = 8; c.bottom = -8; c.near = 5; c.far = 90; c.updateProjectionMatrix(); }
const gfx = { shadows: true, slow: 0, fps: 72, warned: false };
// interrupteurs graphiques (menu Y, onglet GRAPHISMES), gardés d'une fois sur l'autre
// réglages par défaut allégés pour le casque : les effets les plus lourds (reflet sur l'eau, ombres, relief) sont coupés et se rallument dans le menu
const GX_DEF = { noise: true, normal: false, rough: false, ao: true, hdri: true, shadows: false, refl: false, sss: false, parts: true, rays: true, grade: true };
const GX = (() => { try { return { ...GX_DEF, ...JSON.parse(localStorage.getItem('drakkar-gfx2') || '{}') }; } catch (e) { return { ...GX_DEF }; } })();
function gfxApply() {
  try { localStorage.setItem('drakkar-gfx2', JSON.stringify(GX)); } catch (e) {}
  for (const mt of [VCOL, VCOL2]) { mt.map = GX.noise ? detailTex : null; mt.normalMap = GX.normal ? detailNormal : null; mt.roughnessMap = GX.rough ? roughTex : null; mt.needsUpdate = true; }
  FXU.ao.value = GX.ao ? 1 : 0; FXU.sss.value = GX.sss ? 1 : 0;
  scene.environment = GX.hdri ? envTex : null;
  gfx.shadows = GX.shadows; gfx.slow = 0; sunL.castShadow = GX.shadows && sunL.intensity > 0;
  REFL.on = GX.refl; REFL.slow = 0;
  fx.off = !GX.parts;
  const mats = seaG.userData.mats; if (mats && mats.sky.uniforms.uRays) mats.sky.uniforms.uRays.value = GX.rays ? 1 : 0;
  renderer.toneMapping = GX.grade ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
  scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
}
// le ciel sert aussi de reflet sur les casques et les armures
let envTex = null;
try { const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene(); es.add(makeSky()); envTex = pm.fromScene(es, 0, 1, 1000).texture; pm.dispose(); } catch (e) { envTex = null; }
function shadowFocus(x, z) { sunL.target.position.set(x, 0, z); sunL.position.set(x + SUN_DIR.x * 40, SUN_DIR.y * 40, z + SUN_DIR.z * 40); }

const hallG = buildHall(); scene.add(hallG);
const seaG = buildSea(); scene.add(seaG); seaG.visible = false;
const fx = new FX(scene);
hallG.add(rig);

// Décors : 0 plein jour, 1 coucher de soleil, 2 nuit d'orage (pluie, éclairs). Tiré au sort à chaque partie.
const WEATHER = [
  { top: 0x2f6fd0, mid: 0x8fc4f0, hor: HORIZON, sun: 0xfff0c0, deep: 0x075f93, shal: 0x1fb0c4, sky: 0xcfe9ff, wsun: 0xfff2c8, fog: HORIZON, near: 70, far: 270, sunC: 0xffe6b8, sunI: 3.4, hemiC: 0xd6e6ff, hemiI: 0.75, envI: 0.75, name: 'Plein jour' },
  { top: 0x2c3a7a, mid: 0xd9805e, hor: 0xffc27a, sun: 0xffb060, deep: 0x163a5e, shal: 0x3f7f92, sky: 0xffc59a, wsun: 0xffb070, fog: 0xf2b684, near: 60, far: 240, sunC: 0xff9a5a, sunI: 2.9, hemiC: 0xffd2b0, hemiI: 0.62, envI: 0.6, name: 'Coucher de soleil' },
  { top: 0x070c18, mid: 0x18243a, hor: 0x2e4056, sun: 0x7f90b0, deep: 0x04141f, shal: 0x16404f, sky: 0x44546a, wsun: 0x8fa4d0, fog: 0x2e4056, near: 35, far: 170, sunC: 0x9fb4ff, sunI: 1.25, hemiC: 0x8fa4c8, hemiI: 0.6, envI: 0.3, name: 'Nuit d\'orage', storm: true },
];
const rain = (() => { const N = 900, a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a[i * 3] = (Math.random() - 0.5) * 16; a[i * 3 + 1] = Math.random() * 9; a[i * 3 + 2] = (Math.random() - 0.5) * 16; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xaac4e0, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false })); p.frustumCulled = false; p.visible = false; scene.add(p); return p; })();
const W = { i: 0, bolt: 6, flash: 0 };
function applyWeather(i) {
  const w = WEATHER[i] || WEATHER[0]; W.i = WEATHER[i] ? i : 0; const mats = seaG.userData.mats;
  if (mats) { const s = mats.sky.uniforms, u = mats.water.uniforms; s.uTop.value.set(w.top); s.uMid.value.set(w.mid); s.uHor.value.set(w.hor); s.uSun.value.set(w.sun); if (s.uCloud) s.uCloud.value = w.storm ? 0.8 : (W.i === 1 ? 0.52 : 0.42); u.uDeep.value.set(w.deep); u.uShallow.value.set(w.shal); u.uSky.value.set(w.sky); u.uSun.value.set(w.wsun); u.uFog.value.set(w.fog); }
  scene.background = new THREE.Color(w.fog); scene.fog = new THREE.Fog(w.fog, w.near, w.far);
  hemi.intensity = w.hemiI; hemi.color.set(w.hemiC); sunL.color.set(w.sunC); sunL.intensity = w.sunI; scene.environmentIntensity = w.envI;
  rain.visible = !!w.storm; ambience('rain', !!w.storm, 0.35); W.bolt = 4 + Math.random() * 5;
}
function weatherStep(dt) {
  const w = WEATHER[W.i]; if (fx.mode !== 'sea' || !w.storm) { if (rain.visible) { rain.visible = false; ambience('rain', false); } return; }
  ambience('rain', true, 0.35);
  camera.getWorldPosition(_wp); rain.position.set(_wp.x, 0, _wp.z);
  const a = rain.geometry.attributes.position; for (let k = 1; k < a.array.length; k += 3) { a.array[k] -= 13 * dt; if (a.array[k] < 0) a.array[k] += 9; } a.needsUpdate = true;
  W.bolt -= dt; if (W.bolt <= 0) { W.bolt = 6 + Math.random() * 10; W.flash = 0.35; sfx.thunder(); }
  if (W.flash > 0) { W.flash -= dt; const k = Math.max(0, W.flash / 0.35); hemi.intensity = w.hemiI + k * 3.2; sunL.intensity = w.sunI + k * 5; }
}
const _wp = new THREE.Vector3(), _wf = new THREE.Vector3(), _wu = new THREE.Vector3();
// ---- vrai reflet sur l'eau : la scène est rendue une seconde fois, vue à l'envers depuis sous l'eau, en petit
const REFL = { on: true, n: 0, slow: 0, rt: new THREE.WebGLRenderTarget(384, 384), cam: new THREE.PerspectiveCamera(96, 1, 0.3, 400), mesh: null, clip: [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02)], none: [], bias: new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1) };
gfxApply();
function reflStep(dt) {
  const mats = seaG.userData.mats; if (!mats) return; const u = mats.water.uniforms;
  if (S.xr && dt > 0) { REFL.slow = dt > 1 / 52 ? REFL.slow + dt : Math.max(0, REFL.slow - dt * 0.5); if (REFL.slow > 4) REFL.on = false; } // si le casque peine, on coupe le reflet
  if (fx.mode !== 'sea' || !REFL.on) { u.uRefl.value = 0; return; }
  if (REFL.n++ & 1) return;
  if (!REFL.mesh) seaG.traverse((o) => { if (o.material === mats.water) REFL.mesh = o; });
  camera.getWorldPosition(_wp); camera.getWorldDirection(_wf); const c = REFL.cam;
  c.position.set(_wp.x, -_wp.y, _wp.z); c.up.set(0, -1, 0); c.lookAt(_wp.x + _wf.x, -(_wp.y + _wf.y), _wp.z + _wf.z); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  const xe = renderer.xr.enabled, hv = hud.mesh.visible, wv = REFL.mesh ? REFL.mesh.visible : false, su = renderer.shadowMap.autoUpdate, rv = rain.visible, cv = camProp.visible;
  renderer.xr.enabled = false; hud.mesh.visible = false; if (REFL.mesh) REFL.mesh.visible = false; renderer.shadowMap.autoUpdate = false; rain.visible = false; camProp.visible = false;
  renderer.clippingPlanes = REFL.clip; // on ne reflète que ce qui dépasse de l'eau
  try { renderer.setRenderTarget(REFL.rt); renderer.render(scene, c); } catch (e) { REFL.on = false; }
  renderer.clippingPlanes = REFL.none;
  renderer.setRenderTarget(null); renderer.xr.enabled = xe; hud.mesh.visible = hv; if (REFL.mesh) REFL.mesh.visible = wv; renderer.shadowMap.autoUpdate = su; rain.visible = rv; camProp.visible = cv;
  u.tRefl.value = REFL.rt.texture; u.uRM.value.copy(REFL.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); u.uRefl.value = 1;
}
// ---- événements en mer
const EV = { fog: 0, fogK: 0, kr: null };
const kraken = (() => { const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x7a2f8a, roughness: 0.45 }), suck = new THREE.MeshStandardMaterial({ color: 0xf0a0c0, roughness: 0.6 }); const segs = [];
  for (let i = 0; i < 12; i++) { const r = 0.34 * (1 - i / 13); const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat); s.castShadow = true; const d = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 6, 5), suck); d.position.set(0, 0, -r * 0.8); s.add(d); g.add(s); segs.push(s); }
  g.visible = false; scene.add(g); return { g, segs }; })();
function eventsClear() { EV.fog = 0; EV.kr = null; kraken.g.visible = false; }
function onEvent(m) {
  if (S.mode !== 'match') return;
  if (m.k === 'fog') { EV.fog = m.dur || 15; sfx.horn(); setHud([{ t: 'LE BROUILLARD SE LÈVE…', size: 72, color: '#d8e4ee' }], 2.5); }
  else if (m.k === 'kraken') {
    const b = S.boats[m.team], seat = S.seats.get(m.id); if (!b || !seat) return;
    const tgt = new V3(seat.x, seat.y + 1.3, seat.z); b.group.localToWorld(tgt);
    const side = new V3(seat.x + (Math.random() < 0.5 ? -1 : 1) * 2.1, 0, seat.z + 0.4); b.group.localToWorld(side);
    EV.kr = { t: 0, base: side, tgt, id: m.id, hit: false };
    kraken.g.visible = true; at(side); sfx.ogreDeath(); sfx.splash(1.6); fx.splash(side, 30);
    setHud([{ t: 'LE KRAKEN !', size: 110, color: '#c070e0' }, { t: m.id === 'p' + S.id ? 'il vise TA tête : frappe-le !' : 'il vise ' + ((S.st.roster.find(x => x.id === m.id) || {}).name || 'un viking'), size: 46 }], 2.4);
    pulse(undefined, 0.5, 400);
  } else if (m.k === 'bolt') { const b = S.boats[m.team]; if (b) boltFx(new V3(b.x, 0.6, b.z)); if (m.team === S.team) { pulse(undefined, 1, 500); setHud([{ t: 'FOUDROYÉS !', size: 100, color: '#bfe0ff' }], 1.5); }
  } else if (m.k === 'hulk') {
    if (m.id === 'p' + S.id) { setHud([{ t: 'GÉANT !', size: 130, color: '#60ff80' }, { t: 'tu tapes deux fois plus fort pendant 9 secondes', size: 44 }], 2.5); sfx.ogreDeath(); S.giantT = T + (m.dur || 9); mini.giantT = m.dur || 9; if (selfV) selfV.giantT = m.dur || 9; }
    else { const vk = S.vikings.get(m.id); if (vk) { vk.giantT = m.dur || 9; at(vk.headPos(_t6)); sfx.ogreDeath(); fx.sparks(vk.headPos(_t6), 30); } }
  } else if (m.k === 'fire') { /* la boule arrive par le canal des objets lancés */
  } else if (m.k === 'krhit') { if (EV.kr) { EV.kr.off = true; EV.kr.t = Math.max(EV.kr.t, 3.1); sfx.ogreDeath(); setHud([{ t: 'LE KRAKEN S\'ENFUIT !', size: 84, color: '#c070e0' }], 2); }
  } else if (m.k === 'gulls') {
    setHud([{ t: 'NUÉE DE MOUETTES !', size: 80, color: '#ffffff' }], 2);
    (m.ids || []).forEach((id, i) => setTimeout(() => { if (S.mode === 'match') onFx({ k: 'poop', id }); }, 900 + i * 500));
  }
}
function eventsStep(dt, t) {
  if (isArc()) for (const b of S.boats) if (b && b.fix) { b.x = b.fix[0]; b.z = b.fix[1]; b.yaw = b.fix[2]; b.v = 0; b.w = 0; } // à l'ancre
  const w = WEATHER[W.i]; if (EV.fog > 0) EV.fog -= dt;
  const want = EV.fog > 0 ? 1 : 0; EV.fogK += (want - EV.fogK) * Math.min(1, dt * 0.9);
  if (fx.mode === 'sea' && scene.fog) { scene.fog.near = w.near + (3 - w.near) * EV.fogK; scene.fog.far = w.far + (16 - w.far) * EV.fogK; }
  const k = EV.kr; if (!k) return;
  k.t += dt; const up = Math.min(1, k.t / 1.2), slam = Math.max(0, Math.min(1, (k.t - 2.05) / 0.35)), down = Math.max(0, (k.t - 3.1) / 0.9);
  if (!k.off && !k.sent && k.t < 2.4 && S.alive && S.mode === 'match') for (let i = 0; i < 2; i++) { const p = P[i]; if (p.speed < 1.5) continue; for (const sgm of kraken.segs) if (segDist(p.mid, p.tip, sgm.position) < 0.5) { k.sent = true; send({ t: 'kr' }); pulse(i, 1, 200); hitStop(i, 0.15); at(sgm.position); sfx.thwack(1); sfx.squish(); fx.burst(sgm.position, 30, [0x7a2f8a, 0x4a1a5a, 0xc070e0], 3, 0.04, 1.2, true); break; } if (k.sent) break; }
  if (!k.hit && !k.off && k.t >= 2.4) { k.hit = true; at(k.tgt); sfx.wood(); sfx.thwack(1); fx.splash(k.tgt, 14); if (k.id === 'p' + S.id) pulse(undefined, 1, 400); }
  const n = kraken.segs.length;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), h = f * 4.2 * up * (1 - Math.min(1, down)), lean = slam * f * f;
    _wf.copy(k.tgt).sub(k.base); _wf.y = 0;
    const sway = Math.sin(t * 2.2 + f * 3) * 0.35 * f * (1 - slam);
    kraken.segs[i].position.set(k.base.x + _wf.x * lean + sway, -0.4 + h * (1 - lean * 0.62), k.base.z + _wf.z * lean + Math.cos(t * 1.7 + f * 2) * 0.25 * f * (1 - slam));
  }
  if (k.t > 4) { EV.kr = null; kraken.g.visible = false; fx.splash(k.base, 16); }
}
function setEnv(mode) {
  fx.mode = mode;
  if (mode === 'sea') {
    scene.background = new THREE.Color(HORIZON); scene.fog = new THREE.Fog(HORIZON, 70, 270);
    hemi.intensity = 0.75; hemi.color.set(0xd6e6ff); hemi.groundColor.set(0x8a7456); sunL.intensity = 3.4; sunL.castShadow = gfx.shadows;
    scene.environment = GX.hdri ? envTex : null; scene.environmentIntensity = 0.75;
    applyWeather(S.st ? S.st.env | 0 : 0);
  } else {
    rain.visible = false; ambience('rain', false); sunL.color.set(0xffe6b8);
    scene.background = new THREE.Color(0x120a05); scene.fog = null;
    hemi.intensity = 1.5; hemi.color.set(0xfff0dc); hemi.groundColor.set(0x6a5038); sunL.intensity = 0; sunL.castShadow = false;
    scene.environment = GX.hdri ? envTex : null; scene.environmentIntensity = 0.22;
  }
  hallG.visible = mode === 'hall'; seaG.visible = mode === 'sea';
  seaAmbience(mode === 'sea');
}

// mains (pagaies) : copie des manettes en VR, animation en mode écran
const hands = [new THREE.Object3D(), new THREE.Object3D()];
const paddles = [makePaddle(), makePaddle()];
hands.forEach((h, i) => { h.add(paddles[i]); rig.add(h); });
const myH = hands.map((h, i) => { const g = makeHand(i ? 1 : -1); h.add(g); return g; }); // une boule au bout de chaque bras
function fingersStep(dt) {
  for (let i = 0; i < 2; i++) {
    let bits = 7; const gp = S.xr && hc(i).userData.src && hc(i).userData.src.gamepad;
    if (gp) { const b = gp.buttons, on = (k) => !!(b[k] && (b[k].pressed || b[k].touched)); bits = (on(3) || on(4) || on(5) ? 1 : 0) | (b[0] && b[0].value > 0.25 ? 2 : 0) | (b[1] && b[1].value > 0.25 ? 4 : 0); } // pouce : X/Y/A/B ou le stick ; index : gâchette ; majeur : gâchette latérale
    myH[i].userData.bits = bits; myH[i].userData.eff = HOLD[i] ? 0 : null; stepHand(myH[i], dt);
  }
}
const myShield = new THREE.Mesh((() => { const g = new THREE.CylinderGeometry(0.26, 0.26, 0.035, 18); g.rotateZ(Math.PI / 2); return g; })(), new THREE.MeshStandardMaterial({ map: shieldTex(0, 5), roughness: 0.7 }));
myShield.castShadow = true;
// mes propres bras (des épaules estimées sous la tête jusqu'aux mains)
const myArms = [0, 1].map(() => { const a = makeArm(new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.75 })); rig.add(a.up, a.fore, a.el); return a; });
const _sh = new V3(), _ey = new THREE.Euler(0, 0, 0, 'YXZ');
function updateMyArms() {
  const show = (paddles[0].visible || (S.mode === 'table' && !table.T.out && table.T.my >= 0)) && !S.spec;
  _ey.setFromQuaternion(camera.quaternion); const c = Math.cos(_ey.y), s = Math.sin(_ey.y);
  for (let i = 0; i < 2; i++) {
    const a = myArms[i], sg = i ? 1 : -1; a.up.visible = a.fore.visible = a.el.visible = show; if (!show) continue;
    _sh.set(camera.position.x + sg * 0.22 * c + 0.06 * s, camera.position.y - 0.27, camera.position.z - sg * 0.22 * s + 0.06 * c);
    poseArm(a, _sh, hands[i].position, sg * c, -sg * s, sg);
  }
}
const rawCtrl = [renderer.xr.getController(0), renderer.xr.getController(1)];
// Main 0 = TOUJOURS la manette gauche, main 1 = TOUJOURS la droite, quel que soit l'ordre dans lequel le casque les annonce
// (sinon, chez certains joueurs, les bras sont croisés et le bouclier se retrouve à droite).
function hc(i) {
  const want = i ? 'right' : 'left', not = i ? 'left' : 'right';
  for (const c of rawCtrl) if (c.userData.src && c.userData.src.handedness === want) return c;
  const o = rawCtrl.find(c => c.userData.src && c.userData.src.handedness === not);
  if (o) return rawCtrl[0] === o ? rawCtrl[1] : rawCtrl[0];
  return rawCtrl[i];
}
rawCtrl.forEach((c) => {
  rig.add(c);
  c.addEventListener('connected', (e) => { c.userData.src = e.data; });
  c.addEventListener('disconnected', () => { c.userData.src = null; });
});
function pulse(i, strength = 0.7, ms = 60) {
  const idx = i === undefined ? [0, 1] : [i];
  for (const k of idx) { try { const g = hc(k).userData.src && hc(k).userData.src.gamepad; if (g && g.hapticActuators && g.hapticActuators[0]) g.hapticActuators[0].pulse(strength, ms); } catch (e) {} }
}

// taches sur ma « visière » : elles restent au bord de la vue jusqu'à la fin de la partie (sans gêner le centre)
const myStains = [];
function stainMe(color) {
  if (myStains.length >= 6) return;
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.018 + Math.random() * 0.016, 9), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82, depthTest: false, toneMapped: false }));
    const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.06; m.position.set(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.85, -0.5); m.scale.set(1, 1.2 + Math.random() * 1.2, 1); m.renderOrder = 30;
    camera.add(m); myStains.push(m);
  }
}
function clearStains() { for (const m of myStains) camera.remove(m); myStains.length = 0; }

// vibration en plusieurs temps : [[force, durée ms], …] (force 0 = silence)
function buzz(i, pattern) { let d = 0; for (const [s, ms] of pattern) { if (s > 0) { if (d === 0) pulse(i, s, ms); else setTimeout(() => pulse(i, s, ms), d); } d += ms; } }

// calques collés à la caméra : fondu noir, flash rouge, vignette anti-nausée, messages
function camSphere(r, color, order) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  m.renderOrder = order; m.visible = false; camera.add(m); return m;
}
const fadeS = camSphere(0.3, 0x000000, 1000);
const flashS = camSphere(0.32, 0xc00010, 998);
const vig = (() => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(0.31, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = g; x.fillRect(0, 0, 4, 128);
  const geo = new THREE.SphereGeometry(0.34, 20, 16); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  m.renderOrder = 997; m.visible = false; camera.add(m); return m;
})();
const hud = new Board(1.9, 0.95, 1024, 512);
hud.mesh.material.depthTest = false; hud.mesh.material.fog = false; hud.mesh.renderOrder = 999; hud.mesh.position.set(0, 0.12, -2); hud.mesh.visible = false; camera.add(hud.mesh);
let hudUntil = 0;
function setHud(lines, seconds = 3) { hud.set(lines, null); hud.mesh.visible = true; hudUntil = T + seconds; }

const fade = { a: 0, target: 0, cb: null };
function fadeThen(cb) { if (fade.cb) { const old = fade.cb; fade.cb = () => { old(); cb(); }; } else fade.cb = cb; fade.target = 1; }

// mini-portrait de soi (on voit ses propres dégâts) + radeau du spectateur
const mini = new Viking({ team: 0, name: 'TOI' });
mini.root.scale.setScalar(0.36); mini.root.rotation.y = Math.PI - 0.5; mini.root.position.set(0.5, 0.02, -0.62);
mini.hands[0].visible = mini.hands[1].visible = false; mini.root.visible = false; rig.add(mini.root);
const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.035), new THREE.MeshBasicMaterial({ color: 0x40d040 })); hpBar.position.set(0.5, 0.88, -0.62); hpBar.rotation.y = -0.5; hpBar.visible = false; rig.add(hpBar);
const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 10), new THREE.MeshLambertMaterial({ color: 0x8b5a2b })); raft.position.y = -0.06; raft.visible = false; rig.add(raft);

// ---------------------------------------------------------------- état
const S = {
  id: 0, name: '', st: null, mode: 'hall', team: -1, alive: false, spot: -1, matchNo: 0, owners: [0, 0],
  boats: [null, null], vikings: new Map(), bots: new Map(), seats: new Map(), hallAv: new Map(),
  xr: false, started: false, skip: 3, stAcc: { f: 0, w: 0 }, countEnd: 0, lastCount: -1,
  lastStroke: [-9, -9, -9, -9], lastDmgT: 0, ended: false, voiceOn: true, spectator: false,
};
window.__game = { S, rig, camera, hands, scene, fx, renderer, THREE, hc, rawCtrl };
window.__game.special = (k) => special(k);
const clock = new THREE.Clock();
let T = 0;

// poste d'entraînement personnel
const spot = buildSpot();
hallG.add(spot.group);
const dummy = new Viking({ team: 1, name: 'Ennemi', seed: 3 });
dummy.root.position.set(0, 0.12, -1.75); dummy.root.rotation.y = Math.PI; spot.group.add(dummy.root);
const D = { hp: 100, t0: 0, dead: false, armor: 4, helm: true };
// ---- miroir des pouvoirs : un viking y montre en boucle les trois gestes ; on se place devant, on l'imite, et le pouvoir part
const MIRROR = { g: new THREE.Group(), k: -1, tex: null, cv: null };
MIRROR.g.position.set(Math.sin(-150 * Math.PI / 180) * 7.3, 0, -Math.cos(-150 * Math.PI / 180) * 7.3); MIRROR.g.lookAt(0, 0, 0); spot.group.add(MIRROR.g);
{
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.5), new THREE.MeshStandardMaterial({ color: 0x9fc4e0, metalness: 1, roughness: 0.08 })); glass.position.set(0, 1.35, 0); MIRROR.g.add(glass);
  const fm = new THREE.MeshStandardMaterial({ color: 0xd9a520, metalness: 0.9, roughness: 0.35 });
  for (const [w, h, x, y] of [[2.14, 0.12, 0, 2.66], [2.14, 0.12, 0, 0.04], [0.12, 2.74, -1.01, 1.35], [0.12, 2.74, 1.01, 1.35]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), fm); b.position.set(x, y, 0); MIRROR.g.add(b); }
  MIRROR.cv = document.createElement('canvas'); MIRROR.cv.width = 1024; MIRROR.cv.height = 256; MIRROR.tex = new THREE.CanvasTexture(MIRROR.cv); MIRROR.tex.colorSpace = THREE.SRGBColorSpace;
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: MIRROR.tex, transparent: true })); lab.position.set(0, 3.12, 0.02); MIRROR.g.add(lab);
}
const mirrorV = new Viking({ team: 3, name: 'Fais comme moi', seed: 11 });
mirrorV.root.position.set(0, 0.02, 0.45); mirrorV.root.rotation.y = Math.PI; MIRROR.g.add(mirrorV.root);
const MIRROR_TXT = [['FOUDRE', 'les deux mains en l\'air, puis abats-les'], ['BOULE DE FEU', 'mains jointes devant la poitrine, puis pousse en avant'], ['GÉANT', 'croise les bras, puis écarte-les d\'un coup']];
function mirrorLabel(k) {
  const x = MIRROR.cv.getContext('2d'); x.clearRect(0, 0, 1024, 256); x.fillStyle = 'rgba(20,12,4,0.82)'; x.fillRect(0, 0, 1024, 256); x.textAlign = 'center';
  x.fillStyle = '#ffd76a'; x.font = 'bold 84px system-ui, sans-serif'; x.fillText('MIROIR DES POUVOIRS : ' + MIRROR_TXT[k][0], 512, 96, 990);
  x.fillStyle = '#ffffff'; x.font = '52px system-ui, sans-serif'; x.fillText(MIRROR_TXT[k][1], 512, 170, 990); x.fillStyle = '#bfe3a0'; x.font = '40px system-ui, sans-serif'; x.fillText('mets-toi devant moi et fais le même geste', 512, 230, 990); MIRROR.tex.needsUpdate = true;
}
// positions clés des deux mains pour chaque geste : [main gauche, main droite] en position A (tenue) puis B (déclenchement)
const MIRROR_POSE = [
  { A: [[-0.25, 1.98, -0.05], [0.25, 1.98, -0.05]], B: [[-0.28, 0.92, -0.32], [0.28, 0.92, -0.32]], dA: [0, 1, 0.1], dB: [0, -0.2, -1] },
  { A: [[-0.07, 1.2, -0.26], [0.07, 1.2, -0.26]], B: [[-0.09, 1.25, -0.64], [0.09, 1.25, -0.64]], dA: [0.7, 0.7, 0], dB: [0.7, 0.7, 0] },
  { A: [[0.16, 1.2, -0.3], [-0.16, 1.2, -0.34]], B: [[-0.78, 1.3, -0.05], [0.78, 1.3, -0.05]], dA: [0.6, 0.8, 0], dB: [0.9, 0.4, 0] },
];
const _mq = new THREE.Quaternion(), _mv = new V3();
function mirrorStep(dt, t) {
  const cyc = 4.6, k = Math.floor(t / cyc) % 3, u = (t % cyc) / cyc, P0 = MIRROR_POSE[k]; if (k !== MIRROR.k) { MIRROR.k = k; mirrorLabel(k); }
  const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const wA = u < 0.45 ? sm(u / 0.12) : (u < 0.55 ? 1 - sm((u - 0.45) / 0.1) : 0), wB = u < 0.45 ? 0 : (u < 0.55 ? sm((u - 0.45) / 0.1) : (u < 0.8 ? 1 : 1 - sm((u - 0.8) / 0.2)));
  const a = [0, 1.5, 0, 0, 0, 0, 1];
  for (let i = 0; i < 2; i++) { const sg = i ? 1 : -1, r = [sg * 0.33, 1.02, -0.12], A = P0.A[i], B = P0.B[i], w0 = 1 - wA - wB;
    _mv.set(sg * 0.5 * w0 + sg * P0.dA[0] * wA + sg * P0.dB[0] * wB, 0.85 * w0 + P0.dA[1] * wA + P0.dB[1] * wB, -0.2 * w0 + P0.dA[2] * wA + P0.dB[2] * wB).normalize(); quatFromDir(_mv, _mq);
    a.push(r[0] * w0 + A[0] * wA + B[0] * wB, r[1] * w0 + A[1] * wA + B[1] * wB, r[2] * w0 + A[2] * wA + B[2] * wB, _mq.x, _mq.y, _mq.z, _mq.w); }
  a.push(63, 5); mirrorV.setPose(a); mirrorV.update(dt);
  const fired = u >= 0.52 && MIRROR.u < 0.52; MIRROR.u = u;
  if (fired) { mirrorV.headPos(_t6); if (k === 2) mirrorV.giantT = 1.3; else fx.sparks(_t6, k ? 14 : 22); }
}
function nearMirror() { MIRROR.g.getWorldPosition(_t6); camera.getWorldPosition(_t5); _t6.y = _t5.y; return _t6.distanceTo(_t5) < 3.4; }
function dummyPose(t) {
  const s = Math.sin(t * 1.3) * 0.03;
  const a = [s, 1.5, 0, 0, 0, 0, 1];
  for (const sg of [-1, 1]) { const q = quatFromDir(new V3(sg * 0.5, 0.85, -0.2 + s).normalize()); a.push(sg * 0.33, 1.02, -0.12, q.x, q.y, q.z, q.w); }
  return a;
}
function respawnDummy() { dummy.reset(fx); dummy.setPose(dummyPose(0), true); D.hp = 100; D.t0 = 0; D.dead = false; D.armor = 4; D.helm = true; }
const rec = (() => { try { return JSON.parse(localStorage.getItem('drakkar-rec')) || {}; } catch (e) { return {}; } })();
function saveRec() { try { localStorage.setItem('drakkar-rec', JSON.stringify(rec)); } catch (e) {} }
const row = { times: [], cad: 0, counted: [false, false] };

function placeSpot() {
  if (S.spot < 0) return;
  spot.group.position.set(0, 0, 0); spot.group.rotation.set(0, 0, 0);
  if (S.mode === 'hall') { hallG.add(rig); spotTransform(S.spot, rig); S.skip = 3; }
}

function updateBoard() {
  const st = S.st; if (!st) return;
  const s = st.settings;
  let status = S.solo ? 'À GAUCHE : frappe le gong du jeu. À DROITE : choisis les réglages.' : (S.p2p ? 'Salon « ' + ROOM + ' » — frappe un gong doré' : 'À GAUCHE : frappe le gong du jeu. À DROITE : vote les réglages. 20 s de vote.'), col = '#ffe680';
  if (st.phase === 'vote') { status = 'VOTE : ' + Math.max(0, Math.ceil(S.countEnd - T)) + ' s — Drakkars ' + st.votes.boats + ' · Table ' + st.votes.table + ' — frappe TON gong doré'; col = '#ff9a5a'; }
  else if (st.phase === 'match' || st.phase === 'end' || st.phase === 'table' || st.phase === 'tend') { status = 'Partie en cours — tu joues la prochaine'; col = '#9fd0ff'; }
  const names = st.players.map(p => p.name + (p.id === S.id ? ' (toi)' : '')).join(', ');
  spot.board.set([
    { t: 'DRAKKAR BASTON', size: 66, color: '#ffd76a' },
    { t: 'Votes — par drakkar : ' + (st.pv ? st.pv.crew.map((n, k) => (k + 1) + ' (' + n + ')').join('  ') : '') + '   ·   robots : oui (' + (st.pv ? st.pv.bots[0] : 0) + ') non (' + (st.pv ? st.pv.bots[1] : 0) + ')', size: 34 },
    { t: 'Sans vote : ' + s.crew + ' par drakkar, robots ' + (s.bots ? 'oui' : 'non') + '. Le nombre de drakkars dépend du nombre de joueurs.', size: 30 },
    { t: 'Force des robots : ' + LEVELS[s.level], size: 38 },
    { t: 'Vikings présents (' + st.players.length + ') : ' + names, size: 36, color: '#bfe3a0' },
    { t: 'Rame : ' + Math.round(row.cad) + ' coups/min (record ' + Math.round(rec.cad || 0) + ')   ·   Ennemi démoli : record ' + (rec.kill ? rec.kill.toFixed(1) + ' s' : '—'), size: 36, color: '#d8c8a8' },
    { t: status, size: 40, color: col },
  ]);
}

// ---------------------------------------------------------------- réseau
let ws = null, localGame = null, p2pConn = null;
const ROOM = (new URLSearchParams(location.search).get('salle') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
function send(o) {
  if (p2pConn) { if (p2pConn.open) p2pConn.send(o); }
  else if (localGame) localGame.message(1, o);
  else if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
}
function localIO(conns) {
  return { send: (id, obj) => {
    if (id === 1) { const copy = JSON.parse(JSON.stringify(obj)); setTimeout(() => onMsg(copy), 0); }
    else if (conns) { const c = conns.get(id); if (c && c.open) { try { c.send(obj); } catch (e) {} } }
  } };
}
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
// Multijoueur sans serveur à nous : les casques se relient directement (WebRTC, bibliothèque PeerJS).
// Le premier arrivé dans le salon fait l'arbitre ; les autres se branchent sur lui.
async function connectP2P(createGame) {
  if (!window.Peer) await loadScript('./vendor/peerjs.min.js');
  const hostId = 'drakkarbaston-v1-' + ROOM;
  const res = await new Promise((resolve) => {
    let done = false; const peer = new window.Peer(hostId);
    const fin = (v) => { if (done) return; done = true; clearTimeout(to); resolve(v); };
    const to = setTimeout(() => { try { peer.destroy(); } catch (e) {} fin(null); }, 8000);
    peer.on('open', () => fin({ host: peer }));
    peer.on('error', (e) => { if (done) return; try { peer.destroy(); } catch (x) {} fin(e && e.type === 'unavailable-id' ? { taken: true } : null); });
  });
  if (!res) return false;
  if (res.host) {
    const conns = new Map(); let n = 2;
    localGame = createGame(localIO(conns));
    res.host.on('connection', (conn) => {
      const id = n++;
      conn.on('open', () => { conns.set(id, conn); localGame.join(id); });
      conn.on('data', (msg) => { if (conns.has(id)) localGame.message(id, msg); });
      conn.on('close', () => { if (conns.delete(id)) localGame.leave(id); });
      conn.on('error', () => { if (conns.delete(id)) localGame.leave(id); });
    });
    res.host.on('disconnected', () => { try { res.host.reconnect(); } catch (e) {} });
    S.p2p = 'host'; localGame.join(1);
    return true;
  }
  return await new Promise((resolve) => {
    let done = false; const peer = new window.Peer();
    const fin = (v) => { if (done) return; done = true; clearTimeout(to); resolve(v); };
    const to = setTimeout(() => fin(false), 10000);
    peer.on('open', () => {
      const conn = peer.connect(hostId, { reliable: true });
      conn.on('open', () => { p2pConn = conn; S.p2p = 'client'; fin(true); });
      conn.on('data', (msg) => onMsg(msg));
      conn.on('close', () => { if (S.p2p === 'client') $('lost').style.display = 'flex'; });
    });
    peer.on('error', () => fin(false));
  });
}
// Avec un serveur (portable) : multijoueur par WebSocket. Sans serveur (page hébergée seule) : salon direct entre casques si l'adresse en nomme un, sinon partie solo.
async function connect() {
  let online = false;
  try { const r = await fetch('/info', { cache: 'no-store' }); online = r.ok && (r.headers.get('content-type') || '').includes('json'); } catch (e) {}
  if (!online) {
    const { createGame } = await import('./core.js');
    if (ROOM && !S.spec) { let ok = false; try { ok = await connectP2P(createGame); } catch (e) { ok = false; } if (ok) return; S.p2pFailed = true; }
    S.solo = true;
    localGame = createGame(localIO(null));
    localGame.join(1);
    return;
  }
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + (S.spec ? '/?cam=1' : '/'));
  ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
  ws.onclose = () => { $('lost').style.display = 'flex'; };
}
function onMsg(m) {
  switch (m.t) {
    case 'welcome': S.id = m.id; S.name = m.name; window.__game.id = m.id; break;
    case 'state': onState(m); break;
    case 'p': {
      if (m.par === 'g') { let gl = S.gulls.get(m.id); if (!gl) { gl = makeGull(); seaG.add(gl.g); S.gulls.set(m.id, gl); } gl.tp.set(m.a[0], m.a[1] - 0.1, m.a[2]); gl.tq.set(m.a[3], m.a[4], m.a[5], m.a[6]); if (!gl.has) { gl.has = true; gl.g.position.copy(gl.tp); } gl.at = T; break; }
      const info = S.peers.get(m.id) || {}; info.par = m.par; info.at = T; S.peers.set(m.id, info);
      const vk = m.par === 'm' ? S.vikings.get('p' + m.id) : (m.par === 't' ? table.T.vik.get('p' + m.id) : S.hallAv.get(m.id));
      if (vk && vk.alive) vk.setPose(m.a);
      break;
    }
    case 'b': if (S.boats[m.team]) S.boats[m.team].net = m.s; break;
    case 'bots': for (const id in m.a) { const vk = S.vikings.get(id); if (vk && vk.alive) vk.setPose(m.a[id]); } break;
    case 'st': { const b = S.boats[m.team]; if (b && S.owners[m.team] === S.id) { b.v += m.f; b.w += m.w; S.lastStroke[m.team] = T; } break; }
    case 'ev': onEvent(m); break;
    case 'dmg': onDmg(m); break;
    case 'fall': onFall(m); break;
    case 'rtc': onRtc(m.from, m.d); break;
    case 'fx': onFx(m); break;
    case 'tpress': table.onPress(m); break;
    case 'tres': table.onRes(m); break;
  }
}
S.peers = new Map();

function onState(st) {
  const prev = S.st; S.st = st; S.owners = st.owners;
  fx.gore = true;
  const me = st.players.find(p => p.id === S.id);
  if (me && me.spot !== S.spot) { S.spot = me.spot; placeSpot(); }
  // avatars de la salle
  const ids = new Set(st.players.map(p => p.id));
  for (const p of st.players) {
    if (p.id !== S.id && S.hallAv.has(p.id) && S.hallAv.get(p.id).lookKey !== (p.look ? p.look.join(',') : '')) { S.hallAv.get(p.id).dispose(); S.hallAv.delete(p.id); } // il a changé de tenue
    if (p.id === S.id || S.hallAv.has(p.id)) continue;
    const vk = new Viking({ team: p.id % 2, name: p.name, seed: p.id, look: p.look });
    const o = new THREE.Object3D(); spotTransform(p.spot, o);
    vk.root.visible = false; hallG.add(vk.root); S.hallAv.set(p.id, vk);
    if (S.started) helloVoice(p.id);
  }
  for (const [id, vk] of S.hallAv) if (!ids.has(id)) { vk.dispose(); S.hallAv.delete(id); dropPeer(id); }
  if (st.matchNo !== S.matchNo && (st.phase === 'match' || st.phase === 'end' || st.phase === 'table' || st.phase === 'tend')) {
    S.matchNo = st.matchNo;
    if (st.phase === 'match' && (S.spec || st.roster.some(v => v.id === 'p' + S.id))) beginMatch(st);
    if (st.phase === 'table' && st.tbl && (S.spec || st.tbl.seats.some(v => v.id === 'p' + S.id))) table.begin(st);
  }
  if (S.mode === 'table') table.onState(st);
  if (st.phase === 'tend' && prev && prev.phase === 'table' && S.mode === 'table') { table.end(st); if (table.T.my >= 0) extras.award(st.tbl && st.tbl.winner === 'p' + S.id ? 'twin' : 'played'); }
  if (st.phase === 'hall' && S.mode === 'table') table.leave();
  if (st.phase === 'end' && prev && prev.phase === 'match' && S.mode === 'match') endMatch(st);
  if (st.phase === 'hall' && S.mode === 'match') leaveMatch();
  if (st.phase === 'vote') { S.countEnd = T + st.countMs / 1000; if (!prev || prev.phase !== 'vote') { S.lastCount = -1; S.myVote = null; sfx.horn(); pulse(undefined, 0.6, 200); } }
  updateBoard();
}

function seatPose(seat) {
  const a = [seat.x, seat.y + 1.45, seat.z, 0, 0, 0, 1];
  for (const sg of [-1, 1]) { const q = quatFromDir(new V3(sg * 0.45, 0.85, -0.25).normalize()); a.push(seat.x + sg * 0.3, seat.y + 1.05, seat.z - 0.1, q.x, q.y, q.z, q.w); }
  return a;
}

function clearMatch() {
  for (const gl of S.gulls.values()) seaG.remove(gl.g); S.gulls.clear();
  for (const p of S.poops) scene.remove(p.m); S.poops.length = 0; S.gull = false; S.gullMoving = false;
  if (drum.parent) drum.parent.remove(drum); drum.visible = false;
  clearStains(); extras.clearChickens(); eventsClear();
  for (const vk of S.vikings.values()) vk.dispose();
  S.vikings.clear(); S.bots.clear(); S.seats.clear();
  for (let t = 0; t < S.boats.length; t++) if (S.boats[t]) { if (rig.parent === S.boats[t].group) scene.add(rig); seaG.remove(S.boats[t].group); S.boats[t] = null; }
  S.boats = [null, null];
  fx.clear();
}

function beginMatch(st) {
  fadeThen(() => {
    clearMatch();
    S.ended = false; S.spectator = false; raft.visible = false; S.lastDmgT = T + 25;
    if (selfV) { selfV.dispose(); selfV = null; }
    const NB = st.sides ? st.sides.length : 2, R = NB > 2 ? 15 : 13; S.boats = [];
    for (let t = 0; t < NB; t++) {
      const b = new Boat(t, st.crewSize); seaG.add(b.group); S.boats[t] = b;
      const a = t * Math.PI * 2 / NB; b.place(R * Math.sin(a) + 0.95 * Math.cos(a), R * Math.cos(a) - 0.95 * Math.sin(a), a); // en cercle, proue vers le centre
    }
    if (st.arc) { S.boats[0].place(17, 0, 0); S.boats[1].place(-17, 0, Math.PI); for (const b of S.boats) b.fix = [b.x, b.z, b.yaw]; }
    for (const v of st.roster) {
      const b = S.boats[v.team], seat = b.seats[Math.min(v.seat, b.seats.length - 1)];
      S.seats.set(v.id, seat);
      if (v.id === 'p' + S.id) {
        S.team = v.team; S.alive = true;
        b.group.add(rig); rig.position.copy(seat); rig.rotation.set(0, 0, 0);
        b.group.add(drum); drum.position.set(seat.x, DECK_Y, seat.z - 0.66); drum.visible = true; DR.pos.set(seat.x, DECK_Y + 0.79, seat.z - 0.66); DR.combo = 0; DR.told = false;
        continue;
      }
      const vk = new Viking({ team: v.team, name: v.name, seed: v.human ? v.pid : v.seat * 7 + v.team * 3 + 1, look: v.look });
      vk.max = v.max; vk.hp = v.hp; vk.floorY = DECK_Y; if (st.arc) vk.setHold(3, 0); vk.setPose(seatPose(seat), true);
      b.group.add(vk.root); S.vikings.set(v.id, vk);
      if (!v.human) S.bots.set(v.id, { id: v.id, team: v.team, seat, mode: 'idle', t: 0, cd: 1.5 + Math.random() * 1.5, hand: 1, tgt: null, hit: false, ph: Math.random() * 6, level: st.settings.level });
    }
    mini.reset(); mini.hands[0].visible = mini.hands[1].visible = false; mini.root.visible = !S.spec; hpBar.visible = !S.spec; hpBar.scale.x = 1; hpBar.material.color.set(0x40d040);
    paddles.forEach(p => { p.visible = !S.spec; p.userData.bladeMat.color.set(0xa87440); });
    if (S.spec) { scene.add(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); cam.idx = 0; }
    S.mode = 'match'; S.skip = 3; setEnv('sea');
    sfx.horn();
    setHud(S.spec ? [{ t: 'À L\'ABORDAGE !', size: 110, color: '#ffd76a' }] : [{ t: 'À L\'ABORDAGE !', size: 110, color: '#ffd76a' }, { t: 'Rame en plongeant tes pagaies dans l\'eau, sur les côtés', size: 44 }, { t: 'Tape le tambour devant toi : tes robots rament en rythme', size: 36, color: '#d8c8a8' }], 5);
  });
}

function returnToHall() {
    clearMatch();
    S.mode = 'hall'; S.alive = false; S.team = -1; S.spectator = false; raft.visible = false;
    mini.root.visible = false; hpBar.visible = false; paddles.forEach(p => { p.visible = !S.spec; });
    if (S.spec) { scene.add(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); cam.idx = 0; } else { hallG.add(rig); placeSpot(); }
    setEnv('hall'); updateBoard();
}
function leaveMatch() { fadeThen(returnToHall); }
const table = createTable({ S, rig, camera, hands, fx, seaG, scene, send: (o) => send(o), setHud, pulse, triggers: () => [0, 1].map(i => { const gp = S.xr && hc(i).userData.src && hc(i).userData.src.gamepad; return !!(gp && gp.buttons[0] && gp.buttons[0].pressed); }), fadeThen, clearMatch, setEnv, shadowFocus, paddles, mini, hpBar, raft, returnToHall, flash: (c, o) => { flashS.visible = true; flashS.material.color.set(c); flashS.material.opacity = o; } });
window.__game.table = table;
const extras = createExtras({ S, rig, camera, hands, paddles, scene, fx, send: (o) => send(o), pulse, buzz, setHud, levels: LEVELS,
  pad: (i, k) => { const gp = hc(i).userData.src && hc(i).userData.src.gamepad; return !!(gp && gp.buttons[k] && gp.buttons[k].pressed); },
  action: (id) => gongAction(id),
  G: GX, gfxApply: () => gfxApply(),
  lookChanged: () => { if (selfV) { selfV.dispose(); selfV = null; } },
  // cibles des poulets : les ennemis en mer, le mannequin dans la salle
  targets: () => {
    const out = [];
    if (S.mode === 'hall') { if (!D.dead) out.push({ id: 'dummy', vk: dummy, side: -2, human: false }); }
    else if (S.mode === 'match' && S.st) for (const [id, vk] of S.vikings) { if (!vk.alive) continue; const v = S.st.roster.find(x => x.id === id); if (v) out.push({ id, vk, side: sideOf(v.team), human: v.human }); }
    return out;
  },
  arc: () => isArc(),
  mySide: () => (S.mode === 'match' ? sideOf(S.team) : -1), myTeam: () => S.team, sideOfTeam: (t) => (S.mode === 'match' && t >= 0 ? sideOf(t) : -1),
  amTarget: () => S.mode === 'match' && S.alive && !S.spectator && !S.gull && S.st && S.st.phase === 'match',
  shieldPos: (o) => myShield.getWorldPosition(o), padPts: () => myPadPts().map((q, k) => (paddles[k > 2 ? 1 : 0].visible ? q : null)), padSpeed: (h) => P[h].speed, padVel: (h) => P[h].vel,
  hitMe: (dmg, vel, stain) => { send({ t: 'hitme', dmg, dir: [+(vel.x / 10).toFixed(2), 0, +(vel.z / 10).toFixed(2)] }); if (stain) { send({ t: 'fx', k: 'splat', id: 'p' + S.id, h: stain }); onFx({ k: 'splat', id: 'p' + S.id, h: stain }); } },
  blockFx: (pos, hand) => { fx.sparks(pos, 20); at(pos); sfx.clang(); buzz(hand, [[1, 55], [0, 40], [0.6, 80]]); setHud([{ t: 'PARÉ !', size: 80, color: '#7fd0ff' }], 0.7); send({ t: 'fx', k: 'parry', id: 'p' + S.id, h: 0 }); },
  parried: (id, pos) => { fx.sparks(pos, 18); sfx.clang(); if (id !== 'dummy') send({ t: 'fx', k: 'parry', id, h: 0 }); },
  chickHit: (id, vel, dmg = 8, stain = 0) => {
    if (id === 'dummy') { if (!D.dead) { D.hp = Math.max(1, D.hp - dmg); dummy.hitFx('bump', fx, _t5.copy(vel).normalize(), true); if (stain) dummy.splat(0xe02018, stain === 2); sfx.thwack(0.7); } return; }
    const v = S.st && S.st.roster.find(x => x.id === id); if (!v) return;
    if (stain) { send({ t: 'fx', k: 'splat', id, h: stain }); onFx({ k: 'splat', id, h: stain }); }
    if (S.st.phase === 'match') send({ t: 'hit', id, dmg, part: 'c', dir: [+(vel.x / 10).toFixed(2), 0, +(vel.z / 10).toFixed(2)] });
    pulse(undefined, 0.5, 60);
  },
});
window.__game.extras = extras; window.__game.camToggle = () => camToggle(); window.__game.getCP = () => CP; window.__game.gfxSet = (k, v) => { GX[k] = v; gfxApply(); }; window.__game.GX = GX; window.__game.forceOf = (sp, pad, xr) => forceOf(sp, pad, xr); window.__game.onEvent = (e) => onEvent(e); window.__game.onFx = (e) => onFx(e); window.__game.applyWeather = (i) => applyWeather(i);

function endMatch(st) {
  S.ended = true;
  const won = st.winner === sideOf(S.team);
  const lines = S.spec ? [{ t: st.winner < 0 ? 'TOUS À L\'EAU !' : (st.settings.coop ? (st.winner === 0 ? 'VICTOIRE DES JOUEURS !' : 'VICTOIRE DES ROBOTS !') : 'VICTOIRE DES ' + TEAM_NAMES[st.sides.indexOf(st.winner)] + ' !'), size: 100, color: '#ffd76a' }] : [{ t: won ? 'VICTOIRE !' : 'DÉFAITE…', size: 120, color: won ? '#ffd76a' : '#ff7a6a' }];
  const names = Object.keys(st.tally).sort((a, b) => (st.tally[b].teeth + st.tally[b].eyes * 3) - (st.tally[a].teeth + st.tally[a].eyes * 3)).slice(0, 4);
  for (const n of names) { const t = st.tally[n]; lines.push({ t: n + ' : ' + t.teeth + ' dent' + (t.teeth > 1 ? 's' : '') + ', ' + t.eyes + (t.eyes > 1 ? ' yeux' : ' œil') + ', ' + t.kills + ' à l\'eau', size: 54 }); }
  lines.push({ t: 'Retour à la salle de sport…', size: 36, color: '#bbbbbb' });
  setHud(lines, 10);
  if (won || S.spec) sfx.win(); else sfx.lose();
  if (!S.spec) { extras.award(won ? 'win' : 'played'); if (won) setTimeout(() => sfx.laugh(), 2600); }
  if (st.winner >= 0) S.boats.forEach((b, i) => { if (b && sideOf(i) !== st.winner && b.sink < 0) b.sink = 0; });
}

const _d = new V3();
function onDmg(m) {
  S.lastDmgT = T;
  const v = S.st && S.st.roster.find(x => x.id === m.id); if (v) v.hp = m.hp;
  const gore = fx.gore;
  _d.set(m.dir[0] || 0, m.dir[1] || 0, m.dir[2] || 0);
  if (m.id === 'p' + S.id) {
    mini.hitFx(m.fx, null, null, gore); if (selfV) selfV.hitFx(m.fx, null, null, gore);
    if (m.fx === 'leg') { S.stunT = T + 1.8; setHud([{ t: 'DÉSÉQUILIBRÉ !', size: 84, color: '#ff9a5a' }, { t: 'tu ne peux plus frapper pendant 2 secondes', size: 42 }], 1.8); }
    flashS.visible = true; flashS.material.opacity = 0.55; flashS.material.color.set(gore ? 0xc00010 : 0xffffff);
    sfx.thwack(1); sfx.ouch(); pulse(undefined, 1, 260); if (m.fx === 'leg') sfx.kick(); else if (m.fx === 'armor') sfx.armor(); if (Math.random() < 0.3) setTimeout(() => sfx.laugh(), 350);
    const hp = camera.getWorldPosition(new V3()); hp.y -= 0.12; fx.blood(hp, 14, _d);
    hpBar.scale.x = Math.max(0.02, m.hp / 100); hpBar.material.color.set(m.hp > 50 ? 0x40d040 : (m.hp > 25 ? 0xe0b020 : 0xe03020));
    if (gore && S.boats[S.team]) S.boats[S.team].addStain(rig.position.x + (Math.random() - 0.5) * 0.8, rig.position.z + (Math.random() - 0.5) * 0.8, 0.08 + Math.random() * 0.14);
    return;
  }
  const vk = S.vikings.get(m.id); if (!vk) return;
  vk.hp = m.hp;
  at(vk.headPos(_t6));
  vk.hitFx(m.fx, fx, _d, gore);
  if (m.fx === 'leg' || m.by === 'kraken') { const bt = S.bots.get(m.id); if (bt) bt.stunT = 1.8; }
  if (m.fx === 'leg') sfx.kick(); else if (m.fx === 'armor') sfx.armor(); else sfx.thwack(0.9);
  if (gore && m.fx !== 'bump' && m.fx !== 'armor' && m.fx !== 'helm' && m.fx !== 'leg') sfx.squish();
  if (v && !v.human && Math.random() < 0.5) sfx.groan(); else if (v && v.human && Math.random() < 0.6) sfx.ouch();
  const seat = S.seats.get(m.id), b = v && S.boats[v.team];
  if (gore && seat && b) b.addStain(seat.x + (Math.random() - 0.5) * 0.9, seat.z + (Math.random() - 0.5) * 0.9, 0.08 + Math.random() * 0.16);
}

function onFall(m) {
  if (m.id === S.lastHitId && T - S.lastHitT < 2) { S.lastHitId = null; extras.award('kill'); }
  const v = S.st && S.st.roster.find(x => x.id === m.id); if (v) v.alive = false;
  if (m.id === 'p' + S.id) {
    S.alive = false; sfx.scream(); pulse(undefined, 1, 300);
    const b = S.boats[S.team];
    fadeThen(() => {
      if (!b || S.mode !== 'match') return;
      if (S.ended) { const r = b.right(new V3()); scene.add(rig); rig.position.set(b.x + r.x * 4.2, 0.12, b.z + r.z * 4.2); S.spectator = true; raft.visible = true; mini.root.visible = false; hpBar.visible = false; paddles.forEach(p => { p.visible = false; }); S.skip = 3; }
      else becomeGull(b);
    });
    return;
  }
  const vk = S.vikings.get(m.id); if (!vk) return;
  S.bots.delete(m.id);
  vk.die(fx, fx.gore, (pos) => {
    pos.y = 0.1; fx.splash(pos, 34); sfx.splash(1.4);
    if (fx.gore) {
      fx.stain(pos.x, pos.z, 0.9, 0.03, 14);
      seaG.userData.sharks.forEach((s) => { s.cx = pos.x; s.cz = pos.z; s.t = 16; s.f.visible = true; });
    }
  });
}

// ---------------------------------------------------------------- voix (WebRTC, de pair à pair)
const rtc = { mic: null, pcs: new Map(), ready: false };
async function startVoice() {
  if (rtc.ready) return;
  try { rtc.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { rtc.mic = null; }
  rtc.ready = true;
  if (S.st) for (const p of S.st.players) if (p.id !== S.id) helloVoice(p.id);
}
function helloVoice(pid) { if (rtc.ready) send({ t: 'rtc', to: pid, d: { hello: 1 } }); }
function dropPeer(pid) { const e = rtc.pcs.get(pid); if (e) { try { e.pc.close(); } catch (x) {} if (e.audio) e.audio.remove(); rtc.pcs.delete(pid); } }
function getPeer(pid) {
  let e = rtc.pcs.get(pid); if (e) return e;
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  e = { pc, audio: null };
  rtc.pcs.set(pid, e);
  if (rtc.mic) for (const tr of rtc.mic.getTracks()) pc.addTrack(tr, rtc.mic); else pc.addTransceiver('audio', { direction: 'recvonly' });
  pc.onicecandidate = (ev) => { if (ev.candidate) send({ t: 'rtc', to: pid, d: { ice: ev.candidate } }); };
  pc.ontrack = (ev) => {
    if (!e.audio) { e.audio = document.createElement('audio'); e.audio.autoplay = true; e.audio.playsInline = true; document.body.appendChild(e.audio); }
    e.audio.srcObject = ev.streams[0]; e.audio.muted = !S.voiceOn; e.audio.play().catch(() => {});
  };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') dropPeer(pid); };
  return e;
}
async function onRtc(from, d) {
  try {
    if (d.hello) {
      if (!rtc.ready) return;
      if (rtc.pcs.has(from)) return;
      if (S.id < from) { const e = getPeer(from); const offer = await e.pc.createOffer(); await e.pc.setLocalDescription(offer); send({ t: 'rtc', to: from, d: { sdp: e.pc.localDescription } }); }
      else send({ t: 'rtc', to: from, d: { hello: 1 } });
    } else if (d.sdp) {
      if (!rtc.ready) return;
      const e = getPeer(from);
      await e.pc.setRemoteDescription(d.sdp);
      if (d.sdp.type === 'offer') { const ans = await e.pc.createAnswer(); await e.pc.setLocalDescription(ans); send({ t: 'rtc', to: from, d: { sdp: e.pc.localDescription } }); }
    } else if (d.ice) { const e = rtc.pcs.get(from); if (e) await e.pc.addIceCandidate(d.ice); }
  } catch (err) { /* la voix ne doit jamais casser le jeu */ }
}
function toggleVoice() {
  S.voiceOn = !S.voiceOn;
  if (rtc.mic) for (const tr of rtc.mic.getTracks()) tr.enabled = S.voiceOn;
  for (const e of rtc.pcs.values()) if (e.audio) e.audio.muted = !S.voiceOn;
  setHud([{ t: 'Voix : ' + (S.voiceOn ? 'activée' : 'coupée'), size: 80 }], 1.5); updateBoard();
}
let voiceT = 0;
const _a = new V3(), _b = new V3();
function voiceVolumes() {
  camera.getWorldPosition(_a);
  for (const [pid, e] of rtc.pcs) {
    if (!e.audio) continue;
    const info = S.peers.get(pid);
    const vk = info && info.par === 'm' ? S.vikings.get('p' + pid) : (info && info.par === 't' ? table.T.vik.get('p' + pid) : S.hallAv.get(pid));
    let vol = 0.3;
    const here = S.mode === 'match' ? 'm' : (S.mode === 'table' ? 't' : 'h');
    if (vk && vk.root.visible && vk.root.parent && vk.root.parent.visible !== false && info.par === here) { vk.headPos(_b); vol = clamp(1.25 / (1 + _a.distanceTo(_b) * 0.16), 0.18, 1); }
    e.audio.volume = vol;
  }
}

// ---------------------------------------------------------------- mode écran (clavier / souris)
const K = { yaw: 0, pitch: 0, swing: [-1, -1], swingT: [new V3(), new V3()], row: [-1, -1], keys: {} };
const _m = new THREE.Matrix4(), _q = new Q4(), _q2 = new Q4(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _t1 = new V3(), _t2 = new V3(), _t3 = new V3(), _t4 = new V3(), _t5 = new V3();
function aimPoint(out) {
  // point visé, dans le repère du rig ; aide à la visée sur ennemis et gongs
  const camW = camera.getWorldPosition(_t1), dir = camera.getWorldDirection(_t2);
  let best = null, ba = 0.2;
  const cands = [];
  if (S.mode === 'hall') { if (!D.dead) cands.push(dummy.headPos(new V3())); for (const g of spot.gongs) cands.push(g.holder.getWorldPosition(new V3())); }
  else for (const [id, vk] of S.vikings) { const v = S.st.roster.find(x => x.id === id); if (v && sideOf(v.team) !== sideOf(S.team) && vk.alive) cands.push(vk.headPos(new V3())); }
  for (const c of cands) { const to = _t3.copy(c).sub(camW); const d = to.length(); if (d > 2.7) continue; const ang = to.normalize().angleTo(dir); if (ang < ba) { ba = ang; best = c; } }
  if (best) out.copy(best); else out.copy(camW).addScaledVector(dir, 1.75);
  return rig.worldToLocal(out);
}
function desktopHands(dt) {
  camera.position.set(0, 1.62, 0); camera.rotation.set(K.pitch, K.yaw, 0);
  const wetY = S.mode === 'match' ? -0.45 : TROUGH.y - 0.14;
  for (let i = 0; i < 2; i++) {
    const sg = i ? 1 : -1, h = hands[i];
    _e.set(0, K.yaw, 0); _q.setFromEuler(_e);
    if (K.swing[i] >= 0) {
      K.swing[i] += dt / 0.3; const s = K.swing[i];
      const T = K.swingT[i];
      const sh = _t1.set(sg * 0.25, -0.25, 0).applyQuaternion(_q).add(camera.position);
      const u = _t2.copy(T).sub(sh).normalize();
      const hp = _t3.copy(T).addScaledVector(u, -PADDLE_LEN * 0.9);
      const axis = _t4.set(1, 0, 0).applyQuaternion(_q);
      const ang = 1.25 - Math.min(1, s) * 1.75;
      const dir = _t5.copy(u).applyAxisAngle(axis, ang);
      h.position.copy(hp); quatFromDir(dir, h.quaternion);
      if (s >= 1.25) K.swing[i] = -1;
    } else if (K.row[i] >= 0) {
      K.row[i] += dt / 0.62; const u = K.row[i];
      const down = u > 0.16 && u < 0.86;
      const tip = _t1.set(sg * 1.0, down ? wetY : wetY + 0.55, -0.6 + 1.2 * u);
      const hp0 = _t2.set(sg * 0.32, 1.15, tip.z * 0.3);
      const dir = _t3.copy(tip).sub(hp0).normalize();
      h.position.copy(tip).addScaledVector(dir, -PADDLE_LEN); quatFromDir(dir, h.quaternion);
      if (u >= 1) K.row[i] = -1;
    } else {
      h.position.set(sg * 0.5, -0.62, -0.25).applyQuaternion(_q).add(camera.position);
      quatFromDir(_t1.set(sg * 0.55, 0.62, -0.5).applyQuaternion(_q).normalize(), h.quaternion);
    }
  }
  const k = K.keys;
  if ((k.KeyA || k.ArrowLeft || k.KeyW || k.ArrowUp) && K.row[0] < 0 && K.swing[0] < 0) K.row[0] = 0;
  if ((k.KeyD || k.ArrowRight || k.KeyW || k.ArrowUp) && K.row[1] < 0 && K.swing[1] < 0) K.row[1] = 0;
}
function swing(i) { if (K.swing[i] >= 0) return; aimPoint(K.swingT[i]); K.swing[i] = 0; K.row[i] = -1; sfx.swish(); }
window.__game.swing = swing; window.__game.K = K;

renderer.domElement.addEventListener('mousedown', (e) => {
  if (S.xr || !S.started || S.spec) return;
  if (document.pointerLockElement !== renderer.domElement) { try { renderer.domElement.requestPointerLock(); } catch (x) {} }
  swing(e.button === 2 ? 0 : 1);
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousemove', (e) => {
  if (S.xr || document.pointerLockElement !== renderer.domElement) return;
  K.yaw -= e.movementX * 0.0025; K.pitch = clamp(K.pitch - e.movementY * 0.0025, -1.3, 1.3);
});
document.addEventListener('keydown', (e) => {
  K.keys[e.code] = true;
  if (S.spec) { camKey(e); return; }
  if (!S.started || S.xr || e.repeat) return;
  if (S.mode === 'hall') {
    if (e.code === 'Enter') gongAction('go');
    else if (e.code === 'KeyT') gongAction('table');
    else if (e.code === 'Digit1' || e.code === 'Minus') send({ t: 'set', k: 'crew', v: -1 });
    else if (e.code === 'Digit2' || e.code === 'Equal') send({ t: 'set', k: 'crew', v: 1 });
    else if (e.code === 'KeyR') send({ t: 'set', k: 'bots' });
    else if (e.code === 'KeyF') send({ t: 'set', k: 'level' });
    else if (e.code === 'KeyN') respawnDummy();
  }
  if (S.mode === 'table') table.key(e.code);
  if (e.code === 'KeyC') extras.throwAuto();
  if (e.code === 'Digit7') special('bolt'); if (e.code === 'Digit8') special('fire'); if (e.code === 'Digit9') special('hulk');
  if (e.code === 'KeyM') extras.toggleMenu();
  if (e.code === 'KeyP') selfie(e.shiftKey);
  if (e.code === 'KeyB' && S.mode === 'match') drumBeat(T, 0);
  if (e.code === 'Space' && S.gull) S.poopKey = true;
});
document.addEventListener('keyup', (e) => { K.keys[e.code] = false; });

// ---------------------------------------------------------------- pagaies : positions, vitesses
const P = [0, 1].map(() => ({ tip: new V3(), prev: new V3(), vel: new V3(), base: new V3(), mid: new V3(), tipL: new V3(), prevL: new V3(), velL: new V3(), wet: false, hitCd: new Map(), speed: 0 }));
function localFrame() { return S.mode === 'match' && S.boats[S.team] && !S.spectator ? S.boats[S.team].group : rig; }
function trackPaddles(dt) {
  const frame = localFrame();
  for (let i = 0; i < 2; i++) {
    const p = P[i], h = hands[i];
    p.prev.copy(p.tip); p.prevL.copy(p.tipL);
    h.getWorldPosition(p.base);
    const PL = HOLD[i] === 1 ? PADDLE_LEN : 0.14;
    p.tip.set(0, 0, -PL).applyMatrix4(h.matrixWorld);
    p.mid.set(0, 0, -PL * 0.45).applyMatrix4(h.matrixWorld);
    p.tipL.copy(p.tip); frame.worldToLocal(p.tipL);
    if (S.skip > 0 || dt <= 0) { p.vel.set(0, 0, 0); p.velL.set(0, 0, 0); p.prev.copy(p.tip); p.prevL.copy(p.tipL); }
    else {
      _t1.copy(p.tip).sub(p.prev).divideScalar(dt); p.vel.lerp(_t1, 0.6);
      _t1.copy(p.tipL).sub(p.prevL).divideScalar(dt); p.velL.lerp(_t1, 0.6);
    }
    p.speed = p.vel.length();
    for (const [k, v] of p.hitCd) { if (v - dt <= 0) p.hitCd.delete(k); else p.hitCd.set(k, v - dt); }
  }
}
function segDist(a, b, c) { // distance du point c au segment ab
  _t1.copy(b).sub(a); const l2 = _t1.lengthSq(); let t = l2 > 0 ? _t2.copy(c).sub(a).dot(_t1) / l2 : 0; t = clamp(t, 0, 1);
  return _t2.copy(a).addScaledVector(_t1, t).distanceTo(c);
}
const _t6 = new V3();
// arrêt sur image de la pagaie : au contact, elle reste plantée un court instant au lieu de traverser l'ennemi
const stopQ = [new Q4(), new Q4()], stopT = [0, 0], _hq = new Q4();
function hitStop(i, dur = 0.1) { paddles[i].getWorldQuaternion(stopQ[i]); stopT[i] = T + dur; }
function hitStopStep() { for (let i = 0; i < 2; i++) { if (stopT[i] > T) { hands[i].getWorldQuaternion(_hq).invert(); paddles[i].quaternion.copy(_hq).multiply(stopQ[i]); } else if (stopT[i]) { stopT[i] = 0; paddles[i].quaternion.identity(); } } }
// où tombe le coup : tête, corps ou jambes
function hitPart(p, hp, tp) { // plus de jambes : tête ou corps
  if (segDist(p.mid, p.tip, hp) < 0.28) return 'h';
  return segDist(p.mid, p.tip, tp) < 0.38 ? 'b' : null;
}
// Dégâts selon la force : en dessous d'une certaine vitesse, rien ; ensuite, plus on tape fort, plus ça fait mal.
// Dégâts selon la force du coup : rien sous le seuil, puis proportionnel à la vitesse du bout de la pagaie (ou du poing), plafonné.
// La vitesse est mesurée par rapport à son propre drakkar : avancer vite sur l'eau ne rend pas le coup plus fort.
function forceOf(sp, pad, xr) {
  const thr = !xr ? 1.6 : (pad ? 2.8 : 2.2);
  if (sp < thr) return 0;
  return clamp((sp - thr) * (pad ? 5.5 : 2.5) + 3, 3, pad ? 36 : 12);
}
function forceDmg(i) { return forceOf(Math.min(P[i].speed, P[i].velL.length() + 0.5), HOLD[i] === 1, S.xr); }
// ---- ce que tient chaque main : 0 rien, 1 pagaie, 2 bouclier, 3 arc. On tient avec la gâchette latérale ; on lâche en la relâchant.
const HOLD = [0, 0], HG = [false, false], backAnchor = new THREE.Object3D(); rig.add(backAnchor);
const myBow = makeBow(); myBow.visible = false; hands[0].add(myBow);
const arrowM = new THREE.Mesh((() => { const g = new THREE.CylinderGeometry(0.008, 0.008, 1, 5); g.rotateX(Math.PI / 2); return g; })(), new THREE.MeshBasicMaterial({ color: 0xe8d8b0 })); arrowM.visible = false; scene.add(arrowM);
const BOWS = { drawing: false, tp: false }, _he = new THREE.Euler(0, 0, 0, 'YXZ');
function isArc() { return S.mode === 'match' && !!(S.st && S.st.arc); }
function holdStep(dt) {
  const arc = isArc(), fight = S.mode === 'match' && S.alive && !S.gull && !S.spectator, free = S.mode === 'hall' || fight;
  _he.setFromQuaternion(camera.quaternion); const yaw = _he.y;
  HOLD[0] = HOLD[1] = free ? 1 : 0; // les pagaies sont toujours en main : on ne peut ni les lâcher ni les reprendre
  for (let i = 0; i < 2; i++) paddles[i].visible = HOLD[i] === 1 && !extras.holding(i) && CP.held !== i;
  const sh = free ? 0 : -1; // bouclier sanglé à la main gauche
  if (sh >= 0) { if (myShield.parent !== hands[sh]) { hands[sh].add(myShield); myShield.position.set(sh ? 0.09 : -0.09, 0.02, S.xr ? -0.12 : -0.22); myShield.rotation.set(0, 0, 0); } }
  else { if (myShield.parent !== backAnchor) { backAnchor.add(myShield); myShield.position.set(0, 0, 0); myShield.rotation.set(0, Math.PI / 2, 0); } backAnchor.position.set(camera.position.x + Math.sin(yaw) * 0.26, camera.position.y - 0.42, camera.position.z + Math.cos(yaw) * 0.26); backAnchor.rotation.y = yaw; }
  myShield.visible = !arc && free && !S.spec;
  // arc : il est dans la main gauche ; la main droite attrape la corde (gâchette près de l'arc), tire en arrière et lâche
  myBow.visible = HOLD[0] === 3;
  if (HOLD[0] === 3 && S.xr) {
    const gp = hc(1).userData.src && hc(1).userData.src.gamepad, trig = !!(gp && gp.buttons[0] && gp.buttons[0].pressed);
    hands[0].getWorldPosition(_t1); hands[1].getWorldPosition(_t2); const d = _t1.distanceTo(_t2);
    if (trig && !BOWS.tp && d < 0.4) { BOWS.drawing = true; sfx.creak(); }
    if (BOWS.drawing) {
      const draw = clamp(d - 0.08, 0, 0.62);
      arrowM.visible = true; arrowM.position.copy(_t2).lerp(_t1, 0.5); arrowM.lookAt(_t1); arrowM.scale.set(1, 1, d + 0.3);
      if (Math.random() < dt * 20) { pulse(1, 0.15 + draw * 0.9, 25); pulse(0, 0.1 + draw * 0.4, 25); } // la corde qui se tend
      if (!trig) { BOWS.drawing = false; arrowM.visible = false; if (draw > 0.12) { _t3.copy(_t1).sub(_t2).normalize(); extras.shoot(_t1.addScaledVector(_t3, 0.12), _t3.multiplyScalar(14 + draw / 0.62 * 40)); pulse(0, 1, 90); pulse(1, 0.6, 50); } }
    }
    BOWS.tp = trig;
  } else { BOWS.drawing = false; arrowM.visible = false; }
}
// ---- attaques spéciales : une combinaison de mouvements des bras, comme dans les jeux de combat
const SP = { up: 0, upOk: 0, ball: 0, ballOk: 0, cross: 0, crossOk: 0, cd: 0, told: true, glow: null };
function special(kind) {
  if (S.mode === 'hall') { // devant le miroir des pouvoirs : on s'entraîne, l'effet part pour de faux
    if (SP.cd > 0 || !nearMirror()) return false;
    SP.cd = 2.5; SP.told = true; SP.up = SP.ball = SP.cross = SP.upOk = SP.ballOk = SP.crossOk = 0; pulse(undefined, 1, 300); sfx.powerup();
    if (kind === 'bolt') { MIRROR.g.getWorldPosition(_t6); _t6.y = 0.4; boltFx(_t6.clone()); setHud([{ t: 'FOUDRE !', size: 120, color: '#bfe0ff' }, { t: 'en partie, elle tombe sur le drakkar ennemi', size: 44 }], 2); }
    else if (kind === 'hulk') { mini.giantT = 5; if (selfV) selfV.giantT = 5; sfx.ogreDeath(); setHud([{ t: 'GÉANT !', size: 130, color: '#60ff80' }, { t: 'en partie, tu tapes deux fois plus fort', size: 44 }], 2); }
    else { hands[0].getWorldPosition(_t1); hands[1].getWorldPosition(_t2); _t1.lerp(_t2, 0.5); camera.getWorldDirection(_t3); _t3.y += 0.06; _t3.normalize(); extras.fire(_t1.addScaledVector(_t3, 0.3).clone(), _t3.multiplyScalar(17)); setHud([{ t: 'BOULE DE FEU !', size: 110, color: '#ffb040' }], 1.5); }
    return true;
  }
  if (SP.cd > 0 || S.mode !== 'match' || !S.alive || S.gull || S.spectator || !S.st || S.st.phase !== 'match') return false;
  SP.cd = 20; SP.told = false; SP.up = SP.ball = SP.cross = SP.upOk = SP.ballOk = SP.crossOk = 0; pulse(undefined, 1, 350);
  if (kind === 'bolt') { send({ t: 'sp', k: 'bolt', team: enemyOf(S.team) }); setHud([{ t: 'FOUDRE !', size: 120, color: '#bfe0ff' }], 1.2); }
  else if (kind === 'hulk') { send({ t: 'sp', k: 'hulk' }); }
  else { send({ t: 'sp', k: 'fire' }); hands[0].getWorldPosition(_t1); hands[1].getWorldPosition(_t2); _t1.lerp(_t2, 0.5); camera.getWorldDirection(_t3); _t3.y += 0.06; _t3.normalize(); extras.fire(_t1.addScaledVector(_t3, 0.3).clone(), _t3.multiplyScalar(17)); setHud([{ t: 'BOULE DE FEU !', size: 110, color: '#ffb040' }], 1.2); }
  return true;
}
function specialStep(dt) {
  if (SP.cd > 0) { SP.cd -= dt; if (SP.cd <= 0 && !SP.told && S.mode === 'match') { SP.told = true; sfx.powerup(); pulse(undefined, 0.4, 120); setHud([{ t: 'Pouvoir prêt !', size: 60, color: '#bfe3a0' }], 1.4); } }
  if (!SP.glow) { SP.glow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); SP.glow.visible = false; scene.add(SP.glow); }
  SP.glow.visible = false;
  const canSp = (S.mode === 'match' && S.alive && !S.gull) || (S.mode === 'hall' && nearMirror());
  if (!S.xr || SP.cd > 0 || !canSp || BOWS.drawing) { SP.up = SP.ball = SP.cross = 0; return; }
  _he.setFromQuaternion(camera.quaternion); const yaw = _he.y, sn = Math.sin(yaw), cs = Math.cos(yaw), hp = camera.position, L = hands[0].position, R = hands[1].position;
  const ly = L.y - hp.y, ry = R.y - hp.y, lf = -((L.x - hp.x) * sn + (L.z - hp.z) * cs), rf = -((R.x - hp.x) * sn + (R.z - hp.z) * cs), lr = (L.x - hp.x) * cs - (L.z - hp.z) * sn, rr = (R.x - hp.x) * cs - (R.z - hp.z) * sn, d = L.distanceTo(R);
  const charge = (key, cond, need) => { if (cond) { SP[key] += dt; if (SP[key] >= need && SP[key] - dt < need) { sfx.magic(); pulse(undefined, 0.6, 120); } if (SP[key] >= need) SP[key + 'Ok'] = 0.9; } else SP[key] = 0; if (SP[key + 'Ok'] > 0) SP[key + 'Ok'] -= dt; };
  // FOUDRE : les deux mains au-dessus de la tête, puis on les abat
  charge('up', ly > 0.2 && ry > 0.2, 0.5);
  if (SP.upOk > 0 && ly < -0.3 && ry < -0.3) return void special('bolt');
  // BOULE DE FEU : mains jointes devant la poitrine (elle grossit), puis on pousse en avant
  const joined = d < 0.22 && ly < -0.08 && ly > -0.6 && lf < 0.42 && rf < 0.42;
  charge('ball', joined, 0.5);
  if (joined && SP.ball > 0.1) { SP.glow.visible = true; hands[0].getWorldPosition(_t1); hands[1].getWorldPosition(_t2); SP.glow.position.copy(_t1).lerp(_t2, 0.5); SP.glow.scale.setScalar(0.4 + Math.min(1.4, SP.ball * 2)); }
  if (SP.ballOk > 0 && lf > 0.5 && rf > 0.5 && d < 0.5) return void special('fire');
  // GÉANT : bras croisés devant soi, puis on les écarte d'un coup
  charge('cross', lr > rr + 0.08 && ly < 0 && ry < 0 && lf > 0.05 && rf > 0.05, 0.4);
  if (SP.crossOk > 0 && d > 1.1 && lr < rr) return void special('hulk');
}
function boltFx(pos) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xeaf4ff, toneMapped: false }); let x = pos.x, z = pos.z, y = 0.5;
  while (y < 26) { const h = 1.5 + Math.random() * 2.5, nx = x + (Math.random() - 0.5) * 2.2, nz = z + (Math.random() - 0.5) * 2.2, seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1, 0.16), mat); seg.position.set((x + nx) / 2, y + h / 2, (z + nz) / 2); seg.scale.y = Math.hypot(h, nx - x, nz - z); seg.lookAt(nx, y + h, nz); seg.rotateX(Math.PI / 2); g.add(seg); x = nx; z = nz; y += h; }
  scene.add(g); setTimeout(() => scene.remove(g), 380);
  at(pos); sfx.thunder(); sfx.wood(); fx.sparks(pos, 50); fx.splash(pos, 20);
  flashS.visible = true; flashS.material.color.set(0xffffff); flashS.material.opacity = 0.5;
}
// ---- se déplacer dans la salle : sur les mains (on pose une main par terre et on pousse), ou au stick gauche
const LOCO = { v: new V3(), prev: [new V3(), new V3()], had: [false, false], pushing: false };
// direction du regard à plat, lue directement sur la pose du casque de cette image (et non sur la caméra de l'image précédente)
function headForward(out) {
  const xc = renderer.xr.isPresenting ? renderer.xr.getCamera() : null, c0 = xc && xc.cameras && xc.cameras[0];
  if (c0) { const e = c0.matrix.elements, lx = -e[8], lz = -e[10], cy = Math.cos(rig.rotation.y), sy = Math.sin(rig.rotation.y); out.set(lx * cy + lz * sy, 0, -lx * sy + lz * cy); }
  else { camera.getWorldDirection(out); out.y = 0; }
  if (out.lengthSq() < 1e-6) out.set(0, 0, -1); return out.normalize();
}
function locoStep(dt) {
  if (S.mode !== 'hall' || !S.xr || dt <= 0 || S.spec) { LOCO.had[0] = LOCO.had[1] = false; LOCO.v.set(0, 0, 0); return; }
  let pushed = false; const cy = Math.cos(rig.rotation.y), sy = Math.sin(rig.rotation.y);
  for (let i = 0; i < 2; i++) {
    const lp = hands[i].position, g = rig.position.y + lp.y < 0.17;
    if (g && LOCO.had[i]) {
      const dx = lp.x - LOCO.prev[i].x, dy = lp.y - LOCO.prev[i].y, dz = lp.z - LOCO.prev[i].z, wx = dx * cy + dz * sy, wz = -dx * sy + dz * cy;
      rig.position.x -= wx; rig.position.z -= wz; rig.position.y = Math.max(0, rig.position.y - dy);
      _t1.set(-wx / dt, -dy / dt, -wz / dt); LOCO.v.lerp(_t1, 0.5); pushed = true;
    }
    LOCO.prev[i].copy(lp); LOCO.had[i] = g;
  }
  if (pushed && !LOCO.pushing) { extras.note('move'); pulse(undefined, 0.25, 25); } LOCO.pushing = pushed;
  if (LOCO.v.length() > 8) LOCO.v.setLength(8);
  if (!pushed) { LOCO.v.y -= 9.8 * dt; rig.position.addScaledVector(LOCO.v, dt); if (rig.position.y <= 0) { rig.position.y = 0; LOCO.v.y = 0; const k = Math.exp(-5 * dt); LOCO.v.x *= k; LOCO.v.z *= k; } }
  const gp = hc(0).userData.src && hc(0).userData.src.gamepad;
  if (gp && gp.axes.length > 1 && CP.held !== 0) {
    // stick gauche : on avance là où la tête regarde (et de côté par rapport à elle), quelle que soit l'orientation du corps
    let ax = gp.axes.length > 3 ? gp.axes[2] : 0, ay = gp.axes.length > 3 ? gp.axes[3] : 0;
    if (Math.hypot(ax, ay) < 0.05) { ax = gp.axes[0] || 0; ay = gp.axes[1] || 0; } // certaines manettes rangent le stick dans les deux premiers axes
    if (Math.hypot(ax, ay) > 0.25) {
      headForward(_t1);
      rig.position.x += (_t1.x * -ay + -_t1.z * ax) * 2.4 * dt; rig.position.z += (_t1.z * -ay + _t1.x * ax) * 2.4 * dt; if (!LOCO.stick) extras.note('move'); LOCO.stick = true;
    } else LOCO.stick = false;
  }
  const gr = hc(1).userData.src && hc(1).userData.src.gamepad;
  if (gr && gr.axes.length > 1 && CP.held !== 1) {
    let tx = gr.axes.length > 3 ? gr.axes[2] : 0; if (Math.abs(tx) < 0.05) tx = gr.axes[0] || 0;
    if (Math.abs(tx) > 0.6 && !LOCO.turned) {
      LOCO.turned = true; const da = (tx > 0 ? -1 : 1) * Math.PI / 6, th = rig.rotation.y, hx = camera.position.x, hz = camera.position.z;
      const wx0 = hx * Math.cos(th) + hz * Math.sin(th), wz0 = -hx * Math.sin(th) + hz * Math.cos(th), wx1 = hx * Math.cos(th + da) + hz * Math.sin(th + da), wz1 = -hx * Math.sin(th + da) + hz * Math.cos(th + da);
      rig.rotation.y = th + da; rig.position.x += wx0 - wx1; rig.position.z += wz0 - wz1; pulse(1, 0.2, 20);
    } else if (Math.abs(tx) < 0.3) LOCO.turned = false;
  }
  const r = Math.hypot(rig.position.x, rig.position.z); if (r > 8.7) { rig.position.x *= 8.7 / r; rig.position.z *= 8.7 / r; }
}
// coup paré par un bouclier : étincelles, bruit de métal, grosse vibration
function parryFx(pos, hand) { fx.sparks(pos, 22); at(pos); sfx.clang(); if (hand !== undefined) hitStop(hand, 0.12); if (hand !== undefined) buzz(hand, [[0.5, 35], [0, 45], [0.5, 35], [0, 45], [0.35, 35]]); }
// points le long des pagaies d'un viking (pour parer avec la pagaie)
const _ppt = [0, 1, 2, 3, 4, 5].map(() => new V3());
function vikingPadPts(vk) { let n = 0; for (let h = 0; h < 2; h++) for (const f of [0.45, 0.72, 1]) _ppt[n++].set(0, 0, -PADDLE_LEN * f).applyMatrix4(vk.hands[h].matrixWorld); return _ppt; }
function myPadPts() { let n = 0; for (let h = 0; h < 2; h++) for (const f of [0.45, 0.72, 1]) _ppt[n++].set(0, 0, -PADDLE_LEN * f).applyMatrix4(hands[h].matrixWorld); return _ppt; }
function redden(i) { if (fx.gore) paddles[i].userData.bladeMat.color.lerp(new THREE.Color(0x8a0010), 0.2); }
const HEAD_FX = ['bump', 'bump', 'black', 'tooth', 'tooth', 'tooth', 'nose', 'horn'];

// ---------------------------------------------------------------- salle de sport
const _g = new V3();
function gongAction(key) {
  if (/^c[1-5]$/.test(key)) { S.myCrew = +key[1]; send({ t: 'vote', crew: S.myCrew }); setHud([{ t: 'Ton vote : ' + S.myCrew + ' viking' + (S.myCrew > 1 ? 's' : '') + ' par drakkar', size: 60, color: '#bfe3a0' }], 1.5); return; }
  if (key === 'boty' || key === 'botn') { send({ t: 'vote', bots: key === 'boty' }); setHud([{ t: 'Ton vote : ' + (key === 'boty' ? 'avec' : 'sans') + ' robots', size: 60, color: '#bfe3a0' }], 1.5); return; }
  switch (key) {
    case 'boats-': send({ t: 'set', k: 'boats', v: -1 }); break;
    case 'boats+': send({ t: 'set', k: 'boats', v: 1 }); break;
    case 'coop': send({ t: 'set', k: 'coop' }); break;
    case 'crew-': send({ t: 'set', k: 'crew', v: -1 }); break;
    case 'crew+': send({ t: 'set', k: 'crew', v: 1 }); break;
    case 'bots': send({ t: 'set', k: 'bots' }); break;
    case 'level': send({ t: 'set', k: 'level' }); break;
    case 'go': extras.note('vote'); S.myVote = 'boats'; S.lastCount = -1; send({ t: 'vote', mode: 'boats' }); break;
    case 'table': extras.note('vote'); S.myVote = 'table'; S.lastCount = -1; send({ t: 'vote', mode: 'table' }); break;
    case 'dummy': respawnDummy(); break;
  }
}
function hallStep(dt, t) {
  // gongs
  for (const g of spot.gongs) {
    g.cool -= dt;
    if (g.wob > 0) { g.wob -= dt; g.disc.rotation.z = Math.sin(g.wob * 40) * g.wob * 0.5; }
    if (g.cool > 0) continue;
    g.holder.getWorldPosition(_g);
    for (let i = 0; i < 2; i++) {
      if (P[i].speed > 1.2 && (P[i].tip.distanceTo(_g) < g.r + 0.1 || segDist(P[i].prev, P[i].tip, _g) < g.r + 0.06)) {
        g.cool = 0.8; g.wob = 0.6; sfx.gong(); pulse(i, 0.8, 80); fx.sparks(_g, 10); gongAction(g.key); break;
      }
    }
  }
  // auges : entraînement à la rame
  for (let i = 0; i < 2; i++) {
    const p = P[i], ax = Math.abs(p.tipL.x);
    const wet = p.tipL.y < TROUGH.y && ax > TROUGH.x0 - 0.05 && ax < TROUGH.x1 + 0.1 && p.tipL.z > TROUGH.z0 - 0.1 && p.tipL.z < TROUGH.z1 + 0.1;
    if (wet && !p.wet) { _t1.copy(p.tip); _t1.y = TROUGH.y + 0.03; fx.splash(_t1, 8); sfx.splash(0.35); sfx.row(); pulse(i, 0.3, 30); row.counted[i] = false; }
    if (wet && !row.counted[i] && p.velL.z > 0.5) {
      row.counted[i] = true; extras.note('row'); row.times.push(t); if (row.times.length > 5) row.times.shift();
    }
    p.wet = wet;
  }
  const n = row.times.length;
  row.cad = n >= 2 && t - row.times[n - 1] < 2.2 ? 60 * (n - 1) / (row.times[n - 1] - row.times[0]) : 0;
  if (row.cad > (rec.cad || 0) && n >= 4) { rec.cad = row.cad; saveRec(); }
  // ennemi d'entraînement
  if (!D.dead) {
    dummy.setPose(dummyPose(t));
    const hp = dummy.headPos(_t3), tp = dummy.torsoPos(_t4);
    for (let i = 0; i < 2; i++) {
      const p = P[i]; if (p.speed < 1.6 || p.hitCd.has('dummy')) continue;
      if (segDist(p.mid, p.tip, dummy.shieldPos(_t6)) < 0.27) { p.hitCd.set('dummy', 0.45); parryFx(_t6, i); continue; }
      let part = hitPart(p, hp, tp);
      if (!part) continue;
      p.hitCd.set('dummy', 0.35);
      let dmg = forceDmg(i); if (dmg <= 0) { pulse(i, 0.2, 20); continue; }
      if (!D.t0) D.t0 = t;
      const dir = _t5.copy(p.vel).normalize();
      let kind = 'blood';
      if (part === 'l') { kind = 'leg'; dmg *= 0.45; }
      else if (part === 'b') { if (D.armor > 0) { D.armor--; kind = 'armor'; dmg *= 0.3; } else dmg *= 0.8; }
      else if (D.helm && Math.random() < 0.55) { D.helm = false; kind = 'helm'; dmg *= 0.5; }
      else {
        const pool = HEAD_FX.slice(); if (D.hp < 65) pool.push('eye', 'eye', 'tooth'); if (D.hp < 35) pool.push('eye', 'eye', 'horn');
        kind = fx.gore ? pool[(Math.random() * pool.length) | 0] : (Math.random() < 0.5 ? 'bump' : 'black');
        if (kind === 'horn' && !D.helm) kind = 'bump';
      }
      D.hp -= dmg;
      dummy.hitFx(kind, fx, dir, fx.gore);
      sfx.thwack(clamp(p.speed / 5, 0.5, 1.2)); if (fx.gore && kind !== 'bump' && kind !== 'armor' && kind !== 'helm') sfx.squish();
      pulse(i, 1, 150); redden(i); hitStop(i); extras.note('hit:' + part);
      if (D.hp <= 0) {
        D.dead = true; const time = t - D.t0;
        dummy.die(fx, fx.gore, (pos) => { pos.y = 0.1; fx.blood(pos, 30); });
        if (!rec.kill || time < rec.kill) { rec.kill = time; saveRec(); }
        setHud([{ t: 'ENNEMI DÉMOLI', size: 90, color: '#ffd76a' }, { t: 'en ' + time.toFixed(1) + ' s — frappe le gong NOUVEL ENNEMI', size: 46 }], 3.5);
      }
    }
  }
  dummy.update(dt); mirrorStep(dt, t);
}

// ---------------------------------------------------------------- partie en mer
// camp d'un drakkar (plusieurs drakkars peuvent être alliés) et drakkar ennemi le plus proche encore habité
function sideOf(team) { const s = S.st && S.st.sides; return s ? s[team] : team; }
const TEAM_NAMES = ['BLEUS', 'ROUGES', 'VERTS', 'JAUNES'];
function enemyOf(team) {
  const b = S.boats[team]; let best = -1, bd = 1e9, any = -1;
  for (let i = 0; i < S.boats.length; i++) {
    const o = S.boats[i]; if (!o || i === team || sideOf(i) === sideOf(team)) continue; if (any < 0) any = i;
    if (o.sink >= 0 || !S.st.roster.some(v => v.team === i && v.alive)) continue;
    const d = b ? Math.hypot(o.x - b.x, o.z - b.z) : 0; if (d < bd) { bd = d; best = i; }
  }
  return best >= 0 ? best : (any >= 0 ? any : (team ? 0 : 1));
}
// centre (dans le monde) des vikings encore debout d'un bateau
function crewCenter(team, out) {
  const b = S.boats[team]; let z = 0, n = 0;
  for (const v of S.st.roster) if (v.team === team && v.alive) { const s = S.seats.get(v.id); if (s) { z += s.z; n++; } }
  z = n ? z / n : 0;
  return out.set(b.x + Math.sin(b.yaw) * z, 0, b.z + Math.cos(b.yaw) * z);
}
function matchStep(dt, t) {
  const st = S.st; if (!st) return;
  const B = S.boats[S.team]; if (!B) return;
  const playing = st.phase === 'match' && !S.ended;
  const pads = padEdges();
  if (S.gull) gullStep(dt, t, pads); else { drumStep(dt, t); if (pads[1].a) selfie(false); else if (pads[1].b) selfie(true); if (pads[0].a) camToggle(); }
  poopStep(dt); gullsUpdate(dt, t);
  // --- ramer
  if (S.alive && !S.spectator) {
    let botsAlive = 0; for (const v of st.roster) if (v.team === S.team && !v.human && v.alive) botsAlive++;
    const mult = (1 + 0.6 * botsAlive) / Math.sqrt(B.crew);
    let f = 0, w = 0;
    for (let i = 0; i < 2; i++) {
      const p = P[i];
      // généreux : la pagaie compte comme « dans l'eau » dès qu'elle passe sous le niveau du pont, hors de la coque
      const wet = p.tipL.y < DECK_Y + 0.12 && Math.abs(p.tipL.x) > 0.7;
      if (wet) {
        const s = clamp(p.velL.z, -6, 6);
        f += 0.42 * s * dt * mult; w += 0.2 * s * Math.sign(p.tipL.x) * dt * mult;
        if (!p.wet) { _t1.copy(p.tip); _t1.y = 0.08; fx.splash(_t1, 9); sfx.splash(0.4); sfx.row(); pulse(i, 0.35, 35); }
        else if (Math.abs(s) > 1.2 && Math.random() < 0.35) { _t1.copy(p.tip); _t1.y = 0.06; fx.splash(_t1, 2); }
        if (Math.abs(s) > 0.5) { S.lastStroke[S.team] = t; pulse(i, clamp(Math.abs(s) / 6, 0.12, 0.7), 30); } // on sent l'eau résister dans la manette
      }
      p.wet = wet;
    }
    if (S.owners[S.team] === S.id) { B.v += f; B.w += w; } else { S.stAcc.f += f; S.stAcc.w += w; }
  }
  // --- frapper
  if (S.alive && playing && !S.spectator && !(S.stunT > T)) {
    for (const [id, vk] of S.vikings) {
      if (!vk.alive) continue;
      const v = st.roster.find(x => x.id === id); if (!v || sideOf(v.team) === sideOf(S.team)) continue;
      const hp = vk.headPos(_t3), tp = vk.torsoPos(_t4);
      for (let i = 0; i < 2; i++) {
        const p = P[i]; if (p.speed < 1.6 || p.hitCd.has(id)) continue;
        if (segDist(p.mid, p.tip, vk.shieldPos(_t6)) < 0.27) { p.hitCd.set(id, 0.45); parryFx(_t6, i); send({ t: 'fx', k: 'parry', id }); const bt = S.bots.get(id); if (bt) bt.guardT = 0.5; continue; }
        if (v.human && vk.hands[0].children[0].visible) { let blk = -1; const pts = vikingPadPts(vk); for (let k = 0; k < 6; k++) if (segDist(p.mid, p.tip, pts[k]) < 0.13) { blk = k; break; } if (blk >= 0) { p.hitCd.set(id, 0.45); parryFx(_t6.copy(pts[blk]), i); send({ t: 'fx', k: 'parry', id, h: 1 + (blk > 2 ? 1 : 0) }); continue; } }
        const part = hitPart(p, hp, tp);
        if (!part) continue;
        p.hitCd.set(id, 0.35);
        let dmg = forceDmg(i); if (dmg <= 0) { pulse(i, 0.2, 20); continue; }
        const dir = _t5.copy(p.vel).normalize();
        S.lastHitId = id; S.lastHitT = T;
        send({ t: 'hit', id, dmg: Math.round(dmg), part, dir: [+dir.x.toFixed(2), +dir.y.toFixed(2), +dir.z.toFixed(2)] });
        pulse(i, 1, 150); redden(i); hitStop(i); extras.award('hit');
      }
    }
  }
  // --- bateaux et robots dont je suis responsable
  for (let tm = 0; tm < S.boats.length; tm++) {
    const b = S.boats[tm]; if (!b) continue;
    if (b.sink < 0 && S.st.phase === 'match' && !S.st.roster.some(v => v.team === tm && v.alive)) { b.sink = 0; at(b.group.position); sfx.wood(); } // un drakkar vidé de son équipage coule
    const mine = S.owners[tm] === S.id;
    if (mine) {
      const o = S.boats[enemyOf(tm)];
      let humans = 0, bots = 0; for (const v of st.roster) if (v.team === tm && v.alive) { if (v.human) humans++; else bots++; }
      let rowing = t - S.lastStroke[tm] < 1.1;
      if (!humans && bots && o && playing) rowing = boatAI(b, o, dt, st.settings.level);
      // cibles pour les robots de ce bateau
      const enemies = [];
      if (playing) for (const v of st.roster) {
        if (sideOf(v.team) === sideOf(tm) || !v.alive) continue;
        let wp = null, sp = null, pads = null;
        if (v.id === 'p' + S.id) { if (S.alive && !S.spectator && !S.gull) { wp = camera.getWorldPosition(new V3()); sp = myShield.getWorldPosition(new V3()); if (paddles[0].visible || paddles[1].visible) pads = myPadPts().map((q, k) => paddles[k > 2 ? 1 : 0].visible ? b.group.worldToLocal(q.clone()) : null); } }
        else { const vk = S.vikings.get(v.id); if (vk && vk.alive) { wp = vk.headPos(new V3()); sp = vk.shieldPos(new V3()); } }
        if (wp) enemies.push({ id: v.id, local: b.group.worldToLocal(wp), shield: b.group.worldToLocal(sp), pads, stun: v.stun });
      }
      const out = {}; let any = false;
      for (const bot of S.bots.values()) {
        if (bot.team !== tm) continue;
        const vk = S.vikings.get(bot.id); if (!vk || !vk.alive) continue;
        const a = simBot(bot, dt, t, enemies, rowing, st.settings.level);
        vk.setPose(a, true); out[bot.id] = a.map(x => +x.toFixed(3)); any = true;
        // de loin, le robot attrape ce qui traîne sur le pont et le lance
        bot.thr = (bot.thr === undefined ? 3 + Math.random() * 5 : bot.thr) - dt;
        if (bot.thr <= 0 && playing && !(bot.stunT > 0)) {
          bot.thr = ((st.arc ? [4.5, 3, 2] : [9, 6, 4])[st.settings.level] || 4) * (0.7 + Math.random() * 0.7);
          let far = null, fd = st.arc ? 90 : 30; for (const e of enemies) { const d = Math.hypot(e.local.x - bot.seat.x, e.local.z - bot.seat.z); if (d > 3.2 && d < fd) { fd = d; far = e; } }
          if (far) { const to = b.group.localToWorld(far.local.clone()), from = vk.headPos(new V3()); from.y += 0.35; const r = Math.random(); if (st.arc) extras.throwFrom(from, to, 4, tm, [1.5, 0.8, 0.4][st.settings.level] || 0.8, 34); else extras.throwFrom(from, to, r < 0.45 ? 0 : (r < 0.7 ? 3 : (r < 0.87 ? 1 : 2)), tm, [1.1, 0.6, 0.3][st.settings.level] || 0.6); }
        }
      }
      // les autres drakkars (alliés ou plus lointains) : on ne se rentre pas dedans
      for (let k = 0; k < S.boats.length; k++) { const q = S.boats[k]; if (!q || q === b || q === o || q.sink >= 0) continue; const dx = b.x - q.x, dz = b.z - q.z, d = Math.hypot(dx, dz); if (d < 3 && d > 0.01) { b.x += dx / d * (3 - d) * 0.5; b.z += dz / d * (3 - d) * 0.5; } }
      // collision entre coques
      if (o && b.sink < 0 && o.sink < 0) {
        let near = 99;
        for (const ca of b.circles()) for (const cb of o.circles()) {
          const dx = ca[0] - cb[0], dz = ca[1] - cb[1], d = Math.hypot(dx, dz);
          if (d < near) near = d;
          if (d < 1.66 && d > 0.001) { const k = (1.66 - d) * 0.5 / d; b.x += dx * k; b.z += dz * k; }
        }
        // abordage : bord à bord, les coques s'accrochent et les bateaux ralentissent
        if (near < 2.5) {
          b.v *= Math.exp(-2.4 * dt); b.w *= Math.exp(-2 * dt);
          // les grappins : une fois bord à bord, les deux bateaux glissent doucement jusqu'à être face à face
          // (on aligne les vikings encore debout des deux bords, pas le milieu des coques)
          const ca = crewCenter(tm, _t1), cb = crewCenter(enemyOf(tm), _t2);
          const along = (cb.x - ca.x) * -Math.sin(b.yaw) + (cb.z - ca.z) * -Math.cos(b.yaw);
          b.v += clamp(along, -1.2, 1.2) * 1.3 * dt;
        }
      }
      b.step(dt, true);
      netAcc.boat[tm] += dt;
      if (netAcc.boat[tm] > 0.066) { netAcc.boat[tm] = 0; send({ t: 'b', team: tm, s: [+b.x.toFixed(3), +b.z.toFixed(3), +b.yaw.toFixed(4), +b.v.toFixed(3), +b.w.toFixed(3)] }); if (any) send({ t: 'bots', team: tm, a: out }); }
    } else b.step(dt, false);
  }
  // rameur non propriétaire : envoie ses coups de pagaie
  if (S.owners[S.team] !== S.id && (S.stAcc.f || S.stAcc.w)) {
    netAcc.st += dt;
    if (netAcc.st > 0.066) { netAcc.st = 0; send({ t: 'st', team: S.team, f: +S.stAcc.f.toFixed(4), w: +S.stAcc.w.toFixed(4) }); S.stAcc.f = 0; S.stAcc.w = 0; }
  }
  for (const vk of S.vikings.values()) vk.update(dt);
  // vignette de confort quand le bateau tourne
  const wv = S.gull ? (S.gullMoving ? 0.55 : 0) : (S.spectator ? 0 : clamp((Math.abs(B.w) - 0.12) * 2.2, 0, 0.8));
  vig.material.opacity += (wv - vig.material.opacity) * Math.min(1, dt * 6); vig.visible = vig.material.opacity > 0.02;
}
const netAcc = { pose: 0, boat: [0, 0, 0, 0], st: 0 };

function boatAI(b, o, dt, level) {
  const vmax = [0.9, 1.4, 2.0][level] || 1.4;
  const r = o.right(_t1);
  // si plus personne ne se touche depuis un moment, le bateau robot se replace le long de l'autre
  if (T - S.lastDmgT > 9) { S.lastDmgT = T; b.aiOff = (Math.random() - 0.5) * Math.max(o.length, b.length); }
  const off = b.aiOff || 0, fwx = -Math.sin(o.yaw) * off, fwz = -Math.cos(o.yaw) * off;
  const pa = _t2.set(o.x + r.x * 1.78 + fwx, 0, o.z + r.z * 1.78 + fwz), pb = _t3.set(o.x - r.x * 1.78 + fwx, 0, o.z - r.z * 1.78 + fwz);
  const da = Math.hypot(pa.x - b.x, pa.z - b.z), db = Math.hypot(pb.x - b.x, pb.z - b.z);
  const p = da < db ? pa : pb, dist = Math.min(da, db);
  let want;
  if (dist > 1.0) want = Math.atan2(-(p.x - b.x), -(p.z - b.z));
  else { want = o.yaw; let d1 = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)); if (Math.abs(d1) > Math.PI / 2) want = o.yaw + Math.PI; }
  let err = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)), dir = 1;
  // la place visée est derrière et proche : le bateau robot recule au lieu de faire demi-tour
  if (dist > 1.0 && dist < 5 && Math.cos(err) < -0.25) { dir = -1; err = Math.atan2(Math.sin(want + Math.PI - b.yaw), Math.cos(want + Math.PI - b.yaw)); }
  b.w += clamp(err * 1.8, -1, 1) * 1.1 * dt;
  let vt = dist > 0.5 ? dir * Math.min(dir < 0 ? vmax * 0.7 : vmax, dist * 0.7) * (Math.cos(err) > 0.3 ? 1 : 0.25) : 0;
  // il suit nos mouvements : près de nous, il prend aussi notre vitesse (si on avance ou recule, il fait pareil)
  if (dist < 4) vt += clamp(o.v, -2.2, 2.2) * Math.cos(o.yaw - b.yaw) * 0.9;
  b.v += (vt - b.v) * Math.min(1, 1.6 * dt) + b.v * 0.55 * dt; // compense le frottement
  return Math.abs(vt) > 0.3;
}

// robot : tête, mains, attaque télégraphiée (on peut esquiver)
const _bh = new V3(), _bs = [new V3(), new V3()], _bd = new V3(), _bq = new Q4(), _bqa = new Q4(), _bqb = new Q4(), _bhp = new V3(), _bdir = new V3(), _btip = new V3(), _bmid = new V3();
const UP = new V3(0, 1, 0), _bT = new V3();
const _sa = new V3(), _sb = new V3();
function vslerp(a, b, k, out) { // interpolation sphérique entre deux directions
  const th = Math.acos(clamp(a.dot(b), -1, 1));
  if (th < 0.001) return out.copy(b);
  const s = Math.sin(th);
  _sa.copy(a).multiplyScalar(Math.sin((1 - k) * th) / s); _sb.copy(b).multiplyScalar(Math.sin(k * th) / s);
  return out.copy(_sa).add(_sb).normalize();
}
function segDistB(a, b, c) { _sa.copy(b).sub(a); const l2 = _sa.lengthSq(); const t = clamp(l2 > 0 ? _sb.copy(c).sub(a).dot(_sa) / l2 : 0, 0, 1); return _sb.copy(a).addScaledVector(_sa, t).distanceTo(c); }
const _gx = new V3(), _gy = new V3(), _gz = new V3(), _gm = new THREE.Matrix4();
const _bimp = new THREE.Vector3(), _bcock = new THREE.Vector3(), _bidle = new THREE.Vector3(), _bdT = new THREE.Vector3(), _bdh = new THREE.Vector3();
function simBot(bot, dt, t, enemies, rowing, level) {
  const seat = bot.seat;
  // le robot suit nos mouvements : il se déplace le long du pont, avance vers nous pour frapper, recule quand on le menace
  let near = null, nd = 6;
  for (const e of enemies) { const d = Math.hypot(e.local.x - seat.x, e.local.z - seat.z); if (d < nd) { nd = d; near = e; } }
  let wx = 0, wz = 0;
  if (near && !rowing) { wz = clamp(near.local.z - seat.z, -0.42, 0.42); const sx = Math.sign(near.local.x - seat.x); wx = sx * (bot.mode === 'strike' || bot.mode === 'wind' ? 0.3 : (nd < 1.5 ? -0.12 : 0.14)); }
  bot.ox = (bot.ox || 0) + (wx - (bot.ox || 0)) * Math.min(1, dt * 3.2); bot.oz = (bot.oz || 0) + (wz - (bot.oz || 0)) * Math.min(1, dt * 2.2);
  const stunned = bot.stunT > 0; if (stunned) bot.stunT -= dt;
  _bh.set(seat.x + bot.ox + Math.sin(t * 1.1 + bot.ph) * 0.02 + (stunned ? Math.sin(t * 14) * 0.1 : 0), seat.y + 1.42 + Math.sin(t * 2 + bot.ph) * 0.015 - Math.abs(bot.ox) * 0.25 - (stunned ? 0.12 : 0), seat.z + bot.oz);
  // modèle de pagaie (prise d'eau, traction, sortie, retour) : le buste se penche pour planter la pale puis se redresse en tirant
  const rowU = (t * 4.4 / 6.2832 + bot.ph * 0) % 1, rowPull = rowU < 0.6, rowK = rowPull ? rowU / 0.6 : 1 - (rowU - 0.6) / 0.4, rowE = rowK * rowK * (3 - 2 * rowK);
  const rowNow = rowing && bot.mode === 'idle' && !stunned;
  bot.lean = (bot.lean || 0) + ((rowNow ? 1 : 0) - (bot.lean || 0)) * Math.min(1, dt * 6);
  _bh.z += (-0.2 + 0.24 * rowE) * bot.lean; _bh.y -= 0.07 * (1 - rowE) * bot.lean;
  let best = null, bd = 2.75;
  for (const e of enemies) { const d = e.local.distanceTo(_bh); if (d < bd) { bd = d; best = e; } }
  if (stunned) { best = null; if (bot.mode !== 'idle') bot.mode = 'idle'; bot.cd = Math.max(bot.cd, 0.6); }
  // garde : le bouclier monte devant la tête ou reste devant le ventre, et change de temps en temps
  bot.gT = (bot.gT || 0) - dt; if (bot.gT <= 0) { bot.gT = 1.2 + Math.random() * 2.2; bot.gHigh = Math.random() < [0.35, 0.5, 0.6][level]; }
  if (bot.guardT > 0) bot.guardT -= dt;
  bot.cd -= dt;
  let tgt = null;
  if (bot.mode !== 'idle') { tgt = enemies.find(e => e.id === bot.tgt); if (!tgt) bot.mode = 'idle'; }
  if (bot.mode === 'idle' && best && bot.cd <= 0) { bot.mode = 'wind'; bot.tAcc = 0; bot.body = Math.random() < 0.4 ? 1 : 0; bot.tgt = best.id; bot.hand = Math.random() < 0.5 ? 0 : 1; bot.hit = false; tgt = best; }
  const look = tgt || best;
  let yaw = Math.sin(t * 0.6 + bot.ph) * 0.25, pitch = 0;
  if (look) { _bd.copy(look.local).sub(_bh).normalize(); yaw = Math.atan2(-_bd.x, -_bd.z); pitch = Math.asin(clamp(_bd.y, -0.8, 0.8)); }
  _e.set(pitch, yaw, 0); _bq.setFromEuler(_e);
  const a = [_bh.x, _bh.y, _bh.z, _bq.x, _bq.y, _bq.z, _bq.w];
  _e.set(0, yaw, 0); const qy = _q2.setFromEuler(_e);
  const W = [0.62, 0.48, 0.36][level] || 0.48;
  for (let i = 0; i < 2; i++) {
    const sg = i ? 1 : -1;
    const sh = _bs[i].set(sg * 0.27, -0.32, 0).applyQuaternion(qy).add(_bh);
    // direction de repos ou de rame
    if (rowing && bot.mode === 'idle') {
      // geste de pagaie : prise d'eau bras presque tendu devant, traction le long de la coque, sortie à la hanche, retour par l'extérieur
      const u = rowU, pull = rowPull, e = rowE;
      if (e < 0.5) _bhp.set(sg * (0.14 + 0.06 * e), -0.2 - 0.4 * e, -0.56 + 0.44 * e); else _bhp.set(sg * (0.17 + 0.08 * (e - 0.5)), -0.4 - 0.08 * (e - 0.5), -0.34 + 0.64 * (e - 0.5));
      if (!pull) { const lift = Math.sin(Math.PI * (u - 0.6) / 0.4); _bhp.x += sg * 0.08 * lift; _bhp.y += 0.1 * lift; }
      _bhp.applyQuaternion(qy).add(sh);
      _btip.set(seat.x + sg * 1.25, pull ? 0.05 : 0.05 + 0.6 * Math.sin(Math.PI * (u - 0.6) / 0.4), seat.z - 0.6 + 1.15 * e);
      _bdir.copy(_btip).sub(_bhp).normalize();
    } else {
      _bhp.set(sg * 0.1, -0.3, -0.2).applyQuaternion(qy).add(sh); // au repos : coude plié, main devant la poitrine
      _bdir.set(sg * 0.45, 0.85, -0.25 + Math.sin(t * 1.7 + bot.ph + i) * 0.08).applyQuaternion(qy).normalize();
    }
    const guard = i === 0 && !rowing && best && !(bot.mode !== 'idle' && bot.hand === 0);
    if (guard) {
      // main gauche en garde : pagaie dressée, bouclier tourné vers l'ennemi
      _bd.copy(best.local).sub(_bh).setY(0).normalize();
      const gy = bot.gHigh ? -0.02 : -0.5;
      _bhp.copy(_bh).addScaledVector(_bd, 0.34).addScaledVector(UP, gy - 0.02); _bhp.x += -_bd.z * -0.02; 
      _gx.copy(_bd).negate(); _gz.set(_bd.x * -0.18, -1, _bd.z * -0.18).normalize(); _gy.crossVectors(_gz, _gx).normalize(); _gx.crossVectors(_gy, _gz);
      _gm.makeBasis(_gx, _gy, _gz); _bq.setFromRotationMatrix(_gm);
      // le bouclier est décalé de 0,22 le long de la pagaie : on redescend la main d'autant
      _bhp.addScaledVector(_gz, 0.22);
      a.push(_bhp.x, _bhp.y, _bhp.z, _bq.x, _bq.y, _bq.z, _bq.w);
      continue;
    }
    if (bot.mode !== 'idle' && bot.hand === i && tgt) {
      const T = _bT.copy(tgt.local); if (bot.body === 2) T.y -= 1.05; else if (bot.body) T.y -= 0.5;
      const dist = T.distanceTo(sh), reach = clamp(dist - PADDLE_LEN * 0.92, 0, 0.5);
      _bd.copy(T).sub(sh).normalize();
      _bimp.copy(sh).addScaledVector(_bd, Math.max(reach, 0.3));                    // main à l'impact : bras détendu vers la cible
      _bdh.copy(_bd).setY(0).normalize();
      _bcock.set(sg * 0.1, 0, 0).applyQuaternion(qy).add(sh).addScaledVector(UP, 0.3).addScaledVector(_bdh, -0.1); // armé : main au-dessus de l'épaule
      _bidle.copy(_bhp);
      const dT = _bdT.copy(T).sub(_bimp).normalize(), sm = (x) => x * x * (3 - 2 * x);
      if (bot.mode === 'wind') _bhp.lerpVectors(_bidle, _bcock, sm(clamp(bot.tAcc / W, 0, 1)));
      else if (bot.mode === 'strike') _bhp.lerpVectors(_bcock, _bimp, clamp(bot.tAcc / 0.2, 0, 1));
      else _bhp.lerpVectors(_bimp, _bidle, sm(clamp(bot.tAcc / 0.45, 0, 1)));
      const idleD = _t3.copy(_bdir);
      const raised = _t1.copy(dT).multiplyScalar(0.25).add(UP).normalize();
      const end = _t2.copy(dT).addScaledVector(UP, -0.55).normalize();
      if (bot.mode === 'wind') vslerp(idleD, raised, clamp(bot.tAcc / W, 0, 1), _bdir);
      else if (bot.mode === 'strike') {
        vslerp(raised, end, clamp(bot.tAcc / 0.2, 0, 1), _bdir);
        _bmid.copy(_bhp).addScaledVector(_bdir, PADDLE_LEN * 0.45); _btip.copy(_bhp).addScaledVector(_bdir, PADDLE_LEN);
        if (!bot.hit && tgt.shield && segDistB(_bmid, _btip, tgt.shield) < 0.3) { // paré !
          bot.hit = true; send({ t: 'fx', k: 'parry', id: tgt.id, h: 0 }); onFx({ k: 'parry', id: tgt.id, h: 0 });
        }
        if (!bot.hit && tgt.pads) for (let k = 0; k < 6; k++) if (tgt.pads[k] && segDistB(_bmid, _btip, tgt.pads[k]) < 0.13) { bot.hit = true; onFx({ k: 'parry', id: tgt.id, h: 1 + (k > 2 ? 1 : 0), lp: tgt.pads[k], lb: S.boats[bot.team] }); break; }
        if (!bot.hit && segDistB(_bmid, _btip, T) < 0.3) {
          bot.hit = true;
          send({ t: 'hit', id: tgt.id, by: bot.id, dmg: [10, 15, 20][level] || 15, part: bot.body === 2 ? 'l' : (bot.body ? 'b' : 'h'), dir: [+_bdir.x.toFixed(2), 0, +_bdir.z.toFixed(2)] });
        }
      } else vslerp(end, idleD, clamp(bot.tAcc / 0.45, 0, 1), _bdir);
      const q = quatFromDir(_bdir, _bq);
      a.push(_bhp.x, _bhp.y, _bhp.z, q.x, q.y, q.z, q.w);
    } else {
      const q = quatFromDir(_bdir, _bq);
      a.push(_bhp.x, _bhp.y, _bhp.z, q.x, q.y, q.z, q.w);
    }
  }
  // avancement de l'attaque
  if (bot.mode !== 'idle') {
    bot.tAcc = (bot.tAcc || 0) + dt;
    if (bot.mode === 'wind' && bot.tAcc >= W) { bot.mode = 'strike'; bot.tAcc = 0; }
    else if (bot.mode === 'strike' && bot.tAcc >= 0.2) { bot.mode = 'recover'; bot.tAcc = 0; }
    else if (bot.mode === 'recover' && bot.tAcc >= 0.45) { bot.mode = 'idle'; bot.tAcc = 0; bot.cd = ([1.6, 1.0, 0.6][level] || 1.0) * (0.8 + Math.random() * 0.5); }
  } else bot.tAcc = 0;
  return a;
}


// ---------------------------------------------------------------- mode caméra (filmer la partie depuis le portable)
const cam = { view: 'third', idx: 0, pos: new V3(0, 3, 8), look: new V3(), init: false, rec: null, chunks: [], t0: 0, orbit: 0 };
const VIEWS = { first: '1re personne', third: '3e personne', front: 'Selfie de face', back: 'Selfie de dos', wide: 'Vue d\'ensemble' };
function camTargets() {
  const out = [];
  if (S.mode === 'match') { for (const [id, vk] of S.vikings) { if (vk.alive) { const v = S.st.roster.find(x => x.id === id); out.push({ vk, name: v ? v.name : id, human: v && v.human }); } } out.sort((a, b) => (b.human ? 1 : 0) - (a.human ? 1 : 0));
    for (const [pid, gl] of S.gulls) if (T - gl.at < 3) { const p = S.st.players.find(x => x.id === pid); out.unshift({ node: gl.g, gull: true, name: 'Mouette ' + (p ? p.name : ''), human: true }); } }
  else if (S.mode === 'table') { for (const s of table.T.seats) { const vk = table.T.vik.get(s.id); if (vk && vk.alive) out.push({ vk, name: s.name, human: s.human }); } }
  else for (const [pid, vk] of S.hallAv) { if (vk.root.visible) { const p = S.st && S.st.players.find(x => x.id === pid); out.push({ vk, name: p ? p.name : 'Viking', human: true }); } }
  return out;
}
const _ch = new V3(), _cf = new V3(), _cq = new Q4(), _cp = new V3(), _cl = new V3(), _cm = new THREE.Matrix4();
function specFrame(dt, t) {
  scene.updateMatrixWorld();
  if (S.mode === 'hall') { for (const [pid, vk] of S.hallAv) { const info = S.peers.get(pid); vk.root.visible = !!(info && info.par === 'h' && t - info.at < 3); vk.update(dt); } }
  else if (S.mode === 'table') table.step(dt, t);
  else { for (let tm = 0; tm < S.boats.length; tm++) if (S.boats[tm]) S.boats[tm].step(dt, false); for (const vk of S.vikings.values()) vk.update(dt); gullsUpdate(dt, t); }
  const list = camTargets();
  const tg = list.length ? list[((cam.idx % list.length) + list.length) % list.length] : null;
  let view = cam.view; if (!tg) view = 'wide';
  let direct = false;
  // en 1re personne, on cache la tête du viking filmé (sinon on voit l'intérieur de son visage)
  const hide = view === 'first' && tg ? (tg.gull ? tg.node : (tg.vk.head.parent === tg.vk.root ? tg.vk.head : null)) : null;
  if (cam.hidden && cam.hidden !== hide) cam.hidden.visible = true;
  if (hide && hide.visible) hide.visible = false;
  cam.hidden = hide;
  if (view === 'wide') {
    cam.orbit += dt * 0.12;
    let cx = 0, cz = 0, r = 6.5, h = 2.8, ly = 1.3;
    if (S.mode === 'table') { r = table.T.R + 5.5; h = 5.2; ly = 3.2; }
    if (S.mode === 'match' && S.boats[0] && S.boats[1]) { cx = 0; cz = 0; for (const q of S.boats) { cx += q.x / S.boats.length; cz += q.z / S.boats.length; } r = (S.boats.length > 2 ? 9 : 4.6) + Math.hypot(S.boats[0].x - S.boats[1].x, S.boats[0].z - S.boats[1].z) * 0.5; h = 2.3 + r * 0.1; }
    _cp.set(cx + Math.cos(cam.orbit) * r, h, cz + Math.sin(cam.orbit) * r); _cl.set(cx, ly, cz);
  } else {
    const node = tg.gull ? tg.node : tg.vk.head; node.getWorldPosition(_ch); node.getWorldQuaternion(_cq);
    _cf.set(0, 0, -1).applyQuaternion(_cq); _cf.y = 0; if (_cf.lengthSq() < 0.01) _cf.set(0, 0, -1); _cf.normalize();
    if (view === 'first') { direct = true; _cp.copy(_ch).addScaledVector(_cf, 0.02); }
    else if (view === 'third') { _cp.copy(_ch).addScaledVector(_cf, -2.7); _cp.y += 0.95; _cl.copy(_ch).addScaledVector(_cf, 1.6); }
    else if (view === 'front') { _cp.copy(_ch).addScaledVector(_cf, 1.2); _cp.x += -_cf.z * 0.45; _cp.z += _cf.x * 0.45; _cp.y += 0.22; _cl.copy(_ch); }
    else { _cp.copy(_ch).addScaledVector(_cf, -1.3); _cp.y += 0.3; _cl.copy(_ch).addScaledVector(_cf, 1.2); }
  }
  if (direct) { camera.position.copy(_cp); camera.quaternion.slerp(_cq, 1 - Math.exp(-dt * 14)); cam.pos.copy(_cp); cam.init = false; }
  else {
    const k = cam.init ? 1 - Math.exp(-dt * 5) : 1; cam.init = true;
    cam.pos.lerp(_cp, k); cam.look.lerp(_cl, k);
    camera.position.copy(cam.pos); _cm.lookAt(cam.pos, cam.look, UP); camera.quaternion.setFromRotationMatrix(_cm);
  }
  vig.visible = false;
  if (cam.rec) $('recT').textContent = ' ' + new Date((t - cam.t0) * 1000).toISOString().substr(14, 5);
  $('camWho').textContent = tg && view !== 'wide' ? tg.name : '—';
}
function setView(v) { cam.view = v; cam.init = false; for (const b of document.querySelectorAll('#camBar [data-view]')) b.classList.toggle('on', b.dataset.view === v); }
function toggleRec() {
  if (cam.rec) { cam.rec.stop(); return; }
  const stream = renderer.domElement.captureStream(30);
  const a = audioStream(); if (a) for (const tr of a.getAudioTracks()) stream.addTrack(tr);
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const mime = types.find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x));
  if (!mime) { $('recT').textContent = ' enregistrement impossible dans ce navigateur'; return; }
  cam.chunks = []; cam.t0 = T;
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
  rec.ondataavailable = (e) => { if (e.data && e.data.size) cam.chunks.push(e.data); };
  rec.onstop = () => {
    const blob = new Blob(cam.chunks, { type: mime.split(';')[0] });
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob);
    a2.download = 'drakkar-baston-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + 'h' + p(d.getMinutes()) + (mime.startsWith('video/mp4') ? '.mp4' : '.webm');
    document.body.appendChild(a2); a2.click(); a2.remove();
    cam.rec = null; window.__game.lastVideo = { size: blob.size, type: blob.type };
    $('btnRec').textContent = '● Enregistrer'; $('btnRec').classList.remove('on'); $('recT').textContent = ' vidéo enregistrée dans Téléchargements';
  };
  rec.start(500); cam.rec = rec; $('btnRec').textContent = '■ Arrêter'; $('btnRec').classList.add('on');
}
function camKey(e) {
  if (e.repeat) return;
  const map = { Digit1: 'first', Digit2: 'third', Digit3: 'front', Digit4: 'back', Digit5: 'wide' };
  if (map[e.code]) setView(map[e.code]);
  else if (e.code === 'ArrowRight') { cam.idx++; cam.init = false; }
  else if (e.code === 'ArrowLeft') { cam.idx--; cam.init = false; }
  else if (e.code === 'KeyR') toggleRec();
}
async function startCamera() {
  if (S.started) return;
  initAudio(); S.spec = true; S.started = true;
  $('btnCam').disabled = true; $('btnCam').textContent = 'Connexion…';
  await connect();
  if (S.solo) { $('msg').textContent = 'La caméra a besoin du serveur : lance le jeu depuis le portable (fichier .bat).'; return; }
  $('overlay').style.display = 'none'; $('cross').style.display = 'none'; $('camBar').style.display = 'flex';
  scene.add(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  paddles.forEach(p => { p.visible = false; }); spot.group.visible = false;
  for (const b of document.querySelectorAll('#camBar [data-view]')) b.addEventListener('click', () => setView(b.dataset.view));
  $('camPrev').addEventListener('click', () => { cam.idx--; cam.init = false; });
  $('camNext').addEventListener('click', () => { cam.idx++; cam.init = false; });
  $('btnRec').addEventListener('click', toggleRec);
  setView('third');
}
window.__game.cam = cam; window.__game.setView = setView; window.__game.toggleRec = toggleRec;
$('btnCam').addEventListener('click', startCamera);


// ================================================================ MOUETTE, TAMBOUR, SELFIE
// ---- boutons des manettes (front montant)
const padPrev = [[], []];
function padEdges() { // -> [{trigger, a, b}] par manette ; a/b = vient d'être pressé
  const out = [];
  for (let i = 0; i < 2; i++) {
    const gp = S.xr && hc(i).userData.src && hc(i).userData.src.gamepad, b = gp ? gp.buttons : [];
    const cur = [0, 1, 3, 4, 5].map(k => !!(b[k] && b[k].pressed));
    out.push({ trigger: cur[0], grip: cur[1], a: cur[3] && !padPrev[i][3], b: cur[4] && !padPrev[i][4], stick: cur[2] && !padPrev[i][2] });
    padPrev[i] = cur;
  }
  return out;
}

// ---- la mouette : quand on tombe à l'eau, on revient en mouette au-dessus de la bataille
function makeGull() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(bake([
    [new THREE.SphereGeometry(0.16, 10, 8), 0xffffff, M4(0, 0, 0, 0, 0, 0, 0.8, 0.75, 1.6)],
    [new THREE.SphereGeometry(0.09, 8, 6), 0xffffff, M4(0, 0.08, -0.26)],
    [new THREE.ConeGeometry(0.03, 0.14, 6), 0xf0a020, M4(0, 0.06, -0.39, -Math.PI / 2)],
    [new THREE.SphereGeometry(0.014, 5, 4), 0x111111, M4(-0.05, 0.11, -0.31)], [new THREE.SphereGeometry(0.014, 5, 4), 0x111111, M4(0.05, 0.11, -0.31)],
    [new THREE.ConeGeometry(0.07, 0.22, 4), 0xd8dde2, M4(0, 0.02, 0.3, Math.PI / 2, 0, 0, 1, 1, 0.3)],
  ]), GVCOL));
  const wg = bake([[new THREE.BoxGeometry(0.62, 0.02, 0.24), 0xe8ecf0, M4(0.31, 0, 0)], [new THREE.BoxGeometry(0.2, 0.021, 0.2), 0x3a3f46, M4(0.62, 0, 0.01)]]);
  const l = new THREE.Mesh(wg, GVCOL), r = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })); r.scale.x = -1;
  l.position.set(0.08, 0.04, 0); r.position.set(-0.08, 0.04, 0); g.add(l, r);
  return { g, l, r, tp: new V3(), tq: new Q4(), has: false, at: 0 };
}
S.gull = false; S.gulls = new Map(); S.poops = []; S.gullMoving = false; S.poopCd = 0;
const poopGeo = new THREE.SphereGeometry(0.06, 8, 6), poopMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ee });
const WHITE = [0xffffff, 0xf0f0e6, 0xdadad0];
function becomeGull(b) {
  const o = S.boats[enemyOf(S.team)], mx = o ? (b.x + o.x) / 2 : b.x, mz = o ? (b.z + o.z) / 2 : b.z;
  scene.add(rig); rig.position.set(b.x + (b.x - mx) * 0.5, 3.4, b.z + (b.z - mz) * 0.5 + 3.5);
  rig.rotation.set(0, Math.atan2(-(mx - rig.position.x), -(mz - rig.position.z)), 0);
  S.spectator = true; S.gull = true; raft.visible = false; mini.root.visible = false; hpBar.visible = false; paddles.forEach(p => { p.visible = false; });
  sfx.splash(1.5); S.skip = 3;
  setHud([{ t: 'PLOUF… te voilà mouette !', size: 84, color: '#9fd0ff' }, { t: S.xr ? 'Gâchette : voler où tu pointes  ·  bouton A ou X : lâcher une fiente' : 'Z ou ↑ : voler où tu regardes  ·  Espace : lâcher une fiente', size: 40 }], 6);
}
const _gd = new V3(), _gp = new V3();
function gullStep(dt, t, pads) {
  // vol doux, à vitesse constante, seulement quand on le demande (anti-nausée)
  let moving = false; _gd.set(0, 0, 0);
  if (S.xr) { for (let i = 0; i < 2; i++) if (pads[i].trigger) { _gp.set(0, 0, -1).transformDirection(hands[i].matrixWorld); _gd.add(_gp); moving = true; } }
  else if (K.keys.KeyW || K.keys.ArrowUp) { camera.getWorldDirection(_gd); moving = true; }
  if (moving && _gd.lengthSq() > 0.001) {
    _gd.normalize(); rig.position.addScaledVector(_gd, 3.2 * dt);
    rig.position.y = clamp(rig.position.y, 0.6, 8);
    const r = Math.hypot(rig.position.x, rig.position.z); if (r > 42) { rig.position.x *= 42 / r; rig.position.z *= 42 / r; }
  }
  S.gullMoving = moving;
  // la fiente
  S.poopCd -= dt;
  const drop = S.xr ? (pads[0].a || pads[1].a || pads[0].b || pads[1].b) : S.poopKey;
  S.poopKey = false;
  if (drop && S.poopCd <= 0) {
    S.poopCd = 1.2; const m = new THREE.Mesh(poopGeo, poopMat); camera.getWorldPosition(m.position); m.position.y -= 0.35; scene.add(m);
    const v = moving ? _gd.clone().multiplyScalar(3.2) : new V3(); S.poops.push({ m, v }); sfx.pop();
  }
}
function poopStep(dt) {
  for (let k = S.poops.length - 1; k >= 0; k--) {
    const p = S.poops[k]; p.v.y -= 9.8 * dt; p.m.position.addScaledVector(p.v, dt);
    let hit = null;
    for (const [id, vk] of S.vikings) { if (!vk.alive) continue; const v = S.st.roster.find(x => x.id === id); if (!v || sideOf(v.team) === sideOf(S.team)) continue; if (vk.headPos(_gp).distanceTo(p.m.position) < 0.5) { hit = id; break; } }
    if (hit || p.m.position.y < 0.08) {
      fx.burst(p.m.position, hit ? 22 : 8, WHITE, 1.8, 0.03, 0.8, false); if (!hit) fx.splash(p.m.position, 5);
      if (hit) { send({ t: 'fx', k: 'poop', id: hit }); onFx({ k: 'poop', id: hit, from: S.id }); setHud([{ t: 'En plein dans le casque !', size: 64, color: '#ffd76a' }], 1.6); }
      scene.remove(p.m); S.poops.splice(k, 1);
    }
  }
}
function gullsUpdate(dt, t) {
  for (const [pid, gl] of S.gulls) {
    if (t - gl.at > 3) { gl.g.visible = false; continue; }
    gl.g.visible = true; const k = 1 - Math.exp(-dt * 10);
    gl.g.position.lerp(gl.tp, k); gl.g.quaternion.slerp(gl.tq, k);
    const f = Math.sin(t * 9 + pid) * 0.6; gl.l.rotation.z = f; gl.r.rotation.z = -f;
  }
}

// ---- le tambour du batteur : on tape dessus avec la pagaie, les vikings robots rament au rythme
const drum = new THREE.Mesh(bake([
  [new THREE.CylinderGeometry(0.23, 0.2, 0.3, 14), 0x7a3a1a, M4(0, 0.62, 0)],
  [new THREE.CylinderGeometry(0.235, 0.235, 0.025, 14), 0xf1e6c8, M4(0, 0.78, 0)],
  [new THREE.TorusGeometry(0.235, 0.018, 5, 14), 0xe0b030, M4(0, 0.77, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.205, 0.016, 5, 14), 0xe0b030, M4(0, 0.48, 0, Math.PI / 2)],
  [new THREE.CylinderGeometry(0.025, 0.03, 0.5, 5), 0x3a2010, M4(-0.14, 0.24, 0.1, 0.25, 0, 0.2)], [new THREE.CylinderGeometry(0.025, 0.03, 0.5, 5), 0x3a2010, M4(0.14, 0.24, 0.1, 0.25, 0, -0.2)], [new THREE.CylinderGeometry(0.025, 0.03, 0.5, 5), 0x3a2010, M4(0, 0.24, -0.14, -0.3, 0, 0)],
]), GVCOL);
drum.castShadow = true; drum.visible = false;
const DR = { last: -9, combo: 0, cd: 0, pos: new V3(), told: false };
function drumBeat(t, side) {
  const st = S.st, B = S.boats[S.team]; if (!st || !B || !S.alive || S.spectator) return;
  const gap = t - DR.last; DR.combo = gap > 0.33 && gap < 1.15 ? Math.min(8, DR.combo + 1) : 0; DR.last = t;
  let bots = 0; for (const v of st.roster) if (v.team === S.team && !v.human && v.alive) bots++;
  const f = (bots ? 0.2 * Math.sqrt(bots) : 0.05) * (1 + DR.combo * 0.1), w = side * 0.05;
  if (S.owners[S.team] === S.id) { B.v += f; B.w += w; } else { S.stAcc.f += f; S.stAcc.w += w; }
  S.lastStroke[S.team] = t;
  sfx.drum(); pulse(undefined, 0.9, 70); fx.sparks(drum.getWorldPosition(_gp).setY(_gp.y + 0.8), 6);
  send({ t: 'fx', k: 'drum', team: S.team });
  if (DR.combo === 4 && !DR.told) { DR.told = true; setHud([{ t: 'Belle cadence ! ' + (bots ? 'Tes robots rament en rythme.' : ''), size: 54, color: '#ffd76a' }], 2.2); }
}
function drumStep(dt, t) {
  if (!drum.visible || !S.alive || S.spectator) return;
  DR.cd -= dt; if (DR.cd > 0) return;
  for (let i = 0; i < 2; i++) {
    const p = P[i], dx = p.tipL.x - DR.pos.x, dz = p.tipL.z - DR.pos.z;
    if (Math.hypot(dx, dz) < 0.27 && p.tipL.y < DR.pos.y + 0.12 && p.tipL.y > DR.pos.y - 0.14 && p.velL.y < -0.8) { DR.cd = 0.22; drumBeat(t, Math.abs(dx) > 0.08 ? Math.sign(dx) : 0); break; }
  }
}

// ---- effets relayés par le serveur
function onFx(m) {
  if (m.k === 'splat') { // tomate : la tache rouge reste
    if (m.id === 'p' + S.id) { stainMe(0xe02018); mini.splat(0xe02018, m.h === 2); if (selfV) selfV.splat(0xe02018, m.h === 2); setHud([{ t: 'Une tomate en pleine figure !', size: 66, color: '#ff7a5a' }], 1.8); return; }
    const vk = S.vikings.get(m.id); if (vk) vk.splat(0xe02018, m.h === 2); const bot = S.bots.get(m.id); if (bot) bot.cd = Math.max(bot.cd, 1.6);
    return;
  }
  if (m.k === 'chick') return extras.onFx(m);
  if (m.k === 'parry') {
    if (m.id === 'p' + S.id) { // j'ai paré : deux coups secs dans la main qui a bloqué
      const hnd = m.h === 2 ? 1 : 0;
      if (m.h) _t6.set(0, 0, -PADDLE_LEN * 0.7).applyMatrix4(hands[hnd].matrixWorld); else myShield.getWorldPosition(_t6);
      fx.sparks(_t6, 22); sfx.clang(); buzz(hnd, [[1, 55], [0, 40], [0.6, 80]]);
      setHud([{ t: 'PARÉ !', size: 80, color: '#7fd0ff' }], 0.7);
    }
    else { const vk = S.vikings.get(m.id); if (vk) { fx.sparks(vk.shieldPos(_t6), 22); sfx.clang(); } }
    return;
  }
  if (m.k === 'drum') { if (S.mode === 'match' && m.from !== S.id) { sfx.drum(); S.lastStroke[m.team] = T; } return; }
  if (m.k === 'poop') {
    if (m.id === 'p' + S.id) { stainMe(0xffffff); mini.splat(0xffffff); if (selfV) selfV.splat(0xffffff); flashS.visible = true; flashS.material.color.set(0xffffff); flashS.material.opacity = 0.85; sfx.squish(); setHud([{ t: 'Une mouette t\'a visé !', size: 70, color: '#ffffff' }], 2); return; }
    const vk = S.vikings.get(m.id); if (vk) { vk.splat(0xffffff); fx.burst(vk.headPos(new V3()), 18, WHITE, 1.6, 0.03, 0.8, false); at(vk.headPos(new V3())); sfx.squish(); }
    const bot = S.bots.get(m.id); if (bot) bot.cd = Math.max(bot.cd, 2.8); // le robot visé s'essuie les yeux
  }
}

// ---- le selfie : une photo de soi (de face ou de dos), affichée devant soi et enregistrée
let selfV = null;
const selfieRT = new THREE.WebGLRenderTarget(1024, 768);
const selfieCam = new THREE.PerspectiveCamera(62, 4 / 3, 0.05, 600);
const photo = new THREE.Group();
{ const fr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.43), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, fog: false, toneMapped: false })); fr.renderOrder = 995;
  const im = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.39), new THREE.MeshBasicMaterial({ map: selfieRT.texture, depthTest: false, fog: false })); im.position.z = 0.001; im.renderOrder = 996;
  photo.add(fr, im); photo.position.set(0.22, -0.06, -0.95); photo.rotation.y = -0.2; photo.visible = false; camera.add(photo); }
let photoUntil = 0;
const CP = { on: false, mode: 0, fov: 60, held: -1, n: 0, gp: [false, false], tp: [false, false] };
const CAM_MODES = ['OBJECTIF (ce que je vois)', 'SELFIE (mon visage)', 'DERRIÈRE MOI', 'DEVANT MOI', 'MES YEUX'];
const camRT = new THREE.WebGLRenderTarget(480, 270), viewCam = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 600);
const camProp = (() => { const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.125, 0.07), new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5 })); g.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0x30343c, metalness: 0.7, roughness: 0.3 })); lens.rotation.x = Math.PI / 2; lens.position.z = -0.06; g.add(lens);
  const rec = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff2020 })); rec.position.set(0.08, 0.075, 0); g.add(rec);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.192, 0.108), new THREE.MeshBasicMaterial({ map: camRT.texture, toneMapped: false })); scr.position.z = 0.0365; g.add(scr);
  const lab = new Board(0.2, 0.035, 512, 90); lab.mesh.position.set(0, 0.085, 0.036); g.add(lab.mesh); g.userData.lab = lab;
  g.visible = false; rig.add(g); return g; })();
function camLabel() { camProp.userData.lab.set([{ t: CAM_MODES[CP.mode] + ' · ' + Math.round(CP.fov) + '°', size: 40, color: '#ffd76a' }]); }
function camToggle() {
  CP.on = !CP.on; camProp.visible = CP.on; sfx.pop();
  if (CP.on) { if (CP.held >= 0) { rig.attach(camProp); CP.held = -1; } camera.getWorldPosition(_sp); camera.getWorldDirection(_wf); _wf.y = 0; _wf.normalize(); _sp.addScaledVector(_wf, 0.45); _sp.y -= 0.25; rig.worldToLocal(_sp); camProp.position.copy(_sp); camProp.lookAt(rig.worldToLocal(camera.getWorldPosition(new V3()))); camProp.rotateY(Math.PI); camLabel(); setHud([{ t: 'Caméra : attrape-la (gâchette latérale)', size: 50, color: '#ffd76a' }, { t: 'gâchette = changer de vue · stick = zoom · X = ranger', size: 38 }], 3); }
}
function camStep(dt) {
  if (!CP.on || S.spec) return;
  for (let i = 0; i < 2; i++) {
    const gp = S.xr && hc(i).userData.src && hc(i).userData.src.gamepad; if (!gp) continue;
    const grip = !!(gp.buttons[1] && gp.buttons[1].pressed), trig = !!(gp.buttons[0] && gp.buttons[0].pressed);
    if (grip && !CP.gp[i] && CP.held < 0 && hands[i].getWorldPosition(_sp).distanceTo(camProp.getWorldPosition(_wp)) < 0.22) { CP.held = i; hands[i].attach(camProp); paddles[i].visible = false; pulse(i, 0.6, 50); }
    else if (!grip && CP.held === i) { CP.held = -1; rig.attach(camProp); paddles[i].visible = S.mode !== 'table'; }
    if (CP.held === i) {
      if (trig && !CP.tp[i]) { CP.mode = (CP.mode + 1) % CAM_MODES.length; camLabel(); sfx.click(); pulse(i, 0.4, 30); }
      const ay = gp.axes.length > 3 ? gp.axes[3] : 0; if (Math.abs(ay) > 0.3) { CP.fov = clamp(CP.fov + ay * 45 * dt, 25, 110); camLabel(); }
    }
    CP.gp[i] = grip; CP.tp[i] = trig;
  }
  // l'écran est rafraîchi une image sur deux (environ 36 à 45 images par seconde) pour ne pas ralentir le jeu
  if ((CP.n++ & 1) || !S.started) return;
  try {
    const v = ensureSelf(); scene.updateMatrixWorld(); const a = [];
    for (const o of [camera, hands[0], hands[1]]) { o.matrixWorld.decompose(_sp, _sq, _ss); a.push(_sp.x, _sp.y, _sp.z, _sq.x, _sq.y, _sq.z, _sq.w); }
    a.push(myH[0].userData.bits | (myH[1].userData.bits << 3));
    const eyes = CP.mode === 4, hp = camera.getWorldPosition(new V3()), f = camera.getWorldDirection(new V3()); f.y = 0; f.normalize();
    v.setTools(S.mode !== 'table'); v.setPose(a, true); v.root.visible = !eyes && !S.gull; v.tag.visible = false;
    const pv = paddles.map(p => p.visible), av = myArms.map(x => x.up.visible);
    if (!eyes) { paddles.forEach(p => { p.visible = false; }); myArms.forEach(x => { x.up.visible = x.fore.visible = false; }); myH.forEach(h => { h.visible = false; }); }
    if (CP.mode <= 1) { camProp.getWorldPosition(viewCam.position); camProp.getWorldQuaternion(viewCam.quaternion); if (CP.mode === 1) viewCam.rotateY(Math.PI); viewCam.translateZ(-0.08); }
    else if (CP.mode === 2) { viewCam.position.copy(hp).addScaledVector(f, -1.9); viewCam.position.y += 0.6; viewCam.lookAt(hp.clone().addScaledVector(f, 2.5)); }
    else if (CP.mode === 3) { viewCam.position.copy(hp).addScaledVector(f, 1.6); viewCam.position.y += 0.15; viewCam.lookAt(hp); }
    else { viewCam.position.copy(hp); camera.getWorldQuaternion(viewCam.quaternion); }
    viewCam.fov = CP.fov; viewCam.updateProjectionMatrix(); viewCam.updateMatrixWorld();
    const xe = renderer.xr.enabled, hv = hud.mesh.visible, phv = photo.visible; renderer.xr.enabled = false; hud.mesh.visible = false; photo.visible = false; camProp.visible = false;
    renderer.setRenderTarget(camRT); renderer.render(scene, viewCam); renderer.setRenderTarget(null); renderer.xr.enabled = xe; hud.mesh.visible = hv; photo.visible = phv; camProp.visible = true;
    v.root.visible = false; paddles.forEach((p, i) => { p.visible = pv[i]; }); myArms.forEach((x, i) => { x.up.visible = x.fore.visible = av[i]; }); myH.forEach(h => { h.visible = true; });
  } catch (e) { console.warn(e); }
}
function ensureSelf() {
  const team = S.team >= 0 ? S.team : 0;
  if (selfV && selfV.team === team) return selfV;
  if (selfV) selfV.dispose();
  selfV = new Viking({ team, name: S.name, seed: S.id, look: extras.look() }); selfV.root.visible = false; scene.add(selfV.root); return selfV;
}
const _sm = new THREE.Matrix4(), _sp = new V3(), _sq = new Q4(), _ss = new V3();
function selfie(back) {
  if (!S.started || S.spec || S.gull) return;
  try {
    const v = ensureSelf(); scene.updateMatrixWorld();
    const a = [];
    for (const o of [camera, hands[0], hands[1]]) { o.matrixWorld.decompose(_sp, _sq, _ss); a.push(_sp.x, _sp.y, _sp.z, _sq.x, _sq.y, _sq.z, _sq.w); }
    v.setTools(S.mode !== 'table'); v.setPose(a, true); v.root.visible = true; v.tag.visible = false;
    const pv = paddles.map(p => p.visible); paddles.forEach(p => { p.visible = false; }); const av = myArms.map(x => x.up.visible); myArms.forEach(x => { x.up.visible = x.fore.visible = false; });
    const hp = camera.getWorldPosition(new V3()), f = camera.getWorldDirection(new V3()); f.y = 0; f.normalize();
    selfieCam.position.copy(hp).addScaledVector(f, back ? -1.7 : 1.35); selfieCam.position.y += back ? 0.55 : 0.12;
    selfieCam.lookAt(back ? hp.clone().addScaledVector(f, 2.5) : hp); selfieCam.updateMatrixWorld();
    const xe = renderer.xr.enabled, hv = hud.mesh.visible, phv = photo.visible; renderer.xr.enabled = false; hud.mesh.visible = false; photo.visible = false;
    renderer.setRenderTarget(selfieRT); renderer.render(scene, selfieCam); renderer.setRenderTarget(null); renderer.xr.enabled = xe; hud.mesh.visible = hv;
    v.root.visible = false; paddles.forEach((p, i) => { p.visible = pv[i]; }); myArms.forEach((x, i) => { x.up.visible = x.fore.visible = av[i]; });
    photo.visible = true; photoUntil = T + 4.5; sfx.click(); flashS.visible = true; flashS.material.color.set(0xffffff); flashS.material.opacity = 0.35;
    window.__game.lastSelfie = { back: !!back };
    savePhoto();
  } catch (e) { console.error(e); }
}
function savePhoto() {
  try {
    const w = 1024, h = 768, buf = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(selfieRT, 0, 0, w, h, buf);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), id = x.createImageData(w, h);
    const lut = new Uint8Array(256); for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, 1 / 2.2));
    for (let y = 0; y < h; y++) { const s = (h - 1 - y) * w * 4, d = y * w * 4; for (let i = 0; i < w * 4; i += 4) { id.data[d + i] = lut[buf[s + i]]; id.data[d + i + 1] = lut[buf[s + i + 1]]; id.data[d + i + 2] = lut[buf[s + i + 2]]; id.data[d + i + 3] = 255; } }
    x.putImageData(id, 0, 0);
    c.toBlob((blob) => { if (!blob) return; window.__game.lastSelfie.size = blob.size; if (window.__game.fixedDt) return; const d = new Date(), p = (n) => String(n).padStart(2, '0'); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = 'drakkar-selfie-' + p(d.getHours()) + 'h' + p(d.getMinutes()) + p(d.getSeconds()) + '.png'; document.body.appendChild(a2); a2.click(); a2.remove(); }, 'image/png');
  } catch (e) {}
}
window.__game.selfie = selfie;

// ---------------------------------------------------------------- envoi de ma pose
const _im = new THREE.Matrix4(), _pm = new THREE.Matrix4(), _pp = new V3(), _pq = new Q4(), _ps = new V3();
function sendPose() {
  if (S.gull && S.mode === 'match') { camera.matrixWorld.decompose(_pp, _pq, _ps); send({ t: 'p', par: 'g', a: [+_pp.x.toFixed(2), +_pp.y.toFixed(2), +_pp.z.toFixed(2), +_pq.x.toFixed(3), +_pq.y.toFixed(3), +_pq.z.toFixed(3), +_pq.w.toFixed(3)] }); return; }
  if (S.spectator || (S.mode === 'match' && !S.alive) || (S.mode === 'table' && (table.T.out || table.T.my < 0))) return;
  const frame = S.mode === 'match' ? S.boats[S.team] && S.boats[S.team].group : (S.mode === 'table' ? seaG : hallG); if (!frame) return;
  _im.copy(frame.matrixWorld).invert();
  const a = [];
  for (const o of [camera, hands[0], hands[1]]) {
    _pm.multiplyMatrices(_im, o.matrixWorld).decompose(_pp, _pq, _ps);
    a.push(+_pp.x.toFixed(3), +_pp.y.toFixed(3), +_pp.z.toFixed(3), +_pq.x.toFixed(4), +_pq.y.toFixed(4), +_pq.z.toFixed(4), +_pq.w.toFixed(4));
  }
  a.push(myH[0].userData.bits | (myH[1].userData.bits << 3)); a.push(HOLD[0] | (HOLD[1] << 2));
  send({ t: 'p', a, par: S.mode === 'match' ? 'm' : (S.mode === 'table' ? 't' : 'h') });
}

// ---------------------------------------------------------------- boucle
let boardT = 0;
function frame() {
  const G = window.__game;
  const dt = G.fixedDt || Math.min(0.05, clock.getDelta()); T += dt; const t = T;
  if (S.started && S.spec) { updateMyArms(); specFrame(dt, t); }
  else if (S.started) {
    if (S.xr) { for (let i = 0; i < 2; i++) { hands[i].position.copy(hc(i).position); hands[i].quaternion.copy(hc(i).quaternion); } }
    else desktopHands(dt);
    updateMyArms();
    scene.updateMatrixWorld();
    trackPaddles(dt);
    if (S.skip > 0) S.skip--;
    if (S.mode === 'hall') {
      hallStep(dt, t);
      for (const [pid, vk] of S.hallAv) { const info = S.peers.get(pid); vk.root.visible = !!(info && info.par === 'h' && t - info.at < 3); vk.update(dt); }
      vig.visible = false;
    } else if (S.mode === 'table') { table.step(dt, t); vig.visible = false; }
    else matchStep(dt, t);
    netAcc.pose += dt; if (netAcc.pose > 0.05) { netAcc.pose = 0; sendPose(); }
    voiceT += dt; if (voiceT > 0.5) { voiceT = 0; voiceVolumes(); }
    boardT += dt; if (boardT > 0.5 && S.mode === 'hall') { boardT = 0; updateBoard(); }
    // compte à rebours
    if (S.st && S.st.phase === 'vote') {
      const n = Math.ceil(S.countEnd - t);
      if (n !== S.lastCount && n > 0) {
        S.lastCount = n; if (n <= 5) sfx.drum(); else sfx.tick();
        const v = S.st.votes;
        setHud([{ t: 'CHOISIS TON JEU : ' + n + ' s', size: 84, color: '#ffd76a' }, { t: 'Drakkars : ' + v.boats + '     Tir à l\'arc : ' + v.table, size: 52 }, { t: 'Par drakkar : ' + (S.st.pv ? S.st.pv.crew.map((n, k) => (k + 1) + '(' + n + ')').join(' ') : ''), size: 40 }, { t: S.myVote ? 'Ton vote : ' + (S.myVote === 'table' ? 'le tir à l\'arc' : 'les drakkars') + ' (tu peux changer)' : 'Va frapper un gros gong doré', size: 40, color: S.myVote ? '#bfe3a0' : '#ff9a5a' }], 1.3);
      }
    }
  }
  if (S.mode === 'hall') hallG.userData.tick(t);
  else {
    seaG.userData.wave(t, dt);
    { const b0 = S.boats[0], b1 = S.boats[1]; if (b0 && b1) shadowFocus((b0.x + b1.x) / 2, (b0.z + b1.z) / 2); }
    for (const s of seaG.userData.sharks) { if (s.t > 0) { s.t -= dt; s.a += dt * 0.9; s.f.position.set(s.cx + Math.cos(s.a) * s.r, 0.12, s.cz + Math.sin(s.a) * s.r); s.f.rotation.y = -s.a; if (s.t <= 0) s.f.visible = false; } }
  }
  mini.update(dt);
  extras.step(dt, t); weatherStep(dt); hitStopStep(); eventsStep(dt, t); fingersStep(dt); camStep(dt); holdStep(dt); locoStep(dt); reflStep(dt); specialStep(dt);
  camera.getWorldPosition(_wp); camera.getWorldDirection(_wf); _wu.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(_hq)); setListener(_wp, _wf, _wu);
  if (fx.mode === 'sea' && ((S.ambT = (S.ambT || 0) - dt) <= 0)) { S.ambT = 3; seaAmbience(true); if (Math.random() < 0.35) sfx.creak(); }
  fx.update(dt, t);
  if (hud.mesh.visible && t > hudUntil) hud.mesh.visible = false;
  if (photo.visible && t > photoUntil) photo.visible = false;
  if (S.started && S.xr && !S.gull && S.mode !== 'match') { const pe = padEdges(); if (pe[1].a) selfie(false); else if (pe[1].b) selfie(true); if (pe[0].a) camToggle(); }
  if (flashS.visible) { flashS.material.opacity -= dt * 1.6; if (flashS.material.opacity <= 0) flashS.visible = false; }
  // fondu
  if (fade.a !== fade.target || fade.cb) {
    fade.a += Math.sign(fade.target - fade.a) * Math.min(Math.abs(fade.target - fade.a), dt * 4);
    if (fade.a >= 0.999 && fade.cb) { const cb = fade.cb; fade.cb = null; try { cb(); } catch (e) { console.error(e); } fade.target = 0; }
    fadeS.material.opacity = fade.a; fadeS.visible = fade.a > 0.01;
  }
  if (S.xr && gfx.shadows && S.mode === 'match') {
    gfx.fps += (1 / Math.max(dt, 0.001) - gfx.fps) * 0.03;
    gfx.slow = gfx.fps < 58 ? gfx.slow + dt : 0;
    if (gfx.slow > 4) { gfx.shadows = false; sunL.castShadow = false; if (!gfx.warned) { gfx.warned = true; setHud([{ t: 'Ombres coupées pour garder le jeu fluide', size: 48 }], 3); } }
  }
  if (!G.noRender) renderer.render(scene, camera);
}
window.__game.frame = frame;

// ---------------------------------------------------------------- démarrage
async function join() {
  if (S.started) return;
  initAudio();
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'Connexion…';
  S.started = true;
  await connect();
  if (!S.solo) await startVoice();
  $('btnJoin').style.display = 'none'; $('choice').style.display = 'block';
  if (S.solo) { $('solo').style.display = 'block'; if (S.p2pFailed) $('solo').textContent = 'Le salon « ' + ROOM + ' » est injoignable pour l\'instant : tu joues en solo contre les robots. Recharge la page pour réessayer.'; }
  else if (S.p2p) { $('solo').style.display = 'block'; $('solo').textContent = 'Salon « ' + ROOM + ' » : ' + (S.p2p === 'host' ? 'tu es le premier arrivé, les autres peuvent te rejoindre.' : 'tu as rejoint la partie.'); }
}
function start(vr) {
  initAudio();
  $('overlay').style.display = 'none';
  $('help').style.display = vr ? 'none' : 'block';
}
$('btnJoin').addEventListener('click', join);
async function enterVR() {
  start(true);
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    await renderer.xr.setSession(session);
  } catch (e) {
    $('overlay').style.display = 'flex'; $('msg').textContent = 'Impossible d\'entrer en VR : ' + e.message;
  }
}
renderer.xr.addEventListener('sessionstart', () => { S.xr = true; S.skip = 5; camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); $('help').style.display = 'none'; });
renderer.xr.addEventListener('sessionend', () => { S.xr = false; S.skip = 5; $('overlay').style.display = 'flex'; });
$('btnVR').addEventListener('click', enterVR);
if (!/[?&]ecran=1/.test(location.search)) $('btnScreen').style.display = 'none'; // le jeu se joue au casque ; l'écran ne sert qu'aux essais
$('btnScreen').addEventListener('click', () => { start(false); try { renderer.domElement.requestPointerLock(); } catch (e) {} });
if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => { if (ok) $('btnVR').style.display = 'block'; else $('novr').style.display = 'block'; }).catch(() => { $('novr').style.display = 'block'; });
} else $('novr').style.display = 'block';

function showInfo() {
  if (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  fetch('/info').then(r => r.json()).then((i) => {
    const el = $('addr'); el.style.display = 'block';
    let h = '<b>Adresse à taper dans le navigateur des casques :</b><br>';
    if (i.tunnel) h += '<span class="url">' + i.tunnel + '</span><br><small>(marche sur n\'importe quel Wi-Fi, il faut juste Internet)</small>';
    else if (i.wantTunnel) h += '<small>adresse Internet en préparation…</small>';
    if (i.lan.length) h += '<span class="url">' + i.lan.join('<br>') + '</span><br><small>(casques sur le même réseau que ce portable ; accepter l\'avertissement de sécurité dans le casque)</small>';
    el.innerHTML = h;
    if (!i.tunnel && i.wantTunnel) setTimeout(showInfo, 2000);
  }).catch(() => {});
}
showInfo();
fetch('/info', { cache: 'no-store' }).then(r => { if (r.ok && (r.headers.get('content-type') || '').includes('json')) $('btnCam').style.display = 'block'; }).catch(() => {});

window.addEventListener('resize', () => { if (S.xr) return; camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
setEnv('hall');
respawnDummy();
camera.position.set(0, 1.62, 0);
spotTransform(0, rig);
if (!new URLSearchParams(location.search).has('manual')) renderer.setAnimationLoop(frame);
