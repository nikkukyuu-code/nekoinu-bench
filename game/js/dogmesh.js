// 犬の共有メッシュ。球ではなく、先細りの筒・箱・錐で胴・首・頭・マズル・鼻・耳・脚・尾を組む。
// 犬種差はインスタンス属性で、頂点シェーダーがマズルの長さ・耳の折れ・脚の長さ・尾の巻きを変える。
import * as THREE from './vendor/three.module.min.js';
import { NOISE_GLSL, WATERFOG_GLSL, CAUSTIC_GLSL } from './waterlib.js?v=20261209144447';

function merge(list) {
  let nv = 0, ni = 0;
  for (const [geo] of list) { nv += geo.attributes.position.count; ni += geo.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), part = new Float32Array(nv), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const [geo, id] of list) {
    const n = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, vo * 3);
    nor.set(geo.attributes.normal.array, vo * 3);
    uv.set(geo.attributes.uv.array, vo * 2);
    part.fill(id, vo, vo + n);
    const gi = geo.index.array;
    for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
    vo += n; io += gi.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0.1), 2.4);
  return g;
}

const rad = Math.PI / 180;
function place(g, x, y, z, rx, ry, rz, sx, sy, sz) {
  g.scale(sx, sy, sz);
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}
function cyl(rt, rb, h, seg) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1);
  g.translate(0, h * 0.5, 0);
  return g;
}
function box(w, h, d) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h * 0.5, 0); return g; }
function cone(r, h, seg) { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h * 0.5, 0); return g; }

