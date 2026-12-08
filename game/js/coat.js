// 猫ベンチ — 毛なみ・もようのシェーダー（3000デザイン共通）。柄IDは designs.js の PAT と一致させる。
export const COAT_GLSL = /* glsl */`
float gMetal = 0.0; vec3 gEm = vec3(0.0);
const vec3 HC = vec3(0.0, 0.22, 0.05);
const vec3 BC = vec3(0.0, -0.28, -0.02);
float lum3(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hsh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 hsh3(vec3 p){ return vec3(hsh(p), hsh(p + 17.3), hsh(p + 41.7)); }
float fbm2(vec3 p){ return noise(p) * 0.65 + noise(p * 2.3 + 7.1) * 0.35; }
vec3 hueRGB(float h){ return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec3 srgbLin(vec3 c){ return pow(c, vec3(2.2)); }
// 3D のてん。x=最近点まで y=2番目 z=セルのID
vec3 cell3(vec3 q){
  vec3 b = floor(q - 0.5); float f1 = 9.0, f2 = 9.0, id = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    vec3 o = vec3(mod(fk, 2.0), mod(floor(fk * 0.5), 2.0), floor(fk * 0.25));
    vec3 c = b + o; vec3 r = hsh3(c);
    float d = length(c + 0.15 + r * 0.7 - q);
    if (d < f1) { f2 = f1; f1 = d; id = r.x; } else if (d < f2) f2 = d;
  }
  return vec3(f1, f2, id);
}
float ell(vec3 p, vec3 c, vec3 r, float soft){ return smoothstep(1.0, 1.0 - soft, length((p - c) / r)); }
vec2 uvp(vec3 p, bool head){
  vec3 d = p - (head ? HC : BC); vec3 a = abs(d);
  if (a.z >= a.x && a.z >= a.y) return vec2(p.x, p.y) + vec2(0.0, 0.0);
  if (a.x >= a.y) return vec2(p.z * sign(d.x), p.y) + vec2(3.3, 0.0);
  return vec2(p.x, p.z * sign(d.y)) + vec2(0.0, 5.1);
}
float fzone(vec3 p){
  float z = smoothstep(0.16, 0.40, p.z);
  float e = length(vec2(p.x / 0.50, (p.y - 0.12) / 0.34));
  return z * (1.0 - smoothstep(0.72, 1.08, e));
}
float heartM(vec2 q){ float X = q.x * 3.0, Y = (q.y + 0.04) * 3.0; float a = X * X + Y * Y - 1.0; float f = a * a * a - X * X * Y * Y * Y; return smoothstep(0.06, -0.06, f); }
float starM(vec2 q){ float a = atan(q.y, q.x), r = length(q); float R = mix(0.15, 0.42, pow(0.5 + 0.5 * cos(5.0 * (a - 1.5708)), 1.9)); return smoothstep(R, R - 0.045, r); }
float flowerM(vec2 q){ float a = atan(q.y, q.x), r = length(q); float R = 0.19 + 0.15 * cos(5.0 * (a - 1.5708)); return smoothstep(R, R - 0.04, r); }
float sakuraM(vec2 q){ float a = atan(q.y, q.x), r = length(q); float R = 0.20 + 0.15 * cos(5.0 * (a - 1.5708)); R -= 0.075 * smoothstep(0.30, 0.0, abs(sin(2.5 * (a - 1.5708)))); return smoothstep(R, R - 0.04, r); }
// v39: かわいいモチーフ（肉球・くも・さかな・おかし）。目玉に見える点は入れない
float dsk(vec2 q, vec2 c, float r){ return smoothstep(r, r - 0.035, length(q - c)); }
float pawM(vec2 q){ q.y += 0.03; float m = smoothstep(1.0, 0.86, length((q - vec2(0.0, -0.08)) / vec2(0.17, 0.135)));
  m = max(m, dsk(q, vec2(-0.175, 0.09), 0.065)); m = max(m, dsk(q, vec2(-0.062, 0.175), 0.068)); m = max(m, dsk(q, vec2(0.062, 0.175), 0.068)); m = max(m, dsk(q, vec2(0.175, 0.09), 0.065)); return m; }
float cloudM(vec2 q){ float m = max(max(dsk(q, vec2(-0.15, -0.03), 0.12), dsk(q, vec2(0.0, 0.05), 0.165)), dsk(q, vec2(0.16, -0.02), 0.125));
  vec2 b = abs(q - vec2(0.0, -0.07)) - vec2(0.17, 0.08); m = max(m, smoothstep(0.035, 0.0, length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.0)); return m; }
float fishM(vec2 q){ float m = smoothstep(1.0, 0.84, length((q - vec2(-0.06, 0.0)) / vec2(0.21, 0.125)));
  float tx = q.x - 0.12; float tail = smoothstep(0.02, -0.01, abs(q.y) - tx * 0.95) * smoothstep(0.30, 0.27, q.x) * step(0.10, q.x); return max(m, tail); }
float sweetM(vec2 q){ float m = dsk(q, vec2(0.0), 0.14); float ax = abs(q.x);
  float w = smoothstep(0.02, -0.01, abs(q.y) - (ax - 0.08) * 0.85) * smoothstep(0.30, 0.27, ax) * step(0.11, ax); return max(m, w); }
float moonM(vec2 q){ float a = smoothstep(0.31, 0.27, length(q)); float b = smoothstep(0.27, 0.23, length(q - vec2(0.13, 0.07))); return clamp(a - b, 0.0, 1.0); }

// 白斑（くつした・タキシード・ハチワレ・ロケット・ぶち）。1=白
float whiteSpot(vec3 p, int part, int wt, float sd, float fz){
  if (wt == 0) return 0.0;
  bool head = part == 1, body = part == 0, paw = part == 4;
  float w = noise(p * 5.0 + sd * 9.0) - 0.5;
  float m = 0.0;
  float socks = paw ? smoothstep(-0.56, -0.68, -(p.y) * -1.0) : 0.0;
  socks = paw ? smoothstep(-0.56, -0.70, p.y) : 0.0;
  if (wt == 1) return socks;
  // v39: 胸の白を首まわりいっぱいにすると「首輪の境目」に見えるので、首の下ですぼまる涙形のよだれかけに
  float bib = body ? smoothstep(0.0, 0.2, p.z + w * 0.1) * smoothstep(0.12, -0.14, p.y + w * 0.12) * smoothstep(0.44, 0.24, abs(p.x) + max(p.y + 0.12, 0.0) * 1.3) : 0.0;
  float belly = body ? smoothstep(-0.42, -0.62, p.y) : 0.0;
  float chin = head ? smoothstep(0.34, 0.20, p.z) * 0.0 + smoothstep(0.10, -0.03, p.y + w * 0.05) * smoothstep(0.16, 0.34, p.z) * smoothstep(0.50, 0.34, abs(p.x)) : 0.0;
  float tux = max(max(bib, belly), max(chin, socks));
  if (wt == 2) return tux;
  if (wt == 3) { // ハチワレ
    float v = head ? smoothstep(0.03, -0.03, p.y - (0.42 - abs(p.x) * 1.9) + w * 0.06) * smoothstep(0.1, 0.3, p.z) : 0.0;
    return max(max(v, max(bib, belly)), max(socks, 0.0));
  }
  if (wt == 4) { // ロケット（鼻すじの白）
    float bz = head ? smoothstep(0.115, 0.07, abs(p.x) + w * 0.03 - 0.0) * smoothstep(0.12, 0.34, p.z) * smoothstep(0.62, 0.50, p.y) : 0.0;
    return max(max(bz, max(chin, bib * 0.9)), max(belly, socks));
  }
  // ぶち
  float pa = smoothstep(0.50, 0.58, noise(p * 2.4 + sd * 13.0) + w * 0.12) * (1.0 - fz * 0.95);
  return max(max(pa, max(chin, socks)), max(bib * 0.7, belly));
}
// 縞（頭・耳・脚・しっぽ）
float tabbyMarks(vec3 p, int part, float f, float wob, float tl){
  float m = 0.0;
  if (part == 1) {
    float sf = 0.5 + 0.5 * sin(p.x * 21.0 * f + wob * 0.5);
    float top = smoothstep(0.40, 0.58, p.y) * smoothstep(-0.2, 0.15, p.z + 0.1);
    m = smoothstep(0.62, 0.78, sf) * top;
    float cx = smoothstep(0.44, 0.54, abs(p.x));
    m = max(m, smoothstep(0.024, 0.008, abs(p.y - 0.15 - (abs(p.x) - 0.5) * 0.25)) * cx * 0.9);
    m = max(m, smoothstep(0.022, 0.008, abs(p.y - 0.06 - (abs(p.x) - 0.5) * 0.25)) * cx * 0.8);
  } else if (part == 4) {
    m = smoothstep(0.62, 0.78, 0.5 + 0.5 * sin(p.y * 26.0)) * smoothstep(-0.58, -0.64, p.y) * smoothstep(-0.86, -0.78, p.y);
  } else if (part == 3) {
    m = smoothstep(0.50, 0.66, 0.5 + 0.5 * sin(tl * 24.0 - 0.8)) * smoothstep(0.05, 0.18, tl);
    m = max(m, smoothstep(0.80, 0.92, tl));
  } else if (part == 2) {
    m = 0.0;
  }
  return m;
}

vec3 coat(vec3 p, int part, int pat, int wt, int tip){
  gEm = vec3(0.0); gMetal = 0.0;
  vec3 C1 = vC1, C2 = vC2, C3 = vC3;
  float sc = vDes.x, am = vDes.y, sd = vDes.z, f = 1.0 / sc;
  bool head = part == 1, ear = part == 2, tail = part == 3, paw = part == 4, body = part == 0;
  float fz = head ? fzone(p) : 0.0;
  // v39: ぶち系用の広い顔ゾーン（目・ほっぺまで）。片目だけ黒いブチ＝こわい、を防ぐ
  float fzW = head ? smoothstep(-0.05, 0.30, p.z) * (1.0 - smoothstep(0.80, 1.05, length(vec2(p.x / 0.66, (p.y - 0.12) / 0.44)))) : 0.0;
  vec3 W = vec3(0.97, 0.95, 0.92);
  vec3 col = C1;
  float tl = tail ? clamp((-p.z - 0.45) / 0.62, 0.0, 1.0) : 0.0;
  float wob = (noise(p * 3.0 + sd * 5.0) - 0.5) * 1.1;
  float muz = head ? smoothstep(0.30, 0.10, length((p - vec3(0.0, 0.03, 0.52)) * vec3(1.0, 1.5, 0.9))) : 0.0;
  float chin = head ? smoothstep(0.03, -0.14, p.y) * smoothstep(0.12, 0.40, p.z) : 0.0;
  float chest = body ? smoothstep(0.0, 0.25, p.z) * smoothstep(0.08, -0.22, p.y) * smoothstep(0.46, 0.26, abs(p.x) + max(p.y + 0.14, 0.0) * 1.2) : 0.0; // v39: 首の下ですぼめる（首輪の境目に見えないように）
  float belly = body ? smoothstep(-0.34, -0.60, p.y) : 0.0;
  float light = max(max(muz, chin * 0.9), max(chest * 0.8, belly * 0.8));
  float upper = smoothstep(-0.25, 0.45, p.y);

  if (pat == 1) { // 無地：やわらかい陰影と明るいマズル
    col = mix(C1, C3, 0.34 * am * upper * (head ? 0.5 : 1.0));
    col = mix(col, C2, light * 0.55);
    if (tail) col = mix(col, C3, smoothstep(0.55, 1.0, tl) * 0.35 * am);
  }
  else if (pat == 2) { // サバトラ（細い縞）
    float sb = 0.5 + 0.5 * sin(p.z * 13.0 * f + wob + p.y * 2.0);
    float thick = mix(0.80, 0.62, am);
    float m = smoothstep(thick, thick + 0.12, sb) * smoothstep(-0.62, -0.12, p.y) * (body ? 1.0 : 0.0);
    m = max(m, tabbyMarks(p, part, f, wob, tl));
    m *= 1.0 - fz;
    col = mix(C1, C3, light * 0.85);
    col = mix(col, C2, m * (0.55 + 0.45 * am));
    if (ear) col = mix(col, C2, 0.28);
  }
  else if (pat == 3) { // クラシック（うずまき）
    vec3 d = p - vec3(sign(p.x) * 0.42, -0.28, -0.05);
    float r = length(vec2(d.y * 1.15, d.z));
    float ring = 0.5 + 0.5 * sin(r * 24.0 * f + wob * 1.6);
    float m = smoothstep(0.60, 0.76, ring) * smoothstep(0.52, 0.30, r) * (body ? 1.0 : 0.0);
    m = max(m, smoothstep(0.10, 0.05, abs(p.x)) * smoothstep(-0.05, 0.12, p.y) * (body ? 1.0 : 0.0));
    m = max(m, tabbyMarks(p, part, f, wob, tl));
    m *= 1.0 - fz;
    col = mix(C1, C3, light * 0.85);
    col = mix(col, C2, m * (0.55 + 0.4 * am));
    if (ear) col = mix(col, C2, 0.25);
  }
  else if (pat == 4) { // 斑点トラ
    vec3 c = cell3(p * 3.7 * f + sd * 11.0);
    float rad = 0.20 + 0.10 * c.z;
    float m = smoothstep(rad, rad - 0.07, c.x) * step(0.35 - am * 0.3, c.z) * (body || tail ? 1.0 : 0.0);
    m *= smoothstep(-0.62, -0.18, p.y) * (tail ? 1.0 : 1.0);
    m = max(m, tabbyMarks(p, part, f, wob, tl) * (tail ? 0.8 : 1.0));
    m *= 1.0 - fz;
    col = mix(C1, C3, light * 0.85);
    col = mix(col, C2, m * (0.6 + 0.4 * am));
  }
  else if (pat == 5) { // ティックド（アビシニアン風）
    float t = noise(p * 24.0);
    col = mix(C1, C2, smoothstep(0.35, 0.80, t) * 0.16 * (0.7 + am * 0.6)); // v39: ざらざら感を弱める
    col = mix(col, C2, 0.38 * smoothstep(-0.1, 0.5, p.y) * am * (head ? 0.5 : 1.0));
    col = mix(col, C3, light * 0.85);
    if (ear) col = mix(col, C2, 0.55);
    if (tail) col = mix(col, C2, smoothstep(0.55, 0.95, tl) * 0.85);
  }
  else if (pat == 6) { // バイカラー
    float wamt = am;
    float yb = mix(-0.55, -0.16, wamt); // v39: 白を首の高さまで上げない（首輪の境目に見える）
    float warp = (noise(p * 3.0 + sd * 7.0) - 0.5) * 0.22;
    float cm = 1.0;
    if (body) {
      cm = smoothstep(yb - 0.07, yb + 0.07, p.y + warp);
      cm *= 1.0 - smoothstep(0.08, 0.34, p.z) * smoothstep(0.20, -0.12, p.y) * smoothstep(0.44, 0.24, abs(p.x) + max(p.y + 0.12, 0.0) * 1.3) * wamt;
    } else if (head) {
      float blaze = smoothstep(0.14, 0.085, abs(p.x) + warp * 0.2) * smoothstep(0.12, 0.34, p.z) * smoothstep(0.78, 0.55, p.y);
      float lowf = smoothstep(0.08 + 0.25 * (wamt - 0.3), -0.02 + 0.25 * (wamt - 0.3), p.y + warp * 0.2) * smoothstep(0.10, 0.40, p.z);
      cm = 1.0 - max(blaze, lowf);
    } else if (paw) { cm = 0.0; }
    else if (tail) { cm = 1.0; }
    col = mix(C3, C1, cm);
  }
  else if (pat == 7) { // ヴァン（耳としっぽだけ色）
    float capY = 0.46 - (sc - 1.0) * 0.14;
    float cm = 0.0;
    if (head) cm = smoothstep(capY - 0.04, capY + 0.07, p.y + (noise(p * 4.0 + sd * 3.0) - 0.5) * 0.12) * (1.0 - smoothstep(0.30, 0.55, p.z) * 0.9);
    else if (ear) cm = 1.0;
    else if (tail) cm = 1.0 - smoothstep(0.0, 0.12, tl) * 0.5;
    else if (body) cm = am > 0.7 ? ell(p, vec3(0.28 * (sd > 0.5 ? 1.0 : -1.0), 0.05, -0.32), vec3(0.2, 0.17, 0.2), 0.5) : 0.0;
    col = mix(C3, C1, cm);
  }
  else if (pat == 8) { // みけ（三毛）
    vec3 q = p * 2.1 * f + sd * 17.0;
    float a = fbm2(q) + 0.22 * smoothstep(-0.3, 0.45, p.y) - 0.14;
    float b = fbm2(q * 0.95 + vec3(5.2, 1.3, 7.7)) + 0.22 * smoothstep(-0.3, 0.45, p.y) - 0.14;
    a -= max(fz * 1.3, fzW * 0.9) + chest * 0.3 + (paw ? 0.5 : 0.0) + belly * 0.4; b -= max(fz * 1.3, fzW * 0.9) + chest * 0.3 + (paw ? 0.5 : 0.0) + belly * 0.4; // v39: 目にかかる片側だけのブチを無くす
    if (tail) { a += 0.28; b += 0.12; }
    float mo = smoothstep(0.50, 0.55, a);
    float mb = smoothstep(0.52, 0.57, b) * (1.0 - mo);
    col = C3; col = mix(col, C1, mo); col = mix(col, C2, mb);
    if (ear) col = (p.x * (sd > 0.5 ? 1.0 : -1.0) > 0.0) ? C1 : C2;
  }
  else if (pat == 9) { // サビ（べっ甲）
    // v39: 細かいまだらは「汚れ」に見えるので、大きくなめらかなパッチ＋明るい顔に
    float n1 = noise(p * 2.6 * f + sd * 13.0), n3 = noise(p * 1.5 * f + 9.0);
    float dk = smoothstep(0.48, 0.56, n1 * 0.6 + n3 * 0.4) * (1.0 - max(fz, fzW)) * (1.0 - chest * 0.6);
    col = mix(C1, C2, dk * (0.55 + 0.3 * am));
    col = mix(col, C3, max(muz, chin * 0.8) * 0.6);
    if (ear) col = mix(C1, C2, step(0.0, p.x * (sd > 0.5 ? 1.0 : -1.0)));
  }
  else if (pat == 10) { // ポイント（シャム系）
    float pm = 0.0;
    if (head) pm = smoothstep(0.40, 0.12, length((p - vec3(0.0, 0.0, 0.50)) * vec3(1.0, 1.3, 0.8))) * 0.7; // v39: 目のまわりは暗くしない（鼻先だけ）
    else if (ear) pm = 1.0;
    else if (paw) pm = smoothstep(-0.52, -0.66, p.y) * 0.0 + 1.0;
    else if (tail) pm = smoothstep(0.0, 0.30, tl) * 0.85 + 0.15;
    float shade = 0.40 * smoothstep(-0.2, 0.35, p.y) * (body ? 1.0 : 0.5);
    col = mix(C1, C3, shade);
    float lynx = sc > 0.5 ? 1.0 : 0.0;
    vec3 pcol = C2;
    if (lynx > 0.5) { float m = tabbyMarks(p, part, 1.0, wob, tl); pcol = mix(C2, C2 * 0.62, m * 0.8); }
    col = mix(col, pcol, pm);
    if (wt == 1) col = mix(col, W, whiteSpot(p, part, 1, sd, fz));
    if (wt == 3 && (head || paw)) { float v = head ? smoothstep(0.04, -0.04, p.y - (0.32 - abs(p.x) * 1.9)) * smoothstep(0.1, 0.3, p.z) : 0.0; col = mix(col, C1, max(v * 0.0, 0.0)); }
  }
  else if (pat == 11) { // シェーデッド／スモーク
    float t = smoothstep(-0.55, 0.45, p.y + (noise(p * 4.0 + sd * 5.0) - 0.5) * 0.35);
    t = mix(0.0, 1.0, t * (0.55 + 0.6 * am));
    col = mix(C2, C1, clamp(t, 0.0, 1.0));
    if (head) col = mix(C2, C1, clamp(smoothstep(0.35, 0.80, p.y) * (0.6 + am * 0.5) + 0.15 * am, 0.0, 1.0));
    col = mix(col, C2, light * 0.7);
    if (ear) col = mix(C1, C3, 0.2);
    if (tail) col = mix(C1, C2, 0.35 * (1.0 - tl));
    if (paw) col = mix(C2, C1, 0.25);
  }
  else if (pat == 12) { // ハチワレ（白黒系）
    col = mix(C1, C2, light * 0.3 * 0.0);
    float ws = whiteSpot(p, part, 3, sd, fz);
    col = mix(C1, C3, ws);
  }
  // ================= どうぶつ =================
  else if (pat == 20) { // パンダ
    col = C3;
    float eyeP = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.20, 0.21, 0.6), vec3(0.15, 0.125, 0.5), 0.35) * smoothstep(0.3, 0.45, p.z) : 0.0;
    float band = body ? ell(p, vec3(0.0, -0.08, -0.34), vec3(0.62, 0.30, 0.36), 0.5) : 0.0; // v39: 首まわりの帯（首輪に見える）→せなかのくら形に
    float legs = paw ? 1.0 : 0.0;
    float nose = head ? ell(p, vec3(0.0, 0.05, 0.72), vec3(0.09, 0.07, 0.2), 0.5) : 0.0;
    float m = max(max(eyeP * 0.0, band), max(legs, max(ear ? 1.0 : 0.0, nose * 0.0))); // v39: 目のまわりの黒は気持ち悪いので無し
    col = mix(col, C1, m);
    if (tail) col = C3;
  }
  else if (pat == 21) { // レッサーパンダ
    float wf = head ? smoothstep(0.62, 0.30, length(vec2(p.x * 0.9, (p.y + 0.02) * 1.2))) * smoothstep(0.15, 0.40, p.z) : 0.0;
    float brow = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.22, 0.36, 0.55), vec3(0.14, 0.05, 0.3), 0.6) * 0.9 : 0.0;
    col = C1;
    col = mix(col, C3, max(wf, brow));
    if (body) col = mix(col, C2, smoothstep(-0.12, -0.45, p.y) * (1.0 - chest * 0.2));
    if (paw) col = C2;
    if (ear) col = mix(C1, C3, 0.55);
    if (tail) col = mix(C1, mix(C1, C3, 0.55), smoothstep(0.45, 0.62, 0.5 + 0.5 * sin(tl * 26.0))) ;
    if (tail && tl > 0.85) col = C2;
  }
  else if (pat == 22) { // アライグマ／タヌキ
    col = C1;
    float eyeb = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.36, 0.02, 0.42), vec3(0.15, 0.11, 0.4), 0.8) * 0.7 : 0.0; // v39: 目をおおうマスク→ほっぺの丸いもように
    col = mix(col, C3, light * 0.85);
    col = mix(col, C2, eyeb);
    if (paw) col = C2;
    if (ear) col = mix(C2, C3, 0.0);
    if (tail) col = mix(C1, C2, smoothstep(0.52, 0.64, 0.5 + 0.5 * sin(tl * 24.0)));
  }
  else if (pat == 23) { // スカンク
    col = C1;
    float sw = sc > 1.0 ? 0.1 : 0.075;
    float s = smoothstep(sw, sw - 0.03, abs(p.x));
    if (head) s *= smoothstep(0.30, 0.55, p.y) * (1.0 - smoothstep(0.6, 0.8, p.y) * 0.0);
    else if (body) s *= smoothstep(-0.1, 0.1, p.y) * 1.0 + 0.0;
    else s = 0.0;
    col = mix(col, C3, s);
    if (tail) col = mix(C1, C3, smoothstep(0.08, 0.35, tl));
    col = mix(col, C3, 0.0);
    if (ear) col = C1;
  }
  else if (pat == 24) { // ウシ
    vec3 q = p * 2.1 * f + sd * 19.0;
    float a = fbm2(q) - 0.10 * (head ? 1.0 : 0.0);
    a -= max(fz * 1.2, fzW * 0.9) + (paw ? 0.25 : 0.0) + belly * 0.25;
    float m = smoothstep(0.505, 0.525, a);
    float m2 = smoothstep(0.58, 0.6, fbm2(q * 1.3 + 4.4)) * (1.0 - m) * (1.0 - fz);
    col = C3; col = mix(col, C1, m); col = mix(col, C2, m2 * 0.9);
    if (ear) col = mix(C1, C2, step(0.0, p.x * (sd > 0.5 ? 1.0 : -1.0)) * 0.0);
    if (head) col = mix(col, vec3(1.0, 0.72, 0.74) * 0.9, muz * 0.35);
  }
  else if (pat == 25) { // ブタ
    vec3 q = p * 2.0 * f + sd * 21.0;
    float m = smoothstep(0.53, 0.58, fbm2(q)) * (1.0 - max(fz, fzW)) * (am > 0.5 ? 1.0 : 0.55);
    col = mix(C1, C2, m);
    col = mix(col, C3, muz * 0.9);
    if (ear) col = mix(C1, C2, 0.35);
    if (belly > 0.0) col = mix(col, C3, belly * 0.5);
  }
  else if (pat == 26) { // ヒツジ・ヤギ
    float wool = noise(p * 14.0 / sc) ;
    vec3 cc = cell3(p * 5.0 * f);
    float curl = smoothstep(0.1, 0.40, cc.x);
    col = C1 * (0.90 + 0.12 * curl);
    float faceM = head ? smoothstep(0.58, 0.34, length(vec2(p.x * 0.95, (p.y - 0.0) * 0.95))) * smoothstep(0.12, 0.34, p.z) : 0.0;
    vec3 skin = mix(C2, C1, 0.55); // v39: 顔を暗くしすぎない
    col = mix(col, skin, faceM);
    if (paw) col = skin;
    if (ear) col = mix(skin, vec3(1.0, 0.76, 0.78), 0.0);
    if (tail) col = C1 * (0.9 + 0.12 * curl);
  }
  else if (pat == 27) { // トラ
    float sb = 0.5 + 0.5 * sin(p.z * 15.0 * f + wob * 1.3 + p.y * 3.0);
    float taper = 1.0 - smoothstep(-0.55, 0.0, -p.y) * 0.0;
    float thick = mix(0.58, 0.46, am);
    float m = smoothstep(thick, thick + 0.1, sb) * smoothstep(-0.6, -0.1, p.y) * (body ? 1.0 : 0.0);
    if (head) {
      float sf = 0.5 + 0.5 * sin(p.x * 22.0 * f + wob * 0.5);
      m = smoothstep(0.58, 0.72, sf) * smoothstep(0.42, 0.58, p.y) * smoothstep(-0.2, 0.15, p.z + 0.1);
      float cx = smoothstep(0.40, 0.50, abs(p.x));
      m = max(m, smoothstep(0.03, 0.012, abs(p.y - 0.20 - (abs(p.x) - 0.5) * 0.45)) * cx);
      m = max(m, smoothstep(0.03, 0.012, abs(p.y - 0.08 - (abs(p.x) - 0.5) * 0.45)) * cx);
      m = max(m, smoothstep(0.03, 0.012, abs(p.y - 0.30 - (abs(p.x) - 0.5) * 0.45)) * cx * 0.9);
    }
    else if (paw) m = smoothstep(0.6, 0.76, 0.5 + 0.5 * sin(p.y * 26.0)) * smoothstep(-0.58, -0.64, p.y) * smoothstep(-0.88, -0.78, p.y);
    else if (tail) m = max(smoothstep(0.45, 0.6, 0.5 + 0.5 * sin(tl * 22.0 - 0.8)), smoothstep(0.82, 0.94, tl));
    m *= 1.0 - fz;
    col = mix(C1, C3, max(light * 0.9, head ? smoothstep(0.6, 0.38, abs(p.x) + (p.y - 0.0) * 0.0) * smoothstep(0.08, -0.06, p.y) * smoothstep(0.1, 0.35, p.z) : 0.0));
    col = mix(col, C2, m * (0.9));
    if (ear) col = mix(C2, C3, 0.0) * 1.0;
  }
  else if (pat == 28) { // シマウマ
    float s = 0.5 + 0.5 * sin(p.z * 14.0 * f + wob * 1.4 + p.y * 2.6);
    if (head) s = 0.5 + 0.5 * sin(p.x * 17.0 * f + wob * 0.7 + (p.y - 0.4) * 1.5);
    if (paw) s = 0.5 + 0.5 * sin(p.y * 28.0);
    if (tail) s = 0.5 + 0.5 * sin(tl * 28.0);
    float m = smoothstep(0.5, 0.62, s);
    m *= 1.0 - fz * 0.95;
    m *= 1.0 - muz * 0.5;
    if (ear) m = 0.7;
    col = mix(C1, C2, m * (0.85 + 0.15 * am));
    col = mix(col, C3, belly * 0.5);
  }
  else if (pat == 29) { // キリン
    vec3 c = cell3(p * 3.0 * f + sd * 7.0);
    float edge = c.y - c.x;
    float m = smoothstep(0.05 + 0.04 * (1.0 - am), 0.13, edge);
    if (head) m *= smoothstep(0.32, 0.50, p.y) * (1.0 - fz); // v39: 顔に網目をかけない
    vec3 pch = mix(C2, C2 * 0.82, hsh(vec3(c.z * 91.0)));
    col = mix(C1, pch, m);
    col = mix(col, C3, max(muz, 0.0) * 0.9);
    col = mix(col, C3, fz * 0.8);
    if (ear) col = C2;
    if (paw) col = mix(col, C3, 0.55);
    if (tail) col = mix(col, C2, smoothstep(0.7, 0.95, tl));
  }
  else if (pat == 30) { // 水玉どうぶつ（ダルメシアンなど）
    // v39: 小さな点々は「ぶつぶつ」に見えるので、大きめの丸を少なく。顔には置かない
    vec3 c = cell3(p * 3.3 * f + sd * 11.0);
    float rad = 0.17 + 0.10 * hsh(vec3(c.z * 55.0, 1.0, 2.0)) * (0.8 + 0.4 * am);
    float m = smoothstep(rad, rad - 0.05, c.x) * step(0.30 - am * 0.15, c.z);
    m *= 1.0 - fz;
    if (head) m *= smoothstep(0.36, 0.52, p.y);
    if (paw) m = 0.0;
    col = mix(C1, C2, m * 0.95);
    col = mix(col, C3, max(light * 0.6, belly * 0.5));
    if (ear) col = mix(C1, C2, 0.5);
    if (tail) col = mix(col, C2, smoothstep(0.8, 0.95, tl) * 0.0);
  }
  else if (pat == 31) { // ロゼット（ヒョウ）
    vec3 c = cell3(p * 2.7 * f + sd * 13.0);
    float r0 = 0.34;
    float ring = smoothstep(r0 - 0.23, r0 - 0.13, c.x) * smoothstep(r0 + 0.07, r0 - 0.01, c.x);
    ring *= 0.75 + 0.25 * am;
    float fill = smoothstep(r0 - 0.1, r0 - 0.22, c.x) * 0.30;
    float m = ring;
    if (head || paw || ear) { vec3 c2 = cell3(p * 4.2 * f + sd * 5.0); m = smoothstep(0.20, 0.13, c2.x) * 0.85 * (head ? smoothstep(0.38, 0.55, p.y) : 0.0); fill = 0.0; } // v39: 顔・足の細かい点を無くす
    m *= 1.0 - fz;
    col = mix(C1, C2, fill * (body || tail ? 1.0 : 0.0) * (1.0 - fz));
    col = mix(col, C2, m);
    col = mix(col, C3, max(light * 0.8, belly * 0.7));
    if (tail) col = mix(col, C2, smoothstep(0.88, 0.97, tl));
  }
  else if (pat == 34) { // キツネ
    float cheek = head ? smoothstep(0.02, -0.05, p.y - (0.10 + 0.30 * smoothstep(0.05, 0.62, abs(p.x)))) * smoothstep(0.0, 0.25, p.z) : 0.0;
    col = C1;
    col = mix(col, C3, max(max(cheek, muz * 0.9), max(chest, belly * 0.8)));
    if (ear) col = mix(C1, C2, 0.85);
    if (paw) col = C2;
    if (body && p.y < -0.45) col = mix(col, C2, 0.0);
    if (tail) col = mix(C1, C3, smoothstep(0.72, 0.88, tl));
  }
  else if (pat == 35) { // 柴・裏白
    float cheek = head ? smoothstep(0.02, -0.05, p.y - (0.06 + 0.30 * smoothstep(0.05, 0.62, abs(p.x)))) * smoothstep(0.0, 0.25, p.z) : 0.0;
    float brow = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.18, 0.38, 0.58), vec3(0.055, 0.05, 0.3), 0.5) : 0.0;
    col = C1;
    col = mix(col, C2, max(max(cheek, muz), max(chest, belly)));
    col = mix(col, C2, brow);
    if (paw) col = mix(C1, C2, smoothstep(-0.7, -0.84, p.y) * 0.9);
    if (tail) col = mix(C1, C2, smoothstep(0.3, 0.7, tl) * 0.35);
    if (ear) col = mix(C1, C3, 0.2);
  }
  else if (pat == 36) { // ハスキー
    float cap = head ? smoothstep(0.34, 0.56, p.y) : 0.0;
    float faceM = head ? smoothstep(0.02, -0.06, p.y - 0.34 + abs(p.x) * 0.5) * smoothstep(0.15, 0.40, p.z) : 0.0;
    col = mix(C1, C3, max(max(faceM, muz), max(chest, belly)));
    if (head) col = mix(col, C2, cap * (1.0 - faceM));
    if (ear) col = C2;
    if (paw) col = mix(C3, C1, 0.15);
    if (tail) col = mix(C1, C3, smoothstep(0.78, 0.95, tl));
  }
  else if (pat == 37) { // コーギー
    float blaze = head ? smoothstep(0.12, 0.07, abs(p.x)) * smoothstep(0.1, 0.34, p.z) * smoothstep(0.62, 0.45, p.y) : 0.0;
    float cheek = head ? smoothstep(0.02, -0.05, p.y - (0.04 + 0.12 * smoothstep(0.05, 0.62, abs(p.x)))) * smoothstep(0.0, 0.25, p.z) : 0.0;
    col = mix(C1, C2, 0.45 * smoothstep(-0.1, 0.35, p.y) * (head ? 0.0 : 1.0));
    col = mix(col, C3, max(max(blaze, max(muz, cheek)), max(chest, belly)));
    if (paw) col = C3;
    if (ear) col = C1;
    if (tail) col = C1;
  }
  else if (pat == 38) { // シマリス
    float ax = abs(p.x);
    float s = smoothstep(0.045, 0.02, abs(ax - 0.10)) + smoothstep(0.045, 0.02, abs(ax - 0.26)) * 0.9;
    float stripe = s * smoothstep(-0.35, 0.05, p.y) * (body ? 1.0 : 0.0);
    float lt = smoothstep(0.04, 0.015, abs(ax - 0.17)) * smoothstep(-0.35, 0.05, p.y) * (body ? 1.0 : 0.0);
    float hs = head ? (smoothstep(0.03, 0.012, abs(ax - 0.13)) + smoothstep(0.03, 0.012, abs(ax - 0.30))) * smoothstep(0.35, 0.5, p.y) : 0.0;
    col = C1;
    col = mix(col, C2, max(stripe, hs));
    col = mix(col, C3, max(lt, max(light, chest) * 0.9));
    if (head) col = mix(col, C3, smoothstep(0.02, -0.05, p.y - 0.08) * smoothstep(0.0, 0.3, p.z) * smoothstep(0.1, 0.5, abs(p.x)) * 0.6);
    if (tail) col = mix(C1, C2, smoothstep(0.55, 0.8, 0.5 + 0.5 * sin(tl * 20.0)) * 0.7);
    if (ear) col = mix(C1, C2, 0.3);
  }
  else if (pat == 39) { // ハリネズミ
    float spk = noise(p * vec3(15.0, 12.0, 15.0));
    float hair = smoothstep(0.55, 0.30, p.y + (head ? 0.0 : 0.1) - (head ? 0.0 : 0.0));
    float faceM = head ? smoothstep(0.55, 0.30, length(vec2(p.x * 0.9, p.y + 0.02 - 0.0))) * smoothstep(0.1, 0.34, p.z) : 0.0;
    float spikeZone = body ? smoothstep(-0.55, -0.1, p.y) * (1.0 - chest * 0.9) : (head ? (1.0 - faceM) * smoothstep(0.20, 0.55, p.y) : 0.0);
    col = mix(C2, C1, spikeZone);
    col *= mix(1.0, 0.90 + 0.18 * spk, spikeZone);
    if (head) col = mix(col, C3, faceM * 0.4);
    if (ear) col = mix(C1, C2, 0.5);
    if (paw) col = C2;
    if (tail) col = C1;
  }
  else if (pat == 42) { // シャチ
    col = C1;
    float wbelly = body ? smoothstep(-0.18, -0.42, p.y) : 0.0;
    float patchE = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.40, 0.36, 0.42), vec3(0.15, 0.07, 0.3), 0.5) : 0.0;
    float jaw = head ? smoothstep(0.16, -0.04, p.y) * smoothstep(0.02, 0.36, p.z) : 0.0; // v39: 顔の下半分を明るく
    float sadl = body ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.15, 0.10, -0.38), vec3(0.28, 0.25, 0.18), 0.6) : 0.0;
    col = mix(col, C2, sadl * 0.7);
    col = mix(col, C3, max(max(wbelly, chest * 0.7), max(patchE * 0.0, jaw))); // v39: 目の横の白斑は無し
    if (paw) col = mix(C1, C3, 0.0);
    if (tail) col = mix(C1, C3, smoothstep(0.1, 0.0, tl) * 0.0 + (tl > 0.5 ? 0.0 : 0.0));
    if (ear) col = C1;
  }
  else if (pat == 43) { // ペンギン
    col = C1;
    float faceW = head ? smoothstep(0.52, 0.36, length(vec2(p.x * 0.8, (p.y - 0.08) * 0.95))) * smoothstep(0.12, 0.38, p.z) : 0.0;
    float cheekP = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.50, 0.10, 0.30), vec3(0.14, 0.14, 0.3), 0.6) : 0.0;
    float bw = body ? smoothstep(0.0, 0.28, p.z) * smoothstep(0.30, -0.02, abs(p.x)) * smoothstep(0.10, -0.06, p.y) + belly * 0.5 : 0.0;
    col = mix(col, C3, max(faceW, bw));
    col = mix(col, C2, cheekP * 0.9);
    // v39: 胸の横帯（首輪に見える）は無し
    if (paw) col = C2;
    if (ear) col = C1;
  }
  else if (pat == 44) { // ツノメドリ／オオハシ
    col = C1;
    float faceD = head ? max(smoothstep(0.76, 0.30, length(vec2(p.x * 0.8, (p.y - 0.10) * 0.9))) * smoothstep(0.0, 0.36, p.z), smoothstep(0.30, 0.0, p.y)) : 0.0; // v39: フードのふちをやわらかく
    float beak = head ? ell(p, vec3(0.0, 0.03, 0.56), vec3(0.24, 0.17, 0.3), 0.5) : 0.0;
    float bw = body ? max(chest, belly) : 0.0;
    col = mix(col, C3, max(faceD, bw));
    col = mix(col, C2, beak * 0.95);
    if (paw) col = C2;
    if (ear) col = C1;
    if (tail) col = C1;
  }
  else if (pat == 45) { // グラデーション（フラミンゴ・ベタ・キンギョ）
    float t = smoothstep(0.35, -0.75, p.y + (noise(p * 3.0 + sd * 7.0) - 0.5) * 0.25);
    col = mix(C1, C2, t * (0.5 + 0.5 * am));
    if (head) col = mix(C1, mix(C1, C2, 0.5), smoothstep(0.1, -0.3, p.y) * 0.8);
    col = mix(col, C3, light * 0.0);
    if (ear) col = mix(C1, C3, 0.55);
    if (paw) col = mix(C2, C3, 0.55);
    if (tail) col = mix(C1, C3, smoothstep(0.0, 0.8, tl));
  }
  else if (pat == 46) { // クジャク
    col = mix(C1, C2, smoothstep(0.2, 0.7, p.y) * (head ? 0.0 : 0.6));
    float sc2 = 0.5 + 0.5 * sin(p.y * 40.0 + abs(p.x) * 3.0);
    if (body) col = mix(col, C2, smoothstep(0.7, 0.9, sc2) * 0.25);
    if (tail) {
      // v39: 目玉もようは無し。先にむかって金色のグラデーション
      col = mix(C1, C2, smoothstep(0.1, 0.6, tl) * 0.6);
      col = mix(col, C3, smoothstep(0.70, 0.95, tl));
    }
    col = mix(col, C3, light * 0.0);
    if (head) col = mix(mix(C1, C2, smoothstep(0.45, 0.75, p.y) * 0.5), mix(C1, vec3(1.0), 0.55), max(muz, fz) * 0.85); // v39: 顔を明るく
    if (ear) col = C3;
    if (paw) col = C3;
    if (head) col = mix(col, C3, muz * 0.35);
  }
  else if (pat == 47) { // インコ
    col = C1;
    float wing = body ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.48, -0.20, -0.08), vec3(0.18, 0.30, 0.42), 0.6) : 0.0;
    float faceP = head ? smoothstep(0.44, 0.24, length(vec2(p.x * 0.9, (p.y - 0.14) * 1.1))) * smoothstep(0.15, 0.4, p.z) : 0.0;
    col = mix(col, C2, max(max(chest, belly) * 0.95, 0.0));
    col = mix(col, C3, wing * 0.9);
    col = mix(col, mix(C2, W, 0.7), faceP * 0.85);
    if (ear) col = C1;
    if (paw) col = mix(C2, C3, 0.3);
    if (tail) col = mix(C1, C3, smoothstep(0.35, 0.9, tl));
  }
  else if (pat == 48) { // フクロウ
    col = C1;
    float disc = head ? smoothstep(0.62, 0.34, length(vec2(p.x * 0.85, (p.y - 0.14) * 0.95))) * smoothstep(0.10, 0.34, p.z) : 0.0;
    float rim = head ? smoothstep(0.03, 0.0, abs(length(vec2(p.x * 0.85, (p.y - 0.14) * 0.95)) - 0.50)) * smoothstep(0.10, 0.34, p.z) : 0.0;
    float chev = body ? (smoothstep(0.62, 0.8, 0.5 + 0.5 * sin(p.y * 34.0 + abs(p.x) * 11.0))) * chest : 0.0;
    col = mix(col, C3, max(disc * 0.9, chest * 0.9 + belly * 0.9));
    col = mix(col, C2, max(rim * 0.0, chev * 0.5)); // v39: 顔のふちどり（フード）を無くす
    if (ear) col = C2;
    if (paw) col = mix(C1, C2, 0.4);
    if (tail) col = mix(C1, C2, smoothstep(0.5, 0.65, 0.5 + 0.5 * sin(tl * 22.0)) * 0.7);
  }
  else if (pat == 50) { // クマノミ
    col = C1;
    float z = p.z;
    float b1 = smoothstep(0.065, 0.05, abs(z - 0.20));
    float b2 = smoothstep(0.065, 0.05, abs(z + 0.26));
    float b3 = tail ? smoothstep(0.30, 0.18, tl) * 0.0 + smoothstep(0.06, 0.04, abs(tl - 0.25)) : 0.0;
    float o1 = smoothstep(0.105, 0.09, abs(z - 0.20)), o2 = smoothstep(0.105, 0.09, abs(z + 0.26));
    float o3 = tail ? smoothstep(0.1, 0.08, abs(tl - 0.25)) : 0.0;
    float bw = max(b1, b2) * ((head || body) ? 1.0 : 0.0) + b3;
    float ow = max(o1, o2) * ((head || body) ? 1.0 : 0.0) + o3;
    bw *= 1.0 - fz; ow *= 1.0 - fz;
    col = mix(col, C2, ow);
    col = mix(col, C3, bw);
    if (paw) col = mix(C1, C2, 0.35);
    if (ear) col = C1;
    col = mix(col, mix(C1, C3, 0.5), belly * 0.0);
  }
  else if (pat == 52) { // てんとう虫
    col = C1;
    vec3 c = cell3(p * 3.0 * f + sd * 3.0);
    float dots = smoothstep(0.30, 0.22, c.x) * step(0.45 - am * 0.2, c.z) * (body ? smoothstep(-0.55, -0.12, p.y) : 0.0); // v39: 頭には点を置かない
    float faceC = head ? smoothstep(0.48, 0.34, length(vec2(p.x * 0.85, (p.y - 0.05) * 0.9))) * smoothstep(0.1, 0.34, p.z) : 0.0;
    col = mix(col, C2, dots * (1.0 - fz));
    col = mix(col, C3, faceC * 0.95);
    if (body) col = mix(col, C3, belly * 0.8);
    if (ear) col = C2;
    if (paw) col = C2;
    if (tail) col = mix(C1, C2, 0.0);
  }
  else if (pat == 53) { // バンド（ハチ・ヘビ）
    float t = fract(p.y * 3.3 * f + 0.1);
    bool bee = distance(C1, C3) < 0.05;
    vec3 c = C1;
    if (bee) { c = mix(C1, C2, smoothstep(0.42, 0.50, t) * (1.0 - smoothstep(0.78, 0.86, t))); }
    else {
      c = mix(c, C2, smoothstep(0.38, 0.44, t) * (1.0 - smoothstep(0.50, 0.56, t)));
      c = mix(c, C3, smoothstep(0.52, 0.58, t) * (1.0 - smoothstep(0.66, 0.72, t)));
      c = mix(c, C2, smoothstep(0.68, 0.74, t) * (1.0 - smoothstep(0.80, 0.86, t)));
    }
    col = head ? C1 : c;
    if (ear) col = bee ? C2 : C1;
    if (paw) col = bee ? C2 : mix(C1, C2, 0.4);
    if (tail) { float t2 = fract(tl * 3.0); col = bee ? mix(C1, C2, smoothstep(0.45, 0.55, t2)) : mix(C1, C2, smoothstep(0.45, 0.55, t2)); }
    if (head && bee) col = mix(C1, C2, smoothstep(0.55, 0.75, p.y) * 0.0);
  }
  else if (pat == 55) { // カメ
    col = C1;
    if (body) {
      vec3 c = cell3(p * 4.2 * f + sd * 9.0);
      float edge = c.y - c.x;
      float shell = smoothstep(-0.50, -0.30, p.y) * smoothstep(0.22, -0.12, p.z + (noise(p * 3.0) - 0.5) * 0.08);
      vec3 sc3 = mix(C2, C3, smoothstep(0.0, 0.25, edge) * 0.4);
      sc3 = mix(sc3 * 0.55, sc3, smoothstep(0.02, 0.10, edge));
      col = mix(mix(C3, C1, 0.15), sc3, shell);
    } else if (ear) col = mix(C1, C2, 0.2);
    else if (paw) col = mix(C1, C2, 0.0);
    if (head) col = mix(C1, C3, muz * 0.35);
  }
  else if (pat == 56) { // うろこ（やわらかい扇形）
    vec3 c = cell3(p * 4.4 * f + sd * 3.0);
    float g = smoothstep(0.35, -0.65, p.y);
    col = mix(C1, C2, g * 0.9);
    float sh = smoothstep(0.0, 0.55, c.x);
    col *= 1.03 - 0.07 * sh;
    col = mix(col, C3, smoothstep(0.30, 0.05, c.x) * 0.08);
    if (ear) col = mix(C1, C2, 0.6);
    if (tail) col = mix(C2, C3, smoothstep(0.3, 1.0, tl) * 0.6);
    if (paw) col = mix(C2, C3, 0.4);
    col = mix(col, C3, light * 0.4 * (1.0 - fz));
  }
  else if (pat == 57) { // ひよこ
    col = mix(C1, C2, light * 0.7 + upper * 0.0);
    col = mix(col, C1, 0.0);
    if (body) col = mix(col, C2, 0.25 * smoothstep(0.0, -0.5, p.y));
    if (head) { col = mix(col, C3, ell(p, vec3(0.0, 0.03, 0.60), vec3(0.14, 0.09, 0.2), 0.5) * 0.9); }
    if (paw) col = C3;
    if (ear) col = mix(C1, C3, 0.0);
    if (tail) col = C1;
  }
  else if (pat == 58) { // カウンターシェード（サメ・イルカ）
    float edge = (noise(p * 3.0 + sd * 5.0) - 0.5) * 0.14;
    float t = smoothstep(-0.10, -0.32, p.y + edge);
    col = mix(C1, C3, t);
    if (head) { float th = smoothstep(0.08 + edge, -0.08 + edge, p.y); col = mix(C1, C3, th * smoothstep(0.1, 0.4, p.z + 0.2)); }
    if (head) col = mix(col, C3, muz * 0.35);
    if (ear) col = C2;
    if (tail) col = mix(C1, C2, smoothstep(0.1, 0.9, tl) * 0.8);
    if (paw) col = mix(C3, C2, 0.35);
    if (body) col = mix(col, C2, ell(vec3(abs(p.x), p.y, p.z), vec3(0.5, -0.2, 0.15), vec3(0.2, 0.08, 0.2), 0.6) * 0.55);
  }
  // ================= もよう（図形・和柄） =================
  else if (pat >= 70 && pat <= 95) {
    vec2 uv = uvp(p, head) * (4.2 * f);
    float cleanF = 1.0;
    float m = 0.0; vec3 mc = C2; col = C1;
    if (pat == 70) { // 水玉
      float R = 0.17 + 0.21 * am; // v39: 小さすぎる点（ゴミに見える）を無くす
      vec3 q3 = p * 3.4 * f;
      float d1 = length(fract(q3) - 0.5), d2 = length(fract(q3 + 0.5) - 0.5);
      col = mix(col, C2, smoothstep(R, R - 0.05, d1) * cleanF);
      col = mix(col, C3, smoothstep(R * 0.72, R * 0.72 - 0.05, d2) * cleanF);
    }
    else if (pat == 71) { // ボーダー
      float t = fract(p.y * 3.2 * f);
      m = smoothstep(0.46, 0.5, t) * (1.0 - smoothstep(0.96, 1.0, t));
      col = mix(C1, C2, m * cleanF);
      col = mix(col, C3, smoothstep(0.18, 0.22, t) * (1.0 - smoothstep(0.26, 0.30, t)) * cleanF * 0.9);
    }
    else if (pat == 72) { // ギンガム
      vec2 g = abs(fract(uv * 0.75) - 0.5);
      float a = smoothstep(0.24, 0.26, 0.5 - g.x), b = smoothstep(0.24, 0.26, 0.5 - g.y);
      float tone = (1.0 - a) * 0.0 + max(a, 0.0) * 0.0;
      vec2 s = step(0.25, fract(uv * 0.75 * 0.5 + 0.0)); // 2x2 の格子
      float sx = smoothstep(0.48, 0.52, fract(uv.x * 0.75)) * 0.0;
      float cx = step(0.5, fract(uv.x * 0.75)), cy = step(0.5, fract(uv.y * 0.75));
      float t = cx + cy;
      col = mix(C1, C2, (t * 0.5) * 0.9 * cleanF);
      col = mix(col, C3, 0.0);
    }
    else if (pat == 73) { // タータン
      float cx = 0.5 + 0.5 * sin(uv.x * 6.2832 * 0.55), cy = 0.5 + 0.5 * sin(uv.y * 6.2832 * 0.55);
      float bx = smoothstep(0.55, 0.65, cx), by = smoothstep(0.55, 0.65, cy);
      float tone = max(bx, by) * 0.55 + bx * by * 0.4;
      col = mix(C1, C2, tone * cleanF);
      float lx = smoothstep(0.04, 0.0, abs(fract(uv.x * 0.55 + 0.25) - 0.5) - 0.46) + smoothstep(0.04, 0.0, abs(fract(uv.y * 0.55 + 0.25) - 0.5) - 0.46);
      col = mix(col, C3, clamp(lx, 0.0, 1.0) * 0.8 * cleanF);
    }
    else if (pat == 74 || pat == 75 || pat == 76 || pat == 77 || pat == 87 || (pat >= 88 && pat <= 91)) { // ステッカー柄（v39: 肉球・くも・さかな・おかし を追加）
      vec2 u2 = uv * (pat >= 88 ? 0.62 : 0.9); // v39: 新モチーフは大きめに（形がわかるように）
      float row = floor(u2.y);
      u2.x += mod(row, 2.0) * 0.5;
      vec2 id = floor(u2); vec2 g = fract(u2) - 0.5;
      float r = hsh(vec3(id, 3.0));
      float on = step(0.12 - am * 0.1, r + 0.0) ;
      float flip = mod(id.x + id.y, 2.0);
      if (pat == 74) m = heartM(g * 0.85);
      else if (pat == 75) m = starM(g * 0.85);
      else if (pat == 76) { m = flowerM(g * 0.8); }
      else if (pat == 87) m = sakuraM(g * 0.8);
      else if (pat == 88) m = pawM(g * 0.85);
      else if (pat == 89) m = cloudM(g * 0.8);
      else if (pat == 90) m = fishM(g * 0.85 * vec2(flip > 0.5 ? -1.0 : 1.0, 1.0));
      else if (pat == 91) m = sweetM(g * 0.85);
      else m = moonM(g * 0.85 * vec2(flip > 0.5 ? -1.0 : 1.0, 1.0));
      mc = flip > 0.5 ? C3 : C2;
      if (pat == 87) mc = mix(C2, C3, 0.0);
      col = mix(C1, mc, m * on * cleanF);
      if (pat == 76) { float cen = smoothstep(0.075, 0.05, length(g * 0.8)); col = mix(col, C3, cen * on * cleanF * (flip > 0.5 ? 0.0 : 1.0)); }
      if (pat == 87) { float cen = smoothstep(0.05, 0.03, length(g * 0.8)); col = mix(col, C3, cen * on * cleanF); }
    }
    else if (pat == 78) { // にじ
      float t = p.y * 2.2 * f + (head ? 0.0 : 0.0);
      vec3 rc = srgbLin(mix(vec3(1.0), hueRGB(fract(t * 0.5) * 0.85), 0.26 + 0.14 * am));
      float band = smoothstep(0.5, 0.58, fract(t * 3.0 / 3.0 * 3.0 * 0.0 + t * 1.5 + 0.0));
      col = mix(C1, rc, cleanF * (0.75 + 0.2 * am));
      if (ear || paw) col = mix(C1, rc, 0.5);
    }
    else if (pat == 79) { // 青海波
      vec2 q = uv * 0.62; q.y *= 1.6;
      vec2 cA = vec2(floor(q.x * 0.5 + 0.5) * 2.0, floor(q.y + 0.5));
      vec2 cB = vec2(floor((q.x - 1.0) * 0.5 + 0.5) * 2.0 + 1.0, floor(q.y) + 0.5);
      float dA = length(q - cA), dB = length(q - cB);
      float d = min(dA, dB);
      float rg = fract(d * 3.2);
      float line = smoothstep(0.0, 0.1, rg) * smoothstep(0.30, 0.2, rg);
      col = mix(C1, C2, smoothstep(0.55, 0.45, d) * 0.28 * cleanF);
      col = mix(col, C2, smoothstep(0.10, 0.02, abs(rg - 0.0) * 1.0 + 0.0 * line) * smoothstep(1.0, 0.9, d) * cleanF * 0.95);
      col = mix(col, C3, smoothstep(0.45, 0.35, d) * 0.0);
    }
    else if (pat == 80) { // 麻の葉
      vec2 q = uv * 0.8;
      float a = abs(fract(q.x) - 0.5), b = abs(fract(q.x * 0.5 + q.y * 0.866 + 0.25) - 0.5), c = abs(fract(q.x * 0.5 - q.y * 0.866 + 0.25) - 0.5);
      float l = min(min(a, b), c);
      float ln = smoothstep(0.05, 0.025, l) * 0.55; // v39: 細い赤線は血管っぽいので太く淡く
      vec2 w = fract(q * vec2(1.0, 1.0)) - 0.5;
      float tri = step(0.0, sin(q.x * 3.1416 * 2.0) * sin((q.x * 0.5 + q.y * 0.866) * 3.1416 * 2.0) * sin((q.x * 0.5 - q.y * 0.866) * 3.1416 * 2.0));
      col = mix(C1, C3, tri * 0.35 * cleanF);
      col = mix(col, C2, ln * cleanF);
    }
    else if (pat == 81) { // 市松（3D）
      vec3 q3 = p * 2.8 * f + 100.0;
      float par = mod(floor(q3.x) + floor(q3.y) + floor(q3.z), 2.0);
      col = mix(C1, C2, par * (1.0 - fz * 0.9));
    }
    else if (pat == 82) { // アーガイル
      vec2 d = vec2(uv.x + uv.y, uv.x - uv.y) * 0.65;
      float par = mod(floor(d.x) + floor(d.y), 2.0);
      col = mix(C1, C2, par * cleanF);
      float ln = smoothstep(0.035, 0.012, abs(fract(uv.x * 0.65 + 0.5) - 0.5) * 0.0 + abs(fract(d.x) - 0.5) * 0.0 + min(abs(fract(d.x * 0.5 + 0.0) - 0.5), 1.0) * 0.0 + abs(fract(uv.x * 1.3 + 0.0) - 0.5) * 0.0 + abs(fract((uv.x + uv.y) * 0.65 * 0.5) - 0.5)) ;
      col = mix(col, C3, smoothstep(0.03, 0.01, abs(fract((uv.x + uv.y) * 0.65) - 0.5) - 0.46) * 0.0);
      float dl = smoothstep(0.05, 0.02, abs(fract(uv.x * 0.65 + 0.5) - 0.5));
      col = mix(col, C3, dl * par * 0.0);
      col = mix(col, C3, smoothstep(0.03, 0.0, abs(fract(d.x * 0.5 + 0.25) - 0.5) - 0.455) * cleanF * 0.0 + smoothstep(0.035, 0.0, abs(fract(d.y * 0.5 + 0.25) - 0.5) - 0.455) * cleanF * 0.0);
      float sx = smoothstep(0.03, 0.0, abs(fract(d.x) - 0.5) - 0.46) + smoothstep(0.03, 0.0, abs(fract(d.y) - 0.5) - 0.46);
      col = mix(col, C3, clamp(sx, 0.0, 1.0) * 0.8 * cleanF);
    }
    else if (pat == 83) { // ジグザグ
      float tri = abs(fract(uv.x * 0.55) - 0.5) * 2.0;
      float t = fract((uv.y * 0.7 + tri * 0.35));
      m = smoothstep(0.46, 0.5, t) * (1.0 - smoothstep(0.96, 1.0, t));
      col = mix(C1, C2, m * cleanF);
      col = mix(col, C3, smoothstep(0.16, 0.2, t) * (1.0 - smoothstep(0.24, 0.28, t)) * cleanF * 0.9);
    }
    else if (pat == 84) { // 紙ふぶき
      vec3 c = cell3(p * 4.6 * f + sd * 9.0);
      float rad = 0.19 + 0.08 * hsh(vec3(c.z * 33.0, 1.0, 0.0)); // v39: 大きめの紙ふぶき
      float on = smoothstep(rad, rad - 0.05, c.x) * step(0.04, c.z);
      float k = fract(c.z * 7.31);
      vec3 cc = k < 0.34 ? C2 : (k < 0.67 ? C3 : srgbLin(mix(vec3(1.0), hueRGB(fract(c.z * 3.7)), 0.5)));
      col = mix(C1, cc, on * cleanF);
    }
    else if (pat == 85) { // キャンディ（ねじり縞）
      float a = atan(p.x, p.z + 0.0);
      float s = sin(a * 3.0 + p.y * 7.5 * f);
      float t = smoothstep(-0.1, 0.1, s);
      col = mix(C1, C2, t * cleanF);
      col = mix(col, C3, smoothstep(0.92, 0.98, s) * cleanF * 0.9);
    }
    else if (pat == 86) { // 七宝
      vec2 q = uv * 0.7; vec2 fq = fract(q); vec2 iq = floor(q);
      float ring = 0.0;
      for (int k = 0; k < 4; k++) { vec2 o = vec2(mod(float(k), 2.0), floor(float(k) * 0.5)); float d = length(fq - o); ring = max(ring, smoothstep(0.06, 0.03, abs(d - 0.7071)) * 0.8); }
      col = mix(C1, C2, ring * cleanF);
      float fill = smoothstep(0.30, 0.25, length(fq - 0.5));
      col = mix(col, C3, fill * 0.7 * cleanF);
    }
    if (paw && pat != 85) col = mix(col, C1, 0.7);
    if (ear) col = mix(col, C1, 0.6); // v39: 耳はすっきり
    vec3 fbs = lum3(C1) < 0.1 ? mix(C1, C2, 0.55) : (lum3(C2) > lum3(C1) ? C2 : C1); // v39: 顔は明るいほうの色
    col = mix(col, fbs, fz * 0.94);
  }
  // ================= SF =================
  else if (pat >= 100) {
    float cleanF = 1.0;
    vec2 uv = uvp(p, head) * (3.6 * f);
    if (pat == 100) { // ロボット
      col = C1; gMetal = 0.9;
      vec2 g = abs(fract(uv * 0.8) - 0.5);
      float line = smoothstep(0.03, 0.01, 0.5 - max(g.x, g.y) * 1.0 + 0.0 * g.y - 0.0);
      float ln = smoothstep(0.045, 0.015, min(abs(fract(uv.x * 0.8) - 0.0), abs(fract(uv.x * 0.8) - 1.0)) ) + smoothstep(0.045, 0.015, abs(fract(uv.y * 0.8)));
      ln = clamp(ln, 0.0, 1.0);
      vec2 cc = fract(uv * 0.8); float rv = smoothstep(0.075, 0.04, length(cc - vec2(0.15, 0.15)));
      float hs = head ? 0.0 : 1.0; // v39: 顔・頭のつなぎ目（傷あとに見える）は無し
      col = mix(col, C2, ln * 0.6 * hs);
      col = mix(col, C2 * 0.85, rv * hs);
      float led = body ? ell(p, vec3(0.0, -0.18, 0.5), vec3(0.09, 0.09, 0.2), 0.4) : 0.0;
      col = mix(col, C3, led); gEm += C3 * led * 0.9;
      if (ear) col = mix(C1, C2, 0.35);
      if (paw) col = mix(C1, C2, 0.5);
      if (tail) { col = mix(C1, C2, 0.35); float ring = smoothstep(0.5, 0.6, 0.5 + 0.5 * sin(tl * 28.0)); col = mix(col, C2 * 0.8, ring * 0.7); }
    }
    else if (pat == 101) { // ネオン回路（きれいなグリッド）
      col = C1;
      vec2 q = uv * 0.9; vec2 id = floor(q); vec2 g = fract(q) - 0.5;
      float gl = smoothstep(0.03, 0.008, abs(g.x)) + smoothstep(0.03, 0.008, abs(g.y));
      float r = hsh(vec3(id, 5.0));
      float hl = smoothstep(0.07, 0.035, abs(g.y)) * step(r, 0.30) * step(abs(g.x), 0.5);
      float vl = smoothstep(0.07, 0.035, abs(g.x)) * step(0.30, r) * step(r, 0.55) * step(abs(g.y), 0.5);
      float node = smoothstep(0.10, 0.06, length(g)) * step(0.35, hsh(vec3(id, 9.0)));
      float pulse = 0.7 + 0.3 * sin(uTime * 2.0 + r * 20.0);
      float hs = head ? 0.0 : 1.0; gl *= hs * 0.0; hl *= hs; vl *= hs; node *= head ? 0.0 : 1.0; // v39: 細い線は傷あとに見えるので頭には無し・グリッド線も無し
      col = mix(col, C2, clamp(hl + vl, 0.0, 1.0) * 0.85);
      col = mix(col, C3, node);
      gEm += (C2 * (clamp(gl, 0.0, 1.0) * 0.10 + clamp(hl + vl, 0.0, 1.0) * 0.55) + C3 * node * 0.8) * pulse;
      if (ear || paw) col = mix(C1, C2, 0.3);
    }
    else if (pat == 102) { // LEDほっぺ
      col = C1; gMetal = 0.5;
      float ln = smoothstep(0.03, 0.01, abs(fract(uv.y * 0.55) - 0.5) - 0.45);
      col = mix(col, mix(C1, W, 0.0) * 0.82, ln * 0.7 * cleanF);
      float ch = head ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.44, 0.06, 0.34), vec3(0.17, 0.15, 0.2), 0.35) : 0.0;
      float dots = head ? smoothstep(0.045, 0.03, length(fract(vec2(p.x * 11.0, p.y * 11.0) + 0.5) - 0.5) - 0.0 + 0.0) * ch : 0.0;
      col = mix(col, C2, ch * 0.9);
      gEm += C2 * ch * (0.5 + 0.3 * sin(uTime * 3.0 + p.x * 5.0));
      float row = body ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.12, -0.22, 0.52), vec3(0.06, 0.06, 0.2), 0.4) + ell(p, vec3(0.0, -0.22, 0.56), vec3(0.06, 0.06, 0.2), 0.4) : 0.0;
      col = mix(col, C3, clamp(row, 0.0, 1.0)); gEm += C3 * clamp(row, 0.0, 1.0) * 0.8;
      if (ear) col = mix(C1, C2, 0.45); if (paw) col = mix(C1, C3, 0.3);
    }
    else if (pat == 103) { // 宇宙飛行士
      col = C1; gMetal = 0.25;
      float neck = smoothstep(0.05, 0.01, abs(p.y + 0.12) - 0.0 - 0.04) * (head || body ? 1.0 : 0.0);
      float rimV = head ? smoothstep(0.03, 0.0, abs(length(vec2(p.x * 0.85, (p.y - 0.14) * 0.95)) - 0.56)) * smoothstep(0.08, 0.32, p.z) : 0.0;
      float visor = head ? smoothstep(0.54, 0.46, length(vec2(p.x * 0.85, (p.y - 0.14) * 0.95))) * smoothstep(0.08, 0.32, p.z) : 0.0;
      col = mix(col, C3, visor * 0.14);
      col = mix(col, C2, rimV * 0.9);
      // v39: 首の帯（首輪に見える）は描かない
      float patchc = body ? ell(p, vec3(0.2, -0.22, 0.5), vec3(0.12, 0.08, 0.2), 0.4) : 0.0;
      col = mix(col, C3, patchc);
      float chestp = body ? ell(p, vec3(-0.14, -0.30, 0.52), vec3(0.14, 0.14, 0.2), 0.3) : 0.0;
      col = mix(col, C2, chestp);
      if (paw) col = C2;
      if (ear) col = mix(C1, C2, 0.0);
      if (tail) col = mix(C1, C2, smoothstep(0.55, 0.7, 0.5 + 0.5 * sin(tl * 18.0)) * 0.8);
    }
    else if (pat == 104) { // メカブロック
      vec3 q3 = p * 1.7 * f + 50.0;
      vec3 id = floor(q3); vec3 fr = fract(q3);
      float r = hsh(id + sd * 11.0);
      vec3 c = r < 0.62 ? C1 : (r < 0.82 ? C2 : C3);
      float edge = min(min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y)), min(fr.z, 1.0 - fr.z));
      c *= 0.78 + 0.22 * smoothstep(0.0, 0.07, edge);
      col = mix(C1, c, (head || ear) ? 0.0 : 1.0); // v39: 顔・頭はブロックで割らない（左右非対称がこわい）
      gMetal = 0.4;
      if (head) { float vf = smoothstep(0.03, 0.0, abs(p.y - 0.62 - (-abs(p.x)) * 0.0 - (0.0)) ) * 0.0; float V = smoothstep(0.04, 0.012, abs(p.y - (0.52 + abs(p.x) * 0.9))) * smoothstep(0.35, 0.28, abs(p.x)) * smoothstep(0.1, 0.3, p.z); col = mix(col, C3, V); }
      if (ear) col = mix(C2, C3, 0.0);
      if (paw) col = mix(C1, C2, 0.6);
    }
    else if (pat == 105) { // ハニカム
      col = C1;
      vec2 q = uv * 1.1; vec2 s = vec2(1.0, 1.7320508);
      vec2 a = mod(q, s) - s * 0.5, b = mod(q - s * 0.5, s) - s * 0.5;
      vec2 gv = dot(a, a) < dot(b, b) ? a : b;
      vec2 id = q - gv;
      float hd = max(dot(abs(gv), vec2(0.5, 0.866)), abs(gv.x));
      float edge = smoothstep(0.50, 0.45, hd);
      float ln = smoothstep(0.445, 0.48, hd);
      float lit = step(0.80, hsh(vec3(floor(id * 2.0), 7.0)));
      col = mix(C1 * 1.0, C2, ln * cleanF * 0.9);
      col = mix(col, C3, lit * (1.0 - ln) * 0.5 * cleanF);
      gEm += C2 * ln * 0.5 * cleanF + C3 * lit * (1.0 - ln) * 0.35 * cleanF * (0.7 + 0.3 * sin(uTime * 2.5 + hsh(vec3(id, 1.0)) * 6.0));
      gMetal = 0.35;
    }
    else if (pat == 106) { // ホログラム（光の角度で色が変わる）
      col = C1; gMetal = 0.8;
    }
    else if (pat == 107) { // ぎんが（やさしいグラデ＋星）
      vec3 q = p * 1.5 * f + sd * 13.0;
      float a = fbm2(q), b = fbm2(q * 1.4 + 4.0);
      float gr = smoothstep(-0.7, 0.7, p.y + (a - 0.5) * 0.25);
      col = mix(mix(C1, C3, 0.26), C1, gr);
      col = mix(col, C2, smoothstep(0.62, 0.9, b) * 0.14);
      vec3 sp = cell3(p * 12.0 + sd * 7.0);
      float star = smoothstep(0.085, 0.0, sp.x) * step(0.5, sp.z);
      float tw = 0.7 + 0.3 * sin(uTime * 3.0 + sp.z * 40.0);
      col = mix(col, vec3(1.0, 0.98, 0.9), star);
      gEm += vec3(1.0, 0.96, 0.85) * star * tw * 0.6;
      if (ear) col = mix(C1, C3, 0.35);
    }
    else if (pat == 108) { // わくせい（しまもよう＋大きな斑）
      float wv = p.y * 3.1 * f + (noise(p * 3.0 + sd * 7.0) - 0.5) * 1.3;
      float t = 0.5 + 0.5 * sin(wv * 3.1416);
      col = mix(C1, C2, smoothstep(0.3, 0.7, t) * 0.65 * cleanF);
      col = mix(col, C3, smoothstep(0.78, 0.95, 0.5 + 0.5 * sin(wv * 6.2832 + 1.0)) * 0.35 * cleanF);
      float storm = body ? ell(vec3(abs(p.x), p.y, p.z), vec3(0.40, -0.28, 0.12), vec3(0.2, 0.12, 0.2), 0.5) : 0.0;
      col = mix(col, C3 * 0.95, storm * 0.85);
      if (ear) col = mix(C1, C2, 0.4);
    }
    else if (pat == 109) { // UFO
      col = C1; gMetal = 0.85;
      float ang = atan(p.x, p.z);
      float lights = 0.0; float rowY = body ? -0.36 : (head ? -0.04 : -5.0);
      float ring = smoothstep(0.075, 0.03, length(vec2(fract(ang * 8.0 / 6.2832 * 1.0 * 1.0 * 1.0 + 0.5) * 0.12 - 0.06, (p.y - rowY) * 0.8 + 0.0)));
      float k = mod(floor(ang * 8.0 / 6.2832 + 0.5), 2.0);
      col = mix(col, k > 0.5 ? C2 : C3, ring);
      gEm += (k > 0.5 ? C2 : C3) * ring * (0.6 + 0.4 * sin(uTime * 4.0 + k * 3.0));
      float dome = head ? smoothstep(0.38, 0.62, p.y) : 0.0;
      col = mix(col, mix(C1, C2, 0.55), dome * 0.85);
      gEm += C2 * dome * 0.18;
      if (ear) col = mix(C1, C2, 0.3);
      if (paw) col = mix(C1, C3, 0.2);
    }
    { vec3 fbs = lum3(C1) < 0.1 ? mix(C1, C2, 0.62) : C1; col = mix(col, fbs, fz * 0.92); gEm *= 1.0 - fz * 0.9; } // v39: 暗い色の子も顔は明るく
  }
  // ---------- 共通：白斑・しっぽ先 ----------
  if (pat <= 12) {
    if (pat != 6 && pat != 7 && pat != 8 && pat != 12 && pat != 10) col = mix(col, W, whiteSpot(p, part, wt, sd, fz));
    if (tail && pat != 10) {
      float ts = smoothstep(0.80, 0.95, tl);
      if (tip == 1) col = mix(col, W, ts);
      else if (tip == 2) col = mix(col, col * 0.5, ts);
    }
  }
  return col;
}
`;
