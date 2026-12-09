// 魔法の詠唱陣・業火の渦・ボス大魔法。メッシュは使い回し、低い画質でも大きさは落とさず数だけ減らす。
import * as THREE from './vendor/three.module.min.js';

export const ELEM_CSS = ['#e07018', '#ff3ec8', '#2ee06a', '#ff4a08', '#2eb6ff', '#c45bff', '#1aa8d4', '#9a40ff', '#22c46a', '#ffb020'];
const HEX = [0xc45a12, 0xff3ec8, 0x2ee06a, 0xff4a08, 0x2eb6ff, 0xb44bff, 0x1aa8d4, 0x7a22d0, 0x22c46a, 0xffb020];
const hexOf = (k) => HEX[((k | 0) % 10 + 10) % 10];
const FLOOR = 0.42;

const GLYPH_VERT = 'precision mediump float; varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
const GLYPH_FRAG = `
precision mediump float;
varying vec2 vUv; uniform vec3 uCol; uniform float uTime; uniform float uOp;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float ring = smoothstep(0.99, 0.78, r) * smoothstep(0.42, 0.62, r);
  float ticks = smoothstep(0.22, 0.02, abs(fract((ang + uTime * 0.7) / 6.28318 * 10.0) - 0.5) - 0.32);
  ticks *= smoothstep(0.99, 0.7, r) * smoothstep(0.48, 0.66, r);
  float inner = smoothstep(0.34, 0.18, r) * 0.55;
  float a = max(ring, max(ticks, inner)) * uOp;
  if (a < 0.06) discard;
  vec3 col = mix(uCol * 0.22, uCol, max(ring, ticks));
  col += uCol * inner * 0.65;
  gl_FragColor = vec4(col, a);
}`;
const RIBBON_VERT = `
precision mediump float;
varying vec2 vUv;
uniform float uTime; uniform float uTwist; uniform float uHeight;
void main(){
  vUv = uv;
  float h = uv.y;
  float w = uv.x - 0.5;
  float ang = h * 6.4 + uTime * 2.6 + uTwist;
  float rad = mix(0.55, 1.85, smoothstep(0.0, 0.85, h));
  float flick = 0.12 * sin(h * 22.0 + uTime * 13.0 + uTwist);
  vec3 p;
  p.y = h * uHeight;
  p.x = cos(ang) * (rad + flick) - sin(ang) * w * 1.15;
  p.z = sin(ang) * (rad + flick) + cos(ang) * w * 1.15;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const RIBBON_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform float uTime; uniform float uOp; uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uHot;
void main(){
  float n = sin(vUv.y * 46.0 - uTime * 16.0) * sin(vUv.x * 17.0 + uTime * 9.0);
  float tongue = smoothstep(0.05, 0.7, 0.55 + 0.45 * n);
  float edge = smoothstep(0.5, 0.08, abs(vUv.x - 0.5));
  vec3 col = mix(uDeep, uMid, smoothstep(0.0, 0.55, vUv.y));
  col = mix(col, uHot, smoothstep(0.4, 0.95, vUv.y) * tongue);
  float a = edge * (0.45 + 0.55 * tongue) * uOp * smoothstep(0.0, 0.06, vUv.y);
  a *= smoothstep(1.0, 0.82, vUv.y);
  if (a < 0.05) discard;
  gl_FragColor = vec4(col, a);
}`;
const SCORCH_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uOp;
void main(){
  float r = length(vUv * 2.0 - 1.0);
  float a = smoothstep(1.0, 0.55, r) * 0.75 + smoothstep(0.35, 0.0, r) * 0.55;
  vec3 col = mix(vec3(0.18, 0.02, 0.02), vec3(0.72, 0.12, 0.02), smoothstep(0.2, 0.85, r));
  a *= uOp;
  if (a < 0.05) discard;
  gl_FragColor = vec4(col, a);
}`;
const BEAM_FRAG = `
precision mediump float;
varying vec2 vUv; uniform vec3 uA; uniform vec3 uB; uniform float uTime; uniform float uOp;
void main(){
  float d = abs(vUv.y - 0.5) * 2.0;
  float core = smoothstep(1.0, 0.0, d);
  float wave = 0.75 + 0.25 * sin(vUv.x * 22.0 + uTime * 14.0);
  vec3 col = mix(uB * 0.35, uA, pow(core, 1.4));
  float a = smoothstep(1.0, 0.15, d) * uOp * wave;
  if (a < 0.05) discard;
  gl_FragColor = vec4(col, a);
}`;

function basic(hex, opacity) {
  return new THREE.MeshBasicMaterial({
    color: hex, transparent: true, opacity: opacity == null ? 0.95 : opacity,
    depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
  });
}
function glyphMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(0xff4a08) }, uTime: { value: 0 }, uOp: { value: 1 } },
    vertexShader: GLYPH_VERT, fragmentShader: GLYPH_FRAG,
  });
}
function ribbonMat(deep, mid, hot, twist) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }, uTwist: { value: twist }, uHeight: { value: 7.6 }, uOp: { value: 1 },
      uDeep: { value: new THREE.Color(deep) }, uMid: { value: new THREE.Color(mid) }, uHot: { value: new THREE.Color(hot) },
    },
    vertexShader: RIBBON_VERT, fragmentShader: RIBBON_FRAG,
  });
}

const ULT_NAME = { 1: '猫王・流星雨', 2: '猫王・天輪', 4: '犬王・竜の息', 5: '犬王・潮渦', 6: '犬王・雷獄' };
const ULT_CSS = { 1: '#ff4a08', 2: '#ffb020', 4: '#ff6a18', 5: '#1aa8d4', 6: '#c45bff' };
const ULT_TINT = { 1: 0xff3a08, 2: 0xffb018, 4: 0xff5a12, 5: 0x1496d0, 6: 0xb44bff };
const RIBBON_COLS = [
  [0x4a0408, 0xc41408, 0xff4a08],
  [0x6a1004, 0xff3a04, 0xff8a10],
  [0x8a1804, 0xff6a08, 0xffc020],
  [0x5a0806, 0xff2010, 0xffe060],
];

export function createSpellFx(scene, camera) {
  let q = 3;
  let shake = 0;
  let hold = false;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const glyphs = [];
  const gGeo = new THREE.PlaneGeometry(2.2, 2.2);
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(gGeo, glyphMat());
    m.visible = false; m.frustumCulled = false; m.renderOrder = 12;
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    glyphs.push({ m, life: 0, max: 0.6, base: 1 });
  }

  const ribbonGeo = new THREE.PlaneGeometry(1, 1, 2, 32);
  const hells = [];
  for (let i = 0; i < 2; i++) {
    const ribbons = RIBBON_COLS.map((c, k) => {
      const m = new THREE.Mesh(ribbonGeo, ribbonMat(c[0], c[1], c[2], k * 1.57 + i));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 13;
      scene.add(m);
      return m;
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.1, 8, 28), basic(0x6a0810));
    ring.rotation.x = Math.PI / 2; ring.visible = false; ring.frustumCulled = false; ring.renderOrder = 12; scene.add(ring);
    const scorch = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      uniforms: { uOp: { value: 1 } }, vertexShader: GLYPH_VERT, fragmentShader: SCORCH_FRAG,
    }));
    scorch.rotation.x = -Math.PI / 2; scorch.visible = false; scorch.frustumCulled = false; scorch.renderOrder = 11; scene.add(scorch);
    hells.push({ life: 0, max: 1.5, age: 0, hit: 0, x: 0, z: 0, seed: i * 2.2, ribbons, ring, scorch });
  }

  const emberGeo = new THREE.ConeGeometry(0.14, 0.46, 5);
  const embers = new THREE.InstancedMesh(emberGeo, basic(0xff5a10), 20);
  embers.count = 0; embers.frustumCulled = false; embers.renderOrder = 14; scene.add(embers);
  const emberCol = new THREE.InstancedBufferAttribute(new Float32Array(20 * 3), 3);
  embers.instanceColor = emberCol;

  const shapeGeo = {
    flame: new THREE.ConeGeometry(0.16, 0.5, 5),
    shard: new THREE.BoxGeometry(0.08, 0.36, 0.1),
    drop: new THREE.SphereGeometry(0.12, 6, 5),
    spark: new THREE.BoxGeometry(0.05, 0.32, 0.05),
  };
  const shapeOf = (kind) => kind === 3 ? 'flame' : kind === 4 || kind === 0 ? 'shard' : kind === 6 || kind === 2 ? 'drop' : 'spark';
  const bits = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(shapeGeo.spark, basic(0xff4a08));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 14; scene.add(m);
    bits.push({ m, life: 0, max: 0.4, vx: 0, vy: 1, vz: 0, spin: 0 });
  }
  const rings = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.82, 28), basic(0xff4a08));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 12;
    m.rotation.x = -Math.PI / 2; scene.add(m);
    rings.push({ m, life: 0, max: 0.45, grow: 3 });
  }

  const tint = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 9), basic(0xff3a08, 0.2));
  tint.visible = false; tint.frustumCulled = false; tint.renderOrder = 9;
  tint.rotation.x = -Math.PI / 2; scene.add(tint);

  const meteors = new THREE.InstancedMesh(new THREE.ConeGeometry(0.48, 2.1, 6), basic(0xff4a08), 16);
  meteors.count = 0; meteors.frustumCulled = false; meteors.renderOrder = 14; scene.add(meteors);
  const trails = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 1.5, 5), basic(0xc41010, 0.75), 16);
  trails.count = 0; trails.frustumCulled = false; trails.renderOrder = 13; scene.add(trails);

  function beamMat(a, b) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uTime: { value: 0 }, uOp: { value: 1 } },
      vertexShader: GLYPH_VERT, fragmentShader: BEAM_FRAG,
    });
  }
  const beams = [];
  for (let i = 0; i < 4; i++) {
    const wide = i % 2 === 0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, wide ? 2.4 : 0.85), beamMat(wide ? 0xffe070 : 0xfff0a0, wide ? 0x8a1408 : 0xff4a10));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 14; scene.add(m);
    beams.push(m);
  }
  const whirls = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.15 + i * 0.55, 0.11, 8, 28), basic(i % 2 ? 0x1aa8d4 : 0x0a4a78));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 13; scene.add(m);
    whirls.push(m);
  }
  const bolts = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(i % 2 ? 0.28 : 0.7, 9.2), basic(i % 2 ? 0x7af0ff : 0xb44bff, 0.92));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 14; scene.add(m);
    bolts.push(m);
  }
  const ults = [0, 1].map(() => ({ life: 0, max: 1.3, phase: 0, age: 0, hit: 0, kind: 0, x: 0, y: 5, z: 0, tx: 2, tz: -5 }));

  const flash = document.createElement('div');
  flash.id = 'spell-flash';
  flash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;opacity:0;';
  document.body.appendChild(flash);
  const banner = document.createElement('div');
  banner.id = 'spell-banner';
  banner.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:44;pointer-events:none;font-weight:900;font-size:32px;letter-spacing:.06em;text-shadow:0 3px 0 #1a0a04,0 0 10px #1a0a04;opacity:0;white-space:nowrap;';
  document.body.appendChild(banner);
  let flashLife = 0, flashMax = 0.2, bannerLife = 0;

  function alloc(pool) {
    let best = pool[0], bl = 1e9;
    for (const s of pool) { if (s.life <= 0) return s; if (s.life < bl) { bl = s.life; best = s; } }
    return best;
  }
  function glyphAt(x, y, z, elem, scale, life) {
    const g = alloc(glyphs);
    g.life = life || 0.7; g.max = g.life; g.base = scale || 1;
    g.m.visible = true;
    g.m.position.set(x, y, z);
    g.m.scale.setScalar(g.base);
    g.m.material.uniforms.uCol.value.setHex(hexOf(elem));
    g.m.material.uniforms.uOp.value = 1;
  }
  function pulse(css, life) {
    flash.style.background = css;
    flashLife = life; flashMax = life; flash.style.opacity = '1';
  }
  function showBanner(text, css) {
    banner.textContent = text || '';
    banner.style.color = css || '#ff4a08';
    bannerLife = 1.6;
    banner.style.opacity = '1';
  }
  function impact(x, y, z, kind, boss) {
    const r = alloc(rings);
    r.life = boss ? 0.7 : 0.45; r.max = r.life; r.grow = boss ? 6.5 : 2.2;
    r.m.visible = true; r.m.position.set(x, Math.max(FLOOR, y), z); r.m.scale.setScalar(boss ? 1.4 : 0.55);
    r.m.material.color.setHex(hexOf(kind)); r.m.material.opacity = 0.95;
    const n = boss ? [4, 6, 8, 10][q] : [2, 3, 4, 5][q];
    const alt = kind === 3 ? 0xffc020 : kind === 5 ? 0x7af0ff : kind === 4 ? 0xd8f4ff : hexOf(kind);
    for (let i = 0; i < n; i++) {
      const b = alloc(bits);
      const key = shapeOf(kind);
      if (b.m.geometry !== shapeGeo[key]) b.m.geometry = shapeGeo[key];
      b.life = 0.5; b.max = 0.5; b.spin = (i % 2 ? 1 : -1) * 4;
      b.m.visible = true; b.m.position.set(x, y, z);
      b.m.scale.setScalar(boss ? 2.4 : 1.15);
      b.m.material.color.setHex(i % 2 ? alt : hexOf(kind)); b.m.material.opacity = 1;
      const a = i / Math.max(1, n) * 6.2832;
      b.vx = Math.cos(a) * (boss ? 2.4 : 1.2);
      b.vy = 1.4 + (i % 3) * 0.7;
      b.vz = Math.sin(a) * (boss ? 2.4 : 1.2);
    }
  }
  function hellAt(x, y, z) {
    const h = alloc(hells);
    h.life = 1.55; h.max = 1.55; h.age = 0; h.hit = 0;
    h.x = x; h.z = z;
    for (const m of h.ribbons) { m.visible = true; m.position.set(x, FLOOR, z); }
    h.ring.visible = true; h.ring.position.set(x, FLOOR + 0.08, z);
    h.scorch.visible = true; h.scorch.position.set(x, FLOOR - 0.02, z);
    glyphAt(x, FLOOR + 0.05, z, 3, 1.7, 1.5);
  }
  const ultElem = (kind) => kind === 5 ? 6 : kind === 6 ? 5 : kind === 2 ? 9 : 3;
  function placeTint(kind, x, z) {
    tint.visible = true;
    tint.material.color.setHex(ULT_TINT[kind] || 0xff4a08);
    tint.material.opacity = 0.22;
    tint.position.set(x, FLOOR + 0.08, z);
  }
  function ultCharge(kind, x, y, z) {
    const u = alloc(ults);
    u.life = 1.15; u.max = 1.15; u.phase = 0; u.age = 0; u.hit = 0;
    u.kind = kind; u.x = x; u.y = y; u.z = z; u.tx = x; u.tz = z;
    showBanner(ULT_NAME[kind] || '', ULT_CSS[kind] || '#ff4a08');
    placeTint(kind, x, z);
    glyphAt(x, FLOOR + 0.06, z, ultElem(kind), 3.8, 1.15);
  }
  function ultRelease(kind, x, y, z, tx, tz) {
    let u = null;
    for (const s of ults) if (s.life > 0 && s.kind === kind && s.phase === 0) u = s;
    if (!u) u = alloc(ults);
    u.life = 1.45; u.max = 1.45; u.phase = 1; u.age = 0; u.hit = 0;
    u.kind = kind; u.x = x; u.y = y; u.z = z; u.tx = tx; u.tz = tz;
    showBanner(ULT_NAME[kind] || '', ULT_CSS[kind] || '#ff4a08');
    placeTint(kind, tx, tz);
    glyphAt(tx, FLOOR + 0.06, tz, ultElem(kind), 3.9, 1.45);
  }
  function ultFlash(kind) {
    if (kind === 5) pulse('radial-gradient(circle at 50% 58%, rgba(16,130,190,0.32), rgba(0,30,50,0) 58%)', 0.18);
    else if (kind === 6) pulse('radial-gradient(circle at 50% 42%, rgba(140,40,220,0.34), rgba(20,0,40,0) 58%)', 0.18);
    else pulse('radial-gradient(circle at 50% 40%, rgba(255,70,12,0.3), rgba(80,10,0,0) 58%)', 0.16);
  }

  const api = {
    shake: 0,
    hold(v) { hold = !!v; },
    setQuality(v) { q = Math.max(0, Math.min(3, v | 0)); },
    glyph: glyphAt,
    impact,
    banner: showBanner,
    reset() {
      shake = 0; flashLife = 0; bannerLife = 0; hold = false;
      flash.style.opacity = '0'; banner.style.opacity = '0';
      for (const g of glyphs) { g.life = 0; g.m.visible = false; }
      for (const h of hells) {
        h.life = 0;
        for (const m of h.ribbons) m.visible = false;
        h.ring.visible = false; h.scorch.visible = false;
      }
      for (const b of bits) { b.life = 0; b.m.visible = false; }
      for (const r of rings) { r.life = 0; r.m.visible = false; }
      for (const u of ults) u.life = 0;
      for (const m of beams) m.visible = false;
      for (const m of whirls) m.visible = false;
      for (const m of bolts) m.visible = false;
      tint.visible = false; embers.count = 0; meteors.count = 0; trails.count = 0;
    },
    push(type, x, y, z, x2, y2, z2) {
      if (type === 25) glyphAt(x, Math.max(FLOOR + 0.2, y), z, x2, Math.max(1.15, y2 || 1), 0.8);
      else if (type === 27) hellAt(x2 || x, y2 || y, z2 || z);
      else if (type === 28) ultCharge(x2 | 0, x, y, z);
      else if (type === 29) ultRelease(x2 | 0, x, y, z, y2, z2);
    },
    preview(kind) {
      if (kind === 'hell') {
        glyphAt(-0.7, 6.8, -2.2, 3, 1.6, 1.6);
        hellAt(0.15, 5.5, -4.4);
      } else if (kind === 'cast') {
        glyphAt(-1.3, 6.6, -2.4, 5, 1.45, 1.3);
        impact(1.1, 5.8, -3.0, 5, 0);
      } else if (kind === 'cat-meteor') ultRelease(1, -2.2, 6.5, -7.5, 2.15, -4.6);
      else if (kind === 'cat-beam') ultRelease(2, -2.2, 6.5, -7.2, 2.05, -4.2);
      else if (kind === 'dog-breath') ultRelease(4, 2.2, 6.5, -7.2, -2.05, -4.2);
      else if (kind === 'dog-whirl') ultRelease(5, 2.2, 6.2, -7.4, -2.1, -4.5);
      else if (kind === 'dog-thunder') ultRelease(6, 2.2, 6.8, -7.6, -1.9, -4.3);
    },
    update(dt) {
      const time = performance.now() * 0.001;
      if (!hold) shake *= Math.exp(-dt * 4);
      api.shake = shake;
      if (!hold && flashLife > 0) { flashLife -= dt; flash.style.opacity = String(Math.max(0, flashLife / flashMax) * 0.7); }
      if (!hold && bannerLife > 0) { bannerLife -= dt; banner.style.opacity = String(Math.max(0, Math.min(1, bannerLife / 0.35))); }
      for (const g of glyphs) {
        if (g.life <= 0) continue;
        if (!hold) g.life -= dt;
        const u = 1 - Math.max(0, g.life / g.max);
        g.m.scale.setScalar(g.base * (0.9 + Math.min(0.18, u * 0.18)));
        g.m.rotation.z += dt * 0.7;
        g.m.material.uniforms.uTime.value = time;
        g.m.material.uniforms.uOp.value = Math.max(0, Math.min(1, g.life / 0.25));
        if (g.life <= 0) g.m.visible = false;
      }
      const ribbonN = [2, 3, 4, 4][q];
      const emberN = [8, 12, 16, 20][q];
      let eCount = 0;
      for (const h of hells) {
        if (h.life <= 0) continue;
        if (!hold) { h.life -= dt; h.age += dt; }
        const age = h.age;
        const charge = age < 0.28;
        const rise = charge ? age / 0.28 : 1;
        const fade = age > 1.2 ? Math.max(0, (h.max - age) / 0.35) : 1;
        h.ribbons.forEach((m, i) => {
          m.visible = i < ribbonN && fade > 0.05;
          m.position.set(h.x, FLOOR, h.z);
          m.material.uniforms.uTime.value = time;
          m.material.uniforms.uHeight.value = 7.8 * (0.35 + rise * 0.65);
          m.material.uniforms.uOp.value = fade * (charge ? 0.45 + rise * 0.4 : 1);
        });
        h.ring.position.set(h.x, FLOOR + 0.06, h.z);
        h.ring.scale.setScalar(0.7 + rise * 0.85);
        h.ring.material.opacity = fade;
        h.scorch.material.uniforms.uOp.value = Math.min(1, 0.25 + rise * 0.75) * Math.max(fade, h.life > 0 ? 0.7 : 0);
        if (age > 0.72 && !h.hit) {
          h.hit = 1;
          shake = Math.max(shake, 0.05);
          pulse('radial-gradient(circle at 50% 46%, rgba(255,80,10,0.32), rgba(90,10,0,0) 55%)', 0.16);
          impact(h.x, 2.2, h.z, 3, 1);
        }
        for (let i = 0; i < emberN && eCount < 20; i++, eCount++) {
          const a = time * (charge ? -1.4 : 2.2) + i * 0.7 + h.seed;
          const rad = charge ? 1.6 - rise * 1.1 : 0.35 + (i % 5) * 0.28;
          const ey = FLOOR + 0.4 + ((time * 1.7 + i * 0.31) % (charge ? 1.4 : 6.4));
          dummy.position.set(h.x + Math.cos(a) * rad, ey, h.z + Math.sin(a) * rad);
          dummy.scale.setScalar(0.55 + (i % 3) * 0.22);
          dummy.rotation.set(0.4, a, 0);
          dummy.updateMatrix();
          embers.setMatrixAt(eCount, dummy.matrix);
          col.setHex(i % 3 === 0 ? 0xffc010 : i % 3 === 1 ? 0xff3a08 : 0xc41010);
          embers.setColorAt(eCount, col);
        }
        if (h.life <= 0) {
          for (const m of h.ribbons) m.visible = false;
          h.ring.visible = false; h.scorch.visible = false;
        }
      }
      embers.count = eCount;
      embers.instanceMatrix.needsUpdate = eCount > 0;
      if (embers.instanceColor && eCount) embers.instanceColor.needsUpdate = true;

      for (const b of bits) {
        if (b.life <= 0) continue;
        if (!hold) b.life -= dt;
        b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
        b.vy -= dt * 0.8;
        b.m.rotation.z += dt * b.spin;
        b.m.material.opacity = Math.max(0, b.life / b.max);
        if (b.life <= 0) b.m.visible = false;
      }
      for (const r of rings) {
        if (r.life <= 0) continue;
        if (!hold) r.life -= dt;
        const u = 1 - Math.max(0, r.life / r.max);
        r.m.scale.setScalar(0.6 + u * r.grow);
        r.m.material.opacity = Math.max(0, r.life / r.max);
        if (r.life <= 0) r.m.visible = false;
      }

      let mCount = 0;
      const mN = [6, 8, 12, 14][q];
      let anyUlt = false;
      for (const m of beams) m.visible = false;
      for (const m of whirls) m.visible = false;
      for (const m of bolts) m.visible = false;
      for (const u of ults) {
        if (u.life <= 0) continue;
        anyUlt = true;
        if (!hold) { u.life -= dt; u.age = (u.age || 0) + dt; }
        const age = u.age || 0;
        tint.position.set(u.phase === 1 ? u.tx : u.x, FLOOR + 0.08, u.phase === 1 ? u.tz : u.z);
        if (u.phase !== 1) continue;
        const t = Math.min(1, age / 0.55);
        const payload = age < 1.05 ? 1 : Math.max(0, 1 - (age - 1.05) / 0.4);
        if (age >= 0.55 && !u.hit) {
          u.hit = 1;
          shake = Math.max(shake, 0.07);
          ultFlash(u.kind);
          impact(u.tx, FLOOR + 0.3, u.tz, ultElem(u.kind), 1);
          impact(u.tx, 4.2, u.tz, ultElem(u.kind), 1);
        }
        const floorRing = whirls[0];
        floorRing.visible = true;
        floorRing.material.color.setHex(ULT_TINT[u.kind] || 0xff4a08);
        floorRing.position.set(u.tx, FLOOR + 0.12, u.tz);
        floorRing.rotation.set(Math.PI / 2, 0, time * 0.6);
        floorRing.scale.setScalar(2.8);
        floorRing.material.opacity = 0.95;
        if (u.kind === 1) {
          for (let i = 0; i < mN && mCount < 16; i++, mCount++) {
            const a = i * 0.85;
            const fall = (i / mN * 0.82 + t * 0.55) % 1;
            const px = u.tx + Math.cos(a) * (0.7 + (i % 4) * 0.85);
            const pz = u.tz + Math.sin(a) * (0.55 + (i % 3) * 0.7);
            const py = 9.4 - fall * 8.4;
            dummy.position.set(px, py, pz);
            dummy.scale.setScalar(1.35);
            dummy.rotation.set(Math.PI, a, 0);
            dummy.updateMatrix();
            meteors.setMatrixAt(mCount, dummy.matrix);
            dummy.position.set(px, py + 1.15, pz);
            dummy.scale.setScalar(0.85);
            dummy.updateMatrix();
            trails.setMatrixAt(mCount, dummy.matrix);
          }
        } else if (u.kind === 2 || u.kind === 4) {
          const ang = -0.35 + t * 0.7;
          const len = 6.4;
          const dir = u.kind === 4 ? -1 : 1;
          for (let k = 0; k < 2; k++) {
            const bm = beams[(u.kind === 4 ? 2 : 0) + k];
            bm.visible = true;
            bm.position.set(u.tx + Math.cos(ang) * dir * len * 0.15, 6.4, u.tz);
            bm.scale.set(len, 1.8, 1);
            bm.rotation.set(0.15, ang + (k ? 0.08 : 0), u.kind === 4 ? 0.15 : 0);
            bm.material.uniforms.uTime.value = time;
            bm.material.uniforms.uOp.value = payload;
            if (u.kind === 4) {
              bm.material.uniforms.uA.value.setHex(k ? 0xfff0a0 : 0xffc040);
              bm.material.uniforms.uB.value.setHex(k ? 0xff4a10 : 0x0a4060);
            } else {
              bm.material.uniforms.uA.value.setHex(k ? 0xfff2b0 : 0xffd060);
              bm.material.uniforms.uB.value.setHex(0x8a1208);
            }
          }
        } else if (u.kind === 5) {
          whirls.forEach((m, i) => {
            m.visible = true;
            m.position.set(u.tx, FLOOR + 0.2 + i * 1.15, u.tz);
            m.rotation.set(Math.PI / 2 + i * 0.18, time * (i % 2 ? 1.4 : -1.8), 0);
            m.scale.setScalar(0.85 + t * 0.55);
            m.material.opacity = payload * 0.95;
          });
        } else if (u.kind === 6) {
          const n = [4, 5, 6, 8][q];
          for (let i = 0; i < n; i++) {
            const m = bolts[i];
            m.visible = true;
            const flick = 0.55 + 0.45 * Math.abs(Math.sin(time * 28 + i * 1.7));
            m.position.set(u.tx + (i - n * 0.5) * 0.85, 5.0, u.tz + (i % 2 ? 0.7 : -0.5));
            m.material.opacity = payload * flick;
            m.scale.set(1, 1, 1);
          }
        }
      }
      meteors.count = trails.count = mCount;
      meteors.instanceMatrix.needsUpdate = mCount > 0;
      trails.instanceMatrix.needsUpdate = mCount > 0;
      if (!anyUlt) tint.visible = false;
      else tint.visible = true;
    },
  };
  return api;
}
