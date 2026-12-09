// 猫ベンチ — 3D ねこ注ぎベンチマーク (three.js 描画 + 猫出しからの落下と水中の泳ぎを Web Worker で計算)
import * as THREE from './vendor/three.module.min.js';
import { catKind, catFace, catMotion, catPhase, OPEN_R, OPEN_Y, SKY_PAD, bucketYOf, worldDims, oceanSurface, SWIM_TYPES, swimTypeOf } from './physics-core.js?v=20261209154622';
import { buildUnderwater, U as WU } from './underwater.js?v=20261209154622';
import { createQuality, parseForcedTier, TIERS } from './quality.js?v=20261209154622';
import { createPost } from './post.js?v=20261209154622';
import { BUILD_TIME } from './version.js?v=20261209154622';
import { DESIGN_N } from './designs.js?v=20261209154622';
import { pickShowPose, pruneShowPoses, showPoseName, uiLang, evalShowPose, composeShow, showPoseDef, dbg as poseDbg, SHOW_POSE_N } from './showposes.js?v=20261209154622';
import { kindInfo, makeFaceAtlas, makeCatGeometry, makeCatMaterial, FACES, MOTIONS, POSES, catPose } from './cats.js?v=20261209154622';
import { dogInfo, dogKind, dogScale, fighterScale, DOG_N } from './dogs.js?v=20261209154622';
import { makeDogGeometry, makeDogMaterial } from './dogmesh.js?v=20261209154622';
import { JOBS, FIGHT_MOTIONS, jobOf, motionOf, shouldSpawnBoss, BOSS_SCALE } from './fight.js?v=20261209154622';
import { createCombatFx } from './combatfx.js?v=20261209154622';
import * as fx from './fx.js?v=20261209154622';
import { detectDevice, detectDeviceSync, parseDeviceLine, friendlyDeviceLabel, isMobileLike, deviceClass, canRankMode, RANK_LOCK_MSG } from './device.js?v=20261209154622';
import * as rank from './rank.js?v=20261209154622';
import { createBoost, BOOST_FPS } from './boost.js?v=20261209154622';
import { createBoostFx } from './boostfx.js?v=20261209154622';
import { createPace, PACE_TARGET, PACE_FLOOR, rateMaxOf } from './pace.js?v=20261209154622';

const $ = (id) => document.getElementById(id);
const RUN_SEC = 60;
// ・ねこは猫出しの出口から一匹ずつ空中に出る。注ぐ速さ（匹/秒）は画面の描画FPS（約0.5秒で平滑）で調整する。
// ・はじまりは最速（PC版 約9匹/秒＝約111ミリ秒に1匹、モバイル版 約2.25匹/秒＝約444ミリ秒に1匹。いまの3割、元の3%）。24〜26fpsまで下がってきそうになったら先にゆるめ、20fpsは切らない。長いフレームは測らない。
// ・空中は以前の10倍の速さで落ち、水面でしぶきと泡を出してから、水中では普通に泳ぐ。
// ・泳ぎ（魚のように進行方向へ向く・壁や仲間をよける・群れる・14タイプ）は別スレッドの Web Worker で固定 1/60 秒ステップ。
// ・ねこは最後まで泳ぎ続ける（積もらない・止まらない・計測中に消えない）。数が増えるほど描画は重くなり、注げる数はFPSが決める。
// ・スコア＝60秒（実時間）で注いだ総数。
// ・魚は出さない。水槽や充填％はない。猫出しは水面のすぐ上（ギリギリ）にあり、出口と水面のあいだにごく小さいすきまがある。
const MODES = {
  mobile: { key: 'mobile', label: 'モバイル版', sub: 'ミニねこ・スマホ最適化', r: 0.3, dpr: 2, hi: 220, pixBudget: 2.2e6 },
  pc: { key: 'pc', label: 'PC版', sub: '超ミニねこ', r: 0.22, dpr: 1, hi: 220, pixBudget: 1.4e6 },
};
const MILESTONES = [100, 500, 1000, 2000, 3000, 5000, 10000, 20000, 30000, 50000, 75000, 100000, 150000, 200000, 300000, 500000, 1000000, 2000000, 5000000, 10000000];

/* ---------- local save (new keys only, each with -bak) ---------- */
function lsGet(k) { try { return localStorage.getItem(k) || localStorage.getItem(k + '-bak') || ''; } catch (_) { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); localStorage.setItem(k + '-bak', v); } catch (_) {} }
function lsDel(k) { try { localStorage.removeItem(k); localStorage.removeItem(k + '-bak'); } catch (_) {} }
const K_BEST = 'nekoinu-best-v1', K_DEX = 'nekoinu-dex-cat-v1', K_DEX_DOG = 'nekoinu-dex-dog-v1', K_SOUND = 'nekoinu-sound', K_MODE = 'nekoinu-mode';
let bests = (() => { try { return JSON.parse(lsGet(K_BEST) || '{}'); } catch (_) { return {}; } })();
function setBest(mode, v) { if (v > (bests[mode] || 0)) { bests[mode] = v; lsSet(K_BEST, JSON.stringify(bests)); } }
const dex = new Uint8Array(DESIGN_N);
(() => { const s = lsGet(K_DEX); if (s) { try { const b = atob(s); for (let i = 0; i < DESIGN_N; i++) { const ch = b.charCodeAt(i >> 3); if (ch === ch) dex[i] = (ch >> (i & 7)) & 1; } } catch (_) {} } })();
let dexCount = dex.reduce((a, b) => a + b, 0), dexDirty = false;
const dogDex = new Uint8Array(DOG_N);
(() => { const s = lsGet(K_DEX_DOG); if (s) { try { const b = atob(s); for (let i = 0; i < DOG_N; i++) { const ch = b.charCodeAt(i >> 3); if (ch === ch) dogDex[i] = (ch >> (i & 7)) & 1; } } catch (_) {} } })();
let dogDexCount = dogDex.reduce((a, b) => a + b, 0);
function saveDex() {
  if (!dexDirty) return;
  const pack = (arr, n, key) => { const bytes = new Uint8Array(Math.ceil(n / 8)); for (let i = 0; i < n; i++) if (arr[i]) bytes[i >> 3] |= 1 << (i & 7); lsSet(key, btoa(String.fromCharCode(...bytes))); };
  pack(dex, DESIGN_N, K_DEX); pack(dogDex, DOG_N, K_DEX_DOG); dexDirty = false;
}

/* ---------- version label ---------- */
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
$('ver').textContent = fmt.format(new Date(BUILD_TIME)).replace('T', ' ') + (Date.now() - BUILD_TIME < 5 * 60e3 ? ' 最新' : '');

/* ---------- three.js ---------- */
const canvas = $('c');
const shotMode = /(?:^|[?&])shot=/.test(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true, preserveDrawingBuffer: shotMode, failIfMajorPerformanceCaveat: false });
renderer.setClearColor(0x87c6ef, 1);
// 画質：トーンマップは ACES。影は動かない岩・サンゴだけが落とすので、地形を作ったときに1回だけ描く（毎フレームのコストなし）。
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
const camHold = new THREE.Vector3();
const lookHold = new THREE.Vector3(0, 7.6, -2.2);
let lastSpot = null;
let focusOn = lsGet('nekoinu-focus-v1') !== '0';
const combatFx = createCombatFx(scene, camera);
const hemi = new THREE.HemisphereLight(0x3a9ec0, 0x082838, 0.38); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b0, 3.15); sun.position.set(7, 28, 5);
sun.castShadow = true; sun.shadow.bias = -0.003; sun.shadow.normalBias = 0.10; scene.add(sun); scene.add(sun.target);
scene.environment = null;
const faceTex = makeFaceAtlas();
const catGeoHi = makeCatGeometry('hi'), catGeoLo = makeCatGeometry('lo');
const catMat = makeCatMaterial(faceTex, WU);
const dogGeoHi = makeDogGeometry('hi'), dogGeoLo = makeDogGeometry('lo');
const dogMat = makeDogMaterial(WU);
/* ---------- 画質ティア（低・中・高・最高）：描画時間の余裕から自動で切りかえる ---------- */
const MOBILE_DEV = isMobileLike();
const QK = MOBILE_DEV ? 'mobile' : 'pc';
const quality = createQuality({ mobile: MOBILE_DEV, forced: parseForcedTier() });
let qcfg = TIERS[quality.tier];
if (combatFx.setQuality) combatFx.setQuality(qcfg.q);
const post = createPost(renderer);
const gl = renderer.getContext();
const tqExt = gl.getExtension('EXT_disjoint_timer_query_webgl2');
let useTimer = !!tqExt;
const gpuT = { ms: 0, probeMs: 0, pending: [], cur: null, n: 0, probeAt: 0, kind: tqExt ? 'timer' : 'probe' };
function gpuBegin() { if (useTimer && !gpuT.cur && gpuT.pending.length < 6) { try { const q = gl.createQuery(); gl.beginQuery(tqExt.TIME_ELAPSED_EXT, q); gpuT.cur = q; } catch (_) {} } }
function gpuEnd() {
  if (!useTimer) return;
  try {
    if (gpuT.cur) { gl.endQuery(tqExt.TIME_ELAPSED_EXT); gpuT.pending.push(gpuT.cur); gpuT.cur = null; }
    const dis = gl.getParameter(tqExt.GPU_DISJOINT_EXT);
    while (gpuT.pending.length) {
      const q = gpuT.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      gpuT.pending.shift(); const ns = gl.getQueryParameter(q, gl.QUERY_RESULT); gl.deleteQuery(q);
      if (!dis && ns > 0) { gpuT.ms = ns / 1e6; gpuT.n++; }
    }
  } catch (_) {}
}
const tmpV = new THREE.Vector3(); let wlV = 0.5;
function shadowSetup() {
  const sh = sun.shadow, e = (M.hx || 4) + 8, hd = ((M.zNear ?? 3) - (M.zFar ?? -52)) / 2 + 6, zm = aq ? aq.zMid : -25;
  sun.position.set(7, 28, zm + 5); sun.target.position.set(0, 0.3, zm); sun.target.updateMatrixWorld();
  const sc = sh.camera; sc.left = -e; sc.right = e; sc.top = hd; sc.bottom = -hd; sc.near = 4; sc.far = 64; sc.updateProjectionMatrix();
  const n = qcfg.shadow >= 1 ? 2048 : 1024;
  if (sh.mapSize.x !== n) { if (sh.map) { sh.map.dispose(); sh.map = null; } sh.mapSize.set(n, n); }
  renderer.shadowMap.needsUpdate = true;
}
function applyTier(t, first) {
  quality.tier = t; qcfg = TIERS[t];
  if (aq) aq.setTier(qcfg);
  if (combatFx && combatFx.setQuality) combatFx.setQuality(qcfg.q);
  hemi.intensity = 0.38; renderer.toneMappingExposure = 0.92;
  if (!first) { resize(); shadowSetup(); }
}
const hiActive = () => Math.min(M.hi, qcfg.hi[QK]);
// 高ポリ（約1万ポリゴン）はカメラに近いねこ M.hi 匹。ほかは同じ形の軽量メッシュ。出たねこは計測が終わるまで全部描く（バッファは必要に応じて増やす）。

