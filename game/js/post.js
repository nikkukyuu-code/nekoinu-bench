// 猫ベンチ — 後処理：MSAA のオフスクリーン → ブルーム → ACES + sRGB で画面へ。
import * as THREE from './vendor/three.module.min.js';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BRIGHT = /* glsl */`uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThresh; varying vec2 vUv;
vec3 pre(vec3 c){ if (uThresh < 0.0) return c; float l = max(c.r, max(c.g, c.b)); float knee = 0.5; float s = clamp(l - uThresh + knee, 0.0, 2.0 * knee); s = s * s / (4.0 * knee + 1e-4); float k = max(s, l - uThresh) / max(l, 1e-4); return c * k; }
void main(){ vec2 o = uTexel * 1.5;
  vec3 c = pre(texture2D(tMap, vUv + vec2(-o.x, -o.y)).rgb) + pre(texture2D(tMap, vUv + vec2(o.x, -o.y)).rgb) + pre(texture2D(tMap, vUv + vec2(-o.x, o.y)).rgb) + pre(texture2D(tMap, vUv + vec2(o.x, o.y)).rgb);
  gl_FragColor = vec4(min(c * 0.25, vec3(24.0)), 1.0); }`;
const BLUR = /* glsl */`uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tMap, vUv).rgb * 0.2270270270;
  c += (texture2D(tMap, vUv + uDir * 1.3846153846).rgb + texture2D(tMap, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
  c += (texture2D(tMap, vUv + uDir * 3.2307692308).rgb + texture2D(tMap, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
  gl_FragColor = vec4(c, 1.0); }`;
const COMP = /* glsl */`uniform sampler2D tScene; uniform sampler2D tB0; uniform sampler2D tB1; uniform float uB0; uniform float uB1; uniform float uWL; uniform float uWob; uniform float uTime; uniform float uVig; varying vec2 vUv;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 uv = vUv;
  if (uWob > 0.0) {
    // 水の中のゆらぎ（水面から下にゆるくゆれる。水面ぎわは少しだけ強い）
    float below = smoothstep(uWL + 0.004, uWL - 0.02, uv.y);
    float band = exp(-pow((uv.y - uWL) / 0.03, 2.0));
    vec2 w = vec2(sin(uv.y * 70.0 + uTime * 1.6 + uv.x * 11.0), cos(uv.x * 58.0 + uTime * 1.2 + uv.y * 9.0));
    uv += w * (0.00055 * below + 0.0016 * band) * uWob;
  }
  vec3 c = texture2D(tScene, uv).rgb;
  if (uB0 > 0.0) c += texture2D(tB0, vUv).rgb * uB0;
  if (uB1 > 0.0) c += texture2D(tB1, vUv).rgb * uB1;
  vec2 q = vUv - 0.5; c *= 1.0 - uVig * dot(q, q) * 1.15;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * (1.5 / 255.0);
}`;

