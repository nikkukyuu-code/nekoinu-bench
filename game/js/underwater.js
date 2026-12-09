// 猫ベンチ — 景色（描画専用）。上は空と猫出し、その下に水面、さらに下は水中。水槽のガラスや枠は描かない。魚は出さない。
// 画質ティア（低・中・高・最高）で、雲・波・光の筋・コースティクス・泡・プランクトン・海藻・影の量が変わる。
import * as THREE from './vendor/three.module.min.js';
import { FLOOR_Y, seabedDecor, seabedSize, oceanSurface } from './physics-core.js?v=20261209154622';
import { buildReef } from './reef.js?v=20261209154622';
import { WATER, NOISE_GLSL, SKY_GLSL, WATERFOG_GLSL, CAUSTIC_GLSL, tileNoise, fbmTile, heightToNormalRG } from './waterlib.js?v=20261209154622';

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** すべての水まわりシェーダーで共有する uniform（1か所で更新すれば全部に効く） */
export const U = {
  uTime: { value: 0 }, uQ: { value: 3 }, uOcean: { value: 5.8 },
  uShallow: { value: WATER.shallow }, uDeep: { value: WATER.deep }, uWK: { value: WATER.k },
  uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -1e4, 0)) },
  uRays: { value: 1 }, uPx: { value: 800 },
  fogColor: { value: new THREE.Color(0x0c4e66) }, fogNear: { value: 32 }, fogFar: { value: 78 },
};

/* ---------- 手続きテクスチャ（外部画像なし） ---------- */
function dataTex(data, size, srgb, aniso, repeat) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
function sandTextures(S, aniso) {
  const f1 = fbmTile(S, 4, 4, 11), f2 = fbmTile(S, 8, 3, 23), gr = tileNoise(S, S / 2, 5), gr2 = tileNoise(S, S / 4, 9), pb = tileNoise(S, 20, 41);
  const alb = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = x / S, v = y / S;
    const warp = (f2[i] - 0.5) * 1.3;
    const rip = 0.5 + 0.5 * Math.sin((u * 6 + v * 1.7 + warp) * Math.PI * 2);        // 波がつくる砂の筋
    const peb = Math.max(0, pb[i] - 0.74) * 6;                                           // ところどころの小石
    H[i] = rip * 0.5 + f1[i] * 0.28 + (gr[i] - 0.5) * 0.12 + (gr2[i] - 0.5) * 0.08 + peb * 0.4;
    const t = f1[i], g = (gr[i] - 0.5) * 0.12 + (gr2[i] - 0.5) * 0.08;
    let r = 0.55 - 0.12 * t, gg = 0.40 - 0.10 * t, b = 0.26 - 0.08 * t;
    const trough = 1 - rip; r *= 1 - 0.13 * trough; gg *= 1 - 0.13 * trough; b *= 1 - 0.10 * trough;
    r += g; gg += g; b += g * 0.8;
    if (peb > 0.05) { const k = clamp(peb, 0, 1); const pc = peb > 0.5 ? [0.98, 0.78, 0.86] : [0.80, 0.92, 0.95]; r = r * (1 - k * 0.7) + pc[0] * k * 0.7; gg = gg * (1 - k * 0.7) + pc[1] * k * 0.7; b = b * (1 - k * 0.7) + pc[2] * k * 0.7; }
    alb[i * 4] = clamp(r, 0, 1) * 255; alb[i * 4 + 1] = clamp(gg, 0, 1) * 255; alb[i * 4 + 2] = clamp(b, 0, 1) * 255; alb[i * 4 + 3] = 255;
  }
  return { map: dataTex(alb, S, true, aniso), normal: dataTex(heightToNormalRG(H, S, S * 0.045), S, false, aniso) };
}
function waterNormalTex(S, aniso) {
  const a = fbmTile(S, 4, 5, 301), b = fbmTile(S, 8, 3, 337);
  const H = new Float32Array(S * S);
  for (let i = 0; i < H.length; i++) H[i] = a[i] * 0.8 + b[i] * 0.4;
  const t = dataTex(heightToNormalRG(H, S, S * 0.20), S, false, aniso); return t;
}

/* ---------- ジオメトリ（岩・サンゴ）：ゆがめた球にスムーズな法線 ---------- */
/** 環境マップ（空・水の簡易グラデーションを PMREM 化）。猫出しや岩の反射に使う。 */
function bakeEnv(renderer, water) {
  const sc = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uW: { value: water ? 1 : 0 }, uShallow: U.uShallow, uDeep: U.uDeep },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uW; uniform vec3 uShallow, uDeep; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); vec3 sky = mix(vec3(0.62, 0.80, 0.95), vec3(0.12, 0.38, 0.85), smoothstep(0.0, 0.8, d.y));
        sky += vec3(1.0, 0.85, 0.6) * pow(max(dot(d, normalize(vec3(0.3, 0.3, -0.9))), 0.0), 40.0) * 4.0;
        vec3 sea = mix(uDeep * 0.8, uShallow, smoothstep(-0.9, 0.2, d.y));
        vec3 c = d.y > 0.0 ? (uW > 0.5 ? mix(sea, sky * 0.55, smoothstep(0.0, 0.4, d.y) * 0.4) : sky) : (uW > 0.5 ? sea : mix(sea, vec3(0.35, 0.33, 0.26), smoothstep(0.0, -0.8, d.y) * 0.4));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(sc, 0.02, 0.1, 100); pm.dispose(); m.dispose(); sc.children[0].geometry.dispose();
  return rt.texture;
}