/* ---------- world (rebuilt per mode) ---------- */
let M = { ...MODES.mobile, ...worldDims(0.45) }, aq = null, sceneRoot, catsHi = null, catsLo = null, catsShow = null, dogsHi = null, dogsLo = null, bucket, dogBucket, loCap = 0, dogLoCap = 0;
const SHOW_CAP = 16;
let attrShow = null, showGeo = null, showMat = null;
let waterY = 0, epoch = 0, snapPending = null, lookN = 0, shownN = 0, snapSwimTypes = 0, fallingNow = [];
let attrHi = null, attrLo = null, attrDogHi = null, attrDogLo = null;
function makePourer(dog) {
  const g = new THREE.Group();
  const body = dog ? 0x4aa3ef : 0xff9a3c;
  const trim = dog ? 0x9fd0ff : 0xffc27a;
  const earCol = dog ? 0xf2e2c4 : 0xffc0cb;
  const bm = new THREE.MeshStandardMaterial({ color: body, roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide });
  const prof = [[1.32, 0.5], [1.2, 0.1], [1.08, -0.42], [OPEN_R, OPEN_Y]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 40), bm));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v.x * 0.97, v.y)), 32), new THREE.MeshStandardMaterial({ color: dog ? 0x1d4f86 : 0x8a4a1c, roughness: 0.7, side: THREE.BackSide })));
  const brim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.08, 10, 32), new THREE.MeshStandardMaterial({ color: trim, roughness: 0.35 }));
  brim.rotation.x = Math.PI / 2; brim.position.y = 0.5; g.add(brim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(OPEN_R, 0.07, 8, 28), new THREE.MeshStandardMaterial({ color: earCol, roughness: 0.35 }));
  lip.rotation.x = Math.PI / 2; lip.position.y = OPEN_Y; g.add(lip);
  for (const s of [-1, 1]) {
    if (dog) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bm);
      ear.scale.set(0.7, 1.35, 0.45); ear.position.set(s * 0.78, 0.42, 0.05); ear.rotation.z = s * 0.9; g.add(ear);
    } else {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 10), bm);
      ear.position.set(s * 0.86, 0.8, -0.1); ear.rotation.z = -s * 0.35; g.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), new THREE.MeshStandardMaterial({ color: earCol, roughness: 0.5 }));
      inner.position.set(s * 0.86, 0.75, 0.06); inner.rotation.z = -s * 0.35; g.add(inner);
    }
  }
  const fc = document.createElement('canvas'); fc.width = 128; fc.height = 64; const fg = fc.getContext('2d');
  fg.strokeStyle = dog ? '#163a66' : '#5a3116'; fg.lineWidth = 6; fg.lineCap = 'round';
  if (dog) {
    fg.beginPath(); fg.arc(36, 30, 8, 0, 7); fg.stroke(); fg.beginPath(); fg.arc(92, 30, 8, 0, 7); fg.stroke();
    fg.beginPath(); fg.ellipse(64, 46, 16, 8, 0, 0, 7); fg.stroke();
  } else {
    fg.beginPath(); fg.arc(36, 28, 10, Math.PI * 1.1, Math.PI * 1.9); fg.stroke();
    fg.beginPath(); fg.arc(92, 28, 10, Math.PI * 1.1, Math.PI * 1.9); fg.stroke();
    fg.beginPath(); fg.arc(56, 40, 8, 0.2, Math.PI - 0.2); fg.arc(72, 40, 8, 0.2, Math.PI - 0.2); fg.stroke();
  }
  fg.font = 'bold 22px sans-serif'; fg.fillStyle = dog ? '#163a66' : '#5a3116'; fg.textAlign = 'center';
  fg.fillText(dog ? '犬' : '猫', 64, 22);
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: ft, transparent: true }));
  face.position.set(0, 0.12, 1.19); face.rotation.x = -0.1; g.add(face);
  g.traverse((o) => { if (o.material && o.material.isMeshStandardMaterial && aq && aq.envSky) { o.material.envMap = aq.envSky; o.material.envMapIntensity = 1.0; } });
  return g;
}
function buildWorld(mode, demo = false) {
  const asp = innerWidth / Math.max(1, innerHeight);
  M = { ...MODES[mode], ...worldDims() };
  if (catsShow && catsShow.parent) catsShow.parent.remove(catsShow);
  if (sceneRoot) { scene.remove(sceneRoot); sceneRoot.traverse((o) => { if (o.geometry && o.geometry !== catGeoHi && o.geometry !== catGeoLo && o.geometry !== dogGeoHi && o.geometry !== dogGeoLo && o.geometry !== showGeo) o.geometry.dispose(); }); }
  sceneRoot = new THREE.Group(); scene.add(sceneRoot);
  const { hx, hz, H } = M;
  // 上は空、中ほどに水面、下は水中（砂・岩・海藻・光の筋・泡）。水槽も囲いもない。
  scene.background = new THREE.Color(0x0e6294);
  aq = buildUnderwater(sceneRoot, { hx, hz, H, r: M.r, zNear: M.zNear, zFar: M.zFar }, { renderer });
  aq.setTier(qcfg); shadowSetup();
  waterY = oceanSurface(H);
  // 左が猫出し（橙）、右が犬出し（青）。合計の注ぐ速さは分けて、中央でぶつかる。
  bucket = makePourer(false);
  dogBucket = makePourer(true);
  bucket.position.set(-2.15, bucketYOf(H), 0);
  dogBucket.position.set(2.15, bucketYOf(H), 0);
  sceneRoot.add(bucket, dogBucket);
  // cats（近いねこ M.hi 匹は高ポリ、ほかは軽量メッシュ。匹数の上限は設けない）
  if (catsHi) { catsHi.dispose(); catsHi = null; } if (catsLo) { catsLo.dispose(); catsLo = null; }
  if (dogsHi) { dogsHi.dispose(); dogsHi = null; } if (dogsLo) { dogsLo.dispose(); dogsLo = null; }
  if (snapPending) { releaseSnap(snapPending); snapPending = null; }
  loCap = 0; dogLoCap = 0; lookN = 0; shownN = 0; epoch++; slotIdHi = new Int32Array(M.hi); slotIdLo = null; slotIdDogHi = new Int32Array(M.hi); slotIdDogLo = null;
  { const aH = makeAttrs(M.hi); catsHi = makeInst(catGeoHi, M.hi, aH); attrHi = aH; sceneRoot.add(catsHi); }
  { const aD = makeAttrs(M.hi); dogsHi = makeInst(dogGeoHi, M.hi, aD, dogMat); attrDogHi = aD; sceneRoot.add(dogsHi); }
  ensureShow();
  ensureLo(1024);
  ensureDogLo(1024);
  // 泳ぎ（Worker）をこのモードで作り直す
  postW({ t: 'init', opt: { r: M.r, hx, hz, H, zNear: M.zNear, zFar: M.zFar }, demo, ep: epoch });
  snapN = 0; resize();
}
function makeInst(geo, c, attrs, mat = catMat) {
  const mesh = new THREE.InstancedMesh(geo, mat, c);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false;
  geo.setAttribute('aCol1', attrs.col1); geo.setAttribute('aCol2', attrs.col2); geo.setAttribute('aCol3', attrs.col3);
  geo.setAttribute('aParams', attrs.params); geo.setAttribute('aShape', attrs.shape); geo.setAttribute('aDes', attrs.des); geo.setAttribute('aWig', attrs.wig); geo.setAttribute('aVital', attrs.vital);
  return mesh;
}
/** 手前に来たねこを重ねて描く用。頂点は高ポリを共有し、インスタンス属性だけ別にする。 */
function makeShowGeometry(src) {
  const g = new THREE.BufferGeometry();
  if (src.index) g.setIndex(src.index);
  for (const name in src.attributes) {
    const a = src.attributes[name];
    if (a.isInstancedBufferAttribute) continue;
    g.setAttribute(name, a);
  }
  return g;
}
function ensureShow() {
  if (!showGeo) showGeo = makeShowGeometry(catGeoHi);
  if (!showMat) {
    showMat = catMat.clone();
    showMat.uniforms = catMat.uniforms;
    // v40: depthTest=false だと、しっぽ（体のうしろ）が体より後に描かれて正面に重なり、さらに深度バッファに
    // 書きこまれないので、あとから描く透明な水面などが手前のねこに重なって「しっぽがすきとおる」ように見えた。
    // 深度テストは有効のまま、手前のねこの深度だけニア側の狭い範囲（手前 1.5%）に縮めて、ほかのねこの陰に入らないようにする。
    showMat.depthTest = true;
    showMat.depthWrite = true;
    showMat.vertexShader = showMat.vertexShader.replace('gl_Position = projectionMatrix * mv;',
      'gl_Position = projectionMatrix * mv;\n  gl_Position.z = -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.015; // v40: 手前のねこを最前面の深度帯へ');
  }
  if (!catsShow) {
    attrShow = makeAttrs(SHOW_CAP);
    catsShow = makeInst(showGeo, SHOW_CAP, attrShow, showMat);
    catsShow.renderOrder = 8;
  }
  sceneRoot.add(catsShow);
  catsShow.count = 0;
}
function makeAttrs(c) {
  const mk = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(c * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  return { col1: mk(3), col2: mk(3), col3: mk(3), params: mk(4), shape: mk(4), des: mk(4), wig: mk(3), vital: mk(4) };
}
/** 軽量メッシュの入れ物を、必要な数まで倍々で広げる（広げるときは見た目の属性をコピーする） */
function ensureLo(n) {
  if (n <= loCap) return true;
  let c = Math.max(1024, loCap); while (c < n) c *= 2;
  try {
    const aL = makeAttrs(c);
    if (attrLo) for (const k of ['col1', 'col2', 'col3', 'params', 'shape', 'des', 'vital']) if (attrLo[k] && aL[k]) aL[k].array.set(attrLo[k].array.subarray(0, Math.min(loCap, c) * aL[k].itemSize));
    if (catsLo) { sceneRoot.remove(catsLo); catsLo.dispose(); }
    catsLo = makeInst(catGeoLo, c, aL); attrLo = aL; sceneRoot.add(catsLo);
    const ids = new Int32Array(c); if (slotIdLo) ids.set(slotIdLo.subarray(0, Math.min(slotIdLo.length, c))); slotIdLo = ids;
    loCap = c;
    return true;
  } catch (e) { console.warn('instance buffer grow failed', loCap, e); return false; }
}
function ensureDogLo(n) {
  if (n <= dogLoCap) return true;
  let c = Math.max(1024, dogLoCap); while (c < n) c *= 2;
  try {
    const aL = makeAttrs(c);
    if (attrDogLo) for (const k of ['col1', 'col2', 'col3', 'params', 'shape', 'des', 'vital']) if (attrDogLo[k] && aL[k]) aL[k].array.set(attrDogLo[k].array.subarray(0, Math.min(dogLoCap, c) * aL[k].itemSize));
    if (dogsLo) { sceneRoot.remove(dogsLo); dogsLo.dispose(); }
    dogsLo = makeInst(dogGeoLo, c, aL, dogMat); attrDogLo = aL; sceneRoot.add(dogsLo);
    const ids = new Int32Array(c); if (slotIdDogLo) ids.set(slotIdDogLo.subarray(0, Math.min(slotIdDogLo.length, c))); slotIdDogLo = ids;
    dogLoCap = c;
    return true;
  } catch (e) { console.warn('dog instance grow failed', dogLoCap, e); return false; }
}
function updateWater(dt, now) { if (aq) aq.update(now, dt); }


/* ---------- camera fit ---------- */
let resScale = 1, lastResTune = 0, lastPr = 1, noResTune = false;
let camLocked = false, lockFov = 38, lockNear = 0.1, lockFar = 200;
function restoreCam() {
  camera.position.copy(camHold);
  camera.fov = lockFov;
  camera.near = lockNear;
  camera.far = lockFar;
  camera.lookAt(lookHold);
  camera.updateProjectionMatrix();
}
function resize() {
  const w = innerWidth, h = innerHeight;
  const budget = Math.min(M.pixBudget || 1.6e6, 1e9, qcfg.budget[QK]);
  const dprCap = qcfg.dprCap[QK];
  let pr = Math.min(devicePixelRatio || 1, dprCap) * resScale;
  const pix = Math.max(1, w * h);
  if (pix * pr * pr > budget) pr = Math.sqrt(budget / pix);
  // 下限でピクセル予算を超えない（大きなPC画面で 0.55 に切り上げると 4K などで予算超過していた）
  pr = Math.min(dprCap, pr);
  if (pix * pr * pr > budget) pr = Math.sqrt(budget / pix);
  lastPr = pr;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 開いたときの見下ろしを、試合が終わるまで動かさない。縦横が変わっても位置と向きは戻す。
  let lookY = lookHold.y;
  if (!camLocked && w >= 2 && h >= 2) {
    const top = bucketYOf(M.H) + SKY_PAD, viewH = 9.35, halfW = M.hx + 0.3;
    const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max((viewH / 2) / vt, halfW / (vt * camera.aspect) + M.hz) * 0.84;
    const head = camera.aspect >= 1 ? 0.90 : 0.74;
    lookY = top - head * dist * vt;
    camera.position.set(0, lookY + dist * 0.04, dist);
    camera.lookAt(0, lookY - 0.35, -2.2);
    lookHold.set(0, lookY - 0.35, -2.2);
    camHold.copy(camera.position);
    lockFov = camera.fov; lockNear = camera.near; lockFar = camera.far;
    camLocked = true;
  } else if (camLocked) {
    camera.position.copy(camHold);
    camera.fov = lockFov; camera.near = lockNear; camera.far = lockFar;
    camera.lookAt(lookHold);
    lookY = lookHold.y;
  }
  camera.updateProjectionMatrix();
  postW({ t: 'view', camX: camera.position.x, camY: camera.position.y, camZ: camera.position.z, lookY });
  const fogNear = 34;
  const fogFar = 80;
  if (aq && aq.setFog) aq.setFog(fogNear, fogFar);
  else { WU.fogNear.value = fogNear; WU.fogFar.value = fogFar; }
  // 画面の描き込みサイズ（MSAA つきのオフスクリーン）と、水平線の画面内位置
  const dbs = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (qcfg.post && post.ok) post.resize(dbs.x, dbs.y, qcfg.samples);
  if (aq && aq.resize) aq.resize(dbs.y, camera.fov);
  camera.updateMatrixWorld(); tmpV.set(0, oceanSurface(M.H), 0).project(camera); wlV = tmpV.y * 0.5 + 0.5;
}
addEventListener('resize', resize);

/* ---------- state ---------- */
let state = 'title', runStart = 0, lastT = 0, rafN = 0, rendN = 0, fpsTrue = 60, fpsWinT = 0, fpsWinN = 0, autoPour = true, bucketX = 0, bucketTarget = 0, keyDir = 0, bucketVel = 0, bucketRot = 0, stepsPerSec = 0, totalSteps = 0, snapN = 0, catsPerSec = 0, rateWinT = 0, rateWinP = 0, lastPlop = 0, plopP = 0, workerDone = false;
let inside = 0, poured = 0, runKinds = new Set(), nextMilestone = 0, prevBest = 0, bestBroken = false, token = null, fpsEma = 60;
const pace = createPace();
/* ブースト：倍率 liveMult を「注ぐ速さ」にかける（20fpsを守る pace はそのまま効く）。間隔の下限は 0.667ms（約1,500匹/秒。ブースト×64＝PC 約576匹/秒より十分上。速さはいまの3割） */
const boost = createBoost();
let bfx = null; try { bfx = createBoostFx(fx); } catch (_) {}
let liveMult = 1, boostDbgFps = null, boostTimers = [], bossAsked = false;
const BOOST_MIN_INTERVAL_MS = 0.667;
let runTl = [], runTlN = 0; // 1秒ごとの注いだ数（0〜60秒の61点）。ランキング詳細のグラフ用
function boostReset() { runTl = []; runTlN = 0; boost.reset(); liveMult = 1; for (const id of boostTimers) clearTimeout(id); boostTimers = []; if (bfx) bfx.reset(); }
function onBoostEvent(ev) {
  if (!ev || ev.type === 'none') return;
  if (ev.type === 'start') {
    if (bfx) bfx.start();
    boostTimers.push(setTimeout(() => { if (state !== 'run') return; liveMult = ev.mult; if (bfx) bfx.double(ev.mult, ev.level); }, 900));
  } else if (ev.type === 'double') { liveMult = ev.mult; if (bfx) bfx.double(ev.mult, ev.level); }
  else if (ev.type === 'stop') { if (bfx) bfx.stop(ev.mult, ev.level); }
}
let paceHold = null;
let physStepMs = 1, lastPaceSent = 0, lastPaceLog = 0, paceLog = [];
let fpsSamples = 0, fpsSum = 0, deviceName = '判定中…', lastTick = 0, newKindToast = 0;
function setDeviceName(d) {
  if (!d) return;
  deviceName = d; // 登録用は元の文字列のまま
  const shown = friendlyDeviceLabel(d); // 表示だけ「製品名（型番）」
  const a = $('device-name'); if (a) a.textContent = shown;
  const b = $('rk-device'); if (b) b.textContent = shown;
  const c = $('r-device');
  if (c && (!c.dataset.locked || c.textContent === '判定中…' || c.textContent === '-')) c.textContent = shown;
}
try { setDeviceName(detectDeviceSync()); } catch (_) {}
detectDevice().then(setDeviceName);

/* ---------- physics worker ---------- */
const worker = new Worker(new URL('./physics-worker.js?v=20261209154622', import.meta.url), { type: 'module' });
let physReady = false, physVersion = '';
function postW(m, tr) { worker.postMessage(m, tr || []); }
function releaseSnap(m) {
  if (!m) return;
  const tr = [];
  if (m.pose && m.pose.buffer) tr.push(m.pose.buffer);
  if (m.meta && m.meta.buffer) tr.push(m.meta.buffer);
  postW({ t: 'buf', pose: m.pose, meta: m.meta }, tr);
}
worker.onerror = (e) => { console.error('physics worker error', e.message || e); };
worker.onmessage = (e) => {
  const m = e.data;
  if (m.t === 'snap') { applySnap(m); return; }
  if (m.t === 'bossErr') { console.error('boss spawn', m.message); return; }
  if (m.t === 'done') { if (state === 'run') { poured = m.poured; totalSteps = m.steps; if (m.fight) fight = m.fight; workerDone = true; updateHud(0); finishRun(); } return; }
  if (m.t === 'loaded') { physVersion = m.version; return; }
  if (m.t === 'ready') { physReady = true; return; }
};
const _c = new THREE.Color();
const SLOT_EMPTY = 0;
let dirtyLo = 1e9, dirtyHi = -1, snapDirty = false;
const perf = { snap: 0, render: 0, frame: 0, snaps: 0, jsMax: 0 };
const longTasks = { n: 0, maxMs: 0, totalMs: 0 };
try { new PerformanceObserver((l) => { if (state !== 'run') return; for (const e of l.getEntries()) { longTasks.n++; longTasks.totalMs += e.duration; if (e.duration > longTasks.maxMs) longTasks.maxMs = e.duration; } }).observe({ entryTypes: ['longtask'] }); } catch (_) {}
function writeVital(at, slot, m4) {
  if (!at || !at.vital) return;
  let species = 0, hp = 1, job = 0, w = 0;
  if (m4) {
    const b0 = m4[0] | 0;
    species = b0 & 1;
    const ko = (b0 >> 1) & 1, boss = (b0 >> 2) & 1, atk = (b0 >> 3) & 1, flash = (b0 >> 4) & 1, buff = (b0 >> 5) & 1, ice = (b0 >> 6) & 1;
    job = m4[1] | 0;
    w = (m4[2] | 0) + ko * 32 + boss * 64 + atk * 128 + flash * 256 + buff * 512 + ice * 1024;
    hp = (m4[3] | 0) / 255;
  }
  at.vital.setXYZW(slot, species, hp, job, w);
}
function m4of(meta, k) {
  if (!meta || meta.length < (k + 1) * 4) return null;
  return meta.subarray(k * 4, k * 4 + 4);
}
function isDogMeta(m4, id) { return m4 ? ((m4[0] & 1) === 1) : ((id & 1) === 0); }
function lookKind(id, m4) {
  const coat = kindInfo(catKind(id));
  if (!isDogMeta(m4, id)) return coat;
  const shape = dogInfo(dogKind(id));
  return { ...coat, name: shape.name, label: shape.label, family: '犬', ear: shape.ear, tail: shape.tail, width: shape.width };
}
function unitScale(id, m4, r) {
  const boss = m4 && ((m4[0] >> 2) & 1);
  const dog = isDogMeta(m4, id);
  let sc = boss ? r * (dog ? dogScale(id) : 1) : r * fighterScale(id, dog);
  if (boss) sc *= BOSS_SCALE;
  return sc;
}
function writeLook(at, slot, id, swim, m4) {
  let k = lookKind(id, m4);
  const dog = isDogMeta(m4, id);
  if (dog && m4 && ((m4[0] >> 2) & 1)) {
    const aki = dogInfo(1);
    k = { ...k, muzzle: aki.muzzle, earCode: aki.earCode, leg: aki.leg, tailCode: aki.tailCode, bodyL: aki.bodyL, chest: aki.chest, propW: aki.propW, c1: aki.c1, c2: aki.c2, c3: aki.c3, key: aki.key };
  }
  _c.setHex(k.c1); at.col1.setXYZ(slot, _c.r, _c.g, _c.b);
  _c.setHex(k.c2); at.col2.setXYZ(slot, _c.r, _c.g, _c.b);
  _c.setHex(k.c3); at.col3.setXYZ(slot, _c.r, _c.g, _c.b);
  if (dog) {
    at.params.setXYZW(slot, k.key, 0, 0, 1);
    at.shape.setXYZW(slot, k.muzzle, k.earCode, k.leg, catPhase(id));
    at.des.setXYZW(slot, k.bodyL, k.chest, k.tailCode, k.propW);
  } else {
    at.params.setXYZW(slot, k.key, catFace(id, swim), catMotion(id, swim), k.accMask + 64 * k.accCol);
    at.des.setXYZ(slot, k.sc, k.am, k.sd);
    at.shape.setXYZW(slot, k.ear, k.tail, k.width, catPhase(id));
    let pose = catPose(id);
    if (swim && (pose === 3 || pose === 19)) pose = pose === 3 ? 4 : 14;
    at.des.setW(slot, pose);
  }
  writeVital(at, slot, m4);
}

function writeMatrix(arr, slot, pose, p, s, upright) {
  let x = pose[p + 3], y = pose[p + 4], z = pose[p + 5], w = pose[p + 6];
  let ql = x * x + y * y + z * z + w * w;
  if (!Number.isFinite(x + y + z + w + pose[p] + pose[p + 1] + pose[p + 2] + s) || ql < 1e-8) { x = 0; y = 0; z = 0; w = 1; ql = 1; s = Math.max(s, 1e-3); }
  else { const inv = 1 / Math.sqrt(ql); x *= inv; y *= inv; z *= inv; w *= inv; }
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  const o = slot * 16;
  arr[o] = (1 - (yy + zz)) * s; arr[o + 1] = (xy + wz) * s; arr[o + 2] = (xz - wy) * s; arr[o + 3] = 0;
  arr[o + 4] = (xy - wz) * s; arr[o + 5] = (1 - (xx + zz)) * s; arr[o + 6] = (yz + wx) * s; arr[o + 7] = 0;
  arr[o + 8] = (xz + wy) * s; arr[o + 9] = (yz - wx) * s; arr[o + 10] = (1 - (xx + yy)) * s; arr[o + 11] = 0;
  if (upright) {
    const yaw = Math.atan2(arr[o + 8], arr[o + 10]);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    arr[o] = c * s; arr[o + 1] = 0; arr[o + 2] = -sn * s;
    arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0;
    arr[o + 8] = sn * s; arr[o + 9] = 0; arr[o + 10] = c * s;
  }
  arr[o + 12] = pose[p]; arr[o + 13] = pose[p + 1]; arr[o + 14] = pose[p + 2]; arr[o + 15] = 1;
}
function writeMatrixAt(arr, slot, pose, p, s, tx, ty, tz) {
  writeMatrix(arr, slot, pose, p, s);
  const o = slot * 16;
  arr[o + 12] = tx; arr[o + 13] = ty; arr[o + 14] = tz;
}
/** Worker から届いた最新の姿勢を描画用インスタンスに書く。近いねこは高ポリ、遠い・大量のときは低ポリ（物理と注ぎは無関係）。 */
let posePreviewIdx = -1, poseStudio = null;
function ensurePoseStudio() {
  if (poseStudio) return poseStudio;
  poseStudio = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(22, 16), new THREE.MeshStandardMaterial({ color: 0x1c6484, roughness: 1, metalness: 0 }));
  back.position.set(0, 1.8, -5);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.6, 48), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.95, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0; floor.receiveShadow = true;
  poseStudio.add(back, floor); poseStudio.visible = false; scene.add(poseStudio);
  return poseStudio;
}
function applyPosePreview() {
  if (posePreviewIdx < 0 || !catsHi || !attrHi) return;
  if (catsLo) { catsLo.count = 0; catsLo.visible = false; }
  const pi = posePreviewIdx, id = 3 + ((pi * 41) % 997);
  writeLook(attrHi, 0, id, false);
  attrHi.des.setW(0, pi);
  let yaw = 0.72;
  if (pi === 3) yaw = 0.72 + Math.PI;
  if (pi === 4 || pi === 14 || pi === 26) yaw = 0.38;
  if (pi === 7) yaw = 1.05;
  const arr = catsHi.instanceMatrix.array, s = 1.05, c = Math.cos(yaw), sn = Math.sin(yaw);
  arr[0] = c * s; arr[1] = 0; arr[2] = -sn * s; arr[3] = 0;
  arr[4] = 0; arr[5] = s; arr[6] = 0; arr[7] = 0;
  arr[8] = sn * s; arr[9] = 0; arr[10] = c * s; arr[11] = 0;
  let y = 0.55;
  if (pi === 3 || pi === 19 || pi === 25) y = 0.38;
  if (pi === 2 || pi === 11 || pi === 20 || pi === 21) y = 0.42;
  arr[12] = 0; arr[13] = y; arr[14] = 0; arr[15] = 1;
  catsHi.count = 1; catsHi.visible = true; snapDirty = true;
}

