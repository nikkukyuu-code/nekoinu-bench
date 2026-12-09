// 猫ベンチ — かわいい海底（パステルのサンゴ礁）。丸くてぷっくりしたサンゴ・イソギンチャク・貝・ヒトデ・ウニ・真珠入りの貝・宝箱・ねこのお皿など。
// 魚は出さない（ねこだけ）。すべて手続きでつくった頂点カラーのジオメトリを「画質レベル」ごとに1つのメッシュへまとめる（描画は最大4回）。
import * as THREE from './vendor/three.module.min.js';
import { NOISE_GLSL, WATERFOG_GLSL, CAUSTIC_GLSL } from './waterlib.js?v=20261209122346';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PAL = {
  pink: [0xff8fb8, 0xffd6e8], lav: [0xb394f2, 0xe6dbff], mint: [0x6fdcb8, 0xcdfbe9], peach: [0xffab84, 0xffe0c8],
  butter: [0xffd966, 0xfff3c2], sky: [0x7cc8ff, 0xd6eeff], rose: [0xff7f9d, 0xffc6d4], aqua: [0x57d6e0, 0xc2f6f6], cream: [0xffe6cf, 0xfffaf2], grape: [0xa07be0, 0xd8c6ff],
};
const PAL_KEYS = Object.keys(PAL);
const col = (h) => new THREE.Color(h);