/** MeshStandard に「水中」を注入：深さの吸収・コースティクス・霧（トーンマップ前に線形で）。 */
function patchUnderwater(mat, o = {}) {
  const caus = o.caustic ?? 1.0, macro = o.macro || '', ab = (o.abs ?? 0.5).toFixed(2);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uQ: U.uQ, uOcean: U.uOcean, uShallow: U.uShallow, uDeep: U.uDeep, uWK: U.uWK, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uTime, uQ, uOcean; uniform vec3 fogColor; uniform float fogNear, fogFar;\n${NOISE_GLSL}${WATERFOG_GLSL}${CAUSTIC_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${macro}`)
      .replace('#include <opaque_fragment>', `
        { float dep = max(uOcean - vWP.y, 0.0);
          vec3 cs = causticRGB(vWP.xz * 0.40, uTime * 0.55, uQ) * ${caus.toFixed(2)};
          float up = clamp(vWN.y * 0.8 + 0.2, 0.0, 1.0);
          vec3 sunC = vec3(1.0, 0.94, 0.78) * absorbK(dep * ${ab});
          outgoingLight = outgoingLight * absorbK(dep * ${ab}) + diffuseColor.rgb * sunC * cs * up * 1.5 * step(vWP.y, uOcean);
          outgoingLight = mix(outgoingLight, fogColor, smoothstep(fogNear, fogFar, vViewPosition.z)); }
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', '');
  };
  mat.customProgramCacheKey = () => 'uw' + caus + macro.length + ab;
  return mat;
}