function framePoseCamera() {
  if (camLocked) restoreCam();
}
function posePreview(pi) {
  posePreviewIdx = ((pi | 0) % POSES.length + POSES.length) % POSES.length;
  ensurePoseStudio().visible = true;
  if (aq) aq.group.visible = false;
  if (bucket) bucket.visible = false;
  if (dogBucket) dogBucket.visible = false;
  document.querySelectorAll('.screen').forEach((el) => { el.style.visibility = 'hidden'; });
  document.body.classList.add('playing');
  scene.background = new THREE.Color(0x1a5578);
  scene.fog = null;
  framePoseCamera();
  applyPosePreview();
  return { i: posePreviewIdx, name: POSES[posePreviewIdx] };
}
let fight = { cats: 0, dogs: 0, koCat: 0, koDog: 0, bossOn: 0, bossCatHp: 0, bossCatMax: 0, bossDogHp: 0, bossDogMax: 0 };
let runDogKinds = new Set();
function applySnap(m) {
  if (m.ep !== epoch) { releaseSnap(m); return; } // 作り直し前の古い姿勢は捨てる
  if (posePreviewIdx >= 0) { releaseSnap(m); return; }
  if (m.mode === 'run' || state === 'run') { poured = m.poured; }
  totalSteps = m.steps; stepsPerSec = m.sps;
  if (m.waterY != null) waterY = m.waterY;
  if (m.stepMs != null) physStepMs = m.stepMs;
  if (m.fight) fight = m.fight;
  if (combatFx && combatFx.showNumbers) combatFx.showNumbers(state === 'run' || state === 'count');
  if (m.fx && combatFx) {
    if (state === 'run' || state === 'count') combatFx.push(m.fx);
    else {
      const kept = [];
      for (let i = 0; i < m.fx.length; i += 8) {
        const ty = m.fx[i];
        if (ty === 16 || ty === 18 || ty === 20) continue;
        for (let k = 0; k < 8; k++) kept.push(m.fx[i + k]);
      }
      if (kept.length) combatFx.push(kept);
    }
  }
  if (m.marks) combatFx.syncMarks(m.marks);
  if (combatFx.syncDuels) combatFx.syncDuels(m.duels);
  lastSpot = m.spot || null;
  if (m.newKinds && state === 'run') {
    for (const kid of m.newKinds) { runKinds.add(kid); if (!dex[kid]) { dex[kid] = 1; dexCount++; dexDirty = true; const now = performance.now(); if (now - newKindToast > 700) { newKindToast = now; toastKind('猫', kindInfo(kid)); } } }
  }
  if (m.newDogs && state === 'run') {
    for (const kid of m.newDogs) { runDogKinds.add(kid); if (!dogDex[kid]) { dogDex[kid] = 1; dogDexCount++; dexDirty = true; const now = performance.now(); if (now - newKindToast > 700) { newKindToast = now; toastKind('犬', dogInfo(kid)); } } }
  }
  // 姿勢は最新の1つだけ取っておき、描画の直前に1回だけ書く（古いほうのバッファはすぐ Worker に返す）
  if (snapPending) releaseSnap(snapPending);
  snapPending = m;
}
function writeWig(at, slot, pose, p) { at.setXYZ(slot, pose[p + 7], pose[p + 8], pose[p + 9]); }
/** 描画の直前に1回だけ、最新の姿勢を GPU 用の配列に書く。見た目（色・顔など）は新しいねこの分だけ書く。 */
let slotIdHi = null, slotIdLo = null, slotIdDogHi = null, slotIdDogLo = null, lodIdx = null, lodDist = null, lodArr = [];
function consumeSnap() {
  const m = snapPending; if (!m) return; snapPending = null;
  const n = m.n, pose = m.pose, r = M.r * 1.08, HI = hiActive();
  if (aq && m.splashes && m.splashes.length) {
    for (let i = 0; i + 1 < m.splashes.length; i += 2) aq.splash(m.splashes[i], m.splashes[i + 1]);
  }
  fallingNow = [];
  for (let k = 0; k < n; k++) { const y = pose[k * 10 + 1]; if (y > waterY + 0.05) fallingNow.push(pose[k * 10], y, pose[k * 10 + 2]); }

  if (!catsHi) { releaseSnap(m); return; }
  const ids = m.ids && m.ids.length >= n ? m.ids : null;
  const idOf = (k) => (ids ? ids[k] : k + 1);
  if (!pickPose || pickPose.length < n * 10) pickPose = new Float32Array(Math.max(n * 10, 2560));
  pickPose.set(pose.subarray(0, n * 10));
  if (!pickIds || pickIds.length < n) pickIds = new Int32Array(Math.max(n, 256));
  if (ids) pickIds.set(ids.subarray(0, n)); else for (let i = 0; i < n; i++) pickIds[i] = i + 1;
  pickN = n;
  showPrev = showMap; showMap = new Map();
  if (m.shows && m.shows.length) {
    for (let i = 0; i + 2 < m.shows.length; i += 3) showMap.set(m.shows[i] | 0, { ph: m.shows[i + 1] | 0, kind: m.shows[i + 2] | 0 });
  }
  const zOverlay = (M.zNear ?? 3) - 2;
  const isOverlay = (sh, z) => sh && (sh.ph === 2 || (sh.ph === 1 && z >= zOverlay));
  const hiN = Math.min(HI, n), loN = n - hiN;
  ensureLo(Math.max(8, loN));
  if (!lodIdx || lodIdx.length < n) { lodIdx = new Int32Array(Math.max(n, 256)); lodDist = new Float32Array(Math.max(n, 256)); }
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  for (let k = 0; k < n; k++) {
    const p = k * 10, dx = pose[p] - cx, dy = pose[p + 1] - cy, dz = pose[p + 2] - cz;
    lodDist[k] = dx * dx + dy * dy + dz * dz; lodIdx[k] = k;
  }
  lodArr.length = n;
  for (let i = 0; i < n; i++) lodArr[i] = lodIdx[i];
  lodArr.sort((a, b) => lodDist[a] - lodDist[b]);
  const meta = m.meta;
  if (!pickMeta || pickMeta.length < n * 4) pickMeta = new Uint8Array(Math.max(n * 4, 1024));
  if (meta) pickMeta.set(meta.subarray(0, n * 4));
  const catListHi = [], catListLo = [], dogListHi = [], dogListLo = [];
  for (let i = 0; i < n; i++) {
    const k = lodArr[i];
    const dog = isDogMeta(m4of(meta, k), idOf(k));
    const hi = i < hiN;
    (dog ? (hi ? dogListHi : dogListLo) : (hi ? catListHi : catListLo)).push(k);
  }
  ensureDogLo(Math.max(8, dogListLo.length));
  lookHiDirty = false; lookLoDirty = false; lookDogHiDirty = false; lookDogLoDirty = false;
  const applyLook = (attrs, slot, id, slots, m4) => {
    if (isDogMeta(m4, id)) {
      if (!slots || slots[slot] !== id) { writeLook(attrs, slot, id, true, m4); if (slots) slots[slot] = id; return true; }
      writeVital(attrs, slot, m4);
      return false;
    }
    const sh = showMap.get(id);
    const wasShow = (showPrev.get(id)?.ph || 0) >= 1;
    if (sh && sh.ph === 2) {
      writeShowLook(attrs, slot, id, sh.kind, m4);
      if (slots) slots[slot] = id;
      return true;
    }
    if (sh && sh.ph === 1) {
      writeApproachLook(attrs, slot, id, sh.kind, m4);
      if (slots) slots[slot] = id;
      return true;
    }
    if (!slots || slots[slot] !== id || wasShow) {
      writeLook(attrs, slot, id, true, m4);
      if (slots) slots[slot] = id;
      return true;
    }
    writeVital(attrs, slot, m4);
    return false;
  };
  const fill = (list, mesh, attrs, slots, lookFlag) => {
    if (!mesh || !attrs) return;
    const arr = mesh.instanceMatrix.array;
    for (let s = 0; s < list.length; s++) {
      const k = list[s], id = idOf(k), p = k * 10, sh0 = showMap.get(id), m4 = m4of(meta, k);
      const dog = isDogMeta(m4, id);
      const over = !dog && isOverlay(sh0, pose[p + 2]);
      const sc = unitScale(id, m4, r) * (sh0 && sh0.ph === 2 ? 1.18 : 1) * (over ? 0.001 : 1);
      if (applyLook(attrs, s, id, slots, m4)) {
        if (lookFlag === 'hi') lookHiDirty = true;
        else if (lookFlag === 'lo') lookLoDirty = true;
        else if (lookFlag === 'dhi') lookDogHiDirty = true;
        else lookDogLoDirty = true;
      }
      writeMatrix(arr, s, pose, p, sc, !(m4 && ((m4[0] >> 1) & 1)));
      writeWig(attrs.wig, s, pose, p);
      if (!dog && lookFlag === 'hi') {
        const sh = showMap.get(id);
        if (sh && sh.ph === 2 && showPrev.get(id)?.ph !== 2) {
          const scr = screenOfCat(k); if (scr) fx.popTap(scr.x, scr.y, sh.kind === 4 ? '♡' : (sh.kind === 0 ? '♪' : '♡'));
        }
      }
    }
    mesh.count = list.length;
  };
  fill(catListHi, catsHi, attrHi, slotIdHi, 'hi');
  fill(catListLo, catsLo, attrLo, slotIdLo, 'lo');
  fill(dogListHi, dogsHi, attrDogHi, slotIdDogHi, 'dhi');
  fill(dogListLo, dogsLo, attrDogLo, slotIdDogLo, 'dlo');
  snapN = n; snapDirty = true;
  lookN = n; shownN = n;
  writeShowOverlay(n, pose, idOf, r, cx, cy, cz, isOverlay, meta);
  if (combatFx) combatFx.syncBars(pose, meta, n, lodArr);
  releaseSnap(m);
}
/* ---------- 最接近のかわいいポーズ30種（showposes.js）。回転・ジャンプなどは毎フレーム、描画行列に後がけする ---------- */
const showBase = new Float32Array(SHOW_CAP * 16), showSlotId = new Int32Array(SHOW_CAP);
const showStart = new Map(); // 猫ID → { t0, pops }
function animateShowPoses(now) {
  if (!catsShow || !attrShow || catsShow.count < 1 || posePreviewIdx >= 0) return;
  const cnt = catsShow.count, arr = catsShow.instanceMatrix.array;
  const active = new Set();
  for (let s = 0; s < cnt; s++) {
    const id = showSlotId[s], sh = showMap.get(id);
    if (poseDbg.solo && sh && sh.ph === 2 && s === 0) { // 一覧画像の撮影用：位置を固定（ふわふわ上下しない）
      if (!poseDbg.pinT) poseDbg.pinT = [showBase[12], showBase[13], showBase[14]];
      showBase[12] = poseDbg.pinT[0]; showBase[13] = poseDbg.pinT[1]; showBase[14] = poseDbg.pinT[2];
    }
    arr.set(showBase.subarray(s * 16, s * 16 + 16), s * 16);
    if (!sh || sh.ph !== 2) { showStart.delete(id); continue; }
    active.add(id);
    let st = showStart.get(id);
    if (!st) { st = { t0: now, pops: 0 }; showStart.set(id, st); }
    const idx = pickShowPose(id, false);
    const u = poseDbg.u >= 0 ? poseDbg.u : (now - st.t0) / 1000;
    const o = evalShowPose(idx, u, id);
    composeShow(arr, s * 16, showBase, s * 16, o);
    attrShow.params.setY(s, o.face === 0 || showPoseDef(idx).blink ? blinkFace(o.face) : o.face);
    attrShow.params.setZ(s, o.motion);
    attrShow.des.setW(s, o.pose);
    const def = showPoseDef(idx);
    while (st.pops < def.pops.length && u >= def.pops[st.pops][0]) {
      const g = def.pops[st.pops][1]; st.pops++;
      pickV.set(arr[s * 16 + 12], arr[s * 16 + 13] + 0.5 * Math.hypot(arr[s * 16], arr[s * 16 + 1], arr[s * 16 + 2]), arr[s * 16 + 14]).project(camera);
      if (Number.isFinite(pickV.x + pickV.y) && pickV.z < 1) fx.popTap((pickV.x * 0.5 + 0.5) * innerWidth + (st.pops % 2 ? -18 : 18), (-pickV.y * 0.5 + 0.5) * innerHeight, g);
    }
  }
  for (const id of showStart.keys()) if (!active.has(id)) showStart.delete(id);
  pruneShowPoses(active);
  catsShow.instanceMatrix.clearUpdateRanges(); catsShow.instanceMatrix.addUpdateRange(0, cnt * 16); catsShow.instanceMatrix.needsUpdate = true;
  showLookDirty = true;
  if (poseDbg.solo) { if (catsHi) catsHi.count = 0; if (catsLo) catsLo.count = 0; } // 一覧画像の撮影用（通常は使わない）
}
function writeShowOverlay(n, pose, idOf, r, cx, cy, cz, isOverlay, meta) {
  if (!catsShow || !attrShow) return;
  const arr = catsShow.instanceMatrix.array, wig = attrShow.wig;
  let s = 0;
  for (let k = 0; k < n && s < SHOW_CAP; k++) {
    const id = idOf(k), sh = showMap.get(id), p = k * 10, m4 = m4of(meta, k);
    if (!isOverlay(sh, pose[p + 2])) continue;
    const sc = unitScale(id, m4, r) * (sh.ph === 2 ? 1.18 : 1);
    const ox = pose[p], oy = pose[p + 1], oz = pose[p + 2];
    const lx = cx - ox, ly = cy - oy, lz = cz - oz;
    const len = Math.hypot(lx, ly, lz) || 1;
    const pull = sh.ph === 2 ? 0.2 : 0.1;
    writeMatrixAt(arr, s, pose, p, sc, ox + lx / len * pull, oy + ly / len * pull, oz + lz / len * pull);
    showBase.set(arr.subarray(s * 16, s * 16 + 16), s * 16); showSlotId[s] = id;
    writeWig(wig, s, pose, p);
    if (sh.ph === 2) writeShowLook(attrShow, s, id, sh.kind, m4);
    else writeApproachLook(attrShow, s, id, sh.kind, m4);
    s++;
  }
  catsShow.count = s;
  showLookDirty = s > 0;
}
let lookDirty = false, lookFrom = 0, lookTo = 0, lookHiDirty = false, lookLoDirty = false, lookDogHiDirty = false, lookDogLoDirty = false, showLookDirty = false;
function flushOne(mesh, attrs, count) {
  if (!mesh || !count) { if (mesh) mesh.count = 0; return; }
  mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, count * 16); mesh.instanceMatrix.needsUpdate = true;
  attrs.wig.clearUpdateRanges(); attrs.wig.addUpdateRange(0, count * 3); attrs.wig.needsUpdate = true;
  if (attrs.vital) { attrs.vital.clearUpdateRanges(); attrs.vital.addUpdateRange(0, count * 4); attrs.vital.needsUpdate = true; }
}
function flushLook(attrs, a, b) {
  if (b <= a) return;
  for (const at of [attrs.col1, attrs.col2, attrs.col3, attrs.params, attrs.shape, attrs.des]) { at.clearUpdateRanges(); at.addUpdateRange(a * at.itemSize, (b - a) * at.itemSize); at.needsUpdate = true; }
}
/** 描画直前に1回だけ GPU へ送る */
function flushInstances() {
  consumeSnap();
  animateShowPoses(performance.now());
  if (snapDirty && catsHi) {
    snapDirty = false;
    flushOne(catsHi, attrHi, catsHi.count);
    flushOne(catsLo, attrLo, catsLo ? catsLo.count : 0);
    if (dogsHi) flushOne(dogsHi, attrDogHi, dogsHi.count);
    if (dogsLo) flushOne(dogsLo, attrDogLo, dogsLo.count);
    if (catsShow) flushOne(catsShow, attrShow, catsShow.count);
  }
  if ((lookHiDirty || lookLoDirty || lookDogHiDirty || lookDogLoDirty || showLookDirty) && catsHi) {
    if (lookHiDirty) flushLook(attrHi, 0, catsHi.count);
    if (lookLoDirty && catsLo) flushLook(attrLo, 0, catsLo.count);
    if (lookDogHiDirty && dogsHi) flushLook(attrDogHi, 0, dogsHi.count);
    if (lookDogLoDirty && dogsLo) flushLook(attrDogLo, 0, dogsLo.count);
    if (showLookDirty && catsShow) flushLook(attrShow, 0, catsShow.count);
    lookHiDirty = lookLoDirty = lookDogHiDirty = lookDogLoDirty = showLookDirty = false;
  }
}
function clearCats() {
  if (snapPending) { releaseSnap(snapPending); snapPending = null; }
  if (catsHi) catsHi.count = 0; if (catsLo) catsLo.count = 0; if (dogsHi) dogsHi.count = 0; if (dogsLo) dogsLo.count = 0; if (catsShow) catsShow.count = 0; lookN = 0; shownN = 0; snapN = 0; pickN = 0; showMap = new Map(); showPrev = new Map();
}