/* ---------- 形の部品（キャッシュして使いまわす） ---------- */
const gcache = new Map();
const cached = (k, f) => { let g = gcache.get(k); if (!g) { g = f(); gcache.set(k, g); } return g; };
const uSphere = (w = 10, h = 7) => cached(`s${w}_${h}`, () => new THREE.SphereGeometry(1, w, h));
const uCyl = (rt, rb, seg = 7, hs = 1) => cached(`c${rt}_${rb}_${seg}_${hs}`, () => { const g = new THREE.CylinderGeometry(rt, rb, 1, seg, hs); g.translate(0, 0.5, 0); return g; });
const uCone = (seg = 7) => cached(`k${seg}`, () => { const g = new THREE.ConeGeometry(1, 1, seg, 1); g.translate(0, 0.5, 0); return g; });
const uTorus = (tube, seg = 8, rs = 16) => cached(`t${tube}_${seg}_${rs}`, () => new THREE.TorusGeometry(1, tube, seg, rs));
const uHemi = () => cached('hemi', () => new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2));
function noise3(x, y, z) {
  const h = (a, b, c) => { let n = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v), l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
/** ふわっとゆがめた球（なめらかな法線）。amp はゆがみの大きさ、ridged でしわ（脳サンゴ） */
function blob(detail, seed, amp, ridged = 0) {
  return cached(`b${detail}_${seed}_${amp}_${ridged}`, () => {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const pos = g.attributes.position, nor = g.attributes.normal;
    const f = (x, y, z) => {
      const s = seed * 7.13;
      let n = noise3(x * 1.4 + s, y * 1.4 + s, z * 1.4 + s) * 0.65 + noise3(x * 3.1 + s, y * 3.1, z * 3.1 + s) * 0.35;
      if (ridged) { const r = noise3(x * 5.5 + s, y * 5.5, z * 5.5 + s); n = n * (1 - ridged) + (1 - Math.abs(r * 2 - 1)) * ridged; }
      return 1 + amp * (n - 0.5) * 2;
    };
    const v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const S = (d) => { const r = f(d.x, d.y, d.z); return a.copy(d).multiplyScalar(r); };
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
      t1.set(v.y, -v.x, 0); if (t1.lengthSq() < 1e-4) t1.set(0, v.z, -v.y); t1.normalize(); t2.crossVectors(v, t1);
      const e = 0.02, p0 = S(v).clone(), pa = S(c.copy(v).addScaledVector(t1, e).normalize()).clone(), pb = S(b.copy(v).addScaledVector(t2, e).normalize()).clone();
      const n = new THREE.Vector3().crossVectors(pa.sub(p0), pb.sub(p0)).normalize(); if (n.dot(v) < 0) n.negate();
      pos.setXYZ(i, p0.x, p0.y, p0.z); nor.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  });
}
/** ホタテ（ひだのあるおうぎ） */
const scallopGeo = () => cached('scallop', () => {
  const NT = 24, NR = 8, P = [], N = [], I = [];
  const pt = (th, rho) => { const a = th * 0.95, x = Math.sin(a) * rho, z = Math.cos(a) * rho * 0.9; const rib = 0.045 * Math.sin(th * 15) * rho; const y = 0.32 * Math.sin(Math.min(1, rho) * 1.45) - 0.2 + rib + 0.2 * (1 - Math.cos(th * 1.3)) * rho; return [x, y, z]; };
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NT; i++) P.push(...pt(i / NT * 2 - 1, j / NR));
  for (let j = 0; j < NR; j++) for (let i = 0; i < NT; i++) { const a = j * (NT + 1) + i, b = a + 1, c = a + NT + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g;
});
/** ヒトデ（ぷっくりした星） */
const starGeo = () => cached('star', () => {
  const NT = 40, NR = 5, P = [], I = [];
  const R = (th) => 0.42 + 0.58 * Math.pow(Math.abs(Math.cos(2.5 * th)), 0.9);
  P.push(0, 0.30, 0);
  for (let j = 1; j <= NR; j++) for (let i = 0; i < NT; i++) { const th = i / NT * Math.PI * 2, rho = j / NR, r = R(th) * rho; P.push(Math.cos(th) * r, 0.30 * Math.pow(Math.max(0, 1 - rho * rho), 0.55) * (0.55 + 0.45 * R(th)), Math.sin(th) * r); }
  for (let i = 0; i < NT; i++) I.push(0, 1 + (i + 1) % NT, 1 + i);
  for (let j = 1; j < NR; j++) for (let i = 0; i < NT; i++) { const a = 1 + (j - 1) * NT + i, b = 1 + (j - 1) * NT + (i + 1) % NT, c = a + NT, d = b + NT; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g;
});
const bowlGeo = () => cached('bowl', () => {
  const prof = [[0.0, 0.0], [0.42, 0.0], [0.62, 0.12], [0.86, 0.38], [0.92, 0.5], [0.84, 0.5], [0.72, 0.36], [0.5, 0.12], [0.0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(prof, 18);
});
const tubeGeo = () => cached('thread', () => { const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0.4, 0.2, 0.3), new THREE.Vector3(0.9, 0.04, 0.6), new THREE.Vector3(1.3, 0.06, 0.1), new THREE.Vector3(1.8, 0.04, 0.55), new THREE.Vector3(2.2, 0.05, 0.3)]); return new THREE.TubeGeometry(cv, 18, 0.035, 5, false); });

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V3 = new THREE.Vector3(), S3 = new THREE.Vector3();
/** 位置・拡大・回転(rx,ry,rz) → 行列 */
function mx(px = 0, py = 0, pz = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) { return new THREE.Matrix4().compose(V3.set(px, py, pz), Q.setFromEuler(E.set(rx, ry, rz)), S3.set(sx, sy, sz)); }

/* ---------- まとめ先（画質レベルごとに1つ） ---------- */
function newGroup() { return { P: [], N: [], C: [], A: [], I: [], n: 0 }; }
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
function emit(g, geo, m, o) {
  const pos = geo.attributes.position, nor = geo.attributes.normal; _nm.getNormalMatrix(m);
  const base = g.n;
  for (let i = 0; i < pos.count; i++) {
    _p.fromBufferAttribute(pos, i).applyMatrix4(m); _n.fromBufferAttribute(nor, i).applyMatrix3(_nm).normalize();
    const t = clamp((_p.y - o.baseY) / o.H, 0, 1);
    if (o.fixed) _c.copy(o.fixed); else _c.copy(o.c0).lerp(o.c1, o.flat ? 0.0 : Math.pow(t, 0.8));
    g.P.push(_p.x, _p.y, _p.z); g.N.push(_n.x, _n.y, _n.z); g.C.push(_c.r, _c.g, _c.b);
    g.A.push(o.sw ? o.sw * t : 0, o.ph, o.gl || 0, o.pat || 0);
  }
  if (geo.index) { const ix = geo.index.array; for (let i = 0; i < ix.length; i++) g.I.push(ix[i] + base); } else for (let i = 0; i < pos.count; i++) g.I.push(base + i);
  g.n += pos.count;
}
function toMesh(g, mat) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.N, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(g.C, 3)); geo.setAttribute('aA', new THREE.Float32BufferAttribute(g.A, 4));
  geo.setIndex(new THREE.BufferAttribute(g.n > 65000 ? new Uint32Array(g.I) : new Uint16Array(g.I), 1));
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.castShadow = true; return m;
}

