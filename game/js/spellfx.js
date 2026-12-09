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
const ROCK_FRAG = `
precision mediump float;
varying vec3 vN; varying vec3 vP; uniform float uOp;
void main(){
  float n = sin(vP.x * 10.0) * sin(vP.y * 8.0 + 1.7) * sin(vP.z * 9.0 + 0.4);
  float crack = smoothstep(0.55, 0.86, abs(n));
  vec3 rock = vec3(0.10, 0.045, 0.03);
  vec3 magma = vec3(1.0, 0.32, 0.02);
  vec3 col = mix(rock, magma, crack);
  float rim = pow(1.0 - abs(dot(normalize(vN), vec3(0.0, 0.15, 1.0))), 1.6);
  col += vec3(1.0, 0.28, 0.02) * rim * 0.45;
  gl_FragColor = vec4(col, uOp);
}`;
const HALO_FRAG = `
precision mediump float;
varying vec3 vP; uniform float uOp;
void main(){
  float r = length(vP);
  float a = smoothstep(1.05, 0.15, r) * 0.55 * uOp;
  if (a < 0.04) discard;
  gl_FragColor = vec4(vec3(1.0, 0.32, 0.04), a);
}`;
const TRAIL_VERT = `
precision mediump float;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 p = position;
  p.x *= mix(0.22, 1.0, uv.y);
  #ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
  #else
    mat4 im = mat4(1.0);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(p, 1.0);
}`;
const TRAIL_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uOp; uniform float uTime;
void main(){
  float along = 1.0 - vUv.y;
  float n = 0.5 + 0.5 * sin(vUv.y * 28.0 - uTime * 16.0 + vUv.x * 8.0);
  vec3 gold = vec3(1.0, 0.68, 0.08);
  vec3 orange = vec3(1.0, 0.28, 0.02);
  vec3 crimson = vec3(0.62, 0.04, 0.02);
  vec3 smoke = vec3(0.10, 0.02, 0.02);
  vec3 col = mix(gold, orange, smoothstep(0.0, 0.35, along));
  col = mix(col, crimson, smoothstep(0.35, 0.7, along));
  col = mix(col, smoke, smoothstep(0.7, 1.0, along));
  float edge = smoothstep(0.5, 0.02, abs(vUv.x - 0.5));
  float a = edge * (1.0 - along * 0.85) * (0.65 + 0.35 * n) * uOp;
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const BOLT_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uSeed; uniform float uTime; uniform float uOp;
float h(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  float y = vUv.y;
  float x = (vUv.x - 0.5) * 2.0;
  float jag = (h(floor(y * 16.0) + uSeed) - 0.5) * 0.85;
  jag += (h(floor(y * 37.0) + uSeed * 2.3) - 0.5) * 0.32;
  float d = abs(x - jag);
  float branch = 0.0;
  float cell = floor(y * 5.0 + uSeed);
  float gate = h(cell + uSeed);
  if (gate > 0.62) {
    float by = fract(y * 5.0 + uSeed);
    float dir = h(cell + 4.0) > 0.5 ? 1.0 : -1.0;
    float bd = abs(x - jag - dir * by * 0.9);
    branch = smoothstep(0.12, 0.0, bd) * smoothstep(0.0, 0.15, by);
  }
  float core = smoothstep(0.055, 0.0, d);
  float glow = smoothstep(0.28, 0.0, d);
  vec3 col = vec3(0.42, 0.12, 0.95) * glow + vec3(0.45, 0.92, 1.0) * core;
  col += vec3(0.75, 0.25, 1.0) * branch;
  float a = max(glow * 0.5, max(core, branch * 0.75)) * uOp;
  a *= 0.75 + 0.25 * step(0.5, fract(uTime * 24.0 + y * 6.0));
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const BREATH_VERT = `
precision mediump float;
varying vec2 vUv; uniform float uTime; uniform float uLen;
void main(){
  vUv = uv;
  float h = uv.x;
  float w = uv.y - 0.5;
  float wave = sin(h * 8.0 + uTime * 5.5) * 0.42 + sin(h * 15.0 - uTime * 3.4) * 0.16;
  float head = smoothstep(0.18, 0.0, h);
  float width = mix(0.7, 2.4, h) * (1.0 + head * 1.1);
  vec3 p;
  p.x = (h - 0.15) * uLen;
  p.y = w * width + wave * (1.0 - head);
  p.z = sin(h * 6.0 + uTime * 2.6) * 0.45;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const BREATH_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uTime; uniform float uOp;
void main(){
  float n = sin(vUv.x * 34.0 + uTime * 11.0) * sin(vUv.y * 16.0 - uTime * 7.0);
  float d = abs(vUv.y - 0.5) + n * 0.06;
  float edge = smoothstep(0.52, 0.08, d);
  float core = smoothstep(0.16, 0.0, abs(vUv.y - 0.5));
  vec3 hot = vec3(1.0, 0.62, 0.08);
  vec3 mid = vec3(1.0, 0.18, 0.02);
  vec3 deep = vec3(0.42, 0.02, 0.04);
  vec3 col = mix(deep, mid, edge);
  col = mix(col, hot, core);
  float head = smoothstep(0.16, 0.0, vUv.x);
  col = mix(col, vec3(1.0, 0.42, 0.05), head * 0.65);
  float a = edge * uOp * (0.82 + 0.18 * core);
  a *= smoothstep(0.0, 0.04, vUv.x);
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const ARC_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uTime; uniform float uOp;
void main(){
  float bow = sin(vUv.x * 3.1416);
  float d = abs(vUv.y - 0.5) / max(0.25, bow);
  float n = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 10.0);
  float core = smoothstep(0.38, 0.0, d);
  float edge = smoothstep(1.05, 0.02, d);
  vec3 col = mix(vec3(0.55, 0.04, 0.02), vec3(1.0, 0.55, 0.08), core);
  col += vec3(1.0, 0.28, 0.02) * edge * 0.35;
  float a = edge * bow * (0.55 + 0.45 * n) * uOp;
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const SPIRAL_FRAG = `
precision mediump float;
varying vec2 vUv; uniform float uTime; uniform float uOp;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float arm = 0.5 + 0.5 * sin(ang * 3.0 - r * 9.0 + uTime * 3.2);
  float band = smoothstep(0.18, 0.55, arm) * smoothstep(1.05, 0.08, r);
  float core = smoothstep(0.28, 0.0, r);
  vec3 deep = vec3(0.02, 0.12, 0.32);
  vec3 mid = vec3(0.05, 0.45, 0.85);
  vec3 hot = vec3(0.35, 0.85, 1.0);
  vec3 col = mix(deep, mid, band);
  col = mix(col, hot, core * 0.7 + band * core);
  float a = max(band * 0.85, core * 0.45) * uOp * smoothstep(1.05, 0.85, r);
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, a);
}`;
const SOFT_RING_FRAG = `
precision mediump float;
varying vec2 vUv; uniform vec3 uCol; uniform float uOp;
void main(){
  float r = length(vUv * 2.0 - 1.0);
  float ring = smoothstep(0.98, 0.72, r) * smoothstep(0.42, 0.62, r);
  float a = ring * uOp;
  if (a < 0.04) discard;
  gl_FragColor = vec4(uCol, a);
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
  const ringGeo = new THREE.PlaneGeometry(1.4, 1.4);
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uCol: { value: new THREE.Color(0xff4a08) }, uOp: { value: 1 } },
      vertexShader: GLYPH_VERT, fragmentShader: SOFT_RING_FRAG,
    }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 12;
    m.rotation.x = -Math.PI / 2; scene.add(m);
    rings.push({ m, life: 0, max: 0.45, grow: 3 });
  }

  const tint = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 9), basic(0xff3a08, 0.2));
  tint.visible = false; tint.frustumCulled = false; tint.renderOrder = 9;
  tint.rotation.x = -Math.PI / 2; scene.add(tint);

  const ROCK_VERT = `precision mediump float; varying vec3 vN; varying vec3 vP;
void main(){
  #ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
  #else
    mat4 im = mat4(1.0);
  #endif
  vP = position;
  vN = normalize(mat3(modelViewMatrix * im) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(position, 1.0);
}`;
  const HALO_VERT = `precision mediump float; varying vec3 vP;
void main(){
  #ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
  #else
    mat4 im = mat4(1.0);
  #endif
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(position, 1.0);
}`;
  const meteors = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.FrontSide,
    uniforms: { uOp: { value: 1 } }, vertexShader: ROCK_VERT, fragmentShader: ROCK_FRAG,
  }), 14);
  meteors.count = 0; meteors.frustumCulled = false; meteors.renderOrder = 15; scene.add(meteors);
  const halos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.78, 10, 8), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uOp: { value: 1 } }, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG,
  }), 14);
  halos.count = 0; halos.frustumCulled = false; halos.renderOrder = 14; scene.add(halos);
  const trails = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 2.4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uOp: { value: 1 }, uTime: { value: 0 } }, vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG,
  }), 14);
  trails.count = 0; trails.frustumCulled = false; trails.renderOrder = 14; scene.add(trails);

  const craters = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      uniforms: { uOp: { value: 1 } }, vertexShader: GLYPH_VERT, fragmentShader: SCORCH_FRAG,
    }));
    m.rotation.x = -Math.PI / 2; m.visible = false; m.frustumCulled = false; m.renderOrder = 11; scene.add(m);
    craters.push({ m, life: 0 });
  }

  function flowMat(vert, frag, extra) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      blending: extra && extra.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: extra && extra.u ? extra.u : { uTime: { value: 0 }, uOp: { value: 1 }, uLen: { value: 7 }, uSeed: { value: 1 } },
      vertexShader: vert, fragmentShader: frag,
    });
  }
  const breath = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 18, 8), flowMat(BREATH_VERT, BREATH_FRAG));
  breath.visible = false; breath.frustumCulled = false; breath.renderOrder = 14; scene.add(breath);
  const arc = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.4), flowMat(GLYPH_VERT, ARC_FRAG, { add: true, u: { uTime: { value: 0 }, uOp: { value: 1 } } }));
  arc.visible = false; arc.frustumCulled = false; arc.renderOrder = 14; scene.add(arc);
  const whirls = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4 + i * 0.8, 3.4 + i * 0.8), flowMat(GLYPH_VERT, SPIRAL_FRAG, { add: true, u: { uTime: { value: 0 }, uOp: { value: 1 } } }));
    m.rotation.x = -Math.PI / 2; m.visible = false; m.frustumCulled = false; m.renderOrder = 13; scene.add(m);
    whirls.push(m);
  }
  const bolts = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 8.6), flowMat(GLYPH_VERT, BOLT_FRAG, { add: true, u: { uTime: { value: 0 }, uOp: { value: 1 }, uSeed: { value: i + 1 } } }));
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
    r.m.visible = true; r.m.position.set(x, Math.max(FLOOR, y), z); r.m.scale.setScalar(boss ? 1.6 : 0.7);
    r.m.material.uniforms.uCol.value.setHex(hexOf(kind));
    r.m.material.uniforms.uOp.value = 0.95;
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
      breath.visible = false; arc.visible = false;
      for (const m of whirls) m.visible = false;
      for (const m of bolts) m.visible = false;
      for (const c of craters) { c.life = 0; c.m.visible = false; }
      tint.visible = false; embers.count = 0; meteors.count = 0; halos.count = 0; trails.count = 0;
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
        r.m.material.uniforms.uOp.value = Math.max(0, r.life / r.max);
        if (r.life <= 0) r.m.visible = false;
      }

      let mCount = 0;
      let anyUlt = false;
      breath.visible = false; arc.visible = false;
      for (const m of whirls) m.visible = false;
      for (const m of bolts) m.visible = false;
      for (const c of craters) {
        if (c.life <= 0) continue;
        if (!hold) c.life -= dt;
        c.m.material.uniforms.uOp.value = Math.max(0, Math.min(1, c.life));
        if (c.life <= 0) c.m.visible = false;
      }
      for (const u of ults) {
        if (u.life <= 0) continue;
        anyUlt = true;
        if (!hold) { u.life -= dt; u.age = (u.age || 0) + dt; }
        const age = u.age || 0;
        tint.position.set(u.phase === 1 ? u.tx : u.x, FLOOR + 0.08, u.phase === 1 ? u.tz : u.z);
        if (u.phase !== 1) continue;
        const t = Math.min(1, age / 0.7);
        const payload = age < 1.15 ? 1 : Math.max(0, 1 - (age - 1.15) / 0.35);
        if (!u.land) u.land = new Uint8Array(14);
        if (u.kind === 1) {
          const nShow = [5, 7, 10, 12][q];
          for (let i = 0; i < nShow; i++) {
            const i01 = i / Math.max(1, nShow - 1);
            const px = u.tx + (i01 - 0.5) * 4.4;
            const pz = u.tz + (0.5 - i01) * 3.4;
            const fall = (i01 * 0.78 + t * 0.55) % 1;
            const py = FLOOR + 0.7 + (1 - fall) * 7.2;
            dummy.position.set(px, py, pz);
            dummy.rotation.set(time * 0.4 + i, fall, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            meteors.setMatrixAt(i, dummy.matrix);
            dummy.scale.setScalar(1.25);
            dummy.updateMatrix();
            halos.setMatrixAt(i, dummy.matrix);
            dummy.position.set(px, py + 1.45, pz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            trails.setMatrixAt(i, dummy.matrix);
            if (fall > 0.9 && !u.land[i]) {
              u.land[i] = 1;
              impact(px, FLOOR + 0.15, pz, 3, 1);
              const c = alloc(craters);
              c.life = 1.15; c.m.visible = true; c.m.position.set(px, FLOOR + 0.02, pz);
              c.m.material.uniforms.uOp.value = 1;
            }
            if (fall < 0.18) u.land[i] = 0;
          }
          mCount = nShow;
          meteors.material.uniforms.uOp.value = payload;
          halos.material.uniforms.uOp.value = payload * 0.85;
          trails.material.uniforms.uTime.value = time;
          trails.material.uniforms.uOp.value = payload;
        } else if (u.kind === 4) {
          const sweep = -1.15 + t * 2.1;
          breath.visible = true;
          breath.position.set(u.tx + Math.sin(sweep) * 0.4, 5.1, u.tz + 0.4);
          breath.rotation.set(0.2, sweep * 0.35, 0);
          breath.scale.set(1.15, 1.7, 1);
          breath.material.uniforms.uTime.value = time;
          breath.material.uniforms.uOp.value = payload;
          breath.material.uniforms.uLen.value = 7.4;
        } else if (u.kind === 2) {
          arc.visible = true;
          arc.position.set(u.tx, 3.6, u.tz);
          arc.rotation.set(0.85, 0.2 + t * 0.5, 0);
          arc.scale.set(1.6, 2.2, 1);
          arc.material.uniforms.uTime.value = time;
          arc.material.uniforms.uOp.value = payload;
        } else if (u.kind === 5) {
          const n = [2, 3, 3, 4][q];
          for (let i = 0; i < whirls.length; i++) {
            const m = whirls[i];
            m.visible = i < n;
            if (!m.visible) continue;
            m.position.set(u.tx, FLOOR + 0.35 + i * 0.12, u.tz);
            m.rotation.z = time * (i % 2 ? 0.9 : -1.25);
            m.material.uniforms.uTime.value = time + i * 0.6;
            m.scale.setScalar(2.5 - i * 0.28);
            m.material.uniforms.uOp.value = payload * (0.85 + i * 0.04);
          }
        } else if (u.kind === 6) {
          if (!u.boltAt || time - u.boltAt > 0.07) {
            u.boltAt = time;
            for (const m of bolts) m.material.uniforms.uSeed.value = Math.random() * 90 + 1;
          }
          const n = [3, 4, 5, 6][q];
          for (let i = 0; i < bolts.length; i++) {
            const m = bolts[i];
            m.visible = i < n;
            if (!m.visible) continue;
            m.position.set(u.tx + (i - n * 0.5) * 1.05, 4.7, u.tz + (i % 2 ? 0.65 : -0.45));
            m.material.uniforms.uTime.value = time;
            m.material.uniforms.uOp.value = payload * (0.7 + 0.3 * Math.abs(Math.sin(time * 34 + i)));
          }
        }
      }
      meteors.count = halos.count = trails.count = mCount;
      meteors.instanceMatrix.needsUpdate = mCount > 0;
      halos.instanceMatrix.needsUpdate = mCount > 0;
      trails.instanceMatrix.needsUpdate = mCount > 0;
      if (!anyUlt) tint.visible = false;
      else tint.visible = true;
    },
  };
  return api;
}