export function makeDogGeometry(lod = 'hi') {
  const hi = lod !== 'lo';
  const S = hi ? 7 : 5;
  const L = [];
  const add = (g, id) => L.push([g, id]);
  // 0 胴（前後に長い）
  add(place(cyl(0.26, 0.3, 0.72, S), 0, 0.62, -0.02, rad * 78, 0, 0, 1, 1, 1), 0);
  // 1 胸
  add(place(box(0.42, 0.36, 0.34), 0, 0.58, 0.22, 0, 0, 0, 1, 1, 1), 1);
  // 2 首
  add(place(cyl(0.11, 0.14, 0.28, S), 0, 0.98, 0.16, rad * -28, 0, 0, 1, 1, 1), 2);
  // 3 頭（くさびの箱）
  add(place(box(0.46, 0.4, 0.4), 0, 1.22, 0.22, 0, 0, 0, 1, 1, 1), 3);
  // 4 マズル
  add(place(box(0.24, 0.2, 0.42), 0, 1.12, 0.52, 0, 0, 0, 1, 1, 1), 4);
  // 5 鼻
  add(place(box(0.12, 0.1, 0.1), 0, 1.16, 0.74, 0, 0, 0, 1, 1, 1), 5);
  // 6 7 目
  add(place(new THREE.SphereGeometry(0.055, S, hi ? 5 : 4), -0.13, 1.32, 0.4, 0, 0, 0, 1, 1, 1), 6);
  add(place(new THREE.SphereGeometry(0.055, S, hi ? 5 : 4), 0.13, 1.32, 0.4, 0, 0, 0, 1, 1, 1), 7);
  // 8 9 耳（立ち。シェーダーで折る）
  add(place(cone(0.1, 0.52, S), -0.16, 1.42, 0.06, 0, 0, 0, 1, 1, 0.5), 8);
  add(place(cone(0.1, 0.52, S), 0.16, 1.42, 0.06, 0, 0, 0, 1, 1, 0.5), 9);
  // 10-12 尾 3節
  add(place(cyl(0.07, 0.09, 0.28, S), 0, 0.78, -0.28, rad * 40, 0, 0, 1, 1, 1), 10);
  add(place(cyl(0.05, 0.07, 0.26, S), 0, 0.98, -0.4, rad * 10, 0, 0, 1, 1, 1), 11);
  add(place(cyl(0.035, 0.05, 0.24, S), 0, 1.12, -0.48, rad * -30, 0, 0, 1, 1, 1), 12);
  // 13 14 後脚
  add(place(cyl(0.07, 0.09, 0.58, S), -0.14, 0.02, -0.08, 0, 0, 0, 1, 1, 1), 13);
  add(place(cyl(0.07, 0.09, 0.58, S), 0.14, 0.02, -0.08, 0, 0, 0, 1, 1, 1), 14);
  // 15 16 前脚（腕）
  add(place(cyl(0.055, 0.075, 0.62, S), -0.28, 0.42, 0.18, rad * 8, 0, rad * 14, 1, 1, 1), 15);
  add(place(cyl(0.055, 0.075, 0.62, S), 0.28, 0.42, 0.18, rad * 8, 0, rad * -14, 1, 1, 1), 16);
  // 17 肉球
  for (const [x, z] of [[-0.14, -0.08], [0.14, -0.08], [-0.34, 0.22], [0.34, 0.22]]) {
    add(place(box(0.1, 0.06, 0.12), x, z < 0 ? 0.0 : 0.38, z, 0, 0, 0, 1, 1, 1), 17);
  }
  // 18 毛の殻
  add(place(cyl(0.34, 0.38, 0.78, S), 0, 0.58, -0.02, rad * 78, 0, 0, 1, 1, 1), 18);
  // 19 たてがみ
  add(place(cyl(0.2, 0.28, 0.36, S), 0, 1.05, 0.02, rad * 20, 0, 0, 1.3, 1, 1.1), 19);
  // 20 兜（耳の間。マズルは覆わない）
  add(place(cyl(0.2, 0.24, 0.16, S), 0, 1.38, 0.12, 0, 0, 0, 1, 1, 1), 20);
  // 21 胸当て
  add(place(box(0.36, 0.32, 0.08), 0, 0.72, 0.4, rad * -12, 0, 0, 1, 1, 1), 21);
  // 22 23 肩
  add(place(box(0.16, 0.12, 0.16), -0.32, 1.02, 0.12, 0, 0, 0, 1, 1, 1), 22);
  add(place(box(0.16, 0.12, 0.16), 0.32, 1.02, 0.12, 0, 0, 0, 1, 1, 1), 23);
  // 24 マント
  add(place(new THREE.PlaneGeometry(0.7, 0.85), 0, 0.55, -0.42, rad * 12, 0, 0, 1, 1, 1), 24);
  // 25 剣身 26 鍔 27 杖 28 宝玉 29 弓 30 槍 31 短剣
  add(place(box(0.1, 0.85, 0.035), 0.42, 0.85, 0.28, 0, 0, 0, 1, 1, 1), 25);
  add(place(box(0.36, 0.06, 0.06), 0.42, 0.72, 0.28, 0, 0, 0, 1, 1, 1), 26);
  add(place(cyl(0.045, 0.055, 1.15, S), 0.4, 0.55, 0.3, rad * 8, 0, 0, 1, 1, 1), 27);
  add(place(cone(0.1, 0.18, S), 0.46, 1.55, 0.38, 0, 0, 0, 1, 1, 1), 28);
  add(place(new THREE.TorusGeometry(0.32, 0.028, hi ? 4 : 3, hi ? 10 : 7, Math.PI * 1.2), 0.34, 0.85, 0.32, 0, rad * 70, rad * 90, 1, 1, 1), 29);
  add(place(box(0.06, 1.05, 0.06), 0.4, 0.7, 0.3, rad * 6, 0, 0, 1, 1, 1), 30);
  add(place(box(0.05, 0.42, 0.025), 0.48, 0.7, 0.26, rad * 16, 0, rad * -20, 1, 1, 1), 31);
  return merge(L);
}