/* ---------- 質感：やわらかいトゥーン（ねこと同じ、ふんわり影＋リムライト） ---------- */
export function makeReefMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uQ: U.uQ, uOcean: U.uOcean, uShallow: U.uShallow, uDeep: U.uDeep, uWK: U.uWK, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uTime; attribute vec3 aColor; attribute vec4 aA; varying vec3 vC; varying vec3 vN; varying vec3 vWP; varying vec4 vA; varying float vFD;
      void main(){ vec3 p = position; float w = aA.x;
        p.x += (sin(uTime * 1.25 + aA.y + p.y * 2.6) * 0.10 + sin(uTime * 2.3 + aA.y * 2.0 + p.y * 5.0) * 0.025) * w;
        p.z += cos(uTime * 1.0 + aA.y * 1.3 + p.y * 2.0) * 0.06 * w;
        vC = aColor; vN = normal; vWP = p; vA = aA;
        vec4 mv = viewMatrix * vec4(p, 1.0); vFD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uQ, uOcean; uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec3 vC; varying vec3 vN; varying vec3 vWP; varying vec4 vA; varying float vFD;
      ${NOISE_GLSL}${WATERFOG_GLSL}${CAUSTIC_GLSL}
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vWP);
        if (!gl_FrontFacing) N = -N;
        vec3 L = normalize(vec3(0.42, 0.80, 0.52));
        vec3 base = vC; float pat = vA.w;
        if (pat > 0.5 && pat < 1.5) { float s = smoothstep(0.62, 0.70, vnoise(vWP.xz * 8.0 + vWP.y * 6.0)); base = mix(base, mix(base, vec3(1.0), 0.55), s); }
        else if (pat > 1.5 && pat < 2.5) { float g = sin((vWP.x * 0.9 + vWP.z * 0.7) * 15.0 + vnoise(vWP.xy * 5.0 + vWP.z) * 7.0); base *= 0.84 + 0.16 * smoothstep(-0.35, 0.55, g); }
        else if (pat > 2.5 && pat < 3.5) { vec2 q = fract(vWP.xy * 5.5 + vWP.z * 3.0) - 0.5; float s = smoothstep(0.20, 0.14, length(q)); base = mix(base, mix(base, vec3(1.0), 0.6), s); }
        base *= 0.97 + 0.06 * vnoise(vWP.xz * 13.0 + vWP.y * 9.0);
        float ndl = dot(N, L) * 0.5 + 0.5;
        float ramp = smoothstep(0.20, 0.80, ndl);
        vec3 c = mix(base * vec3(0.52, 0.58, 0.88), base * vec3(1.02, 0.98, 0.94), ramp);
        c *= mix(0.78, 1.0, smoothstep(0.30, 0.85, vWP.y));
        float nv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - nv, 2.6);
        c += mix(vec3(1.0, 0.95, 0.9), base, 0.4) * smoothstep(0.35, 0.85, 1.0 - nv) * (1.0 - smoothstep(0.88, 1.0, 1.0 - nv)) * 0.20;
        c = mix(c, base * vec3(0.55, 0.45, 0.62), smoothstep(0.24, 0.05, nv) * 0.55);
        float gl = vA.z;
        vec3 R = reflect(-L, N); float sp = pow(max(dot(R, V), 0.0), 26.0);
        c += vec3(1.0) * sp * (0.10 + 0.9 * gl);
        float tw = pow(0.5 + 0.5 * sin(uTime * 2.6 + vA.y * 9.0 + vWP.x * 3.0), 10.0);
        c += vec3(1.0, 0.96, 0.9) * gl * tw * 0.9 * (0.3 + 0.7 * rim + 0.3 * sp);
        float dep = max(uOcean - vWP.y, 0.0);
        c *= absorbK(dep * 0.15);
        if (uQ > 0.5) { vec3 cs = causticRGB(vWP.xz * 0.40, uTime * 0.55, uQ) * 0.45; c += base * cs * clamp(N.y * 0.6 + 0.4, 0.0, 1.0) * absorbK(dep * 0.08) * step(vWP.y, uOcean); }
        c = mix(c, fogColor, smoothstep(fogNear, fogFar, vFD));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/* ---------- 飾りの種類（ローカル座標：底が y=0、半径と高さはおよそ 1） ---------- */