export function buildUnderwater(root, d, ctx = {}) {
  const { hx, hz, H } = d;
  const zNear = d.zNear, zFar = d.zFar;
  const key = [hx, hz, H, zNear, zFar].join(',');
  if (buildUnderwater._c && buildUnderwater._c.key === key) {
    const aq = buildUnderwater._c; root.add(aq.group); aq.reset(); return aq;
  }
  const rnd = mulberry(20261206);
  const oceanY = oceanSurface(H);
  U.uOcean.value = oceanY;
  const { tw, td, zMid } = seabedSize(hx, hz, zNear, zFar);
  const renderer = ctx.renderer;
  const aniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const group = new THREE.Group(); root.add(group);
  const aq = { key, oceanY, group, parts: {}, zMid, U, tier: 3 };
  const fogColor = WATER.at(2.6); aq.fogColor = fogColor; U.fogColor.value.copy(fogColor).multiplyScalar(0.82);
  aq.setFog = (near, far) => { U.fogNear.value = near; U.fogFar.value = far; };
  const lightsOn = !!renderer;

  // 環境マップ
  aq.envSky = renderer ? bakeEnv(renderer, false) : null;
  aq.envWater = renderer ? bakeEnv(renderer, true) : null;

  /* ===== 遠くの空と水（ドーム）：雲・太陽・ゆれる水平線・水中の色 ===== */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uTime: U.uTime, uOcean: U.uOcean, uQ: U.uQ, uRays: U.uRays, uRip: U.uRip, uShallow: U.uShallow, uDeep: U.uDeep, uWK: U.uWK },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uOcean, uQ, uRays; uniform vec4 uRip[8]; varying vec3 vP;
      ${NOISE_GLSL}${SKY_GLSL}${WATERFOG_GLSL}
      float waveH(float x, float t){ return 0.030 * sin(x * 1.7 + t * 1.3) + 0.020 * sin(x * 3.9 - t * 1.9 + 1.3) + 0.011 * sin(x * 8.3 + t * 2.7 + 0.4) + 0.006 * sin(x * 17.0 - t * 3.7); }
      void main(){
        vec3 dir = normalize(vP - cameraPosition);
        float tz = dir.z < -1e-3 ? -cameraPosition.z / dir.z : 1e4;
        vec2 pp = cameraPosition.xy + dir.xy * tz;
        float xP = pp.x, yP = pp.y;
        float h = waveH(xP, uTime);
        for (int i = 0; i < 8; i++) { vec4 r = uRip[i]; float age = uTime - r.z; if (age > 0.0 && age < 1.8) { float dd = abs(xP - r.x); h += r.w * exp(-age * 2.2) * exp(-dd * 0.8) * sin(dd * 9.0 - age * 7.5); } }
        float dy = yP - (uOcean + h);
        float aa = max(fwidth(dy), 1e-4);
        float below = smoothstep(aa, -aa, dy);
        // 空
        vec3 pd = normalize(vec3(xP * 0.1, max(dy, 0.0) * 0.1, -1.0));
        vec3 sky = sky3(pd, uTime, uQ);
        // 水中（遠くの水）。深さは水面の高さからの差
        float dep = max(uOcean - yP, 0.0);
        vec3 wat = waterFog(dep);
        float sx = xP + dep * 0.42;
        float sh = vnoise(vec2(sx * 1.15, uTime * 0.07)) * 0.6 + vnoise(vec2(sx * 2.9 + 3.1, uTime * 0.11 - 4.0)) * 0.4;
        float shaft = smoothstep(0.40, 0.80, sh) * exp(-dep * 0.55) * smoothstep(0.0, 0.25, dep);
        wat += vec3(0.55, 0.95, 1.0) * shaft * 0.30 * uRays;
        float band = vnoise(vec2(xP * 3.5 + uTime * 0.2, dep * 7.0 - uTime * 0.5));
        wat += vec3(0.5, 0.9, 1.0) * band * exp(-dep * 1.8) * 0.20;
        wat += vec3(0.3, 0.7, 0.8) * exp(-dep * 4.5) * 0.35;
        vec3 c = mix(sky, wat, below);
        // 水平線のきらめき（水面ぎわのハイライト・太陽の道）
        float rim = exp(-pow(dy / 0.022, 2.0));
        float sp = pow(vnoise(vec2(xP * 15.0 + uTime * 1.6, uTime * 0.8)), 5.0);
        float glit = 0.35 + 0.65 * exp(-pow((xP - 3.4) / 1.7, 2.0));
        c += vec3(0.85, 1.0, 1.0) * rim * (0.35 + sp * 7.0 * glit) * (uQ > 0.5 ? 1.0 : 0.45);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; group.add(dome);

  /* ===== 水底（砂：アルベド＋ノーマルマップ＋PBR＋影＋コースティクス） ===== */
  const NEAR_EXT = 30; // 手前へ延ばす（画面の下まで水底がつづくように）
  const sandD = td + NEAR_EXT, sandZ = zMid + NEAR_EXT / 2;
  const sTex = sandTextures(512, aniso);
  const sandRep = [tw / 3.2, sandD / 3.2];
  for (const t of [sTex.map, sTex.normal]) t.repeat.set(sandRep[0], sandRep[1]);
  const sandMat = patchUnderwater(new THREE.MeshStandardMaterial({ map: sTex.map, normalMap: sTex.normal, normalScale: new THREE.Vector2(0.9, 0.9), color: 0xffffff, roughness: 0.96, metalness: 0, envMap: aq.envWater, envMapIntensity: 0.35 }), {
    caustic: 1.5, abs: 0.2,
    macro: 'float mc = fbm(vWP.xz * 0.11, 4); diffuseColor.rgb *= 0.90 + 0.22 * mc; float pk = fbm(vWP.xz * 0.07 + 9.0, 3); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, 0.90, 0.98), smoothstep(0.42, 0.68, pk) * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 1.03, 1.02), smoothstep(0.50, 0.75, fbm(vWP.xz * 0.06 - 4.0, 3)) * 0.8);',
  });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(tw, sandD, 8, 6), sandMat);
  sand.rotation.x = -Math.PI / 2; sand.position.set(0, FLOOR_Y, sandZ); sand.receiveShadow = true; group.add(sand);
  if (hx) { // 泳ぐ範囲の左右のふちが、ほんの少しだけ分かるすじ（壁は出さない）
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xd8a0b8, transparent: true, opacity: 0.10, depthWrite: false, fog: false });
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.55, td * 0.92), edgeMat);
      strip.rotation.x = -Math.PI / 2; strip.position.set(sx * hx, FLOOR_Y + 0.014, zMid); strip.renderOrder = 1; group.add(strip);
    }
  }

  /* ===== かわいいサンゴ礁（reef.js：まとめた4つのメッシュ。画質で見せる数をかえる） ===== */
  const reef = buildReef({ U, hx, zNear, zFar, floorY: FLOOR_Y, decor: seabedDecor(hx, hz, zNear, zFar), rnd, sandHalfW: tw / 2 });
  reef.meshes.forEach((m) => group.add(m));
  aq.parts.reef = reef;

  /* ===== 海藻（群れで生え、しなやかにゆれる） ===== */
  const WEED_MAX = 140;
  const weedGeo = new THREE.PlaneGeometry(1, 1, 1, 12); weedGeo.translate(0, 0.5, 0);
  const weedMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uQ: U.uQ, uOcean: U.uOcean, uShallow: U.uShallow, uDeep: U.uDeep, uWK: U.uWK, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uTime; varying float vH; varying vec3 vC; varying vec3 vWP; varying vec2 vUv; varying float vFD; attribute vec3 aCol; attribute float aPh;
      void main(){ vUv = uv; float k = uv.y; vH = k; vC = aCol; vec3 p = position;
        p.x *= 1.0 - 0.78 * k * k;
        vec4 w = instanceMatrix * vec4(p, 1.0);
        float sw = sin(uTime * 0.9 + aPh + k * 3.2) * 0.30 + sin(uTime * 1.8 + aPh * 2.1 + k * 5.5) * 0.08;
        float sz = cos(uTime * 0.7 + aPh * 1.3 + k * 2.0) * 0.15;
        w.x += sw * k * k; w.z += sz * k * k; w.y -= (sw * sw + sz * sz) * k * k * 0.25;
        vWP = w.xyz; vec4 mv = viewMatrix * w; vFD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uQ, uOcean; uniform vec3 fogColor; uniform float fogNear, fogFar; varying float vH; varying vec3 vC; varying vec3 vWP; varying vec2 vUv; varying float vFD;
      ${NOISE_GLSL}${WATERFOG_GLSL}${CAUSTIC_GLSL}
      void main(){
        float rib = 1.0 - smoothstep(0.0, 0.5, abs(vUv.x - 0.5) * 2.0);
        vec3 c = mix(vC * vec3(0.66, 0.74, 0.95), vC * 1.12, smoothstep(0.0, 0.7, vH)) * (0.88 + 0.18 * rib);
        c = mix(c, vec3(1.0, 0.97, 0.92), pow(vH, 4.0) * 0.35);
        c += vec3(1.0, 0.95, 0.9) * smoothstep(0.78, 1.0, abs(vUv.x - 0.5) * 2.0) * 0.12;
        float dep = max(uOcean - vWP.y, 0.0);
        if (uQ > 0.5) { vec3 cs = causticRGB(vWP.xz * 0.40, uTime * 0.55, uQ); c += vC * cs * 0.7 * absorbK(dep * 0.2); }
        c *= absorbK(dep * 0.2);
        c = mix(c, fogColor, smoothstep(fogNear, fogFar, vFD));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const weed = new THREE.InstancedMesh(weedGeo, weedMat, WEED_MAX);
  const wCol = new THREE.InstancedBufferAttribute(new Float32Array(WEED_MAX * 3), 3), wPh = new THREE.InstancedBufferAttribute(new Float32Array(WEED_MAX), 1);
  const dummy = new THREE.Object3D();
  const greens = [0x5fe0b0, 0x8fe872, 0x4fd6d0, 0xff9ec4, 0xc2a6ff, 0xffc08a, 0x7fe0a0].map((h) => new THREE.Color(h));
  { // 房ごとに数本。順番は混ぜておき、先頭から数を減らしても偏らないようにする
    const clumps = []; const nC = Math.ceil(WEED_MAX / 4);
    for (let c = 0; c < nC; c++) { const wide = rnd() < 0.6; clumps.push({ x: wide ? (rnd() < 0.5 ? -1 : 1) * (hx * 0.5 + rnd() * 7) : (rnd() * 2 - 1) * (hx - 0.4), z: zNear + 10 + (zFar - zNear - 10) * (0.04 + rnd() * 0.95), cc: greens[c % greens.length] }); }
    for (let i = 0; i < WEED_MAX; i++) {
      const cl = clumps[(i * 7) % nC]; // 先頭から並ぶほどちがう房に
      const h = 0.6 + rnd() * 1.7;
      dummy.position.set(cl.x + (rnd() - 0.5) * 0.35, FLOOR_Y - 0.02, cl.z + (rnd() - 0.5) * 0.35); dummy.rotation.set(0, rnd() * 6, (rnd() - 0.5) * 0.25); dummy.scale.set(0.16 + rnd() * 0.16, h, 1); dummy.updateMatrix();
      weed.setMatrixAt(i, dummy.matrix);
      const c = cl.cc; wCol.setXYZ(i, c.r * (0.8 + rnd() * 0.4), c.g * (0.8 + rnd() * 0.4), c.b * (0.8 + rnd() * 0.4)); wPh.setX(i, rnd() * 6.28);
    }
  }
  weed.geometry.setAttribute('aCol', wCol); weed.geometry.setAttribute('aPh', wPh);
  weed.frustumCulled = false; group.add(weed); aq.parts.weed = weed;

  /* ===== 光の筋（立体のカーテン。猫の前後を通る） ===== */
  const RAYS_MAX = 12;
  const rayMat = (seed) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uRays: U.uRays, uSeed: { value: seed }, uOcean: U.uOcean, uA: { value: 0.1 } },
    toneMapped: true,
    vertexShader: 'varying vec2 vUv; varying vec3 vWP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uSeed, uRays, uA; varying vec2 vUv; varying vec3 vWP;
      ${NOISE_GLSL}
      void main(){
        float e = smoothstep(0.0, 0.40, vUv.x) * smoothstep(1.0, 0.60, vUv.x);
        float f = pow(vUv.y, 1.25) * smoothstep(1.0, 0.86, vUv.y);
        float st = vnoise(vec2(vUv.x * 6.0 + uSeed * 3.0, uTime * 0.14 + uSeed)) * 0.6 + vnoise(vec2(vUv.x * 16.0 - uTime * 0.06, uSeed * 2.0 + vUv.y * 0.6)) * 0.4;
        float s = 0.70 + 0.30 * sin(uTime * 0.55 + uSeed + vUv.y * 3.0);
        float a = e * f * s * (0.30 + 1.1 * st * st) * uA * uRays;
        // 真横から見たときは消す。不透明扱いになったとき黒い棒に見えないよう、アルファ0は捨て、アルファは強度そのものにする。
        vec3 N = normalize(cross(dFdx(vWP), dFdy(vWP)));
        a *= smoothstep(0.035, 0.16, abs(dot(N, normalize(cameraPosition - vWP))));
        if (a < 0.012) discard;
        vec3 rayC = vWP.x < 0.0 ? vec3(1.0, 0.46, 0.14) : vec3(0.22, 0.55, 1.0);
        gl_FragColor = vec4(rayC * a * 0.55, a * 0.38);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const rays = [];
  const rayH = oceanY - FLOOR_Y;
  for (let i = 0; i < RAYS_MAX; i++) {
    const rw = 0.42 + rnd() * 0.55, ray = new THREE.Mesh(new THREE.PlaneGeometry(rw, 1), rayMat(rnd() * 8));
    ray.renderOrder = 3;
    ray.userData = { x: (rnd() * 2 - 1) * (hx + 2.5), z: zNear + 1 + (zFar - zNear) * ((i + rnd() * 0.8) / RAYS_MAX), ph: rnd() * 6, rot: -0.38 + (rnd() - 0.5) * 0.12 };
    ray.scale.y = rayH * 0.97; ray.frustumCulled = false; group.add(ray); rays.push(ray);
  }

  /* ===== 泡（GPU で上昇。屈折ふうのふち取りとハイライト） ===== */
  const NB = 160;
  const bubGeo = new THREE.SphereGeometry(1, 12, 9);
  const bB = new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4), bS = new THREE.InstancedBufferAttribute(new Float32Array(NB * 2), 2);
  for (let i = 0; i < NB; i++) { bB.setXYZW(i, (rnd() * 2 - 1) * (hx + 1), zNear + (zFar - zNear) * rnd(), rnd(), 0.25 + rnd() * 0.6); bS.setXY(i, 0.03 + rnd() * 0.09, rnd() * 6); }
  bubGeo.setAttribute('aB', bB); bubGeo.setAttribute('aS', bS);
  const bubMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uOcean: U.uOcean, uSpan: { value: Math.max(0.8, oceanY - FLOOR_Y - 0.25) }, uFloor: { value: FLOOR_Y }, uShallow: U.uShallow, uDeep: U.uDeep, uWK: U.uWK, uQ: U.uQ, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uTime, uSpan, uFloor; attribute vec4 aB; attribute vec2 aS; varying vec3 vN; varying vec3 vWP; varying float vFD; varying float vK; varying float vSd;
      void main(){ vSd = aS.y; float k = fract(aB.z + uTime * aB.w * 0.05); vK = k;
        float y = uFloor + 0.15 + k * uSpan;
        vec3 c = vec3(aB.x + sin(uTime * 0.8 + aS.y) * 0.25, y, aB.y + cos(uTime * 0.6 + aS.y) * 0.2);
        float sz = aS.x * (0.7 + 0.5 * k) * (1.0 + 0.07 * sin(uTime * 8.0 + aS.y * 9.0));
        vec3 p = position; p.y *= 1.0 + 0.08 * sin(uTime * 6.0 + aS.y * 5.0); vN = normalize(position);
        vec3 wp = c + p * sz; vWP = wp; vec4 mv = viewMatrix * vec4(wp, 1.0); vFD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uOcean, uQ; uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec3 vN; varying vec3 vWP; varying float vFD; varying float vK; varying float vSd;
      ${WATERFOG_GLSL}
      void main(){
        vec3 V = normalize(cameraPosition - vWP); vec3 N = normalize(vN);
        float nv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - nv, 2.6);
        vec3 R = reflect(-V, N);
        float hl = pow(max(dot(R, normalize(vec3(0.5, 0.8, -0.2))), 0.0), 40.0) * 2.6;
        float hl2 = pow(max(dot(R, normalize(vec3(-0.4, -0.7, 0.3))), 0.0), 24.0) * 0.5;
        vec3 tint = mix(vec3(0.85, 0.97, 1.0), waterFog(max(uOcean - vWP.y, 0.0)) * 1.2, 0.25);
        vec3 irid = 0.55 + 0.45 * cos(6.28318 * (rim * 0.9 + vSd * 0.13 + vec3(0.0, 0.33, 0.67)));
        vec3 c = tint * (0.18 + rim * 0.6) + irid * rim * 0.85 + vec3(1.0) * (hl + hl2);
        float a = clamp(0.07 + rim * 0.78 + (hl + hl2) * 0.5, 0.0, 0.95) * smoothstep(0.0, 0.04, vK) * smoothstep(1.0, 0.96, vK);
        c = mix(c, fogColor, smoothstep(fogNear, fogFar, vFD) * 0.8);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const bubbles = new THREE.InstancedMesh(bubGeo, bubMat, NB);
  bubbles.frustumCulled = false; bubbles.renderOrder = 5;
  const id4 = new THREE.Matrix4(); for (let i = 0; i < NB; i++) bubbles.setMatrixAt(i, id4);
  group.add(bubbles);

  /* ===== プランクトン・マリンスノー（GPU でゆらゆら） ===== */
  const NP = 480;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(NP * 3), pPS = new Float32Array(NP * 2);
  for (let i = 0; i < NP; i++) { pPos[i * 3] = (rnd() * 2 - 1) * (hx + 2); pPos[i * 3 + 1] = FLOOR_Y + rnd() * (oceanY - FLOOR_Y); pPos[i * 3 + 2] = zNear + 2 + (zFar - zNear - 4) * rnd(); pPS[i * 2] = 0.012 + Math.pow(rnd(), 3) * 0.04; pPS[i * 2 + 1] = rnd() * 20; }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('aPS', new THREE.BufferAttribute(pPS, 2));
  const plank = new THREE.Points(pGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uPx: U.uPx, uSpan: { value: oceanY - FLOOR_Y - 0.3 }, uFloor: { value: FLOOR_Y + 0.15 }, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uTime, uPx, uSpan, uFloor; attribute vec2 aPS; varying float vA; varying float vFD;
      void main(){ vec3 p = position; float ph = aPS.y;
        p.x += sin(uTime * 0.21 + ph) * 0.45 + sin(uTime * 0.07 + ph * 3.0) * 0.3;
        p.z += cos(uTime * 0.17 + ph * 1.3) * 0.4;
        float k = fract((position.y - uFloor) / uSpan + uTime * (0.006 + 0.01 * fract(ph * 0.37)) + sin(uTime * 0.3 + ph) * 0.01);
        p.y = uFloor + k * uSpan;
        vA = smoothstep(0.0, 0.1, k) * smoothstep(1.0, 0.88, k) * (0.55 + 0.45 * sin(uTime * 1.7 + ph * 6.0));
        vec4 mv = viewMatrix * vec4(p, 1.0); vFD = -mv.z; gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aPS.x * uPx / max(0.5, -mv.z), 1.2, 12.0); }`,
    fragmentShader: `uniform vec3 fogColor; uniform float fogNear, fogFar; varying float vA; varying float vFD;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.0) * vA;
        a *= 1.0 - smoothstep(fogNear, fogFar, vFD) * 0.8;
        gl_FragColor = vec4(vec3(0.35, 0.68, 1.0) * a * 0.42, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  plank.frustumCulled = false; plank.renderOrder = 4; group.add(plank);

  /* ===== きらきら・ハートのつぶ（ふわっと上がる。やわらかい星形と、ときどきハート） ===== */
  const NK = 96;
  const kGeo = new THREE.BufferGeometry();
  const kPos = new Float32Array(NK * 3), kA = new Float32Array(NK * 4);
  for (let i = 0; i < NK; i++) { kPos[i * 3] = (rnd() * 2 - 1) * (hx + 4); kPos[i * 3 + 1] = FLOOR_Y + rnd() * (oceanY - FLOOR_Y - 0.5); kPos[i * 3 + 2] = zNear + 2 + (zFar - zNear - 4) * rnd(); kA[i * 4] = 0.10 + rnd() * 0.12; kA[i * 4 + 1] = rnd() * 40; kA[i * 4 + 2] = i % 6 === 0 ? 1 : 0; kA[i * 4 + 3] = rnd(); }
  kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3)); kGeo.setAttribute('aK', new THREE.BufferAttribute(kA, 4));
  const sparks = new THREE.Points(kGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uPx: U.uPx, uSpan: { value: oceanY - FLOOR_Y - 0.5 }, uFloor: { value: FLOOR_Y + 0.2 }, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uTime, uPx, uSpan, uFloor; attribute vec4 aK; varying float vA; varying float vH; varying vec3 vCol; varying float vFD; varying float vR;
      void main(){ vec3 p = position; float ph = aK.y;
        p.x += sin(uTime * 0.35 + ph) * 0.5 + sin(uTime * 0.13 + ph * 2.0) * 0.3; p.z += cos(uTime * 0.28 + ph * 1.7) * 0.4;
        float k = fract((position.y - uFloor) / uSpan + uTime * (0.012 + 0.012 * aK.w) + fract(ph * 0.13));
        p.y = uFloor + k * uSpan;
        float tw = 0.5 + 0.5 * sin(uTime * (1.6 + aK.w * 2.0) + ph * 5.0);
        vA = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.85, k) * (0.45 + 0.55 * tw); vH = aK.z; vR = ph;
        float h = fract(ph * 0.071 + aK.w);
        vCol = h < 0.25 ? vec3(1.0, 0.72, 0.86) : h < 0.5 ? vec3(1.0, 0.95, 0.65) : h < 0.75 ? vec3(0.75, 0.9, 1.0) : vec3(0.85, 0.78, 1.0);
        if (aK.z > 0.5) vCol = vec3(1.0, 0.62, 0.78);
        vec4 mv = viewMatrix * vec4(p, 1.0); vFD = -mv.z; gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aK.x * uPx / max(0.5, -mv.z) * (aK.z > 0.5 ? 1.5 : 1.0), 2.0, 40.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 fogColor; uniform float fogNear, fogFar; varying float vA; varying float vH; varying vec3 vCol; varying float vFD; varying float vR;
      void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; float a;
        if (vH > 0.5) { q.y = -q.y * 1.0 + 0.15; q *= 1.25; float x = q.x, y = q.y; float f = pow(x * x + y * y - 0.55, 3.0) - x * x * y * y * y * 1.4; a = smoothstep(0.02, -0.02, f) * 0.85 + smoothstep(0.5, 0.0, length(q)) * 0.15; }
        else { float r = length(q); float ang = abs(q.x * q.y); float star = smoothstep(0.10, 0.0, ang + (r - 0.15) * 0.14) * smoothstep(1.0, 0.1, r); float core = smoothstep(0.35, 0.0, r); a = star * 1.1 + core * 0.9; }
        a *= vA; if (a < 0.01) discard;
        a *= 1.0 - smoothstep(fogNear, fogFar, vFD) * 0.6;
        gl_FragColor = vec4(vCol * a * 0.7, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sparks.frustumCulled = false; sparks.renderOrder = 4; group.add(sparks);

  /* ===== しぶき・泡・あわ（CPU の小さなパーティクル。ポイントスプライトで 1 回の描画） ===== */
  const NS = 700;
  const sGeo = new THREE.BufferGeometry();
  const sPos = new Float32Array(NS * 3), sLife = new Float32Array(NS), sSize = new Float32Array(NS), sType = new Float32Array(NS);
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute('aLife', new THREE.BufferAttribute(sLife, 1).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute('aType', new THREE.BufferAttribute(sType, 1).setUsage(THREE.DynamicDrawUsage));
  const spray = new THREE.Points(sGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uPx: U.uPx, uTime: U.uTime, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uPx; attribute float aLife, aSize, aType; varying float vL; varying float vT; varying float vFD; varying float vSeed;
      void main(){ vL = aLife; vT = aType; vSeed = position.x * 13.0 + position.z * 7.0; vec4 mv = viewMatrix * vec4(position, 1.0); vFD = -mv.z; gl_Position = projectionMatrix * mv;
        gl_PointSize = aLife > 0.0 ? clamp(aSize * uPx / max(0.5, -mv.z), 1.5, 90.0) : 0.0; }`,
    fragmentShader: `uniform float uTime; uniform vec3 fogColor; uniform float fogNear, fogFar; varying float vL; varying float vT; varying float vFD; varying float vSeed;
      ${NOISE_GLSL}
      void main(){
        vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; vec3 c; float a;
        if (vT < 0.5) { // しぶき（水しぶきのつぶ）
          a = smoothstep(1.0, 0.55, d); float hl = smoothstep(0.35, 0.0, length(q - vec2(-0.14, -0.14)));
          c = vec3(0.86, 0.96, 1.0) * (0.9 + hl * 3.0); a *= 0.9 * min(1.0, vL * 3.0);
        } else if (vT < 1.5) { // あわ（水面にうかぶ泡のかたまり）
          float n = 0.45 + 0.55 * vnoise(q * 9.0 + vSeed); a = smoothstep(1.0, 0.15, d) * n; c = vec3(0.95, 1.0, 1.0) * 1.15; a *= min(1.0, vL * 1.6) * 0.8;
        } else { // 水中の泡
          float ring = smoothstep(0.62, 0.94, d) * smoothstep(1.0, 0.92, d); float hl = smoothstep(0.30, 0.0, length(q - vec2(-0.20, -0.22)));
          a = ring * 0.8 + 0.07 * smoothstep(1.0, 0.0, d) + hl * 0.9; c = vec3(0.82, 0.97, 1.0) * (0.7 + hl * 2.5); a *= min(1.0, vL * 2.0);
        }
        if (a < 0.01) discard;
        c = mix(c, fogColor, smoothstep(fogNear, fogFar, vFD) * 0.7);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  spray.frustumCulled = false; spray.renderOrder = 7; group.add(spray);
  const sVel = new Float32Array(NS * 3), sMax = new Float32Array(NS), sAge = new Float32Array(NS), sSz0 = new Float32Array(NS);
  let sNext = 0;
  const emit = (type, x, y, z, vx, vy, vz, life, size) => {
    const i = sNext; sNext = (sNext + 1) % NS;
    sPos[i * 3] = x; sPos[i * 3 + 1] = y; sPos[i * 3 + 2] = z; sVel[i * 3] = vx; sVel[i * 3 + 1] = vy; sVel[i * 3 + 2] = vz;
    sMax[i] = life; sAge[i] = 0; sLife[i] = 1; sType[i] = type; sSz0[i] = size; sSize[i] = size;
  };
  let tierCfg = { q: 3, detail: 3 };
  aq.puff = (x, y, z, k = 2) => {
    for (let i = 0; i < k; i++) emit(2, x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.5) * 0.15, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.25, 0.5 + Math.random() * 0.7, 0, 1.6 + Math.random() * 1.0, 0.035 + Math.random() * 0.06);
  };
  let ripN = 0, lastRip = -9, nowS = 0;
  aq.splash = (x, z) => {
    const dl = tierCfg.detail, nd = [3, 5, 7, 9][dl], nf = [2, 3, 4, 6][dl], nb = [3, 5, 6, 8][dl];
    for (let i = 0; i < nd; i++) {
      const ang = Math.random() * 6.283, spd = 1.2 + Math.random() * 2.6;
      emit(0, x + Math.cos(ang) * 0.08, oceanY + 0.1, z + Math.sin(ang) * 0.05, Math.cos(ang) * spd, 3.2 + Math.random() * 4.6, Math.sin(ang) * spd * 0.4, 0.55 + Math.random() * 0.4, 0.05 + Math.random() * 0.07);
    }
    for (let i = 0; i < nf; i++) emit(1, x + (Math.random() - 0.5) * 0.6, oceanY + 0.015, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.8, 0.18 + Math.random() * 0.2);
    for (let i = 0; i < nb; i++) emit(2, x + (Math.random() - 0.5) * 0.7, oceanY - 0.1 - Math.random() * 0.15, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.25, 0.5 + Math.random() * 0.9, 0, 1.4 + Math.random() * 0.9, 0.035 + Math.random() * 0.06);
    if (nowS - lastRip > 0.11) { lastRip = nowS; U.uRip.value[ripN++ & 7].set(x, z, nowS, 0.045); }
  };

  /* ===== 水面（ノーマルマップのさざ波・フレネル・屈折・全反射・太陽のきらめき） ===== */
  const nTex = waterNormalTex(256, aniso); nTex.repeat.set(1, 1);
  const surfGeo = new THREE.PlaneGeometry((hx * 2 + 8) * 1.05, td * 1.08, 40, 140); surfGeo.rotateX(-Math.PI / 2);
  const surfMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uQ: U.uQ, uOcean: U.uOcean, uRip: U.uRip, uShallow: U.uShallow, uDeep: U.uDeep, uWK: U.uWK, tNorm: { value: nTex }, fogColor: U.fogColor, fogNear: U.fogNear, fogFar: U.fogFar },
    vertexShader: `uniform float uTime, uOcean; varying vec3 vW; varying float vHt;
      void main(){ vec3 p = position; p.y = uOcean;
        float h = 0.030 * sin(p.x * 1.1 + p.z * 0.7 + uTime * 1.2) + 0.020 * sin(p.x * 2.3 - p.z * 1.4 - uTime * 1.7) + 0.010 * sin(p.z * 3.1 + p.x * 0.9 + uTime * 2.3);
        p.y += h; vHt = h;
        vec4 w = modelMatrix * vec4(p + vec3(0.0, 0.0, ${zMid.toFixed(3)}), 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uQ, uOcean; uniform vec4 uRip[8]; uniform sampler2D tNorm; uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec3 vW; varying float vHt;
      ${NOISE_GLSL}${SKY_GLSL}${WATERFOG_GLSL}
      vec3 skyAt(vec3 d){ return sky3(vec3(d.x, max(d.y, 0.0) * 1.0, d.z), uTime, uQ); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        vec2 p = vW.xz;
        vec2 s1 = texture2D(tNorm, p * 0.21 + vec2(uTime * 0.020, uTime * 0.011)).xy * 2.0 - 1.0;
        vec2 s2 = texture2D(tNorm, p * 0.53 + vec2(-uTime * 0.027, uTime * 0.016)).xy * 2.0 - 1.0;
        vec2 s3 = uQ > 2.5 ? texture2D(tNorm, p * 1.7 + vec2(uTime * 0.05, -uTime * 0.04)).xy * 2.0 - 1.0 : vec2(0.0);
        vec2 sl = (s1 * 0.8 + s2 * 0.55 + s3 * 0.35) * 0.55;
        for (int i = 0; i < 8; i++) { vec4 r = uRip[i]; float age = uTime - r.z; if (age > 0.0 && age < 1.8) { vec2 dd = p - r.xy; float L = length(dd) + 1e-3; float f = r.w * exp(-age * 2.2) * exp(-L * 0.8) * cos(L * 9.0 - age * 7.5) * 9.0; sl += dd / L * f; } }
        vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
        bool under = cameraPosition.y < vW.y;
        vec3 col; float alpha;
        if (!under) {
          float cosI = clamp(dot(N, V), 0.0, 1.0);
          float F = 0.02 + 0.98 * pow(1.0 - cosI, 5.0);
          vec3 R = reflect(-V, N); R.y = abs(R.y);
          vec3 refl = skyAt(R);
          vec3 T = refract(-V, N, 1.0 / 1.333);
          vec3 body = waterFog(1.1 + max(-T.y, 0.0) * 1.5) * 0.9;
          col = mix(body, refl, F);
          float sg = pow(max(dot(R, SUN_DIR), 0.0), 380.0); col += vec3(1.0, 0.9, 0.7) * sg * 14.0 * (uQ > 0.5 ? 1.0 : 0.3);
          float crest = smoothstep(0.55, 0.8, vnoise(p * 2.6 + vec2(uTime * 0.3, 0.0))) * smoothstep(0.015, 0.05, vHt);
          if (uQ > 1.5) col = mix(col, vec3(1.0), crest * 0.5);
          alpha = 0.35 + 0.65 * F;
        } else {
          N = -N;
          float cosI = clamp(dot(N, V), 0.0, 1.0);
          float sinT2 = 1.333 * 1.333 * (1.0 - cosI * cosI);
          vec3 R = reflect(-V, N);
          vec3 und = mix(waterFog(1.6 + max(-R.y, 0.0) * 2.0), vec3(0.35, 0.33, 0.24) * absorbK(4.0), smoothstep(-0.1, -0.5, R.y) * 0.5);
          if (sinT2 >= 1.0) { col = und; alpha = 0.95; }
          else {
            float cosT = sqrt(1.0 - sinT2);
            float rs = (1.333 * cosI - cosT) / (1.333 * cosI + cosT), rp = (cosI - 1.333 * cosT) / (cosI + 1.333 * cosT);
            float F = 0.5 * (rs * rs + rp * rp);
            vec3 T = refract(-V, N, 1.333); T.y = abs(T.y);
            vec3 win = skyAt(T) * vec3(0.78, 0.92, 1.0);
            col = mix(win, und, clamp(F, 0.0, 1.0));
            alpha = 0.55 + 0.4 * F;
          }
        }
        float front = smoothstep(1.85, 0.65, vW.z);
        float fd = length(vW - cameraPosition);
        col = mix(col, fogColor, smoothstep(fogNear, fogFar, fd) * 0.8);
        alpha *= front * (1.0 - smoothstep(fogNear, fogFar, fd) * 0.45);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const surface = new THREE.Mesh(surfGeo, surfMat);
  surface.position.set(0, 0, 0); surface.renderOrder = 6; surface.frustumCulled = false; group.add(surface);

  /* ===== ティア・更新 ===== */
  aq.setTier = (cfg) => {
    tierCfg = cfg; aq.tier = cfg.id; U.uQ.value = cfg.q;
    rays.forEach((r, i) => { r.visible = i < cfg.rays; if (r.material.uniforms) r.material.uniforms.uA.value = 0.16 * Math.pow(12 / Math.max(3, cfg.rays), 0.15) * (cfg.q > 0 ? 1 : 0.7); });
    bubbles.count = cfg.bubbles; plank.geometry.setDrawRange(0, cfg.plank); weed.count = cfg.weed;
    reef.meshes.forEach((m, i) => { m.visible = i < (cfg.reef ?? 4); }); sparks.geometry.setDrawRange(0, cfg.sparks ?? 0); sparks.visible = (cfg.sparks ?? 0) > 0;
    U.uRays.value = cfg.q > 0 ? 1 : 0.7;
  };
  aq.resize = (pxH, fovDeg) => { U.uPx.value = pxH / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg / 2))); };
  aq.reset = () => { sLife.fill(0); sSize.fill(0); sGeo.attributes.aLife.needsUpdate = sGeo.attributes.aSize.needsUpdate = true; U.uRip.value.forEach((v) => v.set(0, 0, -1e4, 0)); };
  aq.update = (now, dt) => {
    nowS = now; U.uTime.value = now;
    rays.forEach((ray) => {
      const u = ray.userData;
      ray.position.set(u.x + Math.sin(now * 0.12 + u.ph) * 0.7, FLOOR_Y + rayH * 0.485, u.z);
      ray.rotation.z = u.rot + Math.sin(now * 0.15 + u.ph) * 0.05;
    });
    for (let i = 0; i < NS; i++) {
      if (sLife[i] <= 0) continue;
      const t = sType[i];
      sAge[i] += dt; const k = sAge[i] / sMax[i];
      if (k >= 1) { sLife[i] = 0; sSize[i] = 0; continue; }
      if (t < 0.5) { // しぶき：放物線。水面にもどったら消える
        sVel[i * 3 + 1] -= 16 * dt; sPos[i * 3] += sVel[i * 3] * dt; sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt; sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
        sLife[i] = 1 - k; sSize[i] = sSz0[i] * (1 - k * 0.5);
        if (sPos[i * 3 + 1] < oceanY - 0.1) { sLife[i] = 0; sSize[i] = 0; }
      } else if (t < 1.5) { // あわ：水面でひろがってきえる
        sPos[i * 3] += sVel[i * 3] * dt; sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt; sPos[i * 3 + 1] = oceanY + 0.012 + 0.01 * Math.sin(now * 3 + i);
        sLife[i] = 1 - k; sSize[i] = sSz0[i] * (0.7 + k * 0.9);
      } else { // 水中の泡：ゆらゆら上がって水面でぱちん
        sPos[i * 3] += (sVel[i * 3] + Math.sin(now * 3 + i) * 0.12) * dt; sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
        sLife[i] = 1 - k * 0.6; sSize[i] = sSz0[i] * (0.9 + 0.3 * k);
        if (sPos[i * 3 + 1] > oceanY - 0.03) { sLife[i] = 0; sSize[i] = 0; }
      }
    }
    sGeo.attributes.position.needsUpdate = true; sGeo.attributes.aLife.needsUpdate = true; sGeo.attributes.aSize.needsUpdate = true; sGeo.attributes.aType.needsUpdate = true;
  };
  aq.hideWater = () => { sparks.visible = false; surface.visible = false; spray.visible = false; bubbles.visible = false; plank.visible = false; for (const ray of rays) ray.visible = false; };
  aq.setTier({ id: 3, q: 3, detail: 3, rays: 12, bubbles: 140, plank: 420, weed: 128, reef: 4, sparks: 80 });
  buildUnderwater._c = aq;
  return aq;
}