const VERT = /* glsl */`
attribute float aPart;
attribute vec3 aCol1; attribute vec3 aCol2; attribute vec3 aCol3;
attribute vec4 aParams;
attribute vec4 aShape;
attribute vec4 aDes;
attribute vec3 aWig;
attribute vec4 aVital;
uniform float uTime;
varying vec3 vN; varying vec3 vObj; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3;
varying vec2 vUv; varying float vPart; varying float vPat; varying vec3 vView;
varying float vFogDepth; varying vec3 vWP; varying float vKo; varying float vForm;
varying float vJob; varying float vBoss; varying float vHp;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
void main(){
  float part = aPart;
  vec3 p = position; vec3 n = normal;
  float bits = floor(aVital.w + 0.5);
  float ko = step(0.5, mod(floor(bits / 32.0), 2.0));
  float boss = step(0.5, mod(floor(bits / 64.0), 2.0));
  float atk = step(0.5, mod(floor(bits / 128.0), 2.0));
  float form = step(0.5, mod(floor(bits / 2048.0), 2.0));
  float jobf = clamp(aVital.z, 0.0, 9.0);
  float muzzle = aShape.x;
  float earCode = aShape.y;
  float leg = aShape.z;
  float tailCode = aDes.z;
  float et = floor(earCode / 10.0 + 0.001);
  float es = earCode - et * 10.0;
  float tt = floor(tailCode / 10.0 + 0.001);
  float fluff = tailCode - tt * 10.0;
  float bodyL = aDes.x;
  float chest = aDes.y;
  float prop = aDes.w;
  float wr = step(19.5, prop);
  float beard = step(9.5, prop - wr * 20.0);
  float head = prop - wr * 20.0 - beard * 10.0;
  float hide = 0.0;
  if (part > 17.5 && part < 19.5) hide = fluff < 0.45 ? 1.0 : 0.0;
  if (part > 18.5 && part < 19.5) hide = fluff < 0.7 ? 1.0 : 0.0;
  bool gear = part > 19.5 && part < 24.5;
  bool weap = part > 24.5;
  float showG = step(0.5, aParams.w);
  if (gear || weap) hide = 1.0;
  if (showG > 0.5 && gear) hide = 0.0;
  bool sword = jobf > 0.5 && jobf < 1.5;
  bool priest = jobf > 1.5 && jobf < 2.5;
  bool thief = jobf > 2.5 && jobf < 3.5 || (jobf > 6.5 && jobf < 7.5);
  bool knight = jobf > 3.5 && jobf < 4.5;
  bool bow = jobf > 4.5 && jobf < 5.5;
  bool mage = jobf < 0.5 || (jobf > 5.5 && jobf < 6.5) || jobf > 8.5;
  bool dragoon = jobf > 7.5 && jobf < 8.5;
  if (weap) {
    hide = 1.0;
    if (showG > 0.5) {
      if (sword && part < 26.5) hide = 0.0;
      if ((mage || priest) && part > 26.5 && part < 28.5) hide = 0.0;
      if (bow && part > 28.5 && part < 29.5) hide = 0.0;
      if ((knight || dragoon) && part > 29.5 && part < 30.5) hide = 0.0;
      if (thief && part > 30.5) hide = 0.0;
    }
  }
  if (ko < 0.5 && hide < 0.5) {
    if (part < 0.5) { p.z *= bodyL; p.x *= mix(1.0, chest, 0.65); }
    if (part > 0.5 && part < 1.5) { p.x *= chest; p.z += (chest - 1.0) * 0.08; }
    if (part > 2.5 && part < 3.5) {
      float wide = head > 1.5 ? 1.12 : (head > 0.5 ? 0.86 : 1.0);
      p.x *= wide;
      if (head > 2.5) p.y += 0.04;
    }
    if (part > 3.5 && part < 4.5) {
      float len = head > 2.5 ? min(muzzle, 0.55) : muzzle;
      vec3 base = vec3(0.0, 1.12, 0.34);
      p = base + (p - base) * vec3(0.85 + chest * 0.2, head > 2.5 ? 0.8 : 1.0, len);
    }
    if (part > 4.5 && part < 5.5) {
      float len = head > 2.5 ? min(muzzle, 0.48) : muzzle;
      p.z += (len - 1.0) * 0.28;
      p.y += head > 2.5 ? 0.04 : 0.0;
    }
    if (part > 5.5 && part < 7.5) {
      p.z += (muzzle - 1.0) * 0.04;
    }
    if (part > 7.5 && part < 9.5) {
      float side = part < 8.5 ? -1.0 : 1.0;
      vec3 b = vec3(side * (et > 0.5 && et < 2.5 ? 0.24 : 0.16), 1.48, 0.05);
      vec3 q = (p - b) * es;
      if (et < 0.5) q.yz = rot(-0.15) * q.yz;
      else if (et < 1.5) { q.yz = rot(2.85) * q.yz; q *= vec3(1.25, 2.05, 0.4); q.y -= 0.18; }
      else if (et < 2.5) { q.yz = rot(1.05) * q.yz; q *= vec3(1.15, 1.05, 0.8); }
      else { q.yz = rot(0.35) * q.yz; q *= vec3(1.55, 0.72, 0.45); }
      p = b + q;
      if (fluff > 0.8 && et < 0.5) q *= 1.0;
    }
    if (part > 9.5 && part < 12.5) {
      vec3 b = vec3(0.0, 0.78, -0.28);
      vec3 q = p - b;
      float seg = part < 10.5 ? 0.0 : (part < 11.5 ? 1.0 : 2.0);
      float curl = tt < 0.5 ? 1.0 : (tt < 1.5 ? 0.45 : (tt < 2.5 ? 0.1 : (tt < 3.5 ? 0.0 : (tt < 4.5 ? 0.25 : 0.15))));
      q.yz = rot(-0.9 * curl * (seg + 0.35) + 0.2) * q.yz;
      if (tt > 2.5 && tt < 3.5) q *= seg < 0.5 ? 0.45 : 0.0;
      if (tt > 3.5 && tt < 4.5) q *= 1.25;
      float wag = sin(uTime * 6.0 + aShape.w * 6.0) * aWig.y;
      q.xy = rot(wag * (0.15 + seg * 0.25)) * q.xy;
      p = b + q;
    }
    if (part > 12.5 && part < 14.5) {
      float s = sign(p.x == 0.0 ? 1.0 : p.x);
      vec3 hip = vec3(s * 0.14, 0.58, -0.06);
      p = hip + (p - hip) * vec3(1.0, leg, 1.0);
    }
    if (part > 14.5 && part < 16.5) {
      float s = part < 15.5 ? -1.0 : 1.0;
      vec3 sh = vec3(s * 0.28, 1.02, 0.16);
      p = sh + (p - sh) * vec3(1.0, 0.75 + leg * 0.35, 1.0);
      if (atk > 0.5) {
        float sw = sin(uTime * 8.0 + aShape.w);
        vec3 arm = p - sh; arm.yz = rot(sw * 0.45 * s) * arm.yz; p = sh + arm;
      }
    }
    if (beard > 0.5 && part > 3.5 && part < 4.5) p.y -= 0.06;
    if (gear && hide < 0.5) {
      if (part < 20.5) {
        p.x *= 0.72;
        if (form > 0.5) { p.y = 1.38 + (p.y - 1.38) * 1.85; p.y += 0.16; }
      }
      if (part > 21.5 && part < 23.5 && form > 0.5) {
        vec3 c = vec3(sign(p.x) * 0.32, 1.02, 0.12);
        p = c + (p - c) * 1.85;
      }
      if (part > 23.5 && part < 24.5) {
        p.x *= form > 0.5 ? 1.25 : 0.85;
        if (form > 0.5) p.y = 0.55 + (p.y - 0.55) * 1.45;
      }
    }
    if (weap && hide < 0.5) {
      p *= 1.0 + form * 0.28 + boss * 0.1;
      if (atk > 0.5) p.xy = rot(sin(uTime * 7.0) * 0.35) * p.xy;
    }
  }
  if (ko > 0.5) {
    p.yz = rot(1.35) * p.yz;
    n.yz = rot(1.35) * n.yz;
    p.y -= 0.35;
  }
  p *= 1.0 - hide;
  vObj = position;
  vPart = part; vPat = aParams.x; vUv = uv;
  vC1 = aCol1; vC2 = aCol2; vC3 = aCol3;
  vKo = ko; vForm = form; vJob = jobf; vBoss = boss; vHp = aVital.y;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vec4 mv = viewMatrix * wp;
  vN = normalize(normalMatrix * mat3(instanceMatrix) * n);
  vView = -mv.xyz; vWP = wp.xyz; vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */`
