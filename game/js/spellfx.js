// 魔法の詠唱陣・着弾・業火・ボス大魔法。メッシュは使い回し、画質が低いときは粒を減らす。
import * as THREE from './vendor/three.module.min.js';

export const ELEM_CSS = ['#e07018', '#ff3ec8', '#2ee06a', '#ff4a08', '#2eb6ff', '#c45bff', '#1aa8d4', '#9a40ff', '#22c46a', '#ffb020'];
const HEX = [0xc45a12, 0xff3ec8, 0x2ee06a, 0xff4a08, 0x2eb6ff, 0xb44bff, 0x1aa8d4, 0x7a22d0, 0x22c46a, 0xffb020];
const hexOf = (k) => HEX[(k | 0) % 10] || 0xff4a08;

const GLYPH_VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
const GLYPH_FRAG = `
precision mediump float;
varying vec2 vUv; uniform vec3 uCol; uniform float uTime; uniform float uOp;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float ring = smoothstep(0.96, 0.78, r) * smoothstep(0.46, 0.62, r);
  float ticks = smoothstep(0.18, 0.02, abs(fract((ang + uTime * 0.6) / 6.28318 * 8.0) - 0.5) - 0.28);
  ticks *= smoothstep(0.98, 0.72, r) * smoothstep(0.5, 0.66, r);
  float core = smoothstep(0.22, 0.05, r);
  float a = max(ring, max(ticks * 0.95, core * 0.55)) * uOp;
  if (a < 0.05) discard;
  vec3 col = mix(uCol * 0.28, uCol, max(ring, ticks));
  col += uCol * core * 0.4;
  col *= 0.9 + 0.1 * sin(uTime * 7.0 + ang * 3.0);
  gl_FragColor = vec4(col, a);
}`;
const FIRE_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uTime; uniform float uOp; uniform float uLayer;
void main(){
  float y = vUv.y;
  float flick = 0.72 + 0.28 * sin(uTime * 23.0 + vUv.x * 20.0 + y * 11.0);
  float wob = sin(y * 9.0 - uTime * 7.0 + vUv.x * 14.0);
  vec3 deep = vec3(0.45, 0.02, 0.03);
  vec3 mid = vec3(0.95, 0.22, 0.02);
  vec3 hot = vec3(1.0, 0.72, 0.08);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.5, y));
  col = mix(col, hot, smoothstep(0.45, 0.95, y) * flick);
  if (uLayer > 0.5) col = mix(col, vec3(1.0, 0.35, 0.02), 0.35);
  float a = (0.5 + 0.5 * flick) * smoothstep(0.0, 0.12, y) * uOp;
  a *= 0.55 + 0.45 * step(0.42, fract(vUv.x * 7.0 + uTime * 0.7 + wob));
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const SCORCH_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uOp;
void main(){
  float r = length(vUv * 2.0 - 1.0);
  float a = smoothstep(0.98, 0.62, r) * 0.8 + smoothstep(0.28, 0.0, r) * 0.45;
  vec3 col = mix(vec3(0.22, 0.04, 0.02), vec3(0.9, 0.24, 0.02), smoothstep(0.15, 0.8, r));
  a *= uOp;
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const BEAM_FRAG = `
precision mediump float;
varying vec2 vUv; uniform vec3 uA; uniform vec3 uB; uniform float uTime; uniform float uOp;
void main(){
  float core = smoothstep(0.5, 0.0, abs(vUv.y - 0.5));
  float wave = 0.7 + 0.3 * sin(vUv.x * 28.0 + uTime * 18.0);
  vec3 col = mix(uB, uA, core) * wave;
  float a = core * uOp * (0.6 + 0.4 * wave);
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;

function matBasic(hex) {
  return new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide });
}
function glyphMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(0xff4a08) }, uTime: { value: 0 }, uOp: { value: 1 } },
    vertexShader: GLYPH_VERT, fragmentShader: GLYPH_FRAG,
  });
}

const ULT_NAME = { 1: '猫王・流星雨', 2: '猫王・天輪', 4: '犬王・竜の息', 5: '犬王・潮渦', 6: '犬王・雷獄' };
const ULT_CSS = { 1: '#ff4a08', 2: '#ffb020', 4: '#ff6a18', 5: '#1aa8d4', 6: '#c45bff' };
const ULT_TINT = { 1: 0x6a1408, 2: 0x8a2030, 4: 0x0c3048, 5: 0x063848, 6: 0x220848 };

export function createSpellFx(scene) {
  let q = 2;
  let shake = 0;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const glyphs = [];
  const gGeo = new THREE.PlaneGeometry(1.5, 1.5);
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(gGeo, glyphMat());
    m.visible = false; m.frustumCulled = false; m.renderOrder = 5;
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    glyphs.push({ m, life: 0, max: 0.5, base: 1 });
  }

  function fireMat(layer) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uOp: { value: 1 }, uLayer: { value: layer } },
      vertexShader: GLYPH_VERT, fragmentShader: FIRE_FRAG,
    });
  }
  const hells = [];
  for (let i = 0; i < 2; i++) {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.15, 3.6, 10, 1, true), fireMat(0));
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 3.2, 8, 1, true), fireMat(1));
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 14), matBasic(0xff3a08));
    const scorch = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uOp: { value: 1 } }, vertexShader: GLYPH_VERT, fragmentShader: SCORCH_FRAG,
    }));
    for (const m of [outer, inner, swirl, scorch]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); }
    scorch.rotation.x = -Math.PI / 2; scorch.renderOrder = 2;
    hells.push({ life: 0, max: 1.15, x: 0, y: 4, z: 0, seed: i * 2.1, outer, inner, swirl, scorch });
  }
  const emberGeo = new THREE.SphereGeometry(0.07, 5, 4);
  const emberMat = matBasic(0xff5a10);
  const embers = new THREE.InstancedMesh(emberGeo, emberMat, 16);
  embers.count = 0; embers.frustumCulled = false; embers.renderOrder = 7;
  const emberCol = new THREE.InstancedBufferAttribute(new Float32Array(16 * 3), 3);
  embers.instanceColor = emberCol;
  scene.add(embers);

  const bits = [];
  const bitGeo = new THREE.SphereGeometry(0.07, 5, 4);
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(bitGeo, matBasic(0xff4a08));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 7;
    scene.add(m);
    bits.push({ m, life: 0, max: 0.32, vx: 0, vy: 0, vz: 0 });
  }
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.25, 0.48, 20);
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(ringGeo, matBasic(0xff4a08));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 5;
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    rings.push({ m, life: 0, max: 0.4, grow: 1.4 });
  }

  const tint = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), matBasic(0x1a0840));
  tint.visible = false; tint.frustumCulled = false; tint.renderOrder = 1;
  tint.rotation.x = -Math.PI / 2; tint.position.set(0, 0.48, -6);
  scene.add(tint);

  const ults = [];
  const meteors = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.55, 5), matBasic(0xff4a08), 16);
  meteors.count = 0; meteors.frustumCulled = false; meteors.renderOrder = 6; scene.add(meteors);
  const beams = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.55), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uA: { value: new THREE.Color(0xffe08a) }, uB: { value: new THREE.Color(0xff2a08) }, uTime: { value: 0 }, uOp: { value: 1 } },
      vertexShader: GLYPH_VERT, fragmentShader: BEAM_FRAG,
    }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
    beams.push(m);
  }
  const whirls = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.7 + i * 0.35, 0.06, 6, 16), matBasic(i % 2 ? 0x1aa8d4 : 0x0a6a9a));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 5; m.rotation.x = -Math.PI / 2; scene.add(m);
    whirls.push(m);
  }
  const bolts = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 3.2), matBasic(i % 2 ? 0xc45bff : 0x3ec8ff));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
    bolts.push(m);
  }
  for (let i = 0; i < 2; i++) ults.push({ life: 0, max: 1.25, kind: 0, x: 0, y: 4, z: 0, tx: 0, tz: -4, team: 0 });

  const flash = document.createElement('div');
  flash.id = 'spell-flash';
  flash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;opacity:0;';
  document.body.appendChild(flash);
  const banner = document.createElement('div');
  banner.id = 'spell-banner';
  banner.style.cssText = 'position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:44;pointer-events:none;font-weight:900;font-size:28px;letter-spacing:.04em;text-shadow:0 2px 0 #1a0a04,0 0 8px #1a0a04;opacity:0;white-space:nowrap;';
  document.body.appendChild(banner);
  let flashLife = 0, flashMax = 0.2, bannerLife = 0;

  function alloc(pool) {
    let best = pool[0], bl = 1e9;
    for (const s of pool) { if (s.life <= 0) return s; if (s.life < bl) { bl = s.life; best = s; } }
    return best;
  }
  function glyphAt(x, y, z, elem, scale, life) {
    const g = alloc(glyphs);
    g.life = life || 0.62; g.max = g.life; g.base = scale || 1;
    g.m.visible = true;
    g.m.position.set(x, y, z);
    g.m.scale.setScalar(g.base * 0.82);
    g.m.material.uniforms.uCol.value.setHex(hexOf(elem));
    g.m.material.uniforms.uOp.value = 0.95;
  }
  function pulse(css, life) {
    flash.style.background = css;
    flashLife = life; flashMax = life; flash.style.opacity = '0.9';
  }
  function showBanner(text, css) {
    banner.textContent = text || '';
    banner.style.color = css || '#ff4a08';
    bannerLife = 1.35;
    banner.style.opacity = '1';
  }
  function impact(x, y, z, kind, boss) {
    const r = alloc(rings);
    r.life = 0.4; r.max = 0.4; r.grow = boss ? 2.2 : 1.35;
    r.m.visible = true; r.m.position.set(x, y, z); r.m.scale.setScalar(0.4);
    r.m.material.color.setHex(hexOf(kind)); r.m.material.opacity = 0.9;
    const n = [0, 2, 3, 4][q] || 0;
    const alt = kind === 3 ? 0xc41018 : kind === 5 ? 0x3ec8ff : hexOf(kind);
    for (let i = 0; i < n; i++) {
      const b = alloc(bits);
      b.life = 0.34; b.max = 0.34;
      b.m.visible = true; b.m.position.set(x, y, z); b.m.scale.setScalar(boss ? 1.1 : 0.75);
      b.m.material.color.setHex(i % 2 ? alt : hexOf(kind)); b.m.material.opacity = 0.95;
      const a = i / Math.max(1, n) * 6.28;
      b.vx = Math.cos(a) * (1.3 + (boss ? 0.6 : 0));
      b.vy = 1.1 + (i % 3) * 0.45;
      b.vz = Math.sin(a) * 1.1;
    }
  }
  function hellAt(x, y, z) {
    const h = alloc(hells);
    h.life = 1.45; h.max = 1.45; h.age = 0; h.hit = 0; h.lit = 0;
    h.x = x; h.y = y; h.z = z;
    h.outer.visible = h.inner.visible = h.swirl.visible = h.scorch.visible = true;
    h.scorch.position.set(x, 0.36, z);
    h.scorch.material.uniforms.uOp.value = 0.2;
    h.swirl.material.color.setHex(0x8a1408);
  }
  const ultElem = (kind) => kind === 5 ? 6 : kind === 6 ? 5 : kind === 2 ? 9 : 3;
  function armUlt(u, kind) {
    tint.visible = true;
    tint.material.color.setHex(ULT_TINT[kind] || 0x102030);
    showBanner(ULT_NAME[kind] || '', ULT_CSS[kind] || '#ff4a08');
  }
  function ultCharge(kind, x, y, z) {
    const u = alloc(ults);
    u.life = 1.05; u.max = 1.05; u.phase = 0; u.age = 0; u.hit = 0;
    u.kind = kind; u.x = x; u.y = y; u.z = z; u.tx = x; u.tz = z;
    armUlt(u, kind);
    tint.material.opacity = 0.22;
    glyphAt(x, 0.5, z, ultElem(kind), 3.5, 1.05);
  }
  function ultRelease(kind, x, y, z, tx, tz) {
    let u = null;
    for (const s of ults) if (s.life > 0 && s.kind === kind && s.phase === 0) u = s;
    if (!u) u = alloc(ults);
    u.life = 1.25; u.max = 1.25; u.phase = 1; u.age = 0; u.hit = 0;
    u.kind = kind; u.x = x; u.y = y; u.z = z; u.tx = tx; u.tz = tz;
    armUlt(u, kind);
    glyphAt(tx, 0.5, tz, ultElem(kind), 3.4, 1.15);
  }
  function ultFlash(kind) {
    if (kind === 5) pulse('radial-gradient(circle at 50% 60%, rgba(10,110,160,0.28), rgba(0,20,40,0) 55%)', 0.16);
    else if (kind === 6) pulse('radial-gradient(circle at 50% 40%, rgba(120,30,200,0.3), rgba(20,0,40,0) 55%)', 0.16);
    else if (kind === 4) pulse('radial-gradient(circle at 40% 45%, rgba(230,70,16,0.26), rgba(0,40,70,0) 55%)', 0.16);
    else pulse('radial-gradient(circle at 50% 38%, rgba(230,60,10,0.26), rgba(40,0,0,0) 55%)', 0.16);
  }

  let hold = false;
  const api = {
    shake: 0,
    hold(v) { hold = !!v; },
    setQuality(v) { q = Math.max(0, Math.min(3, v | 0)); },
    glyph: glyphAt,
    impact,
    banner: showBanner,
    reset() {
      shake = 0; flashLife = 0; bannerLife = 0;
      flash.style.opacity = '0'; banner.style.opacity = '0';
      for (const g of glyphs) { g.life = 0; g.m.visible = false; }
      for (const h of hells) { h.life = 0; h.outer.visible = h.inner.visible = h.swirl.visible = h.scorch.visible = false; }
      for (const b of bits) { b.life = 0; b.m.visible = false; }
      for (const r of rings) { r.life = 0; r.m.visible = false; }
      for (const u of ults) u.life = 0;
      for (const m of beams) m.visible = false;
      for (const m of whirls) m.visible = false;
      for (const m of bolts) m.visible = false;
      tint.visible = false; embers.count = 0; meteors.count = 0;
    },
    push(type, x, y, z, x2, y2, z2) {
      if (type === 25) glyphAt(x, Math.max(0.6, y), z, x2, y2 || 1, 0.7);
      else if (type === 27) hellAt(x2 || x, y2 || y, z2 || z);
      else if (type === 28) ultCharge(x2 | 0, x, y, z);
      else if (type === 29) ultRelease(x2 | 0, x, y, z, y2, z2);
    },
    preview(kind) {
      if (kind === 'hell') {
        glyphAt(-0.85, 7.1, -0.4, 3, 2.1, 1.6);
        hellAt(0.15, 7.0, -0.9);
      } else if (kind === 'cast') {
        glyphAt(-1.15, 6.9, -0.35, 5, 1.9, 1.4);
        impact(0.95, 6.4, -1.05, 5, 0);
      } else if (kind === 'cat-meteor') ultRelease(1, -1.6, 7.4, -1.6, 1.15, -1.3);
      else if (kind === 'cat-beam') ultRelease(2, -1.6, 7.2, -1.4, 1.2, -1.1);
      else if (kind === 'dog-breath') ultRelease(4, 1.6, 7.2, -1.4, -1.2, -1.1);
      else if (kind === 'dog-whirl') ultRelease(5, 1.5, 7.0, -1.5, -1.05, -1.2);
      else if (kind === 'dog-thunder') ultRelease(6, 1.5, 7.4, -1.6, -1.0, -1.15);
    },
    update(dt) {
      const time = performance.now() * 0.001;
      if (!hold) shake *= Math.exp(-dt * 4.2);
      api.shake = shake;
      if (!hold && flashLife > 0) { flashLife -= dt; flash.style.opacity = String(Math.max(0, flashLife / flashMax) * 0.55); }
      if (!hold && bannerLife > 0) { bannerLife -= dt; banner.style.opacity = String(Math.max(0, Math.min(1, bannerLife / 0.4))); }
      for (const g of glyphs) {
        if (g.life <= 0) continue;
        if (!hold) g.life -= dt;
        const u = 1 - Math.max(0, g.life / g.max);
        g.m.scale.setScalar(g.base * (0.78 + u * 0.38));
        g.m.rotation.z += dt * 1.6;
        g.m.material.uniforms.uTime.value = time;
        g.m.material.uniforms.uOp.value = Math.max(0, g.life / g.max);
        if (g.life <= 0) g.m.visible = false;
      }
      let eCount = 0;
      const per = [0, 3, 6, 8][q] || 0;
      for (const h of hells) {
        if (h.life <= 0) continue;
        if (!hold) { h.life -= dt; h.age += dt; }
        const age = h.age;
        const charge = age < 0.34;
        const boom = age >= 0.9;
        const rise = charge ? age / 0.34 : 1;
        const flick = 0.86 + 0.14 * Math.sin(time * (charge ? 10 : 26) + h.seed);
        const yy = Math.max(2.2, h.y);
        const pillar = age < 1.12;
        h.outer.visible = h.inner.visible = h.swirl.visible = pillar;
        h.scorch.visible = true;
        h.outer.position.set(h.x, yy, h.z);
        h.inner.position.set(h.x, yy + 0.12, h.z);
        h.outer.scale.set(flick * (0.28 + rise * 0.78), 0.22 + rise * 0.86, flick * (0.28 + rise * 0.78));
        h.inner.scale.set(0.55 * flick * (0.3 + rise * 0.7), 0.3 + rise * 0.75, 0.55 * flick * (0.3 + rise * 0.7));
        h.outer.material.uniforms.uTime.value = time;
        h.inner.material.uniforms.uTime.value = time + 0.4;
        const op = boom ? Math.max(0, (1.12 - age) / 0.22) : (0.35 + rise * 0.6);
        h.outer.material.uniforms.uOp.value = op * 0.85;
        h.inner.material.uniforms.uOp.value = Math.min(1, op * 1.15);
        h.swirl.position.set(h.x, yy - 0.8 + rise * 1.3 + Math.sin(time * 3) * 0.15, h.z);
        h.swirl.rotation.y = time * (charge ? 1.1 : 3.4);
        h.swirl.rotation.x = 1.2;
        h.swirl.material.color.setHex(charge ? 0x8a1408 : 0xff3a08);
        h.swirl.material.opacity = op;
        h.scorch.material.uniforms.uOp.value = boom ? Math.max(0.35, h.life / 0.5) : 0.15 + rise * 0.55;
        if (!charge && !h.lit) h.lit = 1;
        if (boom && !h.hit) {
          h.hit = 1;
          shake = Math.max(shake, 0.05);
          pulse('radial-gradient(circle at 50% 42%, rgba(255,70,8,0.28), rgba(120,16,0,0) 58%)', 0.16);
          impact(h.x, 0.48, h.z, 3, 1);
          impact(h.x, yy, h.z, 3, 0);
        }
        if (q >= 1 && pillar) {
          for (let i = 0; i < per && eCount < 16; i++, eCount++) {
            const a = time * (charge ? -1.6 : 2.4) + i * 0.8 + h.seed;
            const rad = charge ? 0.95 - rise * 0.7 : 0.22 + (i % 4) * 0.2;
            const ey = charge ? yy - 0.2 : yy - 1.3 + ((time * 1.5 + i * 0.17) % 2.6);
            dummy.position.set(h.x + Math.cos(a) * rad, ey, h.z + Math.sin(a) * rad);
            dummy.scale.setScalar(0.5 + (i % 3) * 0.22);
            dummy.rotation.set(0, a, 0);
            dummy.updateMatrix();
            embers.setMatrixAt(eCount, dummy.matrix);
            col.setHex(i % 3 === 0 ? 0xffb008 : i % 3 === 1 ? 0xff3a08 : 0xc41018);
            embers.setColorAt(eCount, col);
          }
        }
        if (h.life <= 0) h.outer.visible = h.inner.visible = h.swirl.visible = h.scorch.visible = false;
      }
      embers.count = eCount;
      embers.instanceMatrix.needsUpdate = eCount > 0;
      if (embers.instanceColor && eCount) embers.instanceColor.needsUpdate = true;

      for (const b of bits) {
        if (b.life <= 0) continue;
        if (!hold) b.life -= dt;
        b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
        b.vy -= dt * 1.4;
        b.m.material.opacity = Math.max(0, b.life / b.max);
        if (b.life <= 0) b.m.visible = false;
      }
      for (const r of rings) {
        if (r.life <= 0) continue;
        if (!hold) r.life -= dt;
        const u = 1 - Math.max(0, r.life / r.max);
        r.m.scale.setScalar(0.35 + u * r.grow);
        r.m.material.opacity = Math.max(0, r.life / r.max) * 0.9;
        if (r.life <= 0) r.m.visible = false;
      }

      let mCount = 0;
      const mN = [3, 5, 8, 12][q] || 5;
      let anyUlt = false;
      let bi = 0;
      for (const m of beams) m.visible = false;
      for (const m of whirls) m.visible = false;
      for (const m of bolts) m.visible = false;
      for (const u of ults) {
        if (u.life <= 0) continue;
        anyUlt = true;
        if (!hold) { u.life -= dt; u.age = (u.age || 0) + dt; }
        const age = u.age;
        const op = Math.max(0, u.life / u.max);
        tint.material.opacity = u.phase === 0 ? 0.2 + 0.08 * Math.sin(time * 4) : 0.14 + op * 0.16;
        if (u.phase !== 1) continue;
        const t = Math.min(1, age / 0.5);
        const payload = age < 0.85 ? 1 : Math.max(0, 1 - (age - 0.85) / 0.4);
        if (age >= 0.5 && !u.hit) {
          u.hit = 1;
          shake = Math.max(shake, 0.065);
          ultFlash(u.kind);
          impact(u.tx, 0.5, u.tz, ultElem(u.kind), 1);
          impact(u.tx, 2.4, u.tz, ultElem(u.kind), 1);
        }
        if (u.kind === 1) {
          for (let i = 0; i < mN && mCount < 16; i++, mCount++) {
            const a = i * 0.9;
            const fall = (i / Math.max(1, mN) * 0.85 + t * 0.35) % 1;
            dummy.position.set(u.tx + Math.cos(a) * (0.55 + (i % 4) * 0.5), 6.6 - fall * 4.8, u.tz + Math.sin(a) * (0.4 + (i % 3) * 0.45));
            dummy.scale.setScalar(2.3 * Math.max(0.45, payload));
            dummy.rotation.set(Math.PI, 0, 0);
            dummy.updateMatrix();
            meteors.setMatrixAt(mCount, dummy.matrix);
          }
          meteors.material.opacity = 0.5 + 0.5 * payload;
        } else if (u.kind === 2 || u.kind === 4) {
          const bm = beams[bi++ % beams.length];
          bm.visible = true;
          const ang = -0.8 + t * 1.6;
          const len = 5.6;
          const ox = u.kind === 4 ? Math.cos(ang) * -1 : Math.cos(ang);
          bm.position.set(u.tx + ox * len * 0.28, 5.4, u.tz + Math.sin(ang) * 0.6);
          bm.scale.set(len, u.kind === 4 ? 1.7 : 1.15, 1);
          bm.rotation.set(0.3, ang, u.kind === 4 ? 0.2 : 0);
          bm.material.uniforms.uTime.value = time;
          bm.material.uniforms.uOp.value = op * payload;
          if (u.kind === 4) {
            bm.material.uniforms.uA.value.setHex(0xffe070);
            bm.material.uniforms.uB.value.setHex(0x1488c8);
          } else {
            bm.material.uniforms.uA.value.setHex(0xffe08a);
            bm.material.uniforms.uB.value.setHex(0xff2010);
          }
        } else if (u.kind === 5) {
          whirls.forEach((m, i) => {
            m.visible = true;
            const s = 0.7 + t * 1.6 + i * 0.15;
            m.position.set(u.tx, 0.55 + i * 0.45, u.tz);
            m.scale.setScalar(s);
            m.rotation.z = time * (i % 2 ? 1.6 : -2.1);
            m.material.opacity = op * payload * 0.95;
          });
        } else if (u.kind === 6) {
          const n = q < 1 ? 3 : 6;
          for (let i = 0; i < n; i++) {
            const m = bolts[i];
            m.visible = true;
            const flick = Math.sin(time * 30 + i) > 0 ? 1 : 0.35;
            m.position.set(u.tx + (i - 2.5) * 0.55, 3.4, u.tz + (i % 2 ? 0.4 : -0.3));
            m.material.opacity = op * flick * payload;
            m.scale.set(0.7 + (i % 2) * 0.4, 1, 1);
          }
        }
        if (u.life <= 0) { /* meshes hidden below if none left */ }
      }
      meteors.count = mCount;
      meteors.instanceMatrix.needsUpdate = mCount > 0;
      if (!anyUlt) {
        tint.visible = false;
        for (const m of beams) m.visible = false;
        for (const m of whirls) m.visible = false;
        for (const m of bolts) m.visible = false;
      } else tint.visible = true;
    },
  };
  return api;
}