/* ---------- input: move the 猫出し / tap a cat ---------- */
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2(), pickV = new THREE.Vector3();
function pointerToX(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(plane, hit)) bucketTarget = THREE.MathUtils.clamp(hit.x, -M.bx, M.bx);
}
let dragging = false, ptrStart = null;
let pickN = 0, pickPose = null, pickIds = null, pickMeta = null;
let showMap = new Map(), showPrev = new Map();
// 愛情表現だけ・正立のみ（あおむけ・スピンは使わない）
const SHOW_FACE = [8, 12, 7, 6, 0];      // ウインク, うっとり, キラキラ, ハート目, にっこり
const SHOW_MOTION = [25, 4, 18, 3, 6];  // おいでおいで, くびかしげ, ふみふみ, みみピクッ, うなずき
const SHOW_POSE = [27, 9, 4, 7, 8];      // おすわりてふり, あごてのせ, ハートしっぽ, のびー, おすわり
const APPROACH_FACE = [0, 8, 7, 6, 0];
function blinkFace(base) {
  const u = (performance.now() / 1000 * 0.28 + base * 0.17) % 3.6;
  // スローブリンク（猫の「キス」）：ほとんどの時間は開眼、たまにゆっくり閉じる
  if (u > 3.12 && u < 3.48) return 1; // ねむねむ
  return base;
}
function writeShowLook(at, slot, id, kind, m4) {
  writeLook(at, slot, id, false, m4);
  const k = kind | 0;
  at.params.setY(slot, blinkFace(SHOW_FACE[k] ?? 8));
  at.params.setZ(slot, SHOW_MOTION[k] ?? 25);
  at.des.setW(slot, SHOW_POSE[k] ?? 27);
}
function writeApproachLook(at, slot, id, kind, m4) {
  writeLook(at, slot, id, true, m4);
  const k = kind | 0;
  at.params.setY(slot, blinkFace(APPROACH_FACE[k] ?? 0));
  at.params.setZ(slot, 48); // 挨拶泳ぎ：しっぽを立ててフック、耳を前に、かすかに首かしげ
}
function screenOfCat(k) {
  if (!pickPose) return null;
  pickV.set(pickPose[k * 10], pickPose[k * 10 + 1], pickPose[k * 10 + 2]).project(camera);
  if (!Number.isFinite(pickV.x + pickV.y + pickV.z) || pickV.z > 1 || pickV.z < -1) return null;
  return { x: (pickV.x * 0.5 + 0.5) * innerWidth, y: (-pickV.y * 0.5 + 0.5) * innerHeight, z: pickV.z };
}
function pickCat(cx, cy, generous) {
  if (state !== 'run' || !pickN || !pickPose) return 0;
  const rad = generous ? 76 : 34;
  let bestId = 0, best = 1e9;
  const cpx = camera.position.x, cpy = camera.position.y, cpz = camera.position.z;
  for (let k = 0; k < pickN; k++) {
    const scr = screenOfCat(k); if (!scr) continue;
    const d = Math.hypot(scr.x - cx, scr.y - cy);
    const dist = Math.hypot(pickPose[k * 10] - cpx, pickPose[k * 10 + 1] - cpy, pickPose[k * 10 + 2] - cpz);
    const pr = rad + Math.min(90, 240 / Math.max(3, dist));
    if (d > pr) continue;
    const score = d + dist * 8;
    if (score < best) { best = score; bestId = pickIds[k] | 0; }
  }
  return bestId;
}
function callCatAt(cx, cy, generous) {
  const id = pickCat(cx, cy, generous);
  if (!id) return 0;
  postW({ t: 'call', id });
  fx.unlockAudio();
  fx.popTap(cx, cy);
  fx.meow();
  tapLabel(cx, cy, id, pickShowPose(id, true));
  onCatCalled();
  return id;
}
let tapLabelEl = null, tapLabelT = 0;
/** 呼んだねこのデザイン名（No.＋柄）を指先にちいさく出す */
function tapLabel(cx, cy, id, poseIdx) {
  try {
    let m4 = null;
    for (let i = 0; i < pickN; i++) if ((pickIds[i] | 0) === id) { m4 = m4of(pickMeta, i); break; }
    const k = lookKind(id, m4);
    const dog = isDogMeta(m4, id);
    const jn = JOBS[m4 ? (m4[1] | 0) : jobOf(id)]?.name || '';
    const mn = FIGHT_MOTIONS[m4 ? (m4[2] | 0) : motionOf(id)]?.name || '';
    if (!tapLabelEl) { tapLabelEl = document.createElement('div'); tapLabelEl.className = 'tap-label'; document.body.appendChild(tapLabelEl); }
    const el = tapLabelEl;
    el.textContent = `${dog ? '犬' : '猫'} ${k.label || ('No.' + k.no + ' ' + k.name)}／${jn}／${mn}`;
    if (poseIdx >= 0) { // 2行目: これからとるポーズ名（翻訳済みなので i18n ランタイムの対象外）
      const sp = document.createElement('span');
      sp.setAttribute('data-nk-noi18n', ''); sp.setAttribute('translate', 'no'); sp.className = 'tap-pose';
      sp.style.cssText = 'display:block;font-size:11px;font-weight:800;color:#ffe3ef;margin-top:1px;overflow:hidden;text-overflow:ellipsis';
      sp.textContent = '♪ ' + showPoseName(poseIdx, uiLang());
      el.appendChild(sp);
    }
    const w = Math.min(window.innerWidth - 12, 220);
    el.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, cx - w / 2)) + 'px';
    el.style.width = w + 'px';
    el.style.top = Math.max(8, cy - (poseIdx >= 0 ? 60 : 46)) + 'px';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(tapLabelT); tapLabelT = setTimeout(() => el.classList.remove('show'), 1500);
  } catch (_) {}
}
canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'run' && state !== 'count') return;
  if (e.button != null && e.button !== 0) return;
  ptrStart = { x: e.clientX, y: e.clientY, t: performance.now(), pointerId: e.pointerId, generous: e.pointerType !== 'mouse' };
  dragging = false;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptrStart) return;
  const slop = ptrStart.generous ? 16 : 10;
  if (!dragging && Math.hypot(e.clientX - ptrStart.x, e.clientY - ptrStart.y) >= slop) {
    dragging = true;
    pointerToX(e);
  } else if (dragging) pointerToX(e);
});
function endPtr(e) {
  if (!ptrStart) { dragging = false; return; }
  const start = ptrStart; ptrStart = null;
  const moved = e ? Math.hypot((e.clientX ?? start.x) - start.x, (e.clientY ?? start.y) - start.y) : 99;
  const slop = start.generous ? 16 : 10;
  if (!dragging && state === 'run' && moved < slop) callCatAt(start.x, start.y, start.generous);
  dragging = false;
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', () => { ptrStart = null; dragging = false; });
const keys = new Set();
addEventListener('keydown', (e) => { if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; const k = e.key.toLowerCase(); if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) { keys.add(k); e.preventDefault(); } if (k === ' ' && state === 'run') { toggleAuto(); e.preventDefault(); } });
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