precision highp float;
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform float uTime; uniform float uOcean;
varying vec3 vN; varying vec3 vObj; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3;
varying vec2 vUv; varying float vPart; varying float vPat; varying vec3 vView;
varying float vFogDepth; varying vec3 vWP; varying float vKo; varying float vForm;
varying float vJob; varying float vBoss; varying float vHp;
${WATERFOG_GLSL}
void main(){
  int part = int(vPart + 0.5);
  vec3 p = vObj;
  vec3 col = vC1;
  float pat = vPat;
  vec3 fur = vC1;
  vec3 mark = vC2;
  if (pat > 0.5 && pat < 1.5) {
    float belly = smoothstep(0.15, -0.05, p.y - 0.7) * smoothstep(0.05, 0.35, p.z);
    float cheek = smoothstep(0.12, 0.02, abs(p.y - 1.18)) * smoothstep(0.2, 0.45, p.z);
    fur = mix(fur, mark, clamp(belly + cheek, 0.0, 1.0));
  } else if (pat > 1.5 && pat < 2.5) {
    float mask = smoothstep(0.55, 0.25, p.z) * smoothstep(1.05, 1.35, p.y);
    fur = mix(mark, fur, mask);
  } else if (pat > 2.5 && pat < 3.5) {
    float sp = smoothstep(0.55, 0.72, fract(sin(dot(floor(p * 9.0), vec3(12.9, 78.2, 45.1))) * 43758.5));
    fur = mix(fur, mark, sp);
  } else if (pat > 3.5 && pat < 4.5) {
    float back = smoothstep(0.15, -0.2, p.z);
    float tan = smoothstep(0.9, 1.15, p.y) * smoothstep(0.35, 0.15, abs(p.x));
    fur = mix(fur, mark, clamp(back * 0.85 + tan, 0.0, 1.0));
    fur = mix(fur, vC3, smoothstep(1.25, 1.45, p.y) * 0.0 + tan * 0.65);
  } else if (pat > 4.5 && pat < 5.5) {
    float tan = smoothstep(0.95, 1.25, p.y) * smoothstep(0.05, 0.3, p.z);
    float brow = smoothstep(1.35, 1.55, p.y);
    fur = mix(fur, mark, clamp(tan + brow * 0.2, 0.0, 1.0));
  } else if (pat > 6.5 && pat < 7.5) {
    float br = smoothstep(0.45, 0.55, fract(p.y * 6.0 + p.x * 3.0));
    fur = mix(fur, mark, br * 0.75);
  } else if (pat > 7.5 && pat < 8.5) {
    float sab = smoothstep(0.2, 0.8, p.y);
    fur = mix(mark, fur, sab);
  } else if (pat > 8.5 && pat < 9.5) {
    float blot = smoothstep(0.48, 0.62, fract(sin(dot(floor(p * 3.5), vec3(19.1, 7.7, 3.3))) * 23421.6));
    fur = mix(fur, mark, blot);
  }
  if (part <= 4 || part == 8 || part == 9 || (part >= 10 && part <= 19)) col = fur;
  if (part == 5) col = vec3(0.05, 0.045, 0.05);
  if (part == 6 || part == 7) {
    vec3 ec = vec3(part == 6 ? -0.13 : 0.13, 1.32, 0.4);
    float pup = smoothstep(0.045, 0.02, length((p - ec).xy));
    col = mix(vec3(0.95, 0.93, 0.88), vec3(0.04, 0.03, 0.03), pup);
    if (vForm > 0.5) col = mix(col, vec3(0.35, 0.72, 1.0), 0.72);
  }
  if (part >= 20 && part <= 24) {
    vec3 team = vC3.r + vC3.g + vC3.b > 2.2 ? vec3(1.0, 0.32, 0.02) : vec3(1.0, 0.32, 0.02);
    col = vec3(0.16, 0.17, 0.2);
  }
  vec3 n = normalize(vN);
  vec3 v = normalize(vView);
  vec3 L = normalize(vec3(0.35, 0.85, 0.55));
  float ndl = dot(n, L);
  float wrap = clamp(ndl * 0.65 + 0.35, 0.12, 1.0);
  float ndv = max(dot(n, v), 0.0);
  vec3 c = col * (vec3(0.22, 0.28, 0.34) + vec3(1.0, 0.92, 0.82) * wrap);
  c *= mix(0.05, 1.0, smoothstep(0.0, 0.34, ndv));
  if (part >= 25) {
    vec3 glow = vec3(0.95, 0.55, 0.15);
    float j = floor(vJob + 0.5);
    if (j < 0.5 || j > 5.5 && j < 6.5) glow = vec3(0.45, 0.75, 1.0);
    else if (j > 7.5 && j < 8.5) glow = vec3(0.35, 0.85, 1.0);
    else if (j > 4.5 && j < 5.5) glow = vec3(0.45, 1.0, 0.45);
    else if (j > 2.5 && j < 3.5 || j > 6.5 && j < 7.5) glow = vec3(0.72, 0.35, 1.0);
    c = mix(vec3(0.18, 0.19, 0.22), glow, 0.35 + 0.4 * smoothstep(0.2, 0.85, abs(vUv.x - 0.5) * 2.0));
    if (vForm > 0.5) c += glow * step(0.82, fract(vUv.y * 7.0)) * 1.15;
  }
  if (part >= 20 && part <= 24) {
    vec3 team = vec3(0.12, 0.42, 1.0);
    float lit = 0.4 + 0.75 * wrap;
    c = mix(vec3(0.1, 0.12, 0.16), team, vForm > 0.5 ? 0.82 : 0.48) * lit;
    if (vForm > 0.5) c += team * pow(1.0 - ndv, 2.0) * 0.65;
  }
  if (vForm > 0.5 && vKo < 0.5 && part < 20) {
    c += vec3(0.2, 0.5, 1.0) * pow(1.0 - ndv, 2.2) * 0.42;
  }
  float spec = pow(max(dot(reflect(-L, n), v), 0.0), part >= 25 ? 36.0 : 28.0) * (part >= 20 ? 0.18 : 0.05);
  gl_FragColor = vec4(c + spec * vec3(1.0, 0.95, 0.85), 1.0);
  if (vKo > 0.5) gl_FragColor.rgb = vec3(0.12, 0.12, 0.13);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
  if (vKo > 0.5) {
    float hsh = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
    if (hsh > 0.42) discard;
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function makeDogMaterial(shared) {
  const sh = shared || {};
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      fogColor: sh.fogColor || { value: new THREE.Color(0x0c2744) },
      fogNear: sh.fogNear || { value: 40 },
      fogFar: sh.fogFar || { value: 90 },
      uOcean: sh.uOcean || { value: -20 },
    },
  });
}
