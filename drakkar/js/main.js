// DRAKKAR BASTON — jeu principal (WebXR + mode écran)
import * as THREE from 'three';
import { FX } from './fx.js';
import { initAudio, sfx, seaAmbience, audioStream } from './audio.js';
import { Viking, PADDLE_LEN, makePaddle, quatFromDir, makeArm, poseArm } from './viking.js';
import { createTable } from './table.js';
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
// le ciel sert aussi de reflet sur les casques et les armures
let envTex = null;
try { const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene(); es.add(makeSky()); envTex = pm.fromScene(es, 0, 1, 1000).texture; pm.dispose(); } catch (e) { envTex = null; }
function shadowFocus(x, z) { sunL.target.position.set(x, 0, z); sunL.position.set(x + SUN_DIR.x * 40, SUN_DIR.y * 40, z + SUN_DIR.z * 40); }

const hallG = buildHall(); scene.add(hallG);
const seaG = buildSea(); scene.add(seaG); seaG.visible = false;
const fx = new FX(scene);
hallG.add(rig);

function setEnv(mode) {
  fx.mode = mode;
  if (mode === 'sea') {
    scene.background = new THREE.Color(HORIZON); scene.fog = new THREE.Fog(HORIZON, 70, 270);
    hemi.intensity = 0.75; hemi.color.set(0xd6e6ff); hemi.groundColor.set(0x8a7456); sunL.intensity = 3.4; sunL.castShadow = gfx.shadows;
    scene.environment = envTex; scene.environmentIntensity = 0.75;
  } else {
    scene.background = new THREE.Color(0x120a05); scene.fog = null;
    hemi.intensity = 1.5; hemi.color.set(0xfff0dc); hemi.groundColor.set(0x6a5038); sunL.intensity = 0; sunL.castShadow = false;
    scene.environment = envTex; scene.environmentIntensity = 0.22;
  }
  hallG.visible = mode === 'hall'; seaG.visible = mode === 'sea';
  seaAmbience(mode === 'sea');
}

// mains (pagaies) : copie des manettes en VR, animation en mode écran
const hands = [new THREE.Object3D(), new THREE.Object3D()];
const paddles = [makePaddle(), makePaddle()];
hands.forEach((h, i) => { h.add(paddles[i]); rig.add(h); });
// mes propres bras (des épaules estimées sous la tête jusqu'aux mains)
const myArms = [0, 1].map(() => { const a = makeArm(new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.75 })); rig.add(a.up, a.fore, a.el); return a; });
const _sh = new V3(), _ey = new THREE.Euler(0, 0, 0, 'YXZ');
function updateMyArms() {
  const show = (paddles[0].visible || (S.mode === 'table' && !table.T.out && table.T.my >= 0)) && !S.spec;
  _ey.setFromQuaternion(camera.quaternion); const c = Math.cos(_ey.y), s = Math.sin(_ey.y);
  for (let i = 0; i < 2; i++) {
    const a = myArms[i], sg = i ? 1 : -1; a.up.visible = a.fore.visible = a.el.visible = show; if (!show) continue;
    _sh.set(camera.position.x + sg * 0.22 * c + 0.06 * s, camera.position.y - 0.27, camera.position.z - sg * 0.22 * s + 0.06 * c);
    poseArm(a, _sh, hands[i].position, sg * c, -sg * s);
  }
}
const ctrl = [renderer.xr.getController(0), renderer.xr.getController(1)];
ctrl.forEach((c) => {
  rig.add(c);
  c.addEventListener('connected', (e) => { c.userData.src = e.data; });
  c.addEventListener('disconnected', () => { c.userData.src = null; });
});
function pulse(i, strength = 0.7, ms = 60) {
  const idx = i === undefined ? [0, 1] : [i];
  for (const k of idx) { try { const g = ctrl[k].userData.src && ctrl[k].userData.src.gamepad; if (g && g.hapticActuators && g.hapticActuators[0]) g.hapticActuators[0].pulse(strength, ms); } catch (e) {} }
}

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
mini.root.scale.setScalar(0.4); mini.root.rotation.y = Math.PI; mini.root.position.set(0, 0.02, -0.78);
mini.hands[0].visible = mini.hands[1].visible = false; mini.root.visible = false; rig.add(mini.root);
const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.035), new THREE.MeshBasicMaterial({ color: 0x40d040 })); hpBar.position.set(0, 0.96, -0.78); hpBar.visible = false; rig.add(hpBar);
const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 10), new THREE.MeshLambertMaterial({ color: 0x8b5a2b })); raft.position.y = -0.06; raft.visible = false; rig.add(raft);