function makeBuilder(rnd) {
  const R = (a, b) => a + (b - a) * rnd();
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  let ctx = null;
  const part = (geo, lm, role = 'main', ex = {}) => {
    const m = ctx.M.clone().multiply(lm);
    const o = { baseY: ctx.baseY, H: ctx.H, ph: ctx.ph, c0: ctx.c0, c1: ctx.c1, sw: ex.sw ?? ctx.sw, gl: ex.gl, pat: ex.pat ?? ctx.pat, flat: ex.flat };
    if (role === 'tip') o.fixed = ctx.c1; else if (role === 'dark') o.fixed = ctx.c0.clone().multiplyScalar(0.55); else if (role === 'mid') o.fixed = ctx.c0.clone().lerp(ctx.c1, 0.5); else if (role instanceof THREE.Color) o.fixed = role; else if (typeof role === 'number') o.fixed = col(role);
    if (o.fixed && !ex.keepSway) o.sw = ex.sw ?? ctx.sw;
    emit(ctx.g, geo, m, o);
  };
  const B = {
    brain(s) { part(blob(2, (rnd() * 4) | 0, 0.10, 0.55), mx(0, 0.40, 0, 1, 0.72, 1), 'main', { pat: 2 }); for (let i = 0; i < 3; i++) { const a = R(0, 6.28); part(uSphere(8, 6), mx(Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8, 0.26, 0.2, 0.26), 'mid'); } },
    grapes(s) { const n = 11; for (let i = 0; i < n; i++) { const a = i * 2.4, rr = i === 0 ? 0 : 0.18 + 0.5 * Math.sqrt(i / n), h = 0.16 + 0.55 * (1 - rr * 1.1), sz = R(0.2, 0.3); part(uSphere(8, 6), mx(Math.cos(a) * rr, Math.max(sz * 0.7, h), Math.sin(a) * rr, sz), i % 3 === 0 ? 'tip' : 'main', { pat: 0 }); } part(uSphere(7, 4), mx(0, 0.15, 0, 0.7, 0.3, 0.7), 'dark'); },
    branch(s) {
      const arms = 4 + ((rnd() * 3) | 0);
      for (let k = 0; k < arms; k++) {
        const a = k / arms * 6.283 + R(-0.3, 0.3), lean = R(0.12, 0.7), len = R(0.7, 1.15), r0 = 0.17, ox = Math.cos(a) * 0.15, oz = Math.sin(a) * 0.15;
        const lm = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(-lean));
        const base = mx(ox, 0, oz); const T = base.clone().multiply(lm);
        part(uCyl(r0 * 0.62, r0, 8, 2), T.clone().multiply(mx(0, 0, 0, 1, len, 1)), 'main');
        part(uSphere(6, 4), T.clone().multiply(mx(0, len, 0, r0 * 0.66)), 'tip');
        if (rnd() < 0.8) { const f = R(0.45, 0.65), fa = pick([-1, 1]) * R(0.55, 0.9); const T2 = T.clone().multiply(mx(0, len * f, 0)).multiply(new THREE.Matrix4().makeRotationZ(fa)); const l2 = len * R(0.4, 0.55); part(uCyl(r0 * 0.5, r0 * 0.6, 7, 1), T2.clone().multiply(mx(0, 0, 0, 1, l2, 1)), 'main'); part(uSphere(8, 6), T2.clone().multiply(mx(0, l2, 0, r0 * 0.5)), 'tip'); }
      }
      part(uSphere(8, 6), mx(0, 0.06, 0, 0.42, 0.28, 0.42), 'dark');
    },
    fan(s) {
      const n = 7;
      for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.0, h = 0.82 - Math.abs(a) * 0.22; part(uSphere(8, 6), mx(Math.sin(a) * 0.42, 0.40 + Math.cos(a) * 0.30, 0, 0.17, h * 0.55, 0.09, 0, 0, -a), i % 2 ? 'main' : 'mid', { sw: 0.5 }); part(uSphere(6, 4), mx(Math.sin(a) * 0.95 * h, 0.40 + Math.cos(a) * 0.30 + h * 0.55 * Math.cos(a), 0, 0.13, 0.13, 0.1), 'tip', { sw: 0.5 }); }
      part(uCyl(0.12, 0.2, 7, 1), mx(0, 0, 0, 1, 0.5, 1), 'dark', { sw: 0 }); part(uSphere(8, 6), mx(0, 0.5, 0, 0.5, 0.2, 0.15), 'main', { sw: 0.3 });
    },
    tube(s) {
      const n = 5 + ((rnd() * 3) | 0);
      for (let i = 0; i < n; i++) { const a = i * 2.4 + R(0, 1), rr = i === 0 ? 0 : R(0.25, 0.6), h = R(0.5, 1.2) * (1 - rr * 0.35), r0 = R(0.14, 0.21), tilt = rr * 0.35; const T = mx(Math.cos(a) * rr, 0, Math.sin(a) * rr, 1, 1, 1, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
        part(uCyl(r0 * 0.9, r0 * 1.15, 9, 1), T.clone().multiply(mx(0, 0, 0, 1, h, 1)), 'main'); part(uTorus(0.28, 5, 10), T.clone().multiply(mx(0, h, 0, r0 * 0.95, r0 * 0.95, r0 * 0.95 * 1.0, Math.PI / 2, 0, 0)), 'tip'); part(uCyl(r0 * 0.86, r0 * 0.86, 9, 1), T.clone().multiply(mx(0, h - 0.01, 0, 1, 0.02, 1)), 'dark'); }
    },
    anemone(s) {
      part(uCyl(0.42, 0.58, 10, 1), mx(0, 0, 0, 1, 0.38, 1), 'dark', { sw: 0 }); part(uHemi(), mx(0, 0.38, 0, 0.42, 0.12, 0.42), 'dark', { sw: 0 });
      for (let ring = 0; ring < 2; ring++) { const n = ring ? 9 : 12, rr = ring ? 0.16 : 0.36, h = ring ? 0.78 : 0.62;
        for (let i = 0; i < n; i++) { const a = i / n * 6.283 + ring * 0.3, ou = ring ? 0.2 : 0.38; const T = mx(Math.cos(a) * rr, 0.36, Math.sin(a) * rr, 1, 1, 1, Math.sin(a) * ou, 0, -Math.cos(a) * ou);
          part(uCyl(0.055, 0.085, 5, 2), T.clone().multiply(mx(0, 0, 0, 1, h * R(0.85, 1.1), 1)), 'main', { sw: 1.3 }); part(uSphere(6, 4), T.clone().multiply(mx(0, h * 0.98, 0, 0.085)), 'tip', { sw: 1.3 }); } }
    },
    paw(s) {
      part(blob(2, (rnd() * 4) | 0, 0.07), mx(0, 0.52, 0, 0.9, 0.72, 0.8), 'main', { pat: 1 });
      const pk = 0xffc2d8; part(uSphere(8, 6), mx(0, 0.38, 0.62, 0.27, 0.2, 0.09), pk); [[-0.44, 0.74], [-0.16, 0.92], [0.16, 0.92], [0.44, 0.74]].forEach(([x, y]) => part(uSphere(8, 6), mx(x, y, 0.55, 0.11, 0.13, 0.07), pk));
    },
    boulder(s) { part(blob(2, (rnd() * 4) | 0, 0.09), mx(0, 0.5, 0, 1, 0.72, 0.9), 'main', { pat: 1 }); part(blob(2, 1, 0.1), mx(R(-0.7, -0.4), 0.2, R(0.2, 0.7), 0.4, 0.3, 0.35), 'mid', { pat: 1 }); if (rnd() < 0.6) part(blob(2, 2, 0.1), mx(R(0.4, 0.7), 0.16, R(0.3, 0.7), 0.3, 0.24, 0.28), 'main'); },
    heart(s) { part(uSphere(12, 8), mx(-0.36, 1.22, 0, 0.52, 0.5, 0.36), 'main', { flat: true }); part(uSphere(12, 8), mx(0.36, 1.22, 0, 0.52, 0.5, 0.36), 'main', { flat: true }); part(uCone(14), mx(0, 1.2, 0, 0.84, 1.15, 0.38, 0, 0, Math.PI), 'main', { flat: true }); part(uSphere(8, 6), mx(-0.5, 1.5, 0.28, 0.14, 0.1, 0.06), 'tip'); },
    chest(s) {
      const wood = 0xe8a77a, dk = 0xc07a52, gold = 0xffd75a;
      part(new THREE.BoxGeometry(1.5, 0.7, 0.9, 2, 2, 2), mx(0, 0.35, 0), wood); part(new THREE.BoxGeometry(1.56, 0.12, 0.96), mx(0, 0.06, 0), dk); part(new THREE.BoxGeometry(0.16, 0.74, 0.96), mx(-0.5, 0.35, 0), gold, { gl: 0.4 }); part(new THREE.BoxGeometry(0.16, 0.74, 0.96), mx(0.5, 0.35, 0), gold, { gl: 0.4 });
      const lid = cached('lid', () => { const g = new THREE.CylinderGeometry(0.46, 0.46, 1.5, 14, 1); g.rotateZ(Math.PI / 2); return g; });
      const Th = mx(0, 0.7, -0.42, 1, 1, 1, -0.75, 0, 0); // ちょうつがいを中心に開く
      part(lid, Th.clone().multiply(mx(0, 0.04, 0.42, 1, 0.55, 1)), wood); part(new THREE.BoxGeometry(0.16, 0.5, 1.0), Th.clone().multiply(mx(-0.5, 0.2, 0.42, 1, 1, 1)), gold, { gl: 0.4 }); part(new THREE.BoxGeometry(0.16, 0.5, 1.0), Th.clone().multiply(mx(0.5, 0.2, 0.42, 1, 1, 1)), gold, { gl: 0.4 });
      part(uSphere(8, 6), mx(0, 0.62, 0.48, 0.12, 0.13, 0.08), gold, { gl: 0.6 });
      for (let i = 0; i < 9; i++) part(uCyl(0.11, 0.11, 8, 1), mx(R(-0.5, 0.5), 0.66 + R(0, 0.08), R(-0.25, 0.25), 1, 0.045, 1, R(-0.3, 0.3), 0, R(-0.3, 0.3)), gold, { gl: 1 });
      part(uSphere(8, 6), mx(R(-0.3, 0.3), 0.74, 0.1, 0.1), 0xffe8f0, { gl: 1 }); part(uSphere(8, 6), mx(R(-0.3, 0.3), 0.72, -0.15, 0.08), 0xd8f6ff, { gl: 1 });
    },
    bowl(s) {
      part(bowlGeo(), mx(0, 0, 0, 1, 1, 1), 'main'); part(uTorus(0.045, 7, 20), mx(0, 0.5, 0, 0.88, 0.88, 0.88, Math.PI / 2, 0, 0), 'tip');
      for (let i = 0; i < 8; i++) { const a = i * 2.4; part(uSphere(6, 4), mx(Math.cos(a) * R(0.1, 0.45), 0.2 + R(0, 0.16), Math.sin(a) * R(0.1, 0.45), 0.12, 0.09, 0.12), pick([0xd99a66, 0xe9b27a, 0xc9824f])); }
      const pk = 0xfff0f6; part(uSphere(8, 6), mx(0, 0.22, 0.76, 0.14, 0.1, 0.05), pk); [[-0.2, 0.34], [-0.07, 0.4], [0.07, 0.4], [0.2, 0.34]].forEach(([x, y]) => part(uSphere(6, 4), mx(x, y, 0.72, 0.045, 0.05, 0.03), pk));
    },
    yarn(s) {
      part(uSphere(12, 8), mx(0, 0.5, 0, 0.5), 'main'); for (let i = 0; i < 5; i++) part(uTorus(0.07, 6, 18), mx(0, 0.5, 0, 0.5, 0.5, 0.5, R(0, 3), R(0, 3), R(0, 3)), 'tip');
      part(tubeGeo(), mx(0, 0, 0, 0.6, 0.6, 0.6, 0, 0, 0), 'tip');
    },
    clam(s) {
      part(uHemi(), mx(0, 0.3, 0, 0.7, 0.55, 0.55, Math.PI, 0, 0), 'main'); part(uTorus(0.12, 6, 18), mx(0, 0.3, 0, 0.7, 0.55, 0.55, Math.PI / 2, 0, 0), 'tip');
      part(uHemi(), mx(0, 0.34, -0.38, 0.7, 0.5, 0.5, -0.9, 0, 0), 'main'); part(uSphere(8, 6), mx(0, 0.34, 0.02, 0.25), 0xfff3f8, { gl: 1 }); part(uSphere(8, 6), mx(0, 0.28, 0.0, 0.52, 0.12, 0.4), 'tip');
    },
    scallop(s) { part(scallopGeo(), mx(0, 0.1, 0, 0.8, 1.3, 0.8, -0.9, 0, 0), 'main'); part(uCyl(0.25, 0.3, 7, 1), mx(0, 0.0, -0.08, 1, 0.12, 1, -0.4, 0, 0), 'tip'); },
    conch(s) {
      let y = 0.3, x = 0, z = 0; const n = 6; for (let i = 0; i < n; i++) { const a = i * 1.3, rr = 0.46 * Math.pow(0.78, i); part(uSphere(8, 6), mx(Math.cos(a) * 0.22 * (n - i) / n, y + i * 0.2, Math.sin(a) * 0.22 * (n - i) / n, rr, rr * 0.9, rr), i % 2 ? 'main' : 'mid'); part(uTorus(0.12, 5, 10), mx(Math.cos(a) * 0.22 * (n - i) / n, y + i * 0.2 - 0.04, Math.sin(a) * 0.22 * (n - i) / n, rr * 1.0, rr, rr, Math.PI / 2, 0, 0), 'tip'); }
      part(uSphere(8, 6), mx(0.35, 0.22, 0.28, 0.42, 0.28, 0.32, 0, 0.6, 0), 'tip'); part(uCone(7), mx(0, 1.18, 0, 0.1, 0.25, 0.1), 'tip');
    },
    starfish(s) { part(starGeo(), mx(0, 0.0, 0, 0.95, 1, 0.95, 0.05, R(0, 6.28), 0), 'main', { pat: 3 }); part(uSphere(8, 6), mx(0, 0.3, 0, 0.12, 0.08, 0.12), 'tip'); },
    urchin(s) {
      part(uSphere(10, 7), mx(0, 0.4, 0, 0.36, 0.3, 0.36), 'main'); const n = 20;
      for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996; const d = new THREE.Vector3(Math.cos(a) * rr, y * 0.85 + 0.15, Math.sin(a) * rr).normalize(); if (d.y < -0.3) continue;
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); const e = new THREE.Euler().setFromQuaternion(q);
        part(uCone(6), mx(d.x * 0.3, 0.4 + d.y * 0.26, d.z * 0.3, 0.05, 0.4, 0.05, e.x, e.y, e.z), 'mid'); part(uSphere(5, 3), mx(d.x * (0.3 + 0.4), 0.4 + d.y * (0.26 + 0.34), d.z * 0.7, 0.05), 'tip'); }
    },
    glass(s) { const n = 3 + ((rnd() * 3) | 0); for (let i = 0; i < n; i++) { part(uSphere(6, 4), mx(R(-0.6, 0.6), 0.08, R(-0.5, 0.5), R(0.12, 0.2), R(0.07, 0.1), R(0.12, 0.2), 0, R(0, 3), 0), pick([0x9ff0d6, 0xffb8d6, 0xa9d8ff, 0xffe7a0, 0xd6c0ff, 0x8fe9f0]), { gl: 0.75 }); } },
  };
  const api = { B, begin(c) { ctx = c; }, R, pick };
  return api;
}

