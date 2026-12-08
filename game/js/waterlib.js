// 猫ベンチ — 水まわりの共通 GLSL と色（空・水の色・吸収・コースティクス・ノイズ）。描画専用。
import * as THREE from './vendor/three.module.min.js';

/** 水の色（sRGB の16進で書き、THREE.Color が作業用の線形に直す）。浅いほど明るい緑がかった青、深いほど青。 */
export const WATER = {
  shallow: new THREE.Color(0x86ecea),
  deep: new THREE.Color(0x2f9bc8),
  k: 0.30, // 深さ k で色がdeepに近づく速さ
  /** 水面から depth だけ下の「遠くの水の色」（ドームと霧の色をそろえる） */
  at(depth, out = new THREE.Color()) { return out.copy(this.deep).lerp(this.shallow, Math.exp(-depth * this.k)); },
};

export const NOISE_GLSL = /* glsl */`
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float fbm(vec2 p, int oct){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { if (i >= oct) break; s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

/** 空：地平のもや→青、雲（地平面に投影）、太陽（HDR）。d は上向きが +y の方向（地平 e=0） */
export const SKY_GLSL = /* glsl */`
const vec3 SUN_DIR = vec3(0.3081, 0.2900, -0.9062);
vec3 sky3(vec3 d, float t, float q){
  float e = clamp(d.y, 0.0, 1.0);
  vec3 hor = vec3(0.62, 0.82, 0.97), mid = vec3(0.14, 0.44, 0.90), zen = vec3(0.05, 0.24, 0.72);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, e));
  c = mix(c, zen, smoothstep(0.18, 0.95, e));
  float sd = max(dot(d, SUN_DIR), 0.0);
  c += vec3(1.0, 0.80, 0.52) * pow(sd, 5.0) * 0.16 + vec3(1.0, 0.88, 0.66) * pow(sd, 70.0) * 0.55;
  if (q > 0.5) {
    vec2 cuv = d.xz / (e + 0.10) * 0.62 + vec2(t * 0.012, 0.0);
    int oct = q > 2.5 ? 5 : (q > 1.5 ? 4 : 3);
    float n = fbm(cuv, oct);
    float cov = smoothstep(0.50, 0.80, n) * smoothstep(0.015, 0.16, e);
    float s2 = fbm(cuv + vec2(-0.07, 0.05), oct);
    float shade = clamp(0.60 + (n - s2) * 4.0, 0.0, 1.0);
    vec3 cc = mix(vec3(0.50, 0.58, 0.72), vec3(1.05, 1.02, 0.98), shade);
    cc += vec3(1.0, 0.85, 0.6) * pow(sd, 8.0) * 0.5;
    c = mix(c, cc, cov * 0.9);
  }
  if (q > 0.5) { c += vec3(1.0, 0.93, 0.78) * smoothstep(0.9988, 0.9996, sd) * 7.0; }
  return c;
}
`;

/** 水中の光：吸収（赤が先に消える）と、遠くの水の色 */
export const WATERFOG_GLSL = /* glsl */`
uniform vec3 uShallow; uniform vec3 uDeep; uniform float uWK;
vec3 waterFog(float depth){ return mix(uDeep, uShallow, exp(-depth * uWK)); }
vec3 absorbK(float depth){ return exp(-vec3(0.145, 0.046, 0.026) * depth); }
`;

/** コースティクス（水底や猫にゆれる光）。2〜3回の反復。 */
export const CAUSTIC_GLSL = /* glsl */`
float caustic1(vec2 uv, float time, int it){
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0; vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) { if (n >= it) break; float t = time * (1.0 - (3.5 / float(n + 1))); i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x)); c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten))); }
  c /= float(it); c = 1.17 - pow(c, 1.4); return pow(abs(c), 6.0);
}
// q>=3 は赤・緑・青をすこしずらして虹のふちどり
vec3 causticRGB(vec2 uv, float time, float q){
  if (q > 2.5) return vec3(caustic1(uv, time, 3), caustic1(uv * 1.005 + 0.004, time * 1.004, 3), caustic1(uv * 1.011 + 0.009, time * 1.008, 3));
  float c = caustic1(uv, time, q > 1.5 ? 3 : 2); return vec3(c);
}
`;

/** 手続きテクスチャ用：折り返すノイズ（CPU） */
export function tileNoise(size, freq, seed) {
  const g = (freq + 1) * (freq + 1), lat = new Float32Array(g);
  let s = seed | 0 || 1; const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223 | 0; s ^= s >>> 13; return ((s >>> 0) % 100000) / 100000; };
  for (let j = 0; j < freq; j++) for (let i = 0; i < freq; i++) lat[j * (freq + 1) + i] = rnd();
  for (let j = 0; j <= freq; j++) lat[j * (freq + 1) + freq] = lat[j * (freq + 1)];
  for (let i = 0; i <= freq; i++) lat[freq * (freq + 1) + i] = lat[i];
  const out = new Float32Array(size * size), k = freq / size;
  for (let y = 0; y < size; y++) {
    const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < size; x++) {
      const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
      const a = lat[y0 * (freq + 1) + x0], b = lat[y0 * (freq + 1) + x0 + 1], c = lat[(y0 + 1) * (freq + 1) + x0], d = lat[(y0 + 1) * (freq + 1) + x0 + 1];
      out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}
export function fbmTile(size, baseFreq, oct, seed) {
  const out = new Float32Array(size * size); let amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = tileNoise(size, baseFreq << o, seed + o * 101);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
/** 高さ → 法線（RG に x,z のかたむき。B は 1）。折り返し */
export function heightToNormalRG(h, size, strength) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const xl = h[y * size + ((x + size - 1) % size)], xr = h[y * size + ((x + 1) % size)];
    const yu = h[((y + size - 1) % size) * size + x], yd = h[((y + 1) % size) * size + x];
    const nx = (xl - xr) * strength, ny = (yu - yd) * strength;
    const l = Math.hypot(nx, ny, 1);
    const o = (y * size + x) * 4;
    d[o] = Math.round((nx / l * 0.5 + 0.5) * 255); d[o + 1] = Math.round((ny / l * 0.5 + 0.5) * 255); d[o + 2] = Math.round((1 / l * 0.5 + 0.5) * 255); d[o + 3] = 255;
  }
  return d;
}