// ---------------------------------------------------------------- état
const S = {
  id: 0, name: '', st: null, mode: 'hall', team: -1, alive: false, spot: -1, matchNo: 0, owners: [0, 0],
  boats: [null, null], vikings: new Map(), bots: new Map(), seats: new Map(), hallAv: new Map(),
  xr: false, started: false, skip: 3, stAcc: { f: 0, w: 0 }, countEnd: 0, lastCount: -1,
  lastStroke: [-9, -9], lastDmgT: 0, ended: false, voiceOn: true, spectator: false,
};
window.__game = { S, rig, camera, hands, scene, fx, renderer, THREE };
const clock = new THREE.Clock();
let T = 0;

// poste d'entraînement personnel
const spot = buildSpot();
hallG.add(spot.group);
const dummy = new Viking({ team: 1, name: 'Ennemi', seed: 3 });
dummy.root.position.set(0, 0.12, -1.75); dummy.root.rotation.y = Math.PI; spot.group.add(dummy.root);
const D = { hp: 100, t0: 0, dead: false, armor: 4, helm: true };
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
  spotTransform(S.spot, spot.group);
  if (S.mode === 'hall') { hallG.add(rig); spotTransform(S.spot, rig); S.skip = 3; }
}

function updateBoard() {
  const st = S.st; if (!st) return;
  const s = st.settings;
  let status = S.solo ? 'Mode solo contre les robots — frappe un gong doré' : (S.p2p ? 'Salon « ' + ROOM + ' » — frappe un gong doré' : 'Frappe un gong doré : DRAKKARS ou TABLE AUX BOUTONS'), col = '#ffe680';
  if (st.phase === 'count') { status = 'Départ imminent… (refrappe DÉPART pour annuler)'; col = '#ff9a5a'; }
  else if (st.phase === 'match' || st.phase === 'end' || st.phase === 'table' || st.phase === 'tend') { status = 'Partie en cours — tu joues la prochaine'; col = '#9fd0ff'; }
  const names = st.players.map(p => p.name + (p.id === S.id ? ' (toi)' : '')).join(', ');
  spot.board.set([
    { t: 'DRAKKAR BASTON', size: 66, color: '#ffd76a' },
    { t: 'Équipage : ' + s.crew + ' par drakkar   ·   Robots : ' + (s.bots ? 'oui' : 'non'), size: 42 },
    { t: 'Force des robots : ' + LEVELS[s.level] + '   ·   Gore : ' + (s.gore ? 'OUI' : 'non') + '   ·   Voix : ' + (S.voiceOn ? 'oui' : 'non'), size: 38 },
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
    const { createGame } = await import('./core.mjs');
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
      const info = S.peers.get(m.id) || {}; info.par = m.par; info.at = T; S.peers.set(m.id, info);
      const vk = m.par === 'm' ? S.vikings.get('p' + m.id) : (m.par === 't' ? table.T.vik.get('p' + m.id) : S.hallAv.get(m.id));
      if (vk && vk.alive) vk.setPose(m.a);
      break;
    }
    case 'b': if (S.boats[m.team]) S.boats[m.team].net = m.s; break;
    case 'bots': for (const id in m.a) { const vk = S.vikings.get(id); if (vk && vk.alive) vk.setPose(m.a[id]); } break;
    case 'st': { const b = S.boats[m.team]; if (b && S.owners[m.team] === S.id) { b.v += m.f; b.w += m.w; S.lastStroke[m.team] = T; } break; }
    case 'dmg': onDmg(m); break;
    case 'fall': onFall(m); break;
    case 'rtc': onRtc(m.from, m.d); break;
    case 'tpress': table.onPress(m); break;
    case 'tres': table.onRes(m); break;
  }
}
S.peers = new Map();