/* ---------- タッチのヒント ---------- */
const HINT_FIRST_MS = 9000, HINT_AGAIN_AFTER = 20000, HINT_AGAIN_FOR = 5500;
let hintEl = null, hintOn = false, hintHideAt = 0, hintNextAt = 0, hintTapped = false;
function touchHint(on) {
  if (!hintEl) hintEl = $('touch-hint');
  if (!hintEl) return;
  if (on === hintOn) return;
  hintOn = on;
  hintEl.classList.toggle('show', on);
}
function resetTouchHint() {
  hintTapped = false; hintHideAt = 0; hintNextAt = 0; touchHint(false);
}
function startTouchHint(now) {
  hintTapped = false;
  touchHint(true);
  hintHideAt = (now || performance.now()) + HINT_FIRST_MS;
  hintNextAt = 0;
}
function onCatCalled() {
  hintTapped = true;
  touchHint(false);
  hintHideAt = 0;
  hintNextAt = performance.now() + HINT_AGAIN_AFTER;
}
function tickTouchHint(now) {
  if (state !== 'run') { if (hintOn) touchHint(false); return; }
  if (hintOn && hintHideAt && now >= hintHideAt) {
    touchHint(false); hintHideAt = 0;
    hintNextAt = now + (hintTapped ? HINT_AGAIN_AFTER : HINT_AGAIN_AFTER * 0.65);
  } else if (!hintOn && hintNextAt && now >= hintNextAt) {
    touchHint(true); hintHideAt = now + HINT_AGAIN_FOR; hintNextAt = 0;
  }
}

/* ---------- UI ---------- */
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id)); }
let curMode = lsGet(K_MODE) || (isMobileLike() ? 'mobile' : 'pc');
function rateRuleText(mode) {
  return mode === 'pc'
    ? '20fpsを切らない範囲で、できるだけ速く注ぎます（最速：PC 約9匹/秒）'
    : '20fpsを切らない範囲で、できるだけ速く注ぎます（最速：モバイル 約2.25匹/秒）';
}
function applyPaceMode() { pace.setMode(curMode); }
function refreshTitle() {
  applyPaceMode();
  const cls = deviceClass();
  for (const m of ['mobile', 'pc']) {
    $('best-' + m).textContent = (bests[m] || 0) + '匹';
    $('card-' + m).classList.toggle('sel', m === curMode);
    const lock = $('lock-' + m);
    if (lock) lock.hidden = (m === cls);
  }
  $('btn-start').textContent = MODES[curMode].label + 'でスタート';
  $('dex-title').textContent = `猫${dexCount}/3000・犬${dogDexCount}/3000`;
  const rule = $('fps-rule'); if (rule) rule.textContent = rateRuleText(curMode);
  const hint = $('rank-hint');
  if (hint) hint.hidden = canRankMode(curMode);
}
for (const m of ['mobile', 'pc']) $('card-' + m).addEventListener('click', () => { curMode = m; lsSet(K_MODE, m); refreshTitle(); });
$('btn-start').addEventListener('click', () => { fx.unlockAudio(); startCountdown(); });
$('btn-again').addEventListener('click', () => { fx.unlockAudio(); startCountdown(); });
$('btn-result-title').addEventListener('click', toTitle);
$('btn-back').addEventListener('click', abortToTitle);
$('btn-mode').addEventListener('click', () => { if (state === 'run' || state === 'count') abortToTitle(); else toTitle(); });
function stageCamera() {
  if (posePreviewIdx < 0 && camHold.lengthSq() > 1) {
    camera.position.copy(camHold);
    camera.lookAt(lookHold);
  }
  const card = $('focus-card');
  const s = lastSpot;
  const on = focusOn && state === 'run' && s && s.length >= 16;
  if (card) card.hidden = !on;
  if (combatFx && combatFx.showSpot) combatFx.showSpot(on ? s : null);
  if (!on) return;
  const nameOf = (id) => ((id & 1) === 0 ? dogInfo(dogKind(id)) : kindInfo(id)).name;
  const ja = JOBS[s[2] | 0] || JOBS[0], jb = JOBS[s[3] | 0] || JOBS[0];
  const a = $('fc-a'), b = $('fc-b');
  if (a) a.textContent = ja.name + ' ' + nameOf(s[0] | 0);
  if (b) b.textContent = jb.name + ' ' + nameOf(s[1] | 0);
  const ha = $('fc-ah'), hb = $('fc-bh');
  if (ha) ha.style.width = (s[6] > 0 ? Math.max(0, Math.min(100, (s[5] / s[6]) * 100)) : 0) + '%';
  if (hb) hb.style.width = (s[8] > 0 ? Math.max(0, Math.min(100, (s[7] / s[8]) * 100)) : 0) + '%';
}
function paintFocus() {
  const b = $('btn-focus');
  if (!b) return;
  b.textContent = focusOn ? '注目 ON' : '注目 OFF';
  b.classList.toggle('off', !focusOn);
}
function toggleAuto() { autoPour = !autoPour; postW({ t: 'auto', on: autoPour }); $('btn-auto').textContent = '自動注ぎ ' + (autoPour ? 'ON' : 'OFF'); $('btn-auto').classList.toggle('off', !autoPour); }
$('btn-auto').addEventListener('click', toggleAuto);
const btnFocus = $('btn-focus');
if (btnFocus) { paintFocus(); btnFocus.addEventListener('click', () => { focusOn = !focusOn; lsSet('nekoinu-focus-v1', focusOn ? '1' : '0'); paintFocus(); }); }
fx.setSound(lsGet(K_SOUND) !== 'off');
function refreshSound() { $('btn-sound').textContent = fx.soundOn() ? '🔊' : '🔇'; }
$('btn-sound').addEventListener('click', () => { fx.unlockAudio(); fx.setSound(!fx.soundOn()); lsSet(K_SOUND, fx.soundOn() ? 'on' : 'off'); refreshSound(); });
refreshSound();
fx.initFx($('fx'));