/** かわいい海底をつくる。画質レベル 0〜3 のメッシュ（上のレベルほど飾りが多い）を返す。 */
export function buildReef({ U, hx, zNear, zFar, floorY, decor, rnd, sandHalfW }) {
  const bld = makeBuilder(rnd);
  const mat = makeReefMaterial(U);
  const groups = [newGroup(), newGroup(), newGroup(), newGroup()];
  const depthLen = zNear - zFar;
  const items = [];
  const place = (type, x, z, s, level, o = {}) => {
    const far = clamp((zNear - z) / depthLen, 0, 1);
    s *= 1 + far * 1.1; // 遠くのものは少し大きく（遠くでも見えるように）
    const pal = PAL[o.pal || PAL_KEYS[(rnd() * PAL_KEYS.length) | 0]];
    const yaw = o.yaw ?? (rnd() - 0.5) * 0.9;
    const sw = o.sw ?? 0;
    bld.begin({ g: groups[level], M: new THREE.Matrix4().compose(new THREE.Vector3(x, floorY - 0.04, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(s, s * (o.sy || 1), s)), c0: col(pal[0]).multiplyScalar(0.92), c1: col(pal[0]).lerp(col(pal[1]), 0.55), baseY: floorY - 0.04, H: (o.H || 1.1) * s, ph: rnd() * 6.28, sw, pat: o.pat || 0 });
    const t0 = groups[level].I.length; bld.B[type](s);
    items.push({ type, x, z, s, level, tris: (groups[level].I.length - t0) / 3 });
  };
  const rotate = (a, i) => a[i % a.length];
  /* --- 1) 物理の岩・サンゴと同じ位置（泳ぎの当たりと同じ大きさ）--- */
  const rocks = decor.filter((d) => d.type === 'rock'), corals = decor.filter((d) => d.type === 'coral');
  const rockKinds = ['paw', 'boulder', 'chest', 'boulder', 'bowl', 'paw', 'yarn', 'boulder', 'paw'], rockPals = ['lav', 'mint', 'peach', 'pink', 'rose', 'sky', 'butter', 'grape', 'aqua'];
  const coralKinds = ['brain', 'branch', 'fan', 'tube', 'branch'], coralPals = ['pink', 'lav', 'mint', 'peach', 'rose'];
  rocks.forEach((d, i) => { const k = rotate(rockKinds, i); place(k, d.x, d.z, d.r * (k === 'chest' ? 0.85 : k === 'bowl' ? 0.9 : k === 'yarn' ? 1.0 : 1.05), 0, { pal: rotate(rockPals, i), H: k === 'chest' ? 1.0 : 1.1, yaw: k === 'paw' || k === 'chest' || k === 'bowl' ? (rnd() - 0.5) * 0.5 : undefined, pat: k === 'boulder' ? 1 : 0 }); });
  corals.forEach((d, i) => { const k = rotate(coralKinds, i); place(k, d.x, d.z, d.r * 1.1, 0, { pal: rotate(coralPals, i), H: 1.2, sw: 0, pat: k === 'brain' ? 2 : 0 }); });
  const taken = decor.map((d) => ({ x: d.x, z: d.z, r: d.r * 1.3 }));

  /* --- 2) 奥行き全体にちらす飾り（左右に多く、まん中は低くて小さいものだけ）--- */
  const N = 330, NEAR_N = 95; // 手前（カメラ側）にも飾って、画面の下まで海底をにぎやかに
  const sideTypes = [['branch', 3], ['brain', 2], ['tube', 3], ['fan', 2.5], ['anemone', 3.2], ['grapes', 2], ['boulder', 1.6], ['paw', 0.7], ['heart', 0.7], ['clam', 1.4], ['urchin', 1.4], ['scallop', 1.3], ['conch', 1.2], ['starfish', 1.8], ['glass', 1.4], ['chest', 0.25], ['bowl', 0.2], ['yarn', 0.3]];
  const midTypes = [['starfish', 3], ['scallop', 2], ['glass', 2.5], ['clam', 2], ['conch', 1.6], ['urchin', 1.6], ['grapes', 0.8], ['anemone', 0.7]];
  const wpick = (list) => { let t = 0; for (const [, w] of list) t += w; let r = rnd() * t; for (const [k, w] of list) { r -= w; if (r <= 0) return k; } return list[0][0]; };
  const SZ = { branch: [0.55, 1.0], brain: [0.4, 0.8], tube: [0.45, 0.85], fan: [0.55, 1.0], anemone: [0.45, 0.85], grapes: [0.4, 0.7], boulder: [0.4, 0.9], paw: [0.5, 0.8], heart: [0.4, 0.7], clam: [0.3, 0.5], urchin: [0.35, 0.55], scallop: [0.3, 0.5], conch: [0.3, 0.5], starfish: [0.3, 0.55], glass: [0.5, 0.8], chest: [0.5, 0.65], bowl: [0.4, 0.55], yarn: [0.35, 0.5] };
  const SWAY = { anemone: 1, fan: 1 };
  const cand = [];
  let tries = 0;
  while (cand.length < N && tries++ < N * 12) {
    const side = rnd() < 0.5 ? -1 : 1;
    const u = Math.pow(rnd(), 0.75); // 外側ほど多め
    const near = cand.length >= N - NEAR_N;
    const mid = rnd() < (near ? 0.14 : 0.2); // まん中（泳ぐ中央）は少しだけ、低いものだけ
    const ax = near ? (mid ? 0.5 + rnd() * 1.2 : 1.6 + Math.pow(rnd(), 0.8) * 9) : mid ? rnd() * hx * 0.32 : hx * 0.28 + u * (sandHalfW - hx * 0.28 - 0.8);
    const x = side * ax, z = near ? zNear + 1.5 + rnd() * 18 : zNear + 1.5 - (depthLen + 1) * Math.pow(rnd(), 0.9);
    const type = wpick(mid ? midTypes : sideTypes);
    const [a, b] = SZ[type]; let s = (a + (b - a) * rnd()) * 1.2; if (mid) s *= 0.8;
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + s * 0.8)) continue;
    taken.push({ x, z, r: s * 0.5 });
    cand.push({ type, x, z, s, mid, near });
  }
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  cand.forEach((c, i) => { const f = i / cand.length; let level = f < 0.24 ? 0 : f < 0.50 ? 1 : f < 0.76 ? 2 : 3; if (c.near) { const r = rnd(); level = r < 0.35 ? 0 : r < 0.7 ? 1 : r < 0.9 ? 2 : 3; } const upright = ['chest', 'bowl', 'paw', 'heart', 'clam', 'scallop'].includes(c.type); place(c.type, c.x, c.z, c.s, level, { sw: SWAY[c.type] ? 1 : 0, pat: ['brain'].includes(c.type) ? 2 : (c.type === 'boulder' ? 1 : (c.type === 'starfish' ? 3 : 0)), yaw: upright ? (rnd() - 0.5) * 0.7 : undefined, H: c.type === 'heart' ? 1.9 : 1.1 }); });

  const meshes = groups.map((g) => toMesh(g, mat));
  return { meshes, items, material: mat, stats: groups.map((g) => g.I.length / 3) };
}