function onState(st) {
  const prev = S.st; S.st = st; S.owners = st.owners;
  fx.gore = st.settings.gore;
  const me = st.players.find(p => p.id === S.id);
  if (me && me.spot !== S.spot) { S.spot = me.spot; placeSpot(); }
  // avatars de la salle
  const ids = new Set(st.players.map(p => p.id));
  for (const p of st.players) {
    if (p.id === S.id || S.hallAv.has(p.id)) continue;
    const vk = new Viking({ team: p.id % 2, name: p.name, seed: p.id });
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
  if (st.phase === 'tend' && prev && prev.phase === 'table' && S.mode === 'table') table.end(st);
  if (st.phase === 'hall' && S.mode === 'table') table.leave();
  if (st.phase === 'end' && prev && prev.phase === 'match' && S.mode === 'match') endMatch(st);
  if (st.phase === 'hall' && S.mode === 'match') leaveMatch();
  if (st.phase === 'count' && (!prev || prev.phase !== 'count')) { S.countEnd = T + st.countMs / 1000; S.lastCount = -1; }
  if (st.phase === 'hall' && prev && prev.phase === 'count') setHud([{ t: 'Départ annulé', size: 80 }], 1.5);
  updateBoard();
}

function seatPose(seat) {
  const a = [seat.x, seat.y + 1.45, seat.z, 0, 0, 0, 1];
  for (const sg of [-1, 1]) { const q = quatFromDir(new V3(sg * 0.45, 0.85, -0.25).normalize()); a.push(seat.x + sg * 0.3, seat.y + 1.05, seat.z - 0.1, q.x, q.y, q.z, q.w); }
  return a;
}

function clearMatch() {
  for (const vk of S.vikings.values()) vk.dispose();
  S.vikings.clear(); S.bots.clear(); S.seats.clear();
  for (let t = 0; t < 2; t++) if (S.boats[t]) { if (rig.parent === S.boats[t].group) scene.add(rig); seaG.remove(S.boats[t].group); S.boats[t] = null; }
  fx.clear();
}

function beginMatch(st) {
  fadeThen(() => {
    clearMatch();
    S.ended = false; S.spectator = false; raft.visible = false; S.lastDmgT = T + 25;
    for (let t = 0; t < 2; t++) {
      const b = new Boat(t, st.crewSize); seaG.add(b.group); S.boats[t] = b;
      if (t === 0) b.place(0.95, 13, 0); else b.place(-0.95, -13, Math.PI);
    }
    for (const v of st.roster) {
      const b = S.boats[v.team], seat = b.seats[Math.min(v.seat, b.seats.length - 1)];
      S.seats.set(v.id, seat);
      if (v.id === 'p' + S.id) {
        S.team = v.team; S.alive = true;
        b.group.add(rig); rig.position.copy(seat); rig.rotation.set(0, 0, 0);
        continue;
      }
      const vk = new Viking({ team: v.team, name: v.name, seed: v.human ? v.pid : v.seat * 7 + v.team * 3 + 1 });
      vk.max = v.max; vk.hp = v.hp; vk.setPose(seatPose(seat), true);
      b.group.add(vk.root); S.vikings.set(v.id, vk);
      if (!v.human) S.bots.set(v.id, { id: v.id, team: v.team, seat, mode: 'idle', t: 0, cd: 1.5 + Math.random() * 1.5, hand: 1, tgt: null, hit: false, ph: Math.random() * 6, level: st.settings.level });
    }
    mini.reset(); mini.hands[0].visible = mini.hands[1].visible = false; mini.root.visible = !S.spec; hpBar.visible = !S.spec; hpBar.scale.x = 1; hpBar.material.color.set(0x40d040);
    paddles.forEach(p => { p.visible = !S.spec; p.userData.bladeMat.color.set(0xa87440); });
    if (S.spec) { scene.add(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); cam.idx = 0; }
    S.mode = 'match'; S.skip = 3; setEnv('sea');
    sfx.horn();
    setHud(S.spec ? [{ t: 'À L\'ABORDAGE !', size: 110, color: '#ffd76a' }] : [{ t: 'À L\'ABORDAGE !', size: 110, color: '#ffd76a' }, { t: 'Rame en plongeant tes pagaies dans l\'eau, sur les côtés', size: 44 }], 4);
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
const table = createTable({ S, rig, camera, hands, fx, seaG, scene, send: (o) => send(o), setHud, pulse, fadeThen, clearMatch, setEnv, shadowFocus, paddles, mini, hpBar, raft, returnToHall, flash: (c, o) => { flashS.visible = true; flashS.material.color.set(c); flashS.material.opacity = o; } });
window.__game.table = table;

function endMatch(st) {
  S.ended = true;
  const won = st.winner === S.team;
  const lines = S.spec ? [{ t: st.winner === 0 ? 'VICTOIRE DES BLEUS !' : (st.winner === 1 ? 'VICTOIRE DES ROUGES !' : 'TOUS À L\'EAU !'), size: 100, color: '#ffd76a' }] : [{ t: won ? 'VICTOIRE !' : 'DÉFAITE…', size: 120, color: won ? '#ffd76a' : '#ff7a6a' }];
  const names = Object.keys(st.tally).sort((a, b) => (st.tally[b].teeth + st.tally[b].eyes * 3) - (st.tally[a].teeth + st.tally[a].eyes * 3)).slice(0, 4);
  for (const n of names) { const t = st.tally[n]; lines.push({ t: n + ' : ' + t.teeth + ' dent' + (t.teeth > 1 ? 's' : '') + ', ' + t.eyes + (t.eyes > 1 ? ' yeux' : ' œil') + ', ' + t.kills + ' à l\'eau', size: 54 }); }
  lines.push({ t: 'Retour à la salle de sport…', size: 36, color: '#bbbbbb' });
  setHud(lines, 10);
  if (won || S.spec) sfx.win(); else sfx.lose();
  if (st.winner >= 0 && S.boats[1 - st.winner]) S.boats[1 - st.winner].sink = 0;
}

const _d = new V3();
function onDmg(m) {
  S.lastDmgT = T;
  const v = S.st && S.st.roster.find(x => x.id === m.id); if (v) v.hp = m.hp;
  const gore = fx.gore;
  _d.set(m.dir[0] || 0, m.dir[1] || 0, m.dir[2] || 0);
  if (m.id === 'p' + S.id) {
    mini.hitFx(m.fx, null, null, gore);
    flashS.visible = true; flashS.material.opacity = 0.55; flashS.material.color.set(gore ? 0xc00010 : 0xffffff);
    sfx.thwack(1); sfx.ouch(); pulse(undefined, 1, 140);
    const hp = camera.getWorldPosition(new V3()); hp.y -= 0.12; fx.blood(hp, 14, _d);
    hpBar.scale.x = Math.max(0.02, m.hp / 100); hpBar.material.color.set(m.hp > 50 ? 0x40d040 : (m.hp > 25 ? 0xe0b020 : 0xe03020));
    if (gore && S.boats[S.team]) S.boats[S.team].addStain(rig.position.x + (Math.random() - 0.5) * 0.8, rig.position.z + (Math.random() - 0.5) * 0.8, 0.08 + Math.random() * 0.14);
    return;
  }
  const vk = S.vikings.get(m.id); if (!vk) return;
  vk.hp = m.hp;
  vk.hitFx(m.fx, fx, _d, gore);
  sfx.thwack(0.9); if (gore && m.fx !== 'bump' && m.fx !== 'armor' && m.fx !== 'helm') sfx.squish();
  const seat = S.seats.get(m.id), b = v && S.boats[v.team];
  if (gore && seat && b) b.addStain(seat.x + (Math.random() - 0.5) * 0.9, seat.z + (Math.random() - 0.5) * 0.9, 0.08 + Math.random() * 0.16);
}

function onFall(m) {
  const v = S.st && S.st.roster.find(x => x.id === m.id); if (v) v.alive = false;
  if (m.id === 'p' + S.id) {
    S.alive = false; sfx.scream(); pulse(undefined, 1, 300);
    const b = S.boats[S.team];
    fadeThen(() => {
      if (!b || S.mode !== 'match') return;
      const r = b.right(new V3()), o = S.boats[1 - S.team];
      scene.add(rig); rig.position.set(b.x + r.x * 4.2, 0.12, b.z + r.z * 4.2);
      const mx = o ? (b.x + o.x) / 2 : b.x, mz = o ? (b.z + o.z) / 2 : b.z;
      rig.rotation.set(0, Math.atan2(-(mx - rig.position.x), -(mz - rig.position.z)), 0);
      S.spectator = true; raft.visible = true; mini.root.visible = false; hpBar.visible = false; paddles.forEach(p => { p.visible = false; });
      sfx.splash(1.5); S.skip = 3;
      if (!S.ended) setHud([{ t: 'PLOUF !', size: 120, color: '#9fd0ff' }, { t: 'Tu es tombé à l\'eau. Regarde la fin depuis ton radeau.', size: 44 }], 4);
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
  else for (const [id, vk] of S.vikings) { const v = S.st.roster.find(x => x.id === id); if (v && v.team !== S.team && vk.alive) cands.push(vk.headPos(new V3())); }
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
    if (e.code === 'Enter') send({ t: 'go', mode: 'boats' });
    else if (e.code === 'KeyT') send({ t: 'go', mode: 'table' });
    else if (e.code === 'Digit1' || e.code === 'Minus') send({ t: 'set', k: 'crew', v: -1 });
    else if (e.code === 'Digit2' || e.code === 'Equal') send({ t: 'set', k: 'crew', v: 1 });
    else if (e.code === 'KeyR') send({ t: 'set', k: 'bots' });
    else if (e.code === 'KeyF') send({ t: 'set', k: 'level' });
    else if (e.code === 'KeyG') send({ t: 'set', k: 'gore' });
    else if (e.code === 'KeyN') respawnDummy();
  }
  if (S.mode === 'table') table.key(e.code);
  if (e.code === 'KeyV') toggleVoice();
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
    p.tip.set(0, 0, -PADDLE_LEN).applyMatrix4(h.matrixWorld);
    p.mid.set(0, 0, -PADDLE_LEN * 0.45).applyMatrix4(h.matrixWorld);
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
function redden(i) { if (fx.gore) paddles[i].userData.bladeMat.color.lerp(new THREE.Color(0x8a0010), 0.2); }
const HEAD_FX = ['bump', 'bump', 'black', 'tooth', 'tooth', 'tooth', 'nose', 'horn'];

// ---------------------------------------------------------------- salle de sport
const _g = new V3();
function gongAction(key) {
  switch (key) {
    case 'crew-': send({ t: 'set', k: 'crew', v: -1 }); break;
    case 'crew+': send({ t: 'set', k: 'crew', v: 1 }); break;
    case 'bots': send({ t: 'set', k: 'bots' }); break;
    case 'level': send({ t: 'set', k: 'level' }); break;
    case 'gore': send({ t: 'set', k: 'gore' }); break;
    case 'go': send({ t: 'go', mode: 'boats' }); break;
    case 'table': send({ t: 'go', mode: 'table' }); break;
    case 'dummy': respawnDummy(); break;
    case 'voice': toggleVoice(); break;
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
    if (wet && !p.wet) { _t1.copy(p.tip); _t1.y = TROUGH.y + 0.03; fx.splash(_t1, 8); sfx.splash(0.5); pulse(i, 0.3, 30); row.counted[i] = false; }
    if (wet && !row.counted[i] && p.velL.z > 0.5) {
      row.counted[i] = true; row.times.push(t); if (row.times.length > 5) row.times.shift();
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
      let part = segDist(p.mid, p.tip, hp) < 0.28 ? 'h' : (segDist(p.mid, p.tip, tp) < 0.38 ? 'b' : null);
      if (!part) continue;
      p.hitCd.set('dummy', 0.35);
      let dmg = clamp(5 + (p.speed - 1.6) * 3.5, 5, 22);
      if (!D.t0) D.t0 = t;
      const dir = _t5.copy(p.vel).normalize();
      let kind = 'blood';
      if (part === 'b') { if (D.armor > 0) { D.armor--; kind = 'armor'; dmg *= 0.3; } else dmg *= 0.8; }
      else if (D.helm && Math.random() < 0.55) { D.helm = false; kind = 'helm'; dmg *= 0.5; }
      else {
        const pool = HEAD_FX.slice(); if (D.hp < 65) pool.push('eye', 'eye', 'tooth'); if (D.hp < 35) pool.push('eye', 'eye', 'horn');
        kind = fx.gore ? pool[(Math.random() * pool.length) | 0] : (Math.random() < 0.5 ? 'bump' : 'black');
        if (kind === 'horn' && !D.helm) kind = 'bump';
      }
      D.hp -= dmg;
      dummy.hitFx(kind, fx, dir, fx.gore);
      sfx.thwack(clamp(p.speed / 5, 0.5, 1.2)); if (fx.gore && kind !== 'bump' && kind !== 'armor' && kind !== 'helm') sfx.squish();
      pulse(i, 1, 90); redden(i);
      if (D.hp <= 0) {
        D.dead = true; const time = t - D.t0;
        dummy.die(fx, fx.gore, (pos) => { pos.y = 0.1; fx.blood(pos, 30); });
        if (!rec.kill || time < rec.kill) { rec.kill = time; saveRec(); }
        setHud([{ t: 'ENNEMI DÉMOLI', size: 90, color: '#ffd76a' }, { t: 'en ' + time.toFixed(1) + ' s — frappe le gong NOUVEL ENNEMI', size: 46 }], 3.5);
      }
    }
  }
  dummy.update(dt);
}

// ---------------------------------------------------------------- partie en mer
function enemyOf(team) { return 1 - team; }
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
        if (!p.wet) { _t1.copy(p.tip); _t1.y = 0.08; fx.splash(_t1, 9); sfx.splash(0.6); pulse(i, 0.35, 35); }
        else if (Math.abs(s) > 1.2 && Math.random() < 0.35) { _t1.copy(p.tip); _t1.y = 0.06; fx.splash(_t1, 2); }
        if (Math.abs(s) > 0.5) S.lastStroke[S.team] = t;
      }
      p.wet = wet;
    }
    if (S.owners[S.team] === S.id) { B.v += f; B.w += w; } else { S.stAcc.f += f; S.stAcc.w += w; }
  }
  // --- frapper
  if (S.alive && playing && !S.spectator) {
    for (const [id, vk] of S.vikings) {
      if (!vk.alive) continue;
      const v = st.roster.find(x => x.id === id); if (!v || v.team === S.team) continue;
      const hp = vk.headPos(_t3), tp = vk.torsoPos(_t4);
      for (let i = 0; i < 2; i++) {
        const p = P[i]; if (p.speed < 1.6 || p.hitCd.has(id)) continue;
        const part = segDist(p.mid, p.tip, hp) < 0.28 ? 'h' : (segDist(p.mid, p.tip, tp) < 0.38 ? 'b' : null);
        if (!part) continue;
        p.hitCd.set(id, 0.35);
        let dmg = clamp(5 + (p.speed - 1.6) * 3.5, 5, 22);
        const dir = _t5.copy(p.vel).normalize();
        send({ t: 'hit', id, dmg: Math.round(dmg), part, dir: [+dir.x.toFixed(2), +dir.y.toFixed(2), +dir.z.toFixed(2)] });
        pulse(i, 1, 90); redden(i);
      }
    }
  }
  // --- bateaux et robots dont je suis responsable
  for (let tm = 0; tm < 2; tm++) {
    const b = S.boats[tm]; if (!b) continue;
    const mine = S.owners[tm] === S.id;
    if (mine) {
      const o = S.boats[enemyOf(tm)];
      let humans = 0, bots = 0; for (const v of st.roster) if (v.team === tm && v.alive) { if (v.human) humans++; else bots++; }
      let rowing = t - S.lastStroke[tm] < 1.1;
      if (!humans && bots && o && playing) rowing = boatAI(b, o, dt, st.settings.level);
      // cibles pour les robots de ce bateau
      const enemies = [];
      if (playing) for (const v of st.roster) {
        if (v.team === tm || !v.alive) continue;
        let wp = null;
        if (v.id === 'p' + S.id) { if (S.alive && !S.spectator) wp = camera.getWorldPosition(new V3()); }
        else { const vk = S.vikings.get(v.id); if (vk && vk.alive) wp = vk.headPos(new V3()); }
        if (wp) enemies.push({ id: v.id, local: b.group.worldToLocal(wp) });
      }
      const out = {}; let any = false;
      for (const bot of S.bots.values()) {
        if (bot.team !== tm) continue;
        const vk = S.vikings.get(bot.id); if (!vk || !vk.alive) continue;
        const a = simBot(bot, dt, t, enemies, rowing, st.settings.level);
        vk.setPose(a, true); out[bot.id] = a.map(x => +x.toFixed(3)); any = true;
      }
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
  const wv = S.spectator ? 0 : clamp((Math.abs(B.w) - 0.12) * 2.2, 0, 0.8);
  vig.material.opacity += (wv - vig.material.opacity) * Math.min(1, dt * 6); vig.visible = vig.material.opacity > 0.02;
}
const netAcc = { pose: 0, boat: [0, 0], st: 0 };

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
  const err = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
  b.w += clamp(err * 1.8, -1, 1) * 1.1 * dt;
  const vt = dist > 0.5 ? Math.min(vmax, dist * 0.7) * (Math.cos(err) > 0.3 ? 1 : 0.25) : 0;
  b.v += (vt - b.v) * Math.min(1, 1.4 * dt) + b.v * 0.55 * dt; // compense le frottement
  return vt > 0.3;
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
function simBot(bot, dt, t, enemies, rowing, level) {
  const seat = bot.seat;
  _bh.set(seat.x + Math.sin(t * 1.1 + bot.ph) * 0.02, seat.y + 1.42 + Math.sin(t * 2 + bot.ph) * 0.015, seat.z);
  let best = null, bd = 2.75;
  for (const e of enemies) { const d = e.local.distanceTo(_bh); if (d < bd) { bd = d; best = e; } }
  bot.cd -= dt;
  let tgt = null;
  if (bot.mode !== 'idle') { tgt = enemies.find(e => e.id === bot.tgt); if (!tgt) bot.mode = 'idle'; }
  if (bot.mode === 'idle' && best && bot.cd <= 0) { bot.mode = 'wind'; bot.tAcc = 0; bot.body = Math.random() < 0.38; bot.tgt = best.id; bot.hand = Math.random() < 0.5 ? 0 : 1; bot.hit = false; tgt = best; }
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
      const ph = t * 4.4 + bot.ph * 0;
      _btip.set(seat.x + sg * 1.2, 0.38 + 0.36 * Math.sin(ph), seat.z + 0.55 * Math.cos(ph));
      _bhp.set(seat.x + sg * 0.38, seat.y + 1.0, seat.z - 0.1);
      _bdir.copy(_btip).sub(_bhp).normalize();
    } else {
      _bhp.copy(sh).addScaledVector(UP, -0.05);
      _bdir.set(sg * 0.45, 0.85, -0.25 + Math.sin(t * 1.7 + bot.ph + i) * 0.08).applyQuaternion(qy).normalize();
    }
    if (bot.mode !== 'idle' && bot.hand === i && tgt) {
      const T = _bT.copy(tgt.local); if (bot.body) T.y -= 0.5;
      const dist = T.distanceTo(sh), reach = clamp(dist - PADDLE_LEN * 0.92, 0, 0.5);
      _bd.copy(T).sub(sh).normalize();
      _bhp.copy(sh).addScaledVector(_bd, reach);
      const dT = _bd.copy(T).sub(_bhp).normalize();
      const idleD = _t3.copy(_bdir);
      const raised = _t1.copy(dT).multiplyScalar(0.25).add(UP).normalize();
      const end = _t2.copy(dT).addScaledVector(UP, -0.55).normalize();
      if (bot.mode === 'wind') vslerp(idleD, raised, clamp(bot.tAcc / W, 0, 1), _bdir);
      else if (bot.mode === 'strike') {
        vslerp(raised, end, clamp(bot.tAcc / 0.2, 0, 1), _bdir);
        _bmid.copy(_bhp).addScaledVector(_bdir, PADDLE_LEN * 0.45); _btip.copy(_bhp).addScaledVector(_bdir, PADDLE_LEN);
        if (!bot.hit && segDistB(_bmid, _btip, T) < 0.3) {
          bot.hit = true;
          send({ t: 'hit', id: tgt.id, by: bot.id, dmg: [7, 11, 16][level] || 11, part: bot.body ? 'b' : 'h', dir: [+_bdir.x.toFixed(2), 0, +_bdir.z.toFixed(2)] });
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
    else if (bot.mode === 'recover' && bot.tAcc >= 0.45) { bot.mode = 'idle'; bot.tAcc = 0; bot.cd = ([2.4, 1.6, 1.0][level] || 1.6) * (0.8 + Math.random() * 0.5); }
  } else bot.tAcc = 0;
  return a;
}


// ---------------------------------------------------------------- mode caméra (filmer la partie depuis le portable)
const cam = { view: 'third', idx: 0, pos: new V3(0, 3, 8), look: new V3(), init: false, rec: null, chunks: [], t0: 0, orbit: 0 };
const VIEWS = { first: '1re personne', third: '3e personne', front: 'Selfie de face', back: 'Selfie de dos', wide: 'Vue d\'ensemble' };
function camTargets() {
  const out = [];
  if (S.mode === 'match') { for (const [id, vk] of S.vikings) { if (vk.alive) { const v = S.st.roster.find(x => x.id === id); out.push({ vk, name: v ? v.name : id, human: v && v.human }); } } out.sort((a, b) => (b.human ? 1 : 0) - (a.human ? 1 : 0)); }
  else if (S.mode === 'table') { for (const s of table.T.seats) { const vk = table.T.vik.get(s.id); if (vk && vk.alive) out.push({ vk, name: s.name, human: s.human }); } }
  else for (const [pid, vk] of S.hallAv) { if (vk.root.visible) { const p = S.st && S.st.players.find(x => x.id === pid); out.push({ vk, name: p ? p.name : 'Viking', human: true }); } }
  return out;
}
const _ch = new V3(), _cf = new V3(), _cq = new Q4(), _cp = new V3(), _cl = new V3(), _cm = new THREE.Matrix4();
function specFrame(dt, t) {
  scene.updateMatrixWorld();
  if (S.mode === 'hall') { for (const [pid, vk] of S.hallAv) { const info = S.peers.get(pid); vk.root.visible = !!(info && info.par === 'h' && t - info.at < 3); vk.update(dt); } }
  else if (S.mode === 'table') table.step(dt, t);
  else { for (let tm = 0; tm < 2; tm++) if (S.boats[tm]) S.boats[tm].step(dt, false); for (const vk of S.vikings.values()) vk.update(dt); }
  const list = camTargets();
  const tg = list.length ? list[((cam.idx % list.length) + list.length) % list.length] : null;
  let view = cam.view; if (!tg) view = 'wide';
  let direct = false;
  // en 1re personne, on cache la tête du viking filmé (sinon on voit l'intérieur de son visage)
  const hide = view === 'first' && tg && tg.vk.head.parent === tg.vk.root ? tg.vk.head : null;
  if (cam.hidden && cam.hidden !== hide) cam.hidden.visible = true;
  if (hide && hide.visible) hide.visible = false;
  cam.hidden = hide;
  if (view === 'wide') {
    cam.orbit += dt * 0.12;
    let cx = 0, cz = 0, r = 6.5, h = 2.8, ly = 1.3;
    if (S.mode === 'table') { r = table.T.R + 5.5; h = 5.2; ly = 3.2; }
    if (S.mode === 'match' && S.boats[0] && S.boats[1]) { cx = (S.boats[0].x + S.boats[1].x) / 2; cz = (S.boats[0].z + S.boats[1].z) / 2; r = 4.6 + Math.hypot(S.boats[0].x - S.boats[1].x, S.boats[0].z - S.boats[1].z) * 0.5; h = 2.3 + r * 0.1; }
    _cp.set(cx + Math.cos(cam.orbit) * r, h, cz + Math.sin(cam.orbit) * r); _cl.set(cx, ly, cz);
  } else {
    tg.vk.head.getWorldPosition(_ch); tg.vk.head.getWorldQuaternion(_cq);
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

// ---------------------------------------------------------------- envoi de ma pose
const _im = new THREE.Matrix4(), _pm = new THREE.Matrix4(), _pp = new V3(), _pq = new Q4(), _ps = new V3();
function sendPose() {
  if (S.spectator || (S.mode === 'match' && !S.alive) || (S.mode === 'table' && (table.T.out || table.T.my < 0))) return;
  const frame = S.mode === 'match' ? S.boats[S.team] && S.boats[S.team].group : (S.mode === 'table' ? seaG : hallG); if (!frame) return;
  _im.copy(frame.matrixWorld).invert();
  const a = [];
  for (const o of [camera, hands[0], hands[1]]) {
    _pm.multiplyMatrices(_im, o.matrixWorld).decompose(_pp, _pq, _ps);
    a.push(+_pp.x.toFixed(3), +_pp.y.toFixed(3), +_pp.z.toFixed(3), +_pq.x.toFixed(4), +_pq.y.toFixed(4), +_pq.z.toFixed(4), +_pq.w.toFixed(4));
  }
  send({ t: 'p', a, par: S.mode === 'match' ? 'm' : (S.mode === 'table' ? 't' : 'h') });
}

// ---------------------------------------------------------------- boucle
let boardT = 0;
function frame() {
  const G = window.__game;
  const dt = G.fixedDt || Math.min(0.05, clock.getDelta()); T += dt; const t = T;
  if (S.started && S.spec) { updateMyArms(); specFrame(dt, t); }
  else if (S.started) {
    if (S.xr) { for (let i = 0; i < 2; i++) { hands[i].position.copy(ctrl[i].position); hands[i].quaternion.copy(ctrl[i].quaternion); } }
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
    if (S.st && S.st.phase === 'count') {
      const n = Math.ceil(S.countEnd - t);
      if (n !== S.lastCount && n > 0) { S.lastCount = n; sfx.drum(); setHud([{ t: (S.st.nextMode === 'table' ? 'Table aux boutons dans ' : 'Départ dans ') + n + '…', size: 96, color: '#ffd76a' }], 1.2); }
    }
  }
  if (S.mode === 'hall') hallG.userData.tick(t);
  else {
    seaG.userData.wave(t, dt);
    { const b0 = S.boats[0], b1 = S.boats[1]; if (b0 && b1) shadowFocus((b0.x + b1.x) / 2, (b0.z + b1.z) / 2); }
    for (const s of seaG.userData.sharks) { if (s.t > 0) { s.t -= dt; s.a += dt * 0.9; s.f.position.set(s.cx + Math.cos(s.a) * s.r, 0.12, s.cz + Math.sin(s.a) * s.r); s.f.rotation.y = -s.a; if (s.t <= 0) s.f.visible = false; } }
  }
  mini.update(dt);
  fx.update(dt, t);
  if (hud.mesh.visible && t > hudUntil) hud.mesh.visible = false;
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
$('btnScreen').addEventListener('click', () => { start(false); try { renderer.domElement.requestPointerLock(); } catch (e) {} });
if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => { if (ok) { $('btnVR').style.display = 'block'; $('btnScreen').textContent = 'Jouer sans casque (écran)'; } else $('novr').style.display = 'block'; }).catch(() => { $('novr').style.display = 'block'; });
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
spotTransform(0, rig); spotTransform(0, spot.group);
if (!new URLSearchParams(location.search).has('manual')) renderer.setAnimationLoop(frame);