let cdTimers = [];
function clearCountdown() {
  for (const id of cdTimers) clearTimeout(id); cdTimers = [];
  const cd = $('countdown'); if (cd) { cd.classList.remove('show'); }
}
function setBackVisible(v) { const b = $('btn-back'); if (b) b.hidden = !v; }
function toTitle() {
  clearCountdown(); setBackVisible(false); token = null; workerDone = false;
  postW({ t: 'stop', demo: true });
  fx.clearFx(); const bn = $('banners'); if (bn) bn.innerHTML = '';
  $('result').classList.remove('show');
  state = 'title'; resetTouchHint(); saveDex(); clearCats(); lastT = 0; applyPaceMode(); pace.reset(); boostReset();
  buildWorld(curMode, true); refreshTitle(); show('screen-title');
  document.body.classList.remove('playing');
}
function abortToTitle() {
  if (state !== 'count' && state !== 'run') return;
  toTitle();
}
let banner = null;
function popBanner(text, cls = '', ms = 1600) {
  const el = document.createElement('div'); el.className = 'banner ' + cls; el.textContent = text; $('banners').appendChild(el);
  setTimeout(() => el.remove(), ms);
}
function toastKind(prefix, k) {
  const el = $('kind-toast'); el.textContent = `${prefix}の新種！ ${k.label || ('No.' + k.no + ' ' + k.name)}`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}

function startCountdown() {
  curMode = curMode in MODES ? curMode : 'mobile';
  buildWorld(curMode);
  state = 'count'; show('screen-game'); document.body.classList.add('playing');
  $('result').classList.remove('show');
  $('mode-badge').textContent = M.label;
  inside = 0; poured = 0; runKinds = new Set(); runDogKinds = new Set(); fight = { cats: 0, dogs: 0, koCat: 0, koDog: 0, bossOn: 0, bossCatHp: 0, bossCatMax: 0, bossDogHp: 0, bossDogMax: 0 }; bossAsked = false; nextMilestone = 0; bestBroken = false; prevBest = bests[curMode] || 0; token = null;
  workerDone = false; plopP = 0; catsPerSec = 0; stepsPerSec = 0; totalSteps = 0; bucketX = bucketTarget = 0; bucketVel = 0; bucketRot = 0; fpsSum = 0; fpsSamples = 0;
  applyPaceMode(); pace.reset(); boostReset(); if (combatFx) combatFx.reset(); paceHold = null; lastPaceSent = 0; lastPaceLog = 0; paceLog = []; physStepMs = 1; lastT = 0; resScale = 1;
  if (!autoPour) toggleAuto();
  updateHud(RUN_SEC);
  setBackVisible(true);
  if (canRankMode(curMode)) {
    rank.startRun(curMode).then((r) => { if (r && r.ok && (state === 'count' || state === 'run')) token = r.token; else if (state === 'title') token = null; });
  }
  clearCountdown();
  const cd = $('countdown'); cd.classList.add('show');
  cd.innerHTML = '<div class="cd-wrap"><span class="cd-num">3</span><span class="cd-hint">20fpsを守って、一匹ずつ注ぐよ</span></div>';
  const seq = ['3', '2', '1', 'START!'];
  seq.forEach((s, i) => cdTimers.push(setTimeout(() => {
    if (state !== 'count') return;
    const num = cd.querySelector('.cd-num');
    if (num) {
      num.className = 'cd-num' + (i === 3 ? ' go' : '');
      num.textContent = s;
      num.style.animation = 'none';
      void num.offsetWidth;
      num.style.animation = '';
    }
    fx.beep(i === 3 ? 0 : 1);
    if (i === 3) { fx.confetti(8, innerWidth / 2, innerHeight * 0.22, 0.45); cdTimers.push(setTimeout(() => cd.classList.remove('show'), 600)); state = 'run'; runStart = performance.now(); lastT = runStart; applyPaceMode(); pace.reset(); rateWinT = runStart; rateWinP = 0; ensureLo(curMode === 'pc' ? 32768 : 8192); postW({ t: 'start', auto: autoPour, interval: pace.interval }); fx.meow(); startTouchHint(runStart); }
  }, i * 850)));
}

function updateFpsHud() {
  // 表示は「実際に renderer.render した回数 / 壁時計」の fpsTrue。rAF の時刻差だけに頼らない。
  const fpsShow = Math.round(fpsTrue);
  const el = $('hud-fps');
  if (el) el.textContent = fpsShow + ' FPS';
  const box = $('hud-fpsbox');
  if (box) {
    box.classList.toggle('ok', fpsShow >= PACE_TARGET && !pace.protect);
    box.classList.toggle('warn', (fpsShow < PACE_TARGET && fpsShow >= PACE_FLOOR) || pace.protect);
    box.classList.toggle('low', fpsShow < PACE_FLOOR);
  }
  const fill = $('hud-fps-fill');
  if (fill) fill.style.width = Math.max(2, Math.min(100, fpsShow / 60 * 100)) + '%';
  const hint = $('hud-fps-hint');
  if (hint) hint.textContent = state === 'run' && (pace.protect || fpsShow < PACE_TARGET) ? '20fpsを守って調整中' : '20fpsキープ';
}
function updateHud(left) {
  $('hud-count').textContent = poured;
  $('hud-kinds').textContent = `猫${dexCount}/3000 犬${dogDexCount}/3000`; $('hud-run-kinds').textContent = `今回 猫${runKinds.size} 犬${runDogKinds.size}`;
  if ($('hud-cats')) $('hud-cats').textContent = fight.cats || 0;
  if ($('hud-dogs')) $('hud-dogs').textContent = fight.dogs || 0;
  if ($('hud-koc')) $('hud-koc').textContent = fight.koCat || 0;
  if ($('hud-kod')) $('hud-kod').textContent = fight.koDog || 0;
  const catHp = fight.hpCatMax > 0 ? Math.max(0, Math.min(1, fight.hpCat / fight.hpCatMax)) : 0;
  const dogHp = fight.hpDogMax > 0 ? Math.max(0, Math.min(1, fight.hpDog / fight.hpDogMax)) : 0;
  if ($('th-cat')) $('th-cat').style.width = (catHp * 100).toFixed(1) + '%';
  if ($('th-dog')) $('th-dog').style.width = (dogHp * 100).toFixed(1) + '%';
  const bars = $('boss-bars');
  if (bars) {
    const on = !!(fight.bossOn && (state === 'run' || state === 'result'));
    bars.hidden = !on;
    if (on) {
      const pc = fight.bossCatMax > 0 ? Math.max(0, fight.bossCatHp / fight.bossCatMax) : 0;
      const pd = fight.bossDogMax > 0 ? Math.max(0, fight.bossDogHp / fight.bossDogMax) : 0;
      const bc = $('bb-cat'), bd = $('bb-dog');
      if (bc) bc.style.width = (pc * 100).toFixed(1) + '%';
      if (bd) bd.style.width = (pd * 100).toFixed(1) + '%';
      if ($('bb-cat-n')) $('bb-cat-n').textContent = fight.bossCatHp <= 0 ? '撃破' : String(Math.round(fight.bossCatHp));
      if ($('bb-dog-n')) $('bb-dog-n').textContent = fight.bossDogHp <= 0 ? '撃破' : String(Math.round(fight.bossDogHp));
    }
  }
  $('hud-time').textContent = left.toFixed(1); $('hud-time').classList.toggle('hurry', left <= 10);
  $('hud-best').textContent = Math.max(prevBest, bestBroken ? poured : 0) + '匹';
  updateFpsHud(); updateQHud();
  $('hud-rate').textContent = Math.round(catsPerSec) + '匹/秒';
  if ($('hud-sps')) $('hud-sps').textContent = Math.round(stepsPerSec) + ' step/秒';
}
function sideResult(f) {
  const catPts = (f.koDog | 0) + (f.bossOn && f.bossDogHp <= 0 ? 80 : 0);
  const dogPts = (f.koCat | 0) + (f.bossOn && f.bossCatHp <= 0 ? 80 : 0);
  const text = catPts > dogPts ? '猫チームの勝ち' : dogPts > catPts ? '犬チームの勝ち' : '引き分け';
  return { text, catPts, dogPts };
}

async function finishRun() {
  state = 'result';
  resetTouchHint();
  setBackVisible(false); clearCountdown();
  const elapsed = Math.max(0.001, (performance.now() - runStart) / 1000);
  const score = poured, kinds = runKinds.size + runDogKinds.size, avgFps = fpsSamples ? Math.round(fpsSamples / elapsed) : 0;
  const minFps = pace.fpsMin < 99 ? Math.round(pace.fpsMin) : avgFps;
  const win = sideResult(fight);
  saveDex();
  // 1秒ごとの推移（61点・単調増加・最後は最終スコア）。足りない点は直前の値で埋める。
  const tl = []; { let prev = 0; for (let i = 0; i <= 60; i++) { let v = i < runTl.length ? runTl[i] : prev; v = Math.max(prev, Math.min(score, Math.floor(v) || 0)); tl.push(v); prev = v; } tl[60] = score; }
  const isNew = score > prevBest;
  setBest(curMode, score);
  fx.whistle(); popBanner('しゅうりょう！', 'end', 1400);
  $('r-score').textContent = score;
  $('r-kinds').textContent = `猫${runKinds.size}種・犬${runDogKinds.size}種（図鑑 猫${dexCount}/3000 犬${dogDexCount}/3000）`; $('r-fps').textContent = avgFps + ' FPS'; $('r-device').textContent = friendlyDeviceLabel(deviceName); $('r-device').dataset.locked = '1';
  if ($('r-cats')) $('r-cats').textContent = (fight.cats || 0) + '匹';
  if ($('r-dogs')) $('r-dogs').textContent = (fight.dogs || 0) + '匹';
  if ($('r-ko')) $('r-ko').textContent = `猫${fight.koCat || 0} / 犬${fight.koDog || 0}`;
  if ($('r-win')) $('r-win').textContent = win.text;
  if ($('r-boss')) $('r-boss').textContent = fight.bossOn ? `猫王 ${fight.bossCatHp <= 0 ? '撃破' : Math.round(fight.bossCatHp)} / 犬王 ${fight.bossDogHp <= 0 ? '撃破' : Math.round(fight.bossDogHp)}` : '未出現';
  if ($('r-fps-min')) $('r-fps-min').textContent = minFps + ' FPS';
  if ($('r-fps-note')) $('r-fps-note').textContent = 'ベンチスコアは、20fpsを切らない範囲で注いだ猫と犬の合計です。勝敗は撃破数（ボス撃破は+80）です。';
  { const rb = $('r-boost'); if (rb) rb.textContent = boost.maxMult > 1 ? `🔥 ブースト最大 ×${boost.maxMult}` : 'ブーストなし（残り30秒で30fps未満）'; }
  if (bfx) bfx.hideLive();
  $('r-mode').textContent = M.label; $('r-best').textContent = Math.max(score, prevBest) + '匹';
  $('r-new').classList.toggle('show', isNew && score > 0);
  $('r-rank').textContent = 'オンラインランキングは準備中（この端末のベストは保存しました）';
  setTimeout(() => {
    $('result').classList.add('show');
    if (isNew && score > 0) { fx.fanfare(); fx.fireworks(6); fx.confetti(140, innerWidth / 2, innerHeight * 0.25, 1.3); }
  }, 1200);
  try { await rank.submitRun({ mode: curMode, score, kinds, fps: avgFps, device: deviceName, boost: boost.maxMult, tl, fight, win: win.text, at: Date.now() }); } catch (_) {}
}

