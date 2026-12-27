// Outils graphiques communs : matériaux "cartoon", fusion de géométries colorées, textures dessinées à la volée
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export const GRAD = (() => {
  const t = new THREE.DataTexture(new Uint8Array([70, 135, 205, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
// Rendu "physique" : matières mates pour la peau, le tissu et le bois ; matières métalliques qui reflètent le ciel.
export const toon = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...o });
export const VCOL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 });
export const TIME = { value: 0 }; // horloge partagée par les matériaux animés (voile, sapins)
export const FXU = { ao: { value: 1 }, sss: { value: 1 } }; // interrupteurs : occlusion ambiante, lumière sous la peau
const rim = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uAO = FXU.ao; sh.uniforms.uSSS = FXU.sss; sh.fragmentShader = 'uniform float uAO, uSSS;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 nn = normalize(normal); float ndv = clamp(dot(nn, normalize(vViewPosition)), 0.0, 1.0); vec3 wn = inverseTransformDirection(nn, viewMatrix);
  outgoingLight *= mix(1.0, 0.6 + 0.4 * smoothstep(-0.9, 0.5, wn.y), uAO);
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.5, 0.38) * pow(1.0 - ndv, 2.5) * 0.32 * uSSS; }
#include <opaque_fragment>`); }; };
// étalonnage des couleurs façon cinéma : contraste, ombres froides, hautes lumières chaudes
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { vec3 c = ACESFilmicToneMapping( color ); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.14); c = mix(c, c * c * (3.0 - 2.0 * c), 0.35); c += vec3(-0.012, 0.004, 0.022) * (1.0 - l) + vec3(0.022, 0.008, -0.02) * l; return clamp(c, 0.0, 1.0); }`);
export const EYEMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0, envMapIntensity: 1.6 });
export const VCOL2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0, side: THREE.DoubleSide });
// Texture de matière (tissage, grain, petites taches) posée sur tout ce qui est peint par sommets : vikings, drakkars, décor.
export const detailTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) { x.fillStyle = 'rgba(0,0,0,' + (0.015 + Math.random() * 0.02) + ')'; x.fillRect(i, 0, 1.5, 256); x.fillStyle = 'rgba(0,0,0,' + (0.012 + Math.random() * 0.02) + ')'; x.fillRect(0, i + 2, 256, 1.5); } // tissage
  for (let i = 0; i < 2600; i++) { const v = Math.random(); x.fillStyle = v < 0.5 ? 'rgba(0,0,0,' + (0.03 + Math.random() * 0.09) + ')' : 'rgba(255,255,255,' + (0.05 + Math.random() * 0.12) + ')'; const s = 1 + Math.random() * 3; x.fillRect(Math.random() * 256, Math.random() * 256, s, s * (0.5 + Math.random())); } // grain
  for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(60,30,10,' + (0.03 + Math.random() * 0.05) + ')'; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 16, 4 + Math.random() * 10, Math.random() * 3, 0, 6.3); x.fill(); } // usure
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
export const detailNormal = (() => { // vraie carte de normales calculée à partir du relief de la texture de détail
  const src = detailTex.image, N = 256, d = src.getContext('2d').getImageData(0, 0, N, N).data, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), o = x.createImageData(N, N);
  const h = (i, j) => d[(((j + N) % N) * N + ((i + N) % N)) * 4] / 255;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (h(i + 1, j) - h(i - 1, j)) * 2.2, dy = (h(i, j + 1) - h(i, j - 1)) * 2.2, l = Math.hypot(dx, dy, 1), k = (j * N + i) * 4; o.data[k] = (-dx / l * 0.5 + 0.5) * 255; o.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; o.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[k + 3] = 255; }
  x.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
})();
export const roughTex = (() => { // rugosité variable : zones plus mates, zones un peu plus lisses
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgb(0,225,0)'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) { const v = 150 + Math.random() * 105 | 0; x.fillStyle = 'rgba(0,' + v + ',0,0.35)'; x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 128, 5 + Math.random() * 20, 4 + Math.random() * 14, Math.random() * 3, 0, 6.3); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
})();
for (const mt of [VCOL, VCOL2]) { mt.map = detailTex; mt.normalMap = detailNormal; mt.normalScale = new THREE.Vector2(0.45, 0.45); mt.roughnessMap = roughTex; mt.roughness = 0.8; rim(mt); }
export const VMETAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.92, side: THREE.DoubleSide });

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
export function M4(px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(_p.set(px, py, pz), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
// parts : [géométrie, couleur, matrice?] -> une seule géométrie avec couleurs par sommet (un seul appel de dessin)
export function bake(parts) {
  const gs = [];
  for (const [g, c, m] of parts) {
    const q = g.index ? g.toNonIndexed() : g.clone();
    if (m) q.applyMatrix4(m);
    // la couleur peut être une fonction (x, y, z) -> Color : nuances de peau, mèches de cheveux, plis du tissu
    const n = q.attributes.position.count, col = new Float32Array(n * 3), fnc = typeof c === 'function', cc = fnc ? null : new THREE.Color(c), P = q.attributes.position;
    for (let i = 0; i < n; i++) { const k = fnc ? c(P.getX(i), P.getY(i), P.getZ(i)) : cc; col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!q.attributes.normal) q.computeVertexNormals();
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
    gs.push(q);
  }
  return mergeGeometries(gs, false);
}
export function mergeColored(gs) { // géométries qui ont déjà leurs couleurs
  return mergeGeometries(gs.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); return q; }), false);
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hex = (c) => '#' + new THREE.Color(c).getHexString();
export function woodTex(base, dark, repeat, vertical) {
  return canvasTex(256, 256, (x, W, H) => {
    x.fillStyle = hex(base); x.fillRect(0, 0, W, H);
    const n = 6, ph = H / n;
    for (let i = 0; i < n; i++) {
      const l = 0.88 + rnd() * 0.24; x.fillStyle = 'rgba(' + (l > 1 ? '255,235,200,' + (l - 1) * 0.8 : '40,20,5,' + (1 - l) * 0.9) + ')';
      if (vertical) x.fillRect(i * ph, 0, ph, H); else x.fillRect(0, i * ph, W, ph);
      x.strokeStyle = hex(dark); x.lineWidth = 3; x.beginPath();
      if (vertical) { x.moveTo(i * ph, 0); x.lineTo(i * ph, H); } else { x.moveTo(0, i * ph); x.lineTo(W, i * ph); } x.stroke();
      for (let k = 0; k < 7; k++) { // veines du bois
        x.strokeStyle = 'rgba(50,25,8,' + (0.1 + rnd() * 0.16) + ')'; x.lineWidth = 1 + rnd() * 1.5; x.beginPath();
        const a = rnd() * W, len = 30 + rnd() * 90, o = i * ph + 4 + rnd() * (ph - 8);
        if (vertical) { x.moveTo(o, a); x.lineTo(o + (rnd() - 0.5) * 3, a + len); } else { x.moveTo(a, o); x.lineTo(a + len, o + (rnd() - 0.5) * 3); } x.stroke();
      }
      const j = rnd() * W; x.strokeStyle = hex(dark); x.lineWidth = 2; x.beginPath(); // joint entre deux planches
      if (vertical) { x.moveTo(i * ph, j); x.lineTo((i + 1) * ph, j); } else { x.moveTo(j, i * ph); x.lineTo(j, (i + 1) * ph); } x.stroke();
      x.fillStyle = 'rgba(30,15,5,0.7)'; for (const d of [-7, 7]) { x.beginPath(); if (vertical) x.arc(i * ph + ph / 2, (j + d + H) % H, 2.2, 0, 7); else x.arc((j + d + W) % W, i * ph + ph / 2, 2.2, 0, 7); x.fill(); }
    }
  }, repeat);
}
export function shieldTex(color, variant) {
  return canvasTex(128, 128, (x, W) => {
    const c = W / 2, col = hex(color), cream = '#f1e6c8';
    x.fillStyle = '#3a2412'; x.fillRect(0, 0, W, W);
    x.save(); x.beginPath(); x.arc(c, c, c - 3, 0, 7); x.clip();
    x.fillStyle = cream; x.fillRect(0, 0, W, W); x.fillStyle = col;
    if (variant % 3 === 0) { x.fillRect(0, 0, c, c); x.fillRect(c, c, c, c); }
    else if (variant % 3 === 1) { for (let i = 0; i < 8; i += 2) { x.beginPath(); x.moveTo(c, c); x.arc(c, c, c, i * Math.PI / 4, (i + 1) * Math.PI / 4); x.fill(); } }
    else { x.fillRect(0, 0, W, W); x.strokeStyle = cream; x.lineWidth = 16; x.beginPath(); x.moveTo(c, 0); x.lineTo(c, W); x.moveTo(0, c); x.lineTo(W, c); x.stroke(); }
    x.restore();
    x.strokeStyle = '#5a5f66'; x.lineWidth = 9; x.beginPath(); x.arc(c, c, c - 6, 0, 7); x.stroke();
    x.fillStyle = '#c9a23a'; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(c + Math.cos(i * 0.785) * (c - 6), c + Math.sin(i * 0.785) * (c - 6), 3, 0, 7); x.fill(); }
    x.fillStyle = '#8a8f96'; x.beginPath(); x.arc(c, c, 17, 0, 7); x.fill(); x.fillStyle = '#c9cdd2'; x.beginPath(); x.arc(c - 4, c - 4, 8, 0, 7); x.fill();
  });
}
export function sailTex(color) {
  return canvasTex(256, 256, (x, W, H) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f1e6c8' : hex(color); x.fillRect(i * W / 8, 0, W / 8, H); }
    x.fillStyle = 'rgba(60,40,20,0.10)'; for (let i = 0; i < 9; i++) x.fillRect(0, i * H / 8 - 1, W, 2);
    // emblème : casque à cornes
    x.fillStyle = '#2a1a0c'; x.beginPath(); x.arc(W / 2, H / 2 + 6, 44, Math.PI, 0); x.lineTo(W / 2 + 44, H / 2 + 34); x.lineTo(W / 2 - 44, H / 2 + 34); x.fill();
    x.fillStyle = '#f1e6c8'; x.fillRect(W / 2 - 34, H / 2 + 10, 26, 12); x.fillRect(W / 2 + 8, H / 2 + 10, 26, 12);
    x.fillStyle = '#2a1a0c'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W / 2 + s * 40, H / 2 - 8); x.quadraticCurveTo(W / 2 + s * 86, H / 2 - 18, W / 2 + s * 74, H / 2 - 66); x.quadraticCurveTo(W / 2 + s * 62, H / 2 - 30, W / 2 + s * 30, H / 2 - 30); x.fill(); }
  });
}
export function glowSprite(color, size) {
  const t = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size); return s;
}