export function createPost(renderer) {
  const gl = renderer.getContext();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const tri = new THREE.Mesh(geo); tri.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(tri);
  const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const mBright = mk(BRIGHT, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 1.0 } });
  const mBlur = mk(BLUR, { tMap: { value: null }, uDir: { value: new THREE.Vector2() } });
  const mComp = mk(COMP, { tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, uB0: { value: 0 }, uB1: { value: 0 }, uWL: { value: 0.5 }, uWob: { value: 0 }, uTime: { value: 0 }, uVig: { value: 0.18 } }, { toneMapped: true });
  const half = renderer.capabilities.isWebGL2 && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const P = { ok: true, rt: null, w: 0, h: 0, samples: -1, b: [], hdr: half, rtType: half ? THREE.HalfFloatType : THREE.UnsignedByteType, maxSamples: renderer.capabilities.maxSamples || 0, validated: false };
  const mkRT = (w, h, samples, depth) => {
    const rt = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: P.rtType, format: THREE.RGBAFormat, depthBuffer: depth, stencilBuffer: false, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    rt.texture.colorSpace = THREE.LinearSRGBColorSpace; return rt;
  };
  const disposeAll = () => { if (P.rt) P.rt.dispose(); for (const r of P.b) r.dispose(); P.rt = null; P.b = []; };
  /** 描画バッファのサイズ(px)とMSAAサンプル数を決めて作りなおす（変わらなければ何もしない） */
  P.resize = (w, h, samples) => {
    samples = Math.min(samples, P.maxSamples, P.msaa == null ? 99 : P.msaa);
    if (P.rt && P.w === w && P.h === h && P.samples === samples) return;
    disposeAll(); P.w = w; P.h = h; P.samples = samples;
    P.rt = mkRT(w, h, samples, true);
    const w1 = Math.max(2, w >> 2), h1 = Math.max(2, h >> 2), w2 = Math.max(2, w >> 4), h2 = Math.max(2, h >> 4);
    P.b = [mkRT(w1, h1, 0, false), mkRT(w1, h1, 0, false), mkRT(w2, h2, 0, false), mkRT(w2, h2, 0, false)];
  };
  const pass = (mat, target) => { tri.material = mat; renderer.setRenderTarget(target); renderer.render(qs, cam); };
  /** opts: { bloom: 0|1|2, wl: 水平線の画面内位置(0..1), wob, time } */
  P.render = (scene, camera, opts) => {
    const prevAuto = renderer.autoClear; renderer.autoClear = true;
    renderer.setRenderTarget(P.rt); renderer.render(scene, camera);
    const bl = opts.bloom | 0;
    if (bl > 0) {
      const [a0, b0, a1, b1] = P.b;
      mBright.uniforms.tMap.value = P.rt.texture; mBright.uniforms.uTexel.value.set(1 / P.w, 1 / P.h); mBright.uniforms.uThresh.value = 1.0; pass(mBright, a0);
      mBlur.uniforms.tMap.value = a0.texture; mBlur.uniforms.uDir.value.set(1 / a0.width, 0); pass(mBlur, b0);
      mBlur.uniforms.tMap.value = b0.texture; mBlur.uniforms.uDir.value.set(0, 1 / a0.height); pass(mBlur, a0);
      if (bl > 1) {
        mBright.uniforms.tMap.value = a0.texture; mBright.uniforms.uTexel.value.set(1 / a0.width, 1 / a0.height); mBright.uniforms.uThresh.value = -1.0; pass(mBright, a1);
        mBlur.uniforms.tMap.value = a1.texture; mBlur.uniforms.uDir.value.set(1 / a1.width, 0); pass(mBlur, b1);
        mBlur.uniforms.tMap.value = b1.texture; mBlur.uniforms.uDir.value.set(0, 1 / a1.height); pass(mBlur, a1);
      }
      mComp.uniforms.tB0.value = a0.texture; mComp.uniforms.tB1.value = bl > 1 ? a1.texture : a0.texture;
    }
    mComp.uniforms.uB0.value = bl > 0 ? (bl > 1 ? 0.34 : 0.28) : 0; mComp.uniforms.uB1.value = bl > 1 ? 0.30 : 0;
    mComp.uniforms.tScene.value = P.rt.texture; mComp.uniforms.uWL.value = opts.wl; mComp.uniforms.uWob.value = opts.wob || 0; mComp.uniforms.uTime.value = opts.time || 0;
    pass(mComp, null);
    renderer.autoClear = prevAuto;
  };
  /** 後処理が本当に動くか、小さな絵を描いて読み戻して確かめる（半精度浮動小数点や MSAA が使えない端末では段階的にきりかえる）。 */
  P.validate = () => {
    const force = (() => { try { return new URLSearchParams(location.search).get('pt') || ''; } catch (_) { return ''; } })();
    const tests = [];
    if (half && force !== 'ub') { tests.push([THREE.HalfFloatType, 4], [THREE.HalfFloatType, 2], [THREE.HalfFloatType, 0]); }
    tests.push([THREE.UnsignedByteType, 4], [THREE.UnsignedByteType, 2], [THREE.UnsignedByteType, 0]);
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0.25, 0.5, 0.8);
    const tc = new THREE.PerspectiveCamera(); const buf = new Uint8Array(4);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const [type, s] of tests) {
      if (force === 'ms0' && s > 0) continue;
      try {
        while (gl.getError() !== gl.NO_ERROR) { /* drain */ }
        P.rtType = type; P.hdr = type === THREE.HalfFloatType; disposeAll(); P.samples = -1;
        P.resize(64, 64, s);
        P.render(sc, tc, { bloom: 2, wl: 0.5, wob: 1, time: 0 });
        gl.readPixels(Math.max(0, size.x >> 1), Math.max(0, size.y >> 1), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const err = gl.getError();
        if (err === gl.NO_ERROR && buf[0] + buf[1] + buf[2] > 60) { P.msaa = Math.min(s, P.maxSamples); P.validated = true; P.ok = true; P.resize(64, 64, 0); return true; }
      } catch (_) { /* 次の組み合わせへ */ }
    }
    disposeAll(); P.ok = false; P.validated = true; return false;
  };
  P.dispose = disposeAll;
  P.materials = [mBright, mBlur, mComp];
  return P;
}