/* ---------- main loop (描画とUIだけ。物理は Worker が別スレッドで実時間ペースで回している) ---------- */
function updatePourPace(now, dt, rawDt) {
  pace.update(dt, rawDt, state === 'run', (now - runStart) / 1000, stepsPerSec, physStepMs);
  fpsEma = pace.fpsEma;
  if (state !== 'run') return;
  const iv = paceHold ? paceHold.interval : Math.max(BOOST_MIN_INTERVAL_MS, pace.interval / liveMult);
  if (now - lastPaceSent > 80) { lastPaceSent = now; postW({ t: 'pace', interval: iv }); }
  if (now - lastPaceLog >= 500) {
    lastPaceLog = now;
    paceLog.push({ t: Math.round((now - runStart) / 100) / 10, fps: Math.round(pace.fpsSmooth * 10) / 10, fpsInst: Math.round(pace.fpsInst * 10) / 10, low: Math.round(pace.fpsLow * 10) / 10, interval: Math.round(pace.interval), rate: Math.round(catsPerSec * 10) / 10, want: Math.round(pace.rate * 100) / 100, sps: Math.round(stepsPerSec * 10) / 10, stepMs: Math.round(physStepMs * 100) / 100, cats: snapN, poured, protect: pace.protect, liveCap: Math.round(pace.liveCap), res: Math.round(lastPr * 100) / 100 });
  }
}
/** 1フレームの描画。高い画質ティアは MSAA オフスクリーン → ブルーム → ACES で画面へ。低は直接描く。GPU の時間も測る。 */
let frameN = 0;
const probeBuf = new Uint8Array(4);
/** GPU の仕事が終わるまで待つ（1ピクセルを読み戻す。finish() だけでは待たない環境がある） */
function gpuSync() { gl.finish(); try { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probeBuf); } catch (_) {} }
function renderFrame(now) {
  frameN++;
  if (useTimer && frameN === 120 && gpuT.n === 0) { useTimer = false; gpuT.kind = 'probe'; gpuT.pending.length = 0; } // タイマーが結果を返さない環境では、1.5秒に1回の実測にきりかえ
  const useProbe = !useTimer && frameN % 90 === 0;
  if (useProbe) gpuSync();
  const t0 = performance.now();
  gpuBegin();
  if (qcfg.post && post.ok && post.rt) post.render(scene, camera, { bloom: qcfg.bloom * 0.35, wl: wlV, wob: qcfg.q >= 2 ? 1 : (qcfg.q >= 1 ? 0.5 : 0), time: now / 1000 });
  else renderer.render(scene, camera);
  gpuEnd();
  if (useProbe) { gpuSync(); gpuT.probeMs = performance.now() - t0; gpuT.n++; }
}
let visAt = 0; const bootAt = performance.now();
document.addEventListener('visibilitychange', () => { visAt = performance.now(); });
function qualityStep(now, rawDtMs) {
  if (posePreviewIdx >= 0) return;
  const cpu = perf.render;
  const load = useTimer ? (gpuT.n ? gpuT.ms : cpu) : (gpuT.probeMs || cpu);
  const ok = !document.hidden && now - visAt > 1500 && now - bootAt > 1200;
  const to = quality.feed(now, rawDtMs, load, ok);
  if (to >= 0 && to !== (TIERS.indexOf(qcfg))) { applyTier(to); }
  if (quality.tier === TIERS.indexOf(qcfg) && now - (quality._remAt || 0) > 20000 && now - quality.lastChange > 20000) { quality._remAt = now; quality.remember(); }
}
function updateQHud() {
  const el = $('hud-q'); if (!el) return;
  const s = '画質: ' + qcfg.label + (quality.auto ? '（自動）' : '（固定）');
  if (el.textContent !== s) el.textContent = s;
}
function loop() {
  requestAnimationFrame(loop);
  rafN++;
  // rAF のコールバック時刻ではなく壁時計で測る（開始時の lastT=performance.now() と混ざって間隔が倍に見えるのを防ぐ）。
  const now = performance.now();
  const rawDtMs = lastT ? now - lastT : 16.7; lastT = now;
  const dt = Math.min(250, rawDtMs) / 1000;
  updatePourPace(now, dt, rawDtMs / 1000);
  if (state === 'run' && !noResTune && now - runStart > 1500 && now - lastResTune > 800) {
    lastResTune = now;
    const f = pace.fpsSmooth;
    let next = resScale;
    // 解像度を落とすのも、20fpsを切りそうなときだけ（24〜22）。それ以上では落とさない。
    if (f < 22 && resScale > 0.62) next = Math.max(0.62, resScale - 0.08);
    else if (f < 24 && resScale > 0.75) next = Math.max(0.75, resScale - 0.05);
    else if (f > 32 && resScale < 1) next = Math.min(1, resScale + 0.04);
    if (Math.abs(next - resScale) > 0.02) { resScale = next; resize(); }
  }
  // bucket: x follows input; tilt ∝ x (左=反時計回り / 右=時計回り), plus a little lean while moving
  keyDir = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
  if (keyDir) bucketTarget = THREE.MathUtils.clamp(bucketTarget + keyDir * Math.max(6, M.bx * 2.4) * dt, -M.bx, M.bx);
  const prevX = bucketX;
  bucketX += (bucketTarget - bucketX) * Math.min(1, dt * 12);
  bucketVel = dt > 0 ? (bucketX - prevX) / dt : 0;
  const xMax = M.bx;
  // 水面ギリギリなので、傾きと揺れは波に沈まない範囲に抑える
  const tiltTarget = -THREE.MathUtils.clamp(bucketX / xMax, -1, 1) * 0.09 - THREE.MathUtils.clamp(bucketVel * 0.03, -0.02, 0.02);
  bucketRot += (tiltTarget - bucketRot) * Math.min(1, dt * 10);
  const sep = Math.min(2.2, Math.max(1.55, (M.bx || 2.2) * 0.82));
  const nudge = THREE.MathUtils.clamp(bucketX, -0.55, 0.55);
  const yb = bucketYOf(M.H) + Math.sin(now / 400) * 0.015;
  const catX = -sep + nudge * 0.4;
  const dogX = sep + nudge * 0.4;
  const catRot = 0.07 + nudge * 0.05;
  const dogRot = -0.07 + nudge * 0.05;
  if (bucket) { bucket.position.set(catX, yb, 0); bucket.rotation.z = catRot; bucket.visible = posePreviewIdx < 0; }
  if (dogBucket) { dogBucket.position.set(dogX, yb, 0); dogBucket.rotation.z = dogRot; dogBucket.visible = posePreviewIdx < 0; }
  postW({ t: 'bucket', x: catX, y: yb, rot: catRot, vel: bucketVel, catX, dogX, dogRot });
  let left = RUN_SEC;
  if (state === 'run') { left = Math.max(0, RUN_SEC - (performance.now() - runStart) / 1000); fpsSum += Math.min(1 / dt, 1000); fpsSamples++; } // timer = real wall clock
  catMat.uniforms.uTime.value = now / 1000; catMat.uniforms.uAnimFrom.value = posePreviewIdx >= 0 ? 1e6 : 0;
  dogMat.uniforms.uTime.value = now / 1000;
  if (combatFx) {
    combatFx.update(dt);
    if (posePreviewIdx < 0 && camHold.lengthSq() > 1) stageCamera();
    const sh = combatFx.shakeVec ? combatFx.shakeVec() : null;
    if (sh && (sh.x || sh.y)) { camera.position.x += sh.x; camera.position.y += sh.y; }
    const call = combatFx.call();
    const cel = $('squad-call');
    if (cel && cel.textContent !== call) cel.textContent = call;
  }
  if (posePreviewIdx >= 0) { framePoseCamera(); applyPosePreview(); }
  updateWater(dt, now / 1000);
  tickTouchHint(now);
  if (state === 'run') {
    { const el = (now - runStart) / 1000; while (runTlN <= 60 && el >= runTlN) runTl[runTlN++] = poured; }
    onBoostEvent(boost.update(left, boostDbgFps != null ? boostDbgFps : pace.fpsSmooth));
    if (shouldSpawnBoss(left, bossAsked)) {
      bossAsked = true;
      postW({ t: 'boss' });
      popBanner('巨大ボス出現！　猫王 vs 犬王', 'boss', 3200);
      fx.fanfare();
      fx.fireworks(5);
    }
    if (prevBest > 0 && !bestBroken && poured > prevBest) { bestBroken = true; fx.fanfare(); fx.fireworks(4); fx.confetti(120, innerWidth / 2, innerHeight * 0.3, 1.2); popBanner('🎉 ベスト更新！ 🎉', 'best', 2600); }
    let ms = 0; while (nextMilestone < MILESTONES.length && poured >= MILESTONES[nextMilestone]) ms = MILESTONES[nextMilestone++];
    if (ms) { popBanner(`${ms.toLocaleString('ja-JP')}匹突破！`, 'ms', 1300); fx.chime(); fx.confetti(10, innerWidth / 2, innerHeight * 0.22, 0.4); }
    if (now - rateWinT >= 1000) { catsPerSec = (poured - rateWinP) * 1000 / (now - rateWinT); rateWinP = poured; rateWinT = now; }
    if (poured > plopP && now - lastPlop > 90) { lastPlop = now; plopP = poured; fx.plop(); }
    // HUD は描画のあと（下）。終了は Worker の「done」（Worker 自身の時計で60秒）
  }
  const _r0 = performance.now();
  flushInstances();
  renderFrame(now);
  rendN++;
  fpsWinN++;
  if (!fpsWinT) fpsWinT = now;
  else if (now - fpsWinT >= 400) {
    fpsTrue = fpsWinN * 1000 / (now - fpsWinT);
    fpsWinN = 0; fpsWinT = now;
  } else if (rawDtMs > 2 && rawDtMs < 200 && rendN < 8) {
    fpsTrue = 1000 / rawDtMs;
  }
  perf.render += (performance.now() - _r0 - perf.render) * 0.1; perf.frame += (performance.now() - now - perf.frame) * 0.1;
  if (state === 'run') { const js = performance.now() - now; if (js > perf.jsMax) perf.jsMax = js; }
  qualityStep(now, rawDtMs);
  // HUD の DOM 更新は描画の後（vsync 直前のレイアウトを避ける）。カウント中もバーを本物の FPS に合わせる。
  if (state === 'run' && now - lastTick > 100) { updateHud(left); lastTick = now; }
  else if (state !== 'run' && now - lastTick > 250) { updateFpsHud(); updateQHud(); lastTick = now; }
}

/* ---------- ranking screen ---------- */
let rk = { mode: 'mobile', period: 'alltime' };
function setRkMsg(t, kind) { const el = $('rk-nick-msg'); el.textContent = t || ''; el.className = 'rk-nick-msg' + (kind ? ' ' + kind : ''); }
let rkSeq = 0;

function formatRankAt(ms) {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)).replace('T', ' ');
  } catch (_) { return ''; }
}
function fmtCount(v) { return v >= 1000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(v); }
/** 60秒の増え方の折れ線グラフ（ライブラリなしの inline SVG）。ブーストの段階（残り30/25/20/15/10/5秒＝30/35/40/45/50/55秒）に縦線と ×2〜×64 を付ける。 */
// ブースト開始が残り20秒だった頃の記録（この日時より前）は、グラフの印も 40 秒（＝残り20秒）から。それ以降の記録は 30 秒（＝残り30秒）から。
const BOOST30_SINCE = 1796724920324; // 公開時刻（これより前の記録は旧ルール＝残り20秒開始）
function chartSvg(tl, bm, at) {
  const t0 = (Number(at) > 0 && Number(at) < BOOST30_SINCE) ? 40 : 30;
  const W = 280, H = 124, L = 30, R = 8, T = 18, B = 18, n = tl.length - 1;
  const top = Math.max(1, tl[n]); const mag = Math.pow(10, Math.floor(Math.log10(top))); const nice = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= top) || top;
  const X = (i) => L + (W - L - R) * i / n, Y = (v) => T + (H - T - B) * (1 - v / nice);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = nice * k / 4, y = Y(v); g += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" class="cg"/><text x="${L - 3}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="ct">${fmtCount(Math.round(v))}</text>`; }
  for (const t of [0, 20, 40, 60]) if (t <= n) g += `<text x="${X(t).toFixed(1)}" y="${H - 5}" text-anchor="middle" class="ct">${t}s</text>`;
  const pts = tl.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
  g += `<polygon points="${X(0).toFixed(1)},${Y(0).toFixed(1)} ${pts.join(' ')} ${X(n).toFixed(1)},${Y(0).toFixed(1)}" class="ca"/><polyline points="${pts.join(' ')}" class="cl"/>`;
  if (bm > 1) {
    const steps = Math.round(Math.log2(bm));
    for (let k = 1; k <= steps; k++) { const t = Math.min(n, t0 + 5 * (k - 1)), x = X(t).toFixed(1); g += `<line x1="${x}" y1="${T - 2}" x2="${x}" y2="${H - B}" class="cb"/><circle cx="${x}" cy="${Y(tl[t]).toFixed(1)}" r="2.4" class="cd"/><text x="${x}" y="${T - 5}" text-anchor="middle" class="cx">×${2 ** k}</text>`; }
  }
  const vy = Y(tl[n]) < T + 12 ? Y(tl[n]) + 14 : Y(tl[n]) - 5; // 上端付近では値ラベルを線の下に置き、×32・×64 の印と重ならないようにする
  g += `<text x="${(X(n) - 4).toFixed(1)}" y="${vy.toFixed(1)}" text-anchor="end" class="cv">${tl[n]}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="cats per second" preserveAspectRatio="xMidYMid meet">${g}</svg>`;
}
function deviceDetailHtml(row) {
  const p = parseDeviceLine(row.device || '');
  const modeLabel = rk.mode === 'pc' ? 'PC版' : 'モバイル版';
  const lines = [];
  if (p.os) lines.push(['OS', p.os]);
  if (p.browser) lines.push(['ブラウザ', p.browser]);
  if (p.gpu) lines.push(['GPU', p.gpu]);
  lines.push(['モード', modeLabel]);
  const when = formatRankAt(row.at);
  if (when) lines.push(['日時', when]);
  if (row.fps) lines.push(['平均FPS', String(row.fps)]);
  if (row.kinds != null && row.kinds !== '') lines.push(['猫の種類', row.kinds + '種類の猫']);
  lines.push(['ブースト', row.bm == null ? '—' : (row.bm > 1 ? '最大 ×' + row.bm : 'ブーストなし')]);
  return `<div class="rk-detail">${lines.map(([k, v]) => `<div><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}<div class="rk-chart"><div class="rk-chart-t">猫の増え方（60秒）</div><div class="rk-chart-b"></div></div></div>`;
}
const detailCache = new Map();
async function loadChart(li, row) {
  const box = li.querySelector('.rk-chart-b'); if (!box || box.dataset.done) return;
  box.dataset.done = '1';
  const tl = row.tl;
  if (tl && tl.length >= 2) { box.innerHTML = chartSvg(tl, row.bm || 1, row.at); box.classList.add('ok'); }
  else { box.textContent = '記録なし'; box.classList.add('none'); }
}
async function renderRanking() {
  const seq = ++rkSeq;
  document.querySelectorAll('.rk-mode').forEach((b) => b.classList.toggle('active', b.dataset.mode === rk.mode));
  document.querySelectorAll('.rk-period').forEach((b) => b.classList.toggle('active', b.dataset.period === rk.period));
  const list = $('rk-list'); list.innerHTML = '<li class="rk-empty">読み込み中…</li>';
  const r = await rank.getRanking(rk.mode, rk.period);
  if (seq !== rkSeq) return;
  if (!r.ok) { list.innerHTML = `<li class="rk-empty">${esc(r.message || '読み込めませんでした')}</li>`; $('rk-me').textContent = ''; return; }
  const me = rank.rankIdentity();
  list.innerHTML = r.top.length ? '' : '<li class="rk-empty">まだ記録がありません。一番乗りを目指そう！</li>';
  for (const row of r.top) {
    const li = document.createElement('li'); li.className = 'rk-row' + (row.id === me.id ? ' me' : '') + (row.rank <= 3 ? ' top' + row.rank : '');
    const medal = row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : '';
    const ico = rk.mode === 'pc' ? '💻' : '📱';
    const det = deviceDetailHtml(row);
    li.setAttribute('role', 'button');
    li.tabIndex = 0;
    li.setAttribute('aria-expanded', 'false');
    li.innerHTML = `<span class="rk-no">${medal ? `<span class="rk-medal" aria-hidden="true">${medal}</span>` : ''}<span class="rk-place">${row.rank}位</span></span><span class="rk-who"><b>${esc(row.id === me.id ? me.nickname : row.nickname)}</b><small>${ico} ${esc(friendlyDeviceLabel(row.device || ''))}</small></span><span class="rk-score">${row.score}<small>匹</small></span>${det}`;
    const toggle = () => {
      const on = !li.classList.contains('open');
      li.classList.toggle('open', on);
      li.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) loadChart(li, row);
    };
    li.addEventListener('click', toggle);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    list.appendChild(li);
  }
  $('rk-me').textContent = rank.ONLINE_NOTE + (r.total ? `（この端末の記録 ${r.total}件）` : '');
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function openRanking(mode) {
  rk.mode = mode || curMode; show('screen-ranking');
  $('rk-nick-input').value = rank.rankIdentity().nickname || '';
  $('rk-device').textContent = friendlyDeviceLabel(deviceName);
  setRkMsg('');
  const en = await rank.ensurePlayer();
  if (en.ok && en.nickname) $('rk-nick-input').value = en.nickname;
  setRkMsg(rank.ONLINE_NOTE, 'ok');
  renderRanking();
}
$('btn-ranking').addEventListener('click', () => openRanking());
$('btn-result-rank').addEventListener('click', () => { const m = curMode; saveDex(); clearCats(); buildWorld(curMode, true); state = 'title'; document.body.classList.remove('playing'); openRanking(m); });
$('btn-rk-back').addEventListener('click', toTitle);
document.querySelectorAll('.rk-mode').forEach((b) => b.addEventListener('click', () => { rk.mode = b.dataset.mode; renderRanking(); }));
document.querySelectorAll('.rk-period').forEach((b) => b.addEventListener('click', () => { rk.period = b.dataset.period; renderRanking(); }));
$('btn-rk-nick-save').addEventListener('click', async () => {
  const r = await rank.setNickname($('rk-nick-input').value);
  if (r.ok) { $('rk-nick-input').value = r.nickname; setRkMsg(r.adjusted ? rank.DUP_MSG : '変更しました', 'ok'); renderRanking(); }
  else setRkMsg(r.message || rank.FAIL_MSG, 'err');
});
$('rk-nick-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btn-rk-nick-save').click(); });

