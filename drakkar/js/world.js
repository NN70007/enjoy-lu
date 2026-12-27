// Décors : la mer (eau animée, ciel, fjord), les drakkars, la salle de sport viking
import * as THREE from 'three';
import { TEAM_COLORS } from './viking.js';
import { toon, VCOL, VMETAL, bake, mergeColored, M4, woodTex, shieldTex, sailTex, glowSprite, TIME } from './gfx.js';

const lam = (c, o = {}) => { if (o.map && !o.bumpMap) { o.bumpMap = o.map; o.bumpScale = 1.4; } return new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0, ...o }); };
const WOOD_D = 0x4e2e14, GOLDC = 0xe0b030;
const GOLD = toon(GOLDC, { metalness: 0.9, roughness: 0.3 }), STONE = lam(0x6f7378, { flatShading: true });
export const SUN_DIR = new THREE.Vector3(0.5, 0.42, -0.76).normalize();
export const HORIZON = 0xf6dcb4;

// ---------------------------------------------------------------- panneau de texte
export class Board {
  constructor(w, h, pxW = 1024, pxH = 512) {
    this.c = document.createElement('canvas'); this.c.width = pxW; this.c.height = pxH;
    this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false }));
    this.last = '';
  }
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
const WAVE = `
float wave(vec2 p, float t){
  return sin(p.x*0.35+t*1.1)*0.05 + sin(p.y*0.27+t*0.8)*0.05 + sin((p.x+p.y)*0.11+t*0.5)*0.06 + sin(p.x*1.3-p.y*0.9+t*1.7)*0.014;
}`;
function makeWater() {
  const geo = new THREE.PlaneGeometry(520, 520, 150, 150); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSunDir: { value: SUN_DIR },
      uDeep: { value: new THREE.Color(0x075f93) }, uShallow: { value: new THREE.Color(0x1fb0c4) }, uSky: { value: new THREE.Color(0xcfe9ff) },
      uSun: { value: new THREE.Color(0xfff2c8) }, uFog: { value: new THREE.Color(HORIZON) },
      tShore: { value: null }, tRefl: { value: null }, uRM: { value: new THREE.Matrix4() }, uRefl: { value: 0 }, // vrai reflet du décor, des drakkars et des vikings
    },
    vertexShader: `uniform float uTime; uniform mat4 uRM; varying vec3 vW; varying float vH; varying vec4 vR; ${WAVE}
      void main(){ vec3 p=position; float h=wave(p.xz,uTime); p.y+=h-0.07; vH=h; vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vR=uRM*vec4(w.x,0.0,w.z,1.0); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSunDir,uDeep,uShallow,uSky,uSun,uFog; uniform sampler2D tRefl,tShore; uniform float uRefl; varying vec3 vW; varying float vH; varying vec4 vR; ${WAVE}
      void main(){
        vec2 p=vW.xz; float e=0.3;
        float hx=wave(p+vec2(e,0.),uTime)-wave(p-vec2(e,0.),uTime), hz=wave(p+vec2(0.,e),uTime)-wave(p-vec2(0.,e),uTime);
        vec3 n=normalize(vec3(-hx*2.4,1.0,-hz*2.4));
        vec2 sl=vec2(0.0); float fq=0.9, am=0.11, an=0.6; for(int i=0;i<6;i++){ vec2 dr=vec2(cos(an),sin(an)); sl+=dr*cos(dot(dr,p)*fq+uTime*sqrt(9.8*fq)*0.45)*am*fq; fq*=1.7; am*=0.62; an+=2.1; } n=normalize(n+vec3(-sl.x,0.0,-sl.y)*0.4);
        float d=length(cameraPosition-vW);
        vec3 v=(cameraPosition-vW)/d;
        n=normalize(mix(n,vec3(0.0,1.0,0.0),smoothstep(12.0,70.0,d)*0.85));   // au loin, on lisse (évite le scintillement)
        float fr=pow(1.0-max(dot(n,v),0.0),4.0);
        vec3 col=mix(uDeep,uShallow,smoothstep(-0.11,0.13,vH));
        float sh=texture2D(tShore,p/400.0+0.5).r;                       // profondeur du fond près des rives
        col=mix(col,uShallow*1.25+vec3(0.05,0.09,0.05),smoothstep(0.18,0.47,sh)*0.75);
        col=mix(col,uSky,fr*0.5);
        if(uRefl>0.0 && vR.w>0.0){ vec2 ruv=vR.xy/vR.w+n.xz*0.05; vec3 rc=texture2D(tRefl,clamp(ruv,0.002,0.998)).rgb; col=mix(col,rc,uRefl*(0.22+0.62*fr)); }
        col*=0.86+0.14*max(dot(n,uSunDir),0.0);
        float s=pow(max(dot(reflect(-v,n),uSunDir),0.0),220.0);
        col+=uSun*s*0.9;
        float f=sin(p.x*1.7+sin(p.y*1.3+uTime*0.6)*1.5)+sin(p.y*2.1+sin(p.x*1.1-uTime*0.5)*1.7);
        col=mix(col,vec3(1.0),smoothstep(1.86,1.96,f)*0.45*(1.0-smoothstep(25.0,80.0,d)));
        float fo=sh+0.035*sin(uTime*1.1+p.x*0.7+p.y*0.5)+0.02*sin(uTime*1.7-p.x*1.9+p.y*1.3);
        col=mix(col,vec3(0.96),smoothstep(0.43,0.47,fo)*(0.55+0.45*sin(p.x*5.0+p.y*4.0+uTime*2.0))*0.85);   // écume sur le rivage
        col=mix(col,uFog,smoothstep(90.0,260.0,d)*0.9);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
  return m;
}
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uRays: { value: 1 }, uCloud: { value: 0.42 }, uSunDir: { value: SUN_DIR }, uTop: { value: new THREE.Color(0x2f6fd0) }, uMid: { value: new THREE.Color(0x8fc4f0) }, uHor: { value: new THREE.Color(HORIZON) }, uSun: { value: new THREE.Color(0xfff0c0) } },
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uSunDir,uTop,uMid,uHor,uSun; uniform float uTime,uCloud,uRays; varying vec3 vD;
      float hs(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y); }
      float fb(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*ns(p); p=p*2.03+vec2(17.3,9.1); a*=0.5; } return s; }
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.0);
        vec3 col=mix(uHor,uMid,smoothstep(0.0,0.22,h)); col=mix(col,uTop,smoothstep(0.18,0.8,h));
        float sd=max(dot(d,uSunDir),0.0);
        col+=uSun*(pow(sd,9.0)*0.35+pow(sd,90.0)*0.6+step(0.9987,sd)*1.5);
        if(d.y>0.01){
          vec2 uv=d.xz/(d.y+0.14)*1.5+vec2(uTime*0.012,uTime*0.005); float f=fb(uv), lo=1.0-uCloud;
          float dn=smoothstep(lo,lo+0.3,f);
          if(dn>0.0){ float f2=fb(uv+uSunDir.xz*0.22); float li=clamp(0.55+(f-f2)*2.6,0.0,1.0);   // éclairage : plus clair du côté du soleil
            vec3 cc=mix(uMid*0.5+uTop*0.12,mix(uHor,uHor*0.35+uSun*0.85,0.75),li); cc+=uSun*pow(sd,10.0)*(1.0-dn)*0.8;
            col=mix(col,cc,dn*smoothstep(0.01,0.16,d.y)*0.95); }
          // rayons de soleil qui percent entre les nuages
          vec3 b1=normalize(cross(uSunDir,vec3(0.0,1.0,0.0))), b2=cross(uSunDir,b1); float an=atan(dot(d,b1),dot(d,b2));
          float ry=0.5+0.5*sin(an*13.0+sin(an*5.0+uTime*0.08)*2.2); ry*=0.5+0.5*sin(an*29.0-uTime*0.05);
          col+=uSun*ry*pow(sd,5.0)*(1.0-pow(sd,60.0))*0.38*uRays;
        }
        col=mix(col,uHor*1.04,smoothstep(0.06,-0.02,d.y));
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(400, 24, 14), mat);
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function vcolor(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo; const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { // une couleur par triangle (facettes)
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; fn(c, y, (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3);
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function mountain(w, h) {
  const g = new THREE.ConeGeometry(w, h, 11, 7); const p = g.attributes.position;
  const ph = rnd() * 6, ph2 = rnd() * 6;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.2 * Math.sin(a * 3 + ph + y * 0.08) + 0.12 * Math.sin(a * 7 + ph2) + 0.05 * Math.sin(y * 0.5 + a * 2);
    p.setXYZ(i, x * k, y + (y < h / 2 - 0.1 ? Math.sin(a * 5 + ph) * h * 0.03 : 0), z * k);
  }
  const snow = h > 40 ? 0.12 + rnd() * 0.1 : 9;
  const cs = new THREE.Color(0xffffff), cr = new THREE.Color(0x6e737b), cr2 = new THREE.Color(0x565b63), cg = new THREE.Color(0x4f7a3c), cg2 = new THREE.Color(0x3d6332);
  return vcolor(g, (c, y, x, z) => {
    const t = y / h, n = Math.sin(x * 0.9 + z * 0.7) * 0.5 + 0.5;
    if (t > snow + (n - 0.5) * 0.12) c.copy(cs).multiplyScalar(0.92 + n * 0.08);
    else if (t < -0.28 + (n - 0.5) * 0.14) c.copy(n > 0.5 ? cg : cg2);
    else c.copy(n > 0.45 ? cr : cr2);
  });
}
const PERM = (() => { const a = []; for (let i = 0; i < 512; i++) a.push(rnd()); return a; })();
const lat = (x, y) => PERM[((x * 73 + y * 151) % 512 + 512) % 512];
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = lat(xi, yi), b = lat(xi + 1, yi), c = lat(xi, yi + 1), d = lat(xi + 1, yi + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
function ridged(x, y) { let f = 1, a = 0.5, s = 0, w = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(2 * vnoise(x * f, y * f) - 1); n *= n * w; w = Math.min(1, n * 2.2); s += n * a; f *= 2.07; a *= 0.5; } return s; }
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function landH(x, z) { const r = Math.hypot(x, z); const e = sstep(62, 104, r) * (1 - 0.3 * sstep(150, 195, r)); return e * (ridged(x * 0.017 + 40, z * 0.017 + 40) * 78 + vnoise(x * 0.004, z * 0.004) * 16) - 2.2 + sstep(58, 70, r) * 1.2; }
function terrainGeo() {
  const NA = 330, NR = 58, pos = [], col = [], idx = [], c = new THREE.Color();
  const snow = new THREE.Color(0xf4f7fb), rock = new THREE.Color(0x6a6f77), rock2 = new THREE.Color(0x4f545c), grass = new THREE.Color(0x4f7d3c), grass2 = new THREE.Color(0x36602f), sand = new THREE.Color(0xb9a77c);
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const a = i / NA * Math.PI * 2, r = 58 + Math.pow(j / NR, 1.25) * 140, x = Math.cos(a) * r, z = Math.sin(a) * r, h = landH(x, z);
    const sl = Math.hypot(landH(x + 1.5, z) - h, landH(x, z + 1.5) - h) / 1.5, n = vnoise(x * 0.3, z * 0.3);
    if (h < 0.9) c.copy(sand); else if (h > 30 + n * 9 && sl < 1.5) c.copy(snow).multiplyScalar(0.93 + n * 0.07); else if (sl > 0.85 || h > 24 + n * 6) c.copy(rock).lerp(rock2, n); else c.copy(grass).lerp(grass2, n);
    pos.push(x, h, z); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, d = a + NA + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function sway(m, code) { m.onBeforeCompile = (sh) => { sh.uniforms.uT = TIME; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + code); }; return m; }
function pine(h) {
  const parts = [[new THREE.CylinderGeometry(0.12, 0.16, h * 0.3, 5), 0x4a3020, M4(0, h * 0.15, 0)]];
  for (let i = 0; i < 3; i++) parts.push([new THREE.ConeGeometry(h * (0.3 - i * 0.07), h * 0.42, 7), i % 2 ? 0x2f5d34 : 0x356b3a, M4(0, h * (0.42 + i * 0.22), 0)]);
  return bake(parts);
}
export function buildSea() {
  const g = new THREE.Group();
  const water = makeWater(); g.add(water);
  const sky = makeSky(); g.add(sky);
  g.userData.mats = { water: water.material, sky: sky.material };
  { const N = 384, d = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / N * 400 - 200, z = (j + 0.5) / N * 400 - 200; d[j * N + i] = Math.max(0, Math.min(255, (landH(x, z) + 3) / 6 * 255)); }
    const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; water.material.uniforms.tShore.value = t; }
  const glow = glowSprite(0xffe2a0, 190); glow.position.copy(SUN_DIR).multiplyScalar(380); g.add(glow);
  // fjord : relief fractal à crêtes, forêt et village viking semés selon la pente et l'altitude
  const trees = [], rocks = [];
  g.add(new THREE.Mesh(terrainGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })));
  for (let i = 0, n = 0; i < 9000 && n < 620; i++) {
    const a = rnd() * 6.28, r = 64 + rnd() * 80, x = Math.cos(a) * r, z = Math.sin(a) * r, h = landH(x, z); if (h < 1.2 || h > 21) continue;
    if (Math.hypot(landH(x + 1.5, z) - h, landH(x, z + 1.5) - h) / 1.5 > 0.8 || vnoise(x * 0.05 + 9, z * 0.05) < 0.38) continue;
    const t = pine(2.6 + rnd() * 3.6); t.applyMatrix4(M4(x, h - 0.2, z, 0, rnd() * 6, 0)); trees.push(t); n++;
  }
  const town = [];
  for (let k = 0, n = 0; k < 4000 && n < 34; k++) {
    const a = (k % 4) * 1.57 + 0.5 + (rnd() - 0.5) * 0.5, r = 62 + rnd() * 16, x = Math.cos(a) * r, z = Math.sin(a) * r, h = landH(x, z); if (h < 0.7 || h > 5) continue;
    if (Math.hypot(landH(x + 2, z) - h, landH(x, z + 2) - h) > 1.1) continue;
    const ry = rnd() * 6.28, L = 2.6 + rnd() * 2.4, wd = 1.5 + rnd() * 0.6, o = new THREE.Matrix4().makeRotationY(ry).setPosition(x, h - 0.15, z), put = (geo, cl, m) => town.push([geo, cl, o.clone().multiply(m)]);
    put(new THREE.BoxGeometry(wd, 1.3, L), n % 3 ? 0x6b4a2c : 0x7d5a36, M4(0, 0.65, 0));
    put(new THREE.ConeGeometry(0.72, 1.2, 4), n % 2 ? 0x8a7a4c : 0x5f6a3a, M4(0, 1.9, 0, 0, Math.PI / 4, 0, wd * 1.08, 1, L * 1.02));
    put(new THREE.BoxGeometry(0.32, 0.5, 0.06), 0xffc860, M4(0, 0.6, L / 2 + 0.01)); put(new THREE.BoxGeometry(0.06, 0.3, 0.3), 0xffc860, M4(wd / 2 + 0.01, 0.8, 0));
    n++;
  }
  if (town.length) g.add(new THREE.Mesh(bake(town), VCOL));
  for (let i = 0; i < 8; i++) {
    const a = rnd() * 6.28, r = 40 + rnd() * 20, s = 2.2 + rnd() * 3;
    const ro = vcolor(new THREE.DodecahedronGeometry(s, 1), (c, y) => c.set(y > s * 0.45 ? 0x5d8a48 : (y > 0 ? 0x70757c : 0x53585f)));
    ro.applyMatrix4(M4(Math.cos(a) * r, -0.3, Math.sin(a) * r, rnd(), rnd() * 6, rnd(), 1.5, 0.55, 1.2)); rocks.push(ro);
    for (let k = 0; k < 3; k++) { const t = pine(2 + rnd() * 2); t.applyMatrix4(M4(Math.cos(a) * r + (rnd() - 0.5) * s * 1.4, s * 0.32, Math.sin(a) * r + (rnd() - 0.5) * s * 1.2, 0, rnd() * 6, 0)); trees.push(t); }
  }
  const terrain = lam(0xffffff, { vertexColors: true, flatShading: true });
  g.add(new THREE.Mesh(mergeColored(rocks), terrain), new THREE.Mesh(mergeColored(trees), sway(lam(0xffffff, { vertexColors: true, flatShading: true }), 'transformed.x += sin(uT*1.3+position.x*0.21+position.z*0.17)*0.05*fract(position.y*0.37); transformed.z += sin(uT*1.1+position.z*0.23)*0.04*fract(position.y*0.37);')));
  // nuages
  const puffs = [];
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.28, r = 120 + rnd() * 160, y = 60 + rnd() * 50, s = 9 + rnd() * 12;
    for (let k = 0; k < 5; k++) puffs.push([new THREE.IcosahedronGeometry(s * (0.55 + rnd() * 0.5), 1), k % 2 ? 0xffffff : 0xffe9d6, M4(Math.cos(a) * r + (k - 2) * s * 0.8, y + (rnd() - 0.5) * s * 0.3, Math.sin(a) * r + (rnd() - 0.5) * s, 0, 0, 0, 1.3, 0.55, 1)]);
  }
  const clouds = new THREE.Mesh(bake(puffs), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); // remplacés par les nuages du ciel
  const streak = glowSprite(0xa8ccff, 190); streak.scale.set(620, 9, 1); streak.material.opacity = 0.55; streak.position.copy(SUN_DIR).multiplyScalar(378); g.add(streak); // reflet d'objectif anamorphique
  // bouées de la zone de bataille
  const buoys = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; buoys.push([new THREE.CylinderGeometry(0.25, 0.32, 0.6, 8), i % 2 ? 0xf0e6d0 : 0xd04030, M4(Math.cos(a) * 34, 0.18, Math.sin(a) * 34)], [new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), 0x4a3020, M4(Math.cos(a) * 34, 0.8, Math.sin(a) * 34)]); }
  g.add(new THREE.Mesh(bake(buoys), VCOL));
  // mouettes
  const birds = [];
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.12, 0.75, 0, 0.02, 0, 0, -0.14]), 3)); wing.computeVertexNormals();
  const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group(), l = new THREE.Mesh(wing, bm), r = new THREE.Mesh(wing, bm); r.scale.x = -1; b.add(l, r); g.add(b);
    birds.push({ b, l, r, a: rnd() * 6.28, rad: 14 + rnd() * 22, y: 9 + rnd() * 9, sp: 0.2 + rnd() * 0.15, ph: rnd() * 6 });
  }
  // ailerons de requin (apparaissent quand il y a du sang)
  const sharks = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.66, 4), toon(0x3c4650)); f.scale.z = 0.25; f.visible = false; g.add(f);
    sharks.push({ f, cx: 0, cz: 0, a: i * 2, r: 2.2 + i * 0.7, t: 0 });
  }
  g.userData.sharks = sharks;
  g.userData.wave = (t, dt) => {
    water.material.uniforms.uTime.value = t; sky.material.uniforms.uTime.value = t; TIME.value = t;
    clouds.rotation.y = t * 0.004;
    for (const b of birds) { b.a += dt * b.sp; b.b.position.set(Math.cos(b.a) * b.rad, b.y + Math.sin(t * 0.7 + b.ph), Math.sin(b.a) * b.rad); b.b.rotation.y = -b.a; const f = Math.sin(t * 6 + b.ph) * 0.55; b.l.rotation.z = f; b.r.rotation.z = -f; }
  };
  return g;
}

// ---------------------------------------------------------------- le drakkar
const HW = 0.82;
function hullShape(L, k = 1) {
  const s = new THREE.Shape(); const n = 16;
  for (let i = 0; i <= n; i++) { const t = i / n; const x = HW * k * Math.pow(Math.sin(Math.PI * t), 0.6); const y = (t - 0.5) * L * (k < 1 ? 0.96 : 1); if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
  for (let i = n; i >= 0; i--) { const t = i / n; const x = -HW * k * Math.pow(Math.sin(Math.PI * t), 0.6); const y = (t - 0.5) * L * (k < 1 ? 0.96 : 1); s.lineTo(x, y); }
  return s;
}
export const DECK_Y = 0.45;
const TEX = {};
const hullMat = () => TEX.hull || (TEX.hull = lam(0xffffff, { map: woodTex(0x8a5426, 0x3a2010, [0.9, 2.4]) }));
const deckMat = () => TEX.deck || (TEX.deck = lam(0xffffff, { map: woodTex(0xc09058, 0x6a4420, [1.2, 1.2], true) }));
const shieldMatB = (team, v) => TEX['s' + team + v] || (TEX['s' + team + v] = lam(0xffffff, { map: shieldTex(v === 2 ? 0xf1e6c8 : TEAM_COLORS[team], v) }));
const sailMat = (team) => TEX['sail' + team] || (TEX['sail' + team] = sway(lam(0xffffff, { map: sailTex(TEAM_COLORS[team]), side: THREE.DoubleSide }), 'transformed.z += (sin(uT*2.6+position.x*2.4+position.y*1.3)*0.035+sin(uT*4.3-position.y*3.1)*0.015)*(1.0-abs(position.x)/1.2);'));
const tube = (pts, r, seg = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), seg, r, 7, false);

export class Boat {
  constructor(team, crew) {
    this.team = team; this.crew = crew;
    const L = this.length = 2.7 + crew * 1.1;
    this.group = new THREE.Group();
    const vis = this.vis = new THREE.Group(); this.group.add(vis);
    const col = TEAM_COLORS[team], colD = new THREE.Color(col).multiplyScalar(0.7).getHex();
    const hull = new THREE.ExtrudeGeometry(hullShape(L), { depth: 0.65, bevelEnabled: false }); hull.rotateX(-Math.PI / 2); hull.translate(0, -0.2, 0);
    const hm = new THREE.Mesh(hull, hullMat()); hm.receiveShadow = true; vis.add(hm);
    const deck = new THREE.ShapeGeometry(hullShape(L, 0.9)); deck.rotateX(-Math.PI / 2);
    const dm = new THREE.Mesh(deck, deckMat()); dm.position.y = DECK_Y + 0.004; dm.receiveShadow = true; vis.add(dm);
    // tout le reste du bateau en un seul maillage coloré : proue en col de dragon, poupe en spirale, plat-bord, mât, cordages
    const f = -L / 2, b = L / 2, mz = L / 2 - 0.75;
    const parts = [
      [tube([[0, 0.35, f + 0.25], [0, 0.95, f - 0.22], [0, 1.6, f - 0.3], [0, 1.98, f - 0.52]], 0.095), WOOD_D, null],
      // tête de dragon : crâne, museau, mâchoire, yeux, cornes, crocs
      [new THREE.BoxGeometry(0.27, 0.25, 0.44), col, M4(0, 2.03, f - 0.68, 0.22)],
      [new THREE.BoxGeometry(0.2, 0.15, 0.36), col, M4(0, 1.93, f - 1.0, 0.22)],
      [new THREE.BoxGeometry(0.18, 0.07, 0.56), colD, M4(0, 1.79, f - 0.86, 0.42)],
      [new THREE.SphereGeometry(0.05, 7, 5), 0xfff07a, M4(-0.14, 2.1, f - 0.78)], [new THREE.SphereGeometry(0.05, 7, 5), 0xfff07a, M4(0.14, 2.1, f - 0.78)],
      [new THREE.SphereGeometry(0.022, 6, 4), 0x111111, M4(-0.175, 2.1, f - 0.8)], [new THREE.SphereGeometry(0.022, 6, 4), 0x111111, M4(0.175, 2.1, f - 0.8)],
      [new THREE.ConeGeometry(0.045, 0.34, 6), 0xf4ecd4, M4(-0.1, 2.26, f - 0.46, -0.85)], [new THREE.ConeGeometry(0.045, 0.34, 6), 0xf4ecd4, M4(0.1, 2.26, f - 0.46, -0.85)],
      [new THREE.ConeGeometry(0.025, 0.1, 5), 0xf4ecd4, M4(-0.07, 1.83, f - 1.1, Math.PI)], [new THREE.ConeGeometry(0.025, 0.1, 5), 0xf4ecd4, M4(0.07, 1.83, f - 1.1, Math.PI)],
      [new THREE.ConeGeometry(0.022, 0.09, 5), 0xf4ecd4, M4(-0.08, 1.86, f - 0.92, Math.PI)], [new THREE.ConeGeometry(0.022, 0.09, 5), 0xf4ecd4, M4(0.08, 1.86, f - 0.92, Math.PI)],
      [new THREE.ConeGeometry(0.05, 0.16, 4), colD, M4(0, 1.75, f - 0.36, 0.5)], [new THREE.ConeGeometry(0.05, 0.16, 4), colD, M4(0, 1.3, f - 0.3, 0.3)], [new THREE.ConeGeometry(0.05, 0.16, 4), colD, M4(0, 0.9, f - 0.16, 0.1)],
      [tube([[0, 0.35, b - 0.25], [0, 1.0, b + 0.3], [0, 1.75, b + 0.28], [0, 2.05, b - 0.05], [0, 1.82, b - 0.3], [0, 1.6, b - 0.12]], 0.085, 20), WOOD_D, null],
      [new THREE.CylinderGeometry(0.05, 0.075, 4.7, 7), WOOD_D, M4(0, DECK_Y + 2.35, mz)],
      [new THREE.CylinderGeometry(0.035, 0.035, 2.5, 6), WOOD_D, M4(0, DECK_Y + 4.38, mz, 0, 0, Math.PI / 2)],
      [new THREE.SphereGeometry(0.07, 7, 5), GOLDC, M4(0, DECK_Y + 4.74, mz)],
    ];
    for (const s of [-1, 1]) parts.push([tube([[s * 1.2, DECK_Y + 4.38, mz], [s * 0.75, DECK_Y + 0.1, mz - 0.9]], 0.012, 2), 0xd8c8a0, null]);
    parts.push([tube([[0, DECK_Y + 4.6, mz], [0, 1.6, f - 0.28]], 0.012, 2), 0xd8c8a0, null]);
    // plat-bord
    const rail = []; const n = 22;
    for (let i = 0; i <= n; i++) { const t = i / n; rail.push([HW * Math.pow(Math.sin(Math.PI * t), 0.6), 0.47, -(t - 0.5) * L]); }
    parts.push([tube(rail, 0.045, 30), WOOD_D, null], [tube(rail.map(p => [-p[0], p[1], p[2]]), 0.045, 30), WOOD_D, null]);
    const sg = new THREE.CylinderGeometry(0.23, 0.23, 0.04, 14); sg.rotateZ(Math.PI / 2);
    const nSh = Math.max(2, Math.round(L / 0.62) - 2), sA = [], sB = [];
    for (let i = 0; i < nSh; i++) {
      const t = (i + 1) / (nSh + 1); const x = HW * Math.pow(Math.sin(Math.PI * t), 0.6) + 0.03; const z = -(t - 0.5) * L;
      for (const s of [-1, 1]) {
        const q = sg.clone(); q.applyMatrix4(M4(s * x, 0.3, z, 0, 0, s < 0 ? Math.PI : 0)); (i % 2 ? sA : sB).push(q.toNonIndexed());
        parts.push([new THREE.SphereGeometry(0.06, 6, 5), GOLDC, M4(s * (x + 0.035), 0.3, z)]);
      }
    }
    const det = new THREE.Mesh(bake(parts), VCOL); det.castShadow = true; vis.add(det);
    if (sA.length) vis.add(new THREE.Mesh(mergeColoredUV(sA), shieldMatB(team, 0)));
    if (sB.length) vis.add(new THREE.Mesh(mergeColoredUV(sB), shieldMatB(team, 2)));
    // voile gonflée, haute (ne cache pas la vue)
    const sgeo = new THREE.PlaneGeometry(2.3, 1.7, 10, 4); const sp = sgeo.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i); sp.setZ(i, -0.32 * Math.cos(x / 1.15 * Math.PI / 2) * (0.6 + 0.4 * Math.cos(y / 0.85 * Math.PI / 2))); }
    sgeo.computeVertexNormals();
    const sail = new THREE.Mesh(sgeo, sailMat(team)); sail.position.set(0, DECK_Y + 3.5, mz - 0.04); sail.castShadow = true; vis.add(sail); this.sail = sail;
    // ombre portée sur l'eau (fausse, peu coûteuse)
    const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x06202e, transparent: true, opacity: 0.28, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.scale.set(1.25, L * 0.56, 1); blob.position.y = 0.0; blob.renderOrder = 1; vis.add(blob);
    this.stains = new THREE.Group(); this.stains.position.y = DECK_Y + 0.012; vis.add(this.stains);
    // tous en file indienne : chacun peut ramer des deux côtés
    this.seats = [];
    for (let i = 0; i < crew; i++) this.seats.push(new THREE.Vector3(0, DECK_Y, (i - (crew - 1) / 2) * 1.1 - 0.2));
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
function mergeColoredUV(gs) { // fusion simple de géométries texturées (position, normale, uv)
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return out;
}

// ---------------------------------------------------------------- la salle de sport viking
export const SPOT_R = 3.4;
export function spotTransform(i, out) {
  const a = i / 8 * Math.PI * 2;
  out.position.set(Math.sin(a) * SPOT_R, 0, Math.cos(a) * SPOT_R); out.rotation.set(0, a, 0);
}

export function buildHall() {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9.5, 32), lam(0xffffff, { map: woodTex(0x8a6238, 0x3a2412, [7, 7]) })); floor.rotation.x = -Math.PI / 2; g.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 4.4, 32, 1, true), lam(0xffffff, { map: woodTex(0x7a4e26, 0x2e1a0a, [14, 1.2], true), side: THREE.BackSide })); wall.position.y = 2.2; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(9.9, 4.6, 32, 1, true), lam(0xffffff, { map: woodTex(0x4a2e16, 0x1e1006, [16, 2], true), side: THREE.BackSide })); roof.position.y = 6.7; g.add(roof);
  const parts = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; parts.push([new THREE.BoxGeometry(0.16, 0.2, 10.4), 0x2e1a0a, M4(Math.sin(a) * 4.7, 6.6, Math.cos(a) * 4.7, 0.46, a, 0, 1, 1, 1)]); }
  parts.push([new THREE.TorusGeometry(9.4, 0.14, 6, 32), 0x2e1a0a, M4(0, 4.4, 0, Math.PI / 2)]);
  const glows = [];
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a);
    parts.push([new THREE.CylinderGeometry(0.22, 0.27, 4.4, 8), 0x4e2e14, M4(sx * 8.5, 2.2, cz * 8.5)]);
    parts.push([new THREE.CylinderGeometry(0.3, 0.3, 0.18, 8), 0x2e1a0a, M4(sx * 8.5, 0.09, cz * 8.5)], [new THREE.CylinderGeometry(0.3, 0.26, 0.2, 8), 0x2e1a0a, M4(sx * 8.5, 4.2, cz * 8.5)]);
    parts.push([new THREE.CylinderGeometry(0.04, 0.03, 0.5, 6), 0x2e1a0a, M4(sx * 8.15, 2.0, cz * 8.15, 0, 0, 0)], [new THREE.ConeGeometry(0.1, 0.28, 6), 0xffa030, M4(sx * 8.15, 2.4, cz * 8.15)]);
    const gl = glowSprite(0xff9a30, 1.5); gl.position.set(sx * 8.1, 2.42, cz * 8.1); g.add(gl); glows.push(gl);
    // bouclier peint sur chaque pilier
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 18), lam(0xffffff, { map: shieldTex(TEAM_COLORS[i % 2], i) }));
    sh.position.set(sx * 8.18, 3.1, cz * 8.18); sh.lookAt(0, 3.1, 0); sh.rotateX(Math.PI / 2); g.add(sh);
    // bannière entre deux piliers
    const b2 = i / 8 * Math.PI * 2;
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), lam(0xffffff, { map: sailTex(TEAM_COLORS[i % 2]), side: THREE.DoubleSide }));
    ban.position.set(Math.sin(b2) * 9.25, 2.9, Math.cos(b2) * 9.25); ban.lookAt(0, 2.9, 0); g.add(ban);
  }
  // feu central
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; parts.push([new THREE.DodecahedronGeometry(0.18, 0), 0x6f7378, M4(Math.cos(a) * 0.64, 0.1, Math.sin(a) * 0.64, a, a * 2, 0)]); }
  for (let i = 0; i < 4; i++) parts.push([new THREE.CylinderGeometry(0.07, 0.08, 0.9, 6), 0x3a2010, M4(0, 0.16, 0, Math.PI / 2 - 0.25, i * 0.8, 0)]);
  parts.push([new THREE.CircleGeometry(1.5, 20), 0x4a3424, M4(0, 0.006, 0, -Math.PI / 2)]);
  for (let i = 0; i < 8; i++) { const o = new THREE.Object3D(); spotTransform(i, o); parts.push([new THREE.CylinderGeometry(0.46, 0.46, 0.02, 18), 0xb08a52, M4(o.position.x, 0.011, o.position.z)], [new THREE.TorusGeometry(0.46, 0.025, 5, 18), 0xe0b030, M4(o.position.x, 0.02, o.position.z, Math.PI / 2)]); }
  g.add(new THREE.Mesh(bake(parts), lam(0xffffff, { vertexColors: true })));
  const flames = [];
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.24 - i * 0.03, 0.75 + i * 0.13, 6), new THREE.MeshBasicMaterial({ color: [0xff5a10, 0xff8a18, 0xffb020, 0xffd040, 0xfff0a0][i], fog: false })); f.position.set((i % 2 - 0.5) * 0.25, 0.42, (i % 3 - 1) * 0.16); g.add(f); flames.push(f); }
  const fglow = glowSprite(0xff8a20, 4.2); fglow.position.set(0, 0.8, 0); g.add(fglow);
  const fire = new THREE.PointLight(0xffc48a, 22, 28, 1.4); fire.position.set(0, 1.5, 0); g.add(fire);
  g.userData.tick = (t) => {
    flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (7 + i * 1.7) + i) * 0.25; f.scale.x = 1 + Math.sin(t * 9 + i * 2) * 0.12; });
    const k = Math.sin(t * 11) * 0.09 + Math.sin(t * 23) * 0.06;
    fire.intensity = 22 * (1 + k); fglow.scale.setScalar(4.2 * (1 + k));
    glows.forEach((s, i) => s.scale.setScalar(1.5 * (1 + Math.sin(t * 13 + i * 1.7) * 0.12)));
  };
  return g;
}

const GONG_DEFS = [
  // d'un côté de la salle : le jeu (vote)
  { key: 'go', label: 'DRAKKARS', a: 150, r: 0.62, gold: true },
  { key: 'table', label: 'TIR À L\'ARC', a: -150, r: 0.62, gold: true },
  // de l'autre côté : les réglages (vote)
  { key: 'c1', label: '1 PAR CAMP', a: -62, r: 0.36 },
  { key: 'c2', label: '2 PAR CAMP', a: -38, r: 0.36 },
  { key: 'c3', label: '3 PAR CAMP', a: -14, r: 0.36 },
  { key: 'c4', label: '4 PAR CAMP', a: 10, r: 0.36 },
  { key: 'c5', label: '5 PAR CAMP', a: 34, r: 0.36 },
  { key: 'boty', label: 'AVEC ROBOTS', a: 62, r: 0.36 },
  { key: 'botn', label: 'SANS ROBOTS', a: 86, r: 0.36 },
  { key: 'dummy', label: 'NOUVEL ENNEMI', a: -98, r: 0.3 },
  { key: 'level', label: 'FORCE ROBOTS', a: 112, r: 0.3 },
];
export const TROUGH = { x0: 0.68, x1: 1.25, z0: -0.75, z1: 0.75, y: 0.42 };

export function buildSpot() {
  const g = new THREE.Group();
  const gongs = [];
  const frames = [];
  for (const d of GONG_DEFS) {
    const a = d.a * Math.PI / 180, R = 7.6, y = d.gold ? 1.35 : 1.15; // contre le mur de la salle, à hauteur de main
    const holder = new THREE.Group(); holder.position.set(Math.sin(a) * R, y, -Math.cos(a) * R); holder.lookAt(0, y, 0);
    const dg = bake([
      [new THREE.CylinderGeometry(d.r, d.r, 0.03, 20), d.gold ? GOLDC : 0xb07a3a, M4(0, 0, 0, Math.PI / 2)],
      [new THREE.TorusGeometry(d.r * 0.97, 0.016, 5, 20), d.gold ? 0xfff0a0 : GOLDC, null],
      [new THREE.TorusGeometry(d.r * 0.6, 0.008, 4, 16), d.gold ? 0xb88a20 : 0x8a5a2a, M4(0, 0, 0.016)],
      [new THREE.SphereGeometry(d.r * 0.3, 8, 6), d.gold ? 0xfff0a0 : GOLDC, M4(0, 0, 0.02, 0, 0, 0, 1, 1, 0.4)],
    ]);
    const disc = new THREE.Mesh(dg, VMETAL); holder.add(disc);
    const fr = [];
    for (const s of [-1, 1]) fr.push([new THREE.CylinderGeometry(0.028, 0.034, y + d.r + 0.15, 6), WOOD_D, M4(s * (d.r + 0.08), -(y - (d.r + 0.15)) / 2, 0)]);
    fr.push([new THREE.BoxGeometry(d.r * 2 + 0.26, 0.05, 0.05), WOOD_D, M4(0, d.r + 0.12, 0)]);
    for (const s of [-1, 1]) fr.push([new THREE.CylinderGeometry(0.006, 0.006, 0.1, 4), 0xd8c8a0, M4(s * d.r * 0.5, d.r + 0.05, 0)]);
    holder.add(new THREE.Mesh(bake(fr), VCOL));
    const lb = new Board(0.62, 0.15, 512, 124); lb.set([{ t: d.label, size: d.label.length > 13 ? 46 : 62, color: d.gold ? '#ffe680' : '#f4e6c4' }]); lb.mesh.scale.setScalar(Math.max(1, d.r / 0.2)); lb.mesh.position.set(0, -d.r - 0.1 - 0.075 * Math.max(1, d.r / 0.2), 0.03); holder.add(lb.mesh);
    g.add(holder);
    gongs.push({ key: d.key, holder, disc, r: d.r, cool: 0, wob: 0, label: lb, name: d.label, gold: !!d.gold });
  }
  // auges à ramer
  const wood = lam(0xffffff, { map: woodTex(0x8a5426, 0x3a2010, [1, 1]) });
  for (const s of [-1, 1]) {
    const cx = s * (TROUGH.x0 + TROUGH.x1) / 2, w = TROUGH.x1 - TROUGH.x0, l = TROUGH.z1 - TROUGH.z0;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, TROUGH.y, l + 0.12), wood); box.position.set(cx, TROUGH.y / 2, 0); g.add(box);
    const wat = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: 0x2aa0c8 })); wat.rotation.x = -Math.PI / 2; wat.position.set(cx, TROUGH.y + 0.004, 0); g.add(wat);
  }
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.12, 12), STONE); ped.position.set(0, 0.06, -1.75); g.add(ped);
  const board = new Board(2.7, 1.35); board.mesh.position.set(0, 3.4, -3.4); board.mesh.rotation.x = 0.36; g.add(board.mesh);
  return { group: g, gongs, board };
}