// server best (other device / cleared storage) never lowers the local best
rank.fetchMe().then((r) => { if (r && r.bests) { for (const m in r.bests) setBest(m, r.bests[m]); refreshTitle(); } });

/* ---------- boot: title shows a slow demo pour ---------- */
buildWorld(curMode, true); refreshTitle(); show('screen-title');
// 初回の描画で止まらないよう、使うシェーダーを先にコンパイルしておく（後処理ありと直接描画の両方）
(function warmShaders() {
  try {
    const dbs = renderer.getDrawingBufferSize(new THREE.Vector2());
    post.validate();
    if (post.ok) { post.resize(dbs.x, dbs.y, TIERS[1].samples); post.render(scene, camera, { bloom: 2, wl: wlV, wob: 1, time: 0 }); }
    renderer.setRenderTarget(null); renderer.render(scene, camera);
    if (!(qcfg.post && post.ok)) post.dispose();
  } catch (e) { console.warn('warm-up', e); }
  resize();
})();
/* ---------- お知らせ（ブースト追加・1回だけ）: 閉じたらこのブラウザでは二度と出ない ---------- */
(() => {
  const K = 'nekoinu-notice-boost-v1', ov = $('notice-boost');
  if (!ov || lsGet(K)) return;
  const close = () => { lsSet(K, '1'); ov.hidden = true; document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') close(); };
  $('btn-notice-close').addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  ov.hidden = false;
})();
requestAnimationFrame(loop);
window.__nb = { get boost() { return { mult: boost.mult, live: liveMult, level: boost.level, stopped: boost.stopped, max: boost.maxMult }; }, boostFps(v) { boostDbgFps = v == null ? null : +v; }, boostFxDbg(ev, hold) { if (bfx && hold) bfx.holdMs = hold; if (ev.type === 'reset') { if (bfx) bfx.reset(); return; } onBoostEvent(ev); }, get state() { return state; }, get deviceClass() { return deviceClass(); }, get canRank() { return canRankMode(curMode); }, get mode() { return curMode; }, get poured() { return poured; }, get cats() { return snapN; }, get hi() { return catsHi ? catsHi.count : 0; }, get lo() { return catsLo ? catsLo.count : 0; }, get rate() { return catsPerSec; }, get sps() { return stepsPerSec; }, get ticks() { return totalSteps; }, get waterY() { return waterY; }, perf, get bucketRot() { return bucketRot; }, get device() { return deviceName; }, get token() { return token; }, kindInfo, get camera() { return camera; }, get scene() { return scene; }, hideWater() { if (aq) aq.hideWater(); }, get dims() { return { hx: M.hx, hz: M.hz, H: M.H, bx: M.bx, zNear: M.zNear, zFar: M.zFar, width: M.hx * 2, depth: (M.zNear ?? 0) - (M.zFar ?? 0), surface: oceanSurface(M.H), bucketY: bucketYOf(M.H), openY: bucketYOf(M.H) + OPEN_Y, hi: M.hi }; }, poseOf: catPose, poses: POSES, posePreview, get fps() { return fpsTrue; }, get fpsSmooth() { return pace.fpsSmooth; }, get fpsMin() { return pace.fpsMin; }, get rafN() { return rafN; }, get rendN() { return rendN; }, get interval() { return pace.interval; }, get rateMax() { return pace.rateMax; }, get protecting() { return pace.protect; }, get paceLog() { return paceLog; }, get longTasks() { return longTasks; }, swimTypes: SWIM_TYPES.map((t) => t.name), swimTypeOf, get catPose() { return snapPending; }, get falling() { return fallingNow; }, get liveCap() { return pace.liveCap; }, get resScale() { return resScale; }, get pixelRatio() { return lastPr; }, poke(m) { postW(m); }, capturePng() { flushInstances(); renderFrame(performance.now()); return renderer.domElement.toDataURL("image/png"); }, captureJpeg(maxW=1280,q=0.9) { flushInstances(); renderFrame(performance.now()); const src=renderer.domElement; const w=Math.min(maxW,src.width), h=Math.round(w*src.height/src.width); const c=document.createElement("canvas"); c.width=w; c.height=h; c.getContext("2d").drawImage(src,0,0,w,h); return c.toDataURL("image/jpeg",q); }, pickCat, callCatAt, get shows() { return [...showMap.entries()]; }, get pickN() { return pickN; }, get bucketX() { return bucketX; },
  get calledPoses() {
    const out = [];
    for (const [cid, sh] of showMap) {
      for (let k = 0; k < pickN; k++) if ((pickIds[k] | 0) === cid) {
        const qx = pickPose[k*10+3], qy = pickPose[k*10+4], qz = pickPose[k*10+5], qw = pickPose[k*10+6];
        const x2 = qx+qx, y2 = qy+qy, z2 = qz+qz;
        const xx = qx*x2, yy = qy*y2, zz = qz*z2, xy = qx*y2, xz = qx*z2, yz = qy*z2, wx = qw*x2, wy = qw*y2, wz = qw*z2;
        const fwd = [xz+wy, yz-wx, 1-(xx+yy)];
        const up = [xy-wz, 1-(xx+zz), yz+wx];
        out.push({ id: cid, ph: sh.ph, kind: sh.kind, x: +pickPose[k*10].toFixed(2), y: +pickPose[k*10+1].toFixed(2), z: +pickPose[k*10+2].toFixed(2),
          qx:+qx.toFixed(3), qy:+qy.toFixed(3), qz:+qz.toFixed(3), qw:+qw.toFixed(3),
          fwd: fwd.map((v) => +v.toFixed(3)), up: up.map((v) => +v.toFixed(3)) });
        break;
      }
    }
    return out;
  },
  callId(id) { id = id | 0; if (!id) return 0; postW({ t: 'call', id }); fx.unlockAudio(); fx.meow(); return id; },
  holdCalls(sec) { postW({ t: 'holdCall', sec }); },
  poseDbg, showPoseCount: SHOW_POSE_N,
  get cam() { return { pm: Array.from(camera.projectionMatrix.elements), vm: Array.from(camera.matrixWorldInverse.elements), pos: camera.position.toArray(), fov: camera.fov, w: innerWidth, h: innerHeight, sm: catsShow ? Array.from(catsShow.instanceMatrix.array.subarray(0, 16)) : null, base: Array.from(showBase.subarray(0, 16)), cnt: catsShow ? catsShow.count : -1 }; },
  showHint(on = true) { if (on) { hintOn = false; touchHint(true); hintHideAt = performance.now() + 20000; hintNextAt = 0; } else { touchHint(false); hintHideAt = 0; hintNextAt = 0; } },
  get hintOn() { return hintOn; },
  callNearest() {
    if (!pickN || !pickPose) return 0;
    const cpx = camera.position.x, cpy = camera.position.y, cpz = camera.position.z;
    let best = 0, bestD = 1e9, bestK = -1;
    for (let k = 0; k < pickN; k++) {
      const d = Math.hypot(pickPose[k * 10] - cpx, pickPose[k * 10 + 1] - cpy, pickPose[k * 10 + 2] - cpz);
      if (d < bestD) { bestD = d; best = pickIds[k] | 0; bestK = k; }
    }
    if (!best) return 0;
    postW({ t: 'call', id: best });
    fx.unlockAudio();
    const scr = screenOfCat(bestK);
    if (scr) fx.popTap(scr.x, scr.y);
    fx.meow();
    return best;
  },
  callMid() {
    if (!pickN || !pickPose) return 0;
    let best = 0, bestK = -1, bestScore = 1e9;
    for (let k = 0; k < pickN; k++) {
      const z = pickPose[k * 10 + 2], y = pickPose[k * 10 + 1], x = pickPose[k * 10];
      if (y > 10.5) continue;
      const score = Math.abs(z + 4) + Math.abs(x) * 0.4; // やや奥・中央寄り
      if (score < bestScore) { bestScore = score; best = pickIds[k] | 0; bestK = k; }
    }
    if (!best) return 0;
    postW({ t: 'call', id: best });
    fx.unlockAudio();
    const scr = screenOfCat(bestK);
    if (scr) fx.popTap(scr.x, scr.y);
    fx.meow();
    return best;
  },
  callDeep() {
    if (!pickN || !pickPose) return 0;
    let best = 0, bestZ = 1e9, bestK = -1;
    for (let k = 0; k < pickN; k++) {
      const z = pickPose[k * 10 + 2], y = pickPose[k * 10 + 1];
      if (y > 10.5) continue; // まだ空中
      if (z < bestZ) { bestZ = z; best = pickIds[k] | 0; bestK = k; }
    }
    if (!best) return 0;
    postW({ t: 'call', id: best });
    fx.unlockAudio();
    const scr = screenOfCat(bestK);
    if (scr) fx.popTap(scr.x, scr.y);
    fx.meow();
    return best;
  }, holdPace(interval, liveCap) { paceHold = { interval, liveCap }; postW({ t: 'pace', interval, liveCap }); }, releasePace() { paceHold = null; } };

Object.defineProperties(window.__nb, Object.getOwnPropertyDescriptors({
  get tier() { return TIERS.indexOf(qcfg); }, get tierLabel() { return qcfg.label; }, get qAuto() { return quality.auto; },
  get qInfo() { return { tier: TIERS.indexOf(qcfg), label: qcfg.label, auto: quality.auto, budget: quality.budget, refreshMs: quality.refreshMs, load: quality.load, miss: quality.miss, ceiling: quality.ceiling, log: quality.log, gpuKind: gpuT.kind, gpuMs: gpuT.ms, probeMs: gpuT.probeMs, gpuN: gpuT.n, cpuRender: perf.render, pr: lastPr, hiActive: hiActive(), post: !!(qcfg.post && post.ok), samples: post.samples, hdr: post.hdr, postOk: post.ok, msaa: post.msaa, rt: post.rt ? [post.rt.width, post.rt.height] : null }; },
  setTier(t, auto = false) { t = Math.max(0, Math.min(3, t | 0)); quality.auto = auto; quality.set(t, performance.now(), t > quality.tier); applyTier(t); return t; },
  aq() { return aq; }, renderer, scene, post,
  /** 確認用：いまのティアで n フレーム描いて、GPU まで終わる時間(ms/フレーム)を測る */
  benchRender(n = 5) { gpuSync(); const t0 = performance.now(); for (let i = 0; i < n; i++) { WU.uTime.value += 0.016; renderFrame(performance.now()); } gpuSync(); return (performance.now() - t0) / n; },
  fixRes(v) { noResTune = true; resScale = v; resize(); return lastPr; },
  getFight() { return fight; },
  debugElapsed(sec) { if (state === 'run') runStart = performance.now() - sec * 1000; return Math.max(0, RUN_SEC - sec); },
  previewSpell(kind) { if (combatFx.hold) combatFx.hold(false); if (combatFx.preview) combatFx.preview(kind); return kind; },
  holdSpell(on) { if (combatFx.hold) combatFx.hold(!!on); },
  freezeSim(on) { postW({ t: 'freeze', on: !!on }); },
  placeBoss() { postW({ t: 'placeBoss' }); },
}));
