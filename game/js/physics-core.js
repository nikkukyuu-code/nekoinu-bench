// 猫VS犬ベンチ — 泳ぎ＋猫対犬の戦闘（Web Worker から使う。Node のテストからも同じものを使う）。
import { JOBS, FIGHT_MOTIONS, JOB_STYLE, mageElement, BOSS_HP, BOSS_SCALE } from './fight.js';
import { fighterScale, dogScale } from './dogs.js';
import { skillsFor, SKILL_N, spellShape, isMagicSkill } from './skills.js';
// ねこは「猫出し」の出口から空中に出て、水面まで速く落ちて入水してから、最後まで魚のように泳ぎ続ける（積もらない・止まらない）。
// 物理エンジンは使わず、空中の落下と、水中での魚の「泳ぎ方」（進行方向へ向く・なめらかに曲がる・壁や仲間をよける・群れる）を毎ステップ計算する。
// 約20〜30%のねこは奥行きを往復し、一部はまっすぐカメラへ向かって近づいてから、ガラスの手前で引き返す。
// 固定 1/60 秒ステップ。スコア＝注いだ総数（上限は注ぐ速さのコントローラが決める）。
export const DT = 1 / 60;
export const OPEN_R = 1.0;      // 猫出し底の出口の半径（見た目の猫出しと同じ）
export const OPEN_Y = -0.8;     // 出口のローカル高さ
export const WATER_UP = 0.6;    // 基準 H から水面までの高さ
export const AIR_GAP = 0.28;    // 出口と水面のすきま（波に触れない程度のギリギリ）
export const SKY_PAD = 1.35;    // 画面の上端は猫出しの中心よりこれだけ上まで映す（空）
export const BUCKET_R = 1.32;   // 見た目の猫出し（つば）の半径。幅は 2.64
// 泳ぐ範囲は PC / モバイルで同じ。横幅は猫出しの約3倍。奥行きは 55.44 のまま。
export const PLAY_HX = BUCKET_R * 3;            // 3.96 → 全幅 7.92 ＝ 猫出し幅×3
export const PLAY_WIDTH = PLAY_HX * 2;          // 7.92
export const PLAY_DEPTH = 55.44;                // 奥行きは変更しない
export const CAM_HZ = 2.0;                      // 00:01:34 のカメラ計算で使っていた hz（泳ぐ奥行きとは別）
export const PLAY_Z_NEAR = 3.0;                 // カメラ側（猫出しより少し手前）
export const PLAY_Z_FAR = PLAY_Z_NEAR - PLAY_DEPTH; // -52.44 ＝ 奥へ
export const PLAY_H = 10.4;                     // 水面までの基準高さ（水の厚さは以前の2倍。PC/モバイル同じ）
export const EXIT_SPEED = 2.2;  // 以前の出口の速さ（m/s）
export const FALL_SPEED = EXIT_SPEED * 10; // 空中を落ちる速さ（10倍）
export const FLOOR_Y = 0.3;     // 水底（砂の上面）の高さ
/** 水面の高さ。猫出しは水面のすぐ上にあり、出口と水面のあいだにごく小さいすきまがある。 */
export const oceanSurface = (H) => H + WATER_UP;
/** 猫出し中心の世界高さ。出口はここから OPEN_Y だけ下。 */
export const bucketYOf = (H) => oceanSurface(H) + AIR_GAP - OPEN_Y;
/** 泳ぐ範囲・猫出しの移動範囲。PC版とモバイル版で同じ（画面の縦横には合わせない）。 */
export function worldDims(_aspect, _wide = false) {
  const hx = PLAY_HX, H = PLAY_H, zNear = PLAY_Z_NEAR, zFar = PLAY_Z_FAR;
  return { hx, hz: CAM_HZ, H, bx: hx - BUCKET_R, zNear, zFar };
}
/** 水底の広さ（見た目の砂の下地）。奥へ長い。 */
export function seabedSize(hx, _hz, zNear = PLAY_Z_NEAR, zFar = PLAY_Z_FAR) {
  const z0 = Math.min(zNear, zFar), z1 = Math.max(zNear, zFar);
  return { tw: 2 * hx + 28.0, td: (z1 - z0) + 10.0, zMid: (z0 + z1) / 2 };
}
/** 水底の岩・サンゴ（物理は固定の球。見た目も同じ位置）。奥行き方向に散らし、出口の真下は少し空ける。 */
export function seabedDecor(hx, _hz, zNear = PLAY_Z_NEAR, zFar = PLAY_Z_FAR) {
  const out = [];
  const add = (type, x, z, r, y0 = 0) => out.push({ type, x, y: FLOOR_Y + r * 0.45 + y0, z, r });
  const spots = [
    ['rock', -0.88, 0.12, 0.70], ['rock', 0.90, 0.22, 0.64],
    ['coral', 0.70, 0.32, 0.42], ['coral', -0.62, 0.40, 0.40],
    ['rock', -0.75, 0.50, 0.58], ['rock', 0.18, 0.48, 0.50],
    ['coral', 0.82, 0.62, 0.40], ['rock', -0.30, 0.68, 0.72],
    ['rock', 0.55, 0.78, 0.56], ['coral', -0.85, 0.80, 0.44],
    ['rock', 0.92, 0.88, 0.62], ['coral', 0.10, 0.92, 0.38],
    ['rock', -0.50, 0.28, 0.48], ['rock', 0.40, 0.58, 0.52],
  ];
  for (const [type, xn, zt, r] of spots) {
    const z = zNear + (zFar - zNear) * zt;
    add(type, xn * hx, z, r);
  }
  return out;
}

// ねこID → 種類・表情・動き・位相・大きさ（メインスレッドと同じ関数）
export function h32(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; }
export const catKind = (id) => h32(id * 2 + 1) % 3000;
export const catFace = (id, swim = false) => swim ? 30 + (h32(id * 3 + 11) % 18) : h32(id * 3 + 11) % 30;
export const catMotion = (id, swim = false) => swim ? 30 + (h32(id * 5 + 17) % 18) : h32(id * 5 + 17) % 30;
export const catPhase = (id) => (h32(id * 7 + 3) & 1023) / 1024;
export const catScale = (id) => fighterScale(id, false);


/** 泳ぎのタイプ（ねこごとにばらばらに割り当てる）。 */
export const SWIM_TYPES = [
  { name: 'ゆったり漂う', v: [0.30, 0.50], turn: 0.9, amp: 0.62, freq: 0.75, d: [0.15, 0.85], kd: 0.5 },
  { name: 'すいすい巡航', v: [1.00, 1.40], turn: 1.6, amp: 1.0, freq: 1.0, d: [0.2, 0.8], kd: 0.7 },
  { name: 'びゅんびゅん突進', v: [0.50, 0.70], turn: 3.6, amp: 1.25, freq: 1.35, d: [0.15, 0.85], kd: 0.7 },
  { name: '群れで泳ぐ', v: [1.00, 1.30], turn: 2.0, amp: 1.0, freq: 1.0, d: [0.3, 0.75], kd: 0.6 },
  { name: 'くるくる旋回', v: [0.90, 1.30], turn: 2.6, amp: 1.05, freq: 1.0, d: [0.2, 0.8], kd: 0.6 },
  { name: 'ふわふわ上下', v: [0.45, 0.70], turn: 1.2, amp: 0.8, freq: 0.9, d: [0.3, 0.7], kd: 1.4 },
  { name: '底をゆっくり', v: [0.35, 0.60], turn: 1.0, amp: 0.7, freq: 0.8, d: [0.03, 0.10], kd: 1.6 },
  { name: '水面すいー', v: [1.20, 1.70], turn: 1.4, amp: 1.0, freq: 1.0, d: [0.90, 0.96], kd: 1.6 },
  { name: 'きまぐれジグザグ', v: [1.00, 1.50], turn: 4.0, amp: 1.2, freq: 1.2, d: [0.2, 0.8], kd: 0.7 },
  { name: 'ちょこちょこ小刻み', v: [1.40, 1.90], turn: 3.0, amp: 1.1, freq: 1.7, d: [0.2, 0.8], kd: 0.7 },
  { name: 'のんびり大回り', v: [0.80, 1.10], turn: 1.0, amp: 0.85, freq: 0.9, d: [0.2, 0.8], kd: 0.6 },
  { name: 'キック＆グライド', v: [1.80, 2.40], turn: 1.4, amp: 1.2, freq: 1.0, d: [0.2, 0.8], kd: 0.7 },
  { name: 'ぼんやりホバリング', v: [0.08, 0.18], turn: 0.8, amp: 0.35, freq: 0.6, d: [0.2, 0.8], kd: 0.4 },
  { name: 'らせん泳ぎ', v: [0.80, 1.10], turn: 2.0, amp: 0.95, freq: 1.0, d: [0.2, 0.8], kd: 0.5 },
];
export const SWIM_TYPE_N = SWIM_TYPES.length;
export const swimTypeOf = (id) => h32(id * 13 + 7) % SWIM_TYPE_N;

const TAU = Math.PI * 2;
const wrapPI = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; };

/**
 * 泳ぎのシミュレーション本体。ねこは必ず泳ぎ続ける（浮力ゼロ・重力なし）。
 * opt: { r, hx, hz, H }
 * pose の並び（1匹10個）: x, y, z, qx, qy, qz, qw, 尾ふり位相, 尾ふり幅, 曲がりぐあい
 */
export function createSim(opt) {
  const { r, hx, hz, H } = opt;
  const S = oceanSurface(H);
  const zNear = opt.zNear != null ? opt.zNear : PLAY_Z_NEAR;
  const zFar = opt.zFar != null ? opt.zFar : PLAY_Z_FAR;
  const xMax = hx * 0.97, yMin = FLOOR_Y + 0.42, yMax = S - 0.42;
  const decor = seabedDecor(hx, hz, zNear, zFar);
  const sepR = Math.max(0.8, r * 3.0), sepR2 = sepR * sepR;
  const CS = sepR;
  const yTop = S + AIR_GAP + 2.5;
  const zLo = Math.min(zNear, zFar) - 2, zHi = Math.max(zNear, zFar) + 2;
  const nx = Math.ceil((2 * hx + 4) / CS) + 1, ny = Math.ceil((yTop + 1) / CS) + 1, nz = Math.ceil((zHi - zLo) / CS) + 1;
  const ox = hx + 2, oy = 0.5, oz = -zLo, inv = 1 / CS;
  const ncell = nx * ny * nz;
  const cellStart = new Int32Array(ncell + 1), cellCnt = new Int32Array(ncell);
  let cap = 32768, n = 0; // 計測中は消さない。出る量はいまの最速の3割（PC約9匹/秒）。足りなければ倍々で伸ばす。
  let px, py, pz, yaw, pit, rol, spd, omg, wph, tmr, stv, bsp, dep, age, sed, fwx, fwz, typ, air, sch, order, cellOf, pose, id, wand, wgo, callPh, callT, callKind, rad;
  let team, hp, hpMax, ko, job, fmot, boss, atkLeft, knockT, kx, ky, kz, flashT, buffT, freezeT, sqOf, slotOf, focus, windT, windJ, skCd, lastSk, windSk, opp, pileX, pileY, pileZ, pileSet, vicT, laneOf;
  const alloc = (c, old) => {
    const f = (a) => { const b = new Float32Array(c); if (a) b.set(a.subarray(0, n)); return b; };
    px = f(old && px); py = f(old && py); pz = f(old && pz); yaw = f(old && yaw); pit = f(old && pit); rol = f(old && rol); rad = f(old && rad);
    spd = f(old && spd); omg = f(old && omg); wph = f(old && wph); tmr = f(old && tmr); stv = f(old && stv); bsp = f(old && bsp);
    dep = f(old && dep); age = f(old && age); sed = f(old && sed);
    const t2 = new Uint8Array(c); if (old) t2.set(typ.subarray(0, n)); typ = t2;
    const a2 = new Uint8Array(c); if (old) a2.set(air.subarray(0, n)); air = a2;
    const w2 = new Uint8Array(c); if (old && wand) w2.set(wand.subarray(0, n)); wand = w2;
    const g2 = new Uint8Array(c); if (old && wgo) g2.set(wgo.subarray(0, n)); wgo = g2;
    const cp2 = new Uint8Array(c); if (old && callPh) cp2.set(callPh.subarray(0, n)); callPh = cp2;
    const ct2 = new Float32Array(c); if (old && callT) ct2.set(callT.subarray(0, n)); callT = ct2;
    const ck2 = new Uint8Array(c); if (old && callKind) ck2.set(callKind.subarray(0, n)); callKind = ck2;
    const tm2 = new Uint8Array(c); if (old && team) tm2.set(team.subarray(0, n)); team = tm2;
    const ko2 = new Uint8Array(c); if (old && ko) ko2.set(ko.subarray(0, n)); ko = ko2;
    const jb2 = new Uint8Array(c); if (old && job) jb2.set(job.subarray(0, n)); job = jb2;
    const fm2 = new Uint8Array(c); if (old && fmot) fm2.set(fmot.subarray(0, n)); fmot = fm2;
    const bs2 = new Uint8Array(c); if (old && boss) bs2.set(boss.subarray(0, n)); boss = bs2;
    const hp2 = new Float32Array(c); if (old && hp) hp2.set(hp.subarray(0, n)); hp = hp2;
    const hm2 = new Float32Array(c); if (old && hpMax) hm2.set(hpMax.subarray(0, n)); hpMax = hm2;
    const al2 = new Float32Array(c); if (old && atkLeft) al2.set(atkLeft.subarray(0, n)); atkLeft = al2;
    const kt2 = new Float32Array(c); if (old && knockT) kt2.set(knockT.subarray(0, n)); knockT = kt2;
    const kx2 = new Float32Array(c); if (old && kx) kx2.set(kx.subarray(0, n)); kx = kx2;
    const ky2 = new Float32Array(c); if (old && ky) ky2.set(ky.subarray(0, n)); ky = ky2;
    const kz2 = new Float32Array(c); if (old && kz) kz2.set(kz.subarray(0, n)); kz = kz2;
    const fl2 = new Float32Array(c); if (old && flashT) fl2.set(flashT.subarray(0, n)); flashT = fl2;
    const bf2 = new Float32Array(c); if (old && buffT) bf2.set(buffT.subarray(0, n)); buffT = bf2;
    const fz2 = new Float32Array(c); if (old && freezeT) fz2.set(freezeT.subarray(0, n)); freezeT = fz2;
    const wt2 = new Float32Array(c); if (old && windT) wt2.set(windT.subarray(0, n)); windT = wt2;
    const so = new Int16Array(c); so.fill(-1); if (old && sqOf) so.set(sqOf.subarray(0, n)); sqOf = so;
    const sl2 = new Uint8Array(c); if (old && slotOf) sl2.set(slotOf.subarray(0, n)); slotOf = sl2;
    const fo = new Int32Array(c); fo.fill(-1); if (old && focus) fo.set(focus.subarray(0, n)); focus = fo;
    const wj = new Int32Array(c); wj.fill(-1); if (old && windJ) wj.set(windJ.subarray(0, n)); windJ = wj;
    const op = new Int32Array(c); op.fill(-1); if (old && opp) op.set(opp.subarray(0, n)); opp = op;
    const pxp = new Float32Array(c); if (old && pileX) pxp.set(pileX.subarray(0, n)); pileX = pxp;
    const pyp = new Float32Array(c); if (old && pileY) pyp.set(pileY.subarray(0, n)); pileY = pyp;
    const pzp = new Float32Array(c); if (old && pileZ) pzp.set(pileZ.subarray(0, n)); pileZ = pzp;
    const ps = new Uint8Array(c); if (old && pileSet) ps.set(pileSet.subarray(0, n)); pileSet = ps;
    const vt = new Float32Array(c); if (old && vicT) vt.set(vicT.subarray(0, n)); vicT = vt;
    const ln = new Int16Array(c); ln.fill(-1); if (old && laneOf) ln.set(laneOf.subarray(0, n)); laneOf = ln;
    const scd = new Float32Array(c); if (old && skCd) scd.set(skCd.subarray(0, n)); skCd = scd;
    const ls = new Uint8Array(c); if (old && lastSk) ls.set(lastSk.subarray(0, n)); lastSk = ls;
    const ws = new Uint8Array(c); if (old && windSk) ws.set(windSk.subarray(0, n)); windSk = ws;
    const s2 = new Int32Array(c); if (old) s2.set(sch.subarray(0, n)); sch = s2;
    const i2 = new Int32Array(c); if (old) i2.set(id.subarray(0, n)); id = i2;
    order = new Int32Array(c); cellOf = new Int32Array(c);
    const p2 = new Float32Array(c * 10); if (old) p2.set(pose.subarray(0, n * 10)); pose = p2;
  };
  alloc(cap, false);
  let schoolCap = 256, schoolN = 0, schoolSeq = 0, callN = 0, callHold = 0;
  let camZ = 13.7, camY = 10.3, lookY = 8.0;
  let sCx = new Float32Array(schoolCap), sCy = new Float32Array(schoolCap), sCz = new Float32Array(schoolCap), sFx = new Float32Array(schoolCap), sFz = new Float32Array(schoolCap), sN = new Float32Array(schoolCap);
  let tCx = new Float32Array(schoolCap), tCy = new Float32Array(schoolCap), tCz = new Float32Array(schoolCap), tFx = new Float32Array(schoolCap), tFz = new Float32Array(schoolCap), tN = new Float32Array(schoolCap);
  const SHOW_MAX = 32;
  const showIdx = new Int32Array(SHOW_MAX);
  const showTx = new Float32Array(SHOW_MAX), showTy = new Float32Array(SHOW_MAX), showTz = new Float32Array(SHOW_MAX);
  const showPx = new Float32Array(SHOW_MAX), showPy = new Float32Array(SHOW_MAX), showPz = new Float32Array(SHOW_MAX);
  const showPh = new Uint8Array(SHOW_MAX);
  const s = {
    nextId: 1, poured: 0, steps: 0, waterY: S, swimN: 0, splashes: [],
    liveCap: 1e9, recyc: 0,
    cats: 0, dogs: 0, koCat: 0, koDog: 0, bossOn: 0, bossCatI: -1, bossDogI: -1,
    hpCat: 0, hpCatMax: 0, hpDog: 0, hpDogMax: 0,
    catBucket: { x: -2.15, y: bucketYOf(H), rot: 0.08, vel: 0 },
    dogBucket: { x: 2.15, y: bucketYOf(H), rot: -0.08, vel: 0 },
    bucket: { x: -2.15, y: bucketYOf(H), rot: 0.08, vel: 0 },
    bounds: { xMax, zNear, zFar, yMin, yMax },
    get count() { return n; }, pose: () => pose, ids: () => id,
    call(catId) {
      catId = catId | 0;
      for (let k = 0; k < n; k++) if (id[k] === catId) {
        if (!callPh[k]) callN++;
        callPh[k] = 1; callT[k] = 0; callKind[k] = h32(catId * 31 + 9) % 5;
        return true;
      }
      return false;
    },
    collectShows() {
      if (!callN) return null;
      const out = [];
      for (let k = 0; k < n; k++) if (callPh[k]) out.push(id[k], callPh[k], callKind[k]);
      return out.length ? out : null;
    },
    holdCalls(sec) {
      sec = Math.max(0.5, Number(sec) || 8);
      callHold = sec;
      for (let k = 0; k < n; k++) if (callPh[k] === 2) callT[k] = sec;
    },
    setView(v) {
      if (Number.isFinite(v.camZ)) camZ = v.camZ;
      if (Number.isFinite(v.camY)) camY = v.camY;
      if (Number.isFinite(v.lookY)) lookY = v.lookY;
    },
  };
  let rs = 12345;
  const rr = () => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function growSchools() {
    const c = schoolCap * 2;
    const g = (a) => { const b = new Float32Array(c); b.set(a); return b; };
    sCx = g(sCx); sCy = g(sCy); sCz = g(sCz); sFx = g(sFx); sFz = g(sFz); sN = g(sN); tCx = g(tCx); tCy = g(tCy); tCz = g(tCz); tFx = g(tFx); tFz = g(tFz); tN = g(tN); schoolCap = c;
  }
  // 弾はプール（最大36）。描画イベントはスナップショットまで溜めて、手前とボスを優先して上限する。
  const PMAX = 36;
  const palive = new Uint8Array(PMAX);
  const ppx = new Float32Array(PMAX), ppy = new Float32Array(PMAX), ppz = new Float32Array(PMAX);
  const ptx = new Float32Array(PMAX), pty = new Float32Array(PMAX), ptz = new Float32Array(PMAX);
  const pspd = new Float32Array(PMAX), pdmg = new Float32Array(PMAX), paoe = new Float32Array(PMAX);
  const pjob = new Uint8Array(PMAX), pteam = new Uint8Array(PMAX), pboss = new Uint8Array(PMAX), pkind = new Uint8Array(PMAX), pelem = new Uint8Array(PMAX), pshape = new Uint8Array(PMAX);
  const ptgt = new Int32Array(PMAX), patk = new Int32Array(PMAX);
  let fx = [];
  const pileN = [0, 0];
  const slotOcc = new Int16Array(30);
  let spotA = -1, spotB = -1, spotUntil = 0, slowLeft = 0, slowCd = 0, hitStop = 0;
  const labKey = new Int32Array(16), labAt = new Int32Array(16);
  let labI = 0;
  const SQ = 40, SLOTN = 5;
  const sqUsed = new Uint8Array(SQ), sqTeam = new Uint8Array(SQ), sqState = new Uint8Array(SQ);
  const sqAlive = new Uint8Array(SQ), sqCount = new Uint8Array(SQ), sqDet = new Uint8Array(SQ);
  const sqNum = new Uint16Array(SQ), sqLeader = new Int32Array(SQ);
  const sqAx = new Float32Array(SQ), sqAz = new Float32Array(SQ), sqTgt = new Int16Array(SQ);
  const sqMem = new Int32Array(SQ * SLOTN);
  sqMem.fill(-1); sqLeader.fill(-1); sqTgt.fill(-1);
  const sqSerial = [0, 0];
  const strat = [0, 0], stratAnn = [-1, -1];
  const STRAT_NAME = ['突撃', '防衛', '包囲陣'];
  // 前フレームのチーム重心（猫0・犬1）。前線は敵の重心へ、魔法と弓は自陣側に残る。
  const cenX = new Float32Array([-1.2, 1.2]);
  const cenY = new Float32Array([(yMin + yMax) * 0.5, (yMin + yMax) * 0.5]);
  const cenZ = new Float32Array([-8, -8]);
  const cenN = new Float32Array([1, 1]);
  s.clear = () => {
    n = 0; s.nextId = 1; s.poured = 0; s.steps = 0; s.recyc = 0; schoolN = 0; schoolSeq = 0; callN = 0; sN.fill(0); tN.fill(0); s.splashes.length = 0;
    s.cats = 0; s.dogs = 0; s.koCat = 0; s.koDog = 0; s.bossOn = 0; s.bossCatI = -1; s.bossDogI = -1;
    s.hpCat = 0; s.hpCatMax = 0; s.hpDog = 0; s.hpDogMax = 0;
    fx = []; palive.fill(0);
    sqUsed.fill(0); sqMem.fill(-1); sqLeader.fill(-1); sqTgt.fill(-1);
    sqSerial[0] = sqSerial[1] = 0; strat[0] = strat[1] = 0; stratAnn[0] = stratAnn[1] = -1;
    pileN[0] = pileN[1] = 0; slotOcc.fill(0); spotA = -1; spotB = -1; spotUntil = 0; slowLeft = 0; slowCd = 0; hitStop = 0;
    cenX[0] = -1.2; cenX[1] = 1.2; cenY[0] = cenY[1] = (yMin + yMax) * 0.5; cenZ[0] = cenZ[1] = -8; cenN[0] = cenN[1] = 1;
  };
  s.setLiveCap = (_c) => { /* 計測中はねこを消さない（再利用もしない） */ };

  /** 猫は左の猫出し、犬は右の犬出しから一匹だけ出す。注ぐ間隔（合計の匹/秒）は変えない。 */
  s.pourOne = (rnd, onCat, late = 0) => {
    if (n >= cap) { cap = Math.max(cap * 2, 8192); alloc(cap, true); }
    const k = n++;
    const nid = s.nextId++;
    const tm0 = (nid & 1) === 0 ? 1 : 0;
    const b = tm0 ? s.dogBucket : s.catBucket;
    const sn = Math.sin(b.rot), cs = Math.cos(b.rot);
    const ly = OPEN_Y - r * 0.9;
    const lx = (rnd() - 0.5) * OPEN_R * 0.5;
    const ty = swimTypeOf(nid), T = SWIM_TYPES[ty];
    id[k] = nid;
    px[k] = b.x + lx * cs - ly * sn; py[k] = b.y + lx * sn + ly * cs; pz[k] = (rnd() - 0.5) * 0.35;
    // 出口から下へ。左右の注ぎ口から中央へ少し寄る。
    const inward = tm0 ? -0.42 : 0.42;
    const dx0 = sn * 0.72 + inward + (rnd() - 0.5) * 0.22, dy0 = -cs * 0.92, dz0 = (rnd() - 0.5) * 0.18;
    const len = Math.hypot(dx0, dy0, dz0) || 1;
    yaw[k] = Math.atan2(dx0, dz0); pit[k] = Math.asin(Math.max(-1, Math.min(1, dy0 / len))); rol[k] = 0;
    spd[k] = FALL_SPEED; omg[k] = 0; wph[k] = rnd() * TAU; tmr[k] = 0; stv[k] = 0; age[k] = 0; sed[k] = rnd();
    // 同じフレームに複数出すとき、先に出た分だけ空中を落ちた位置にする（重ならないように）
    if (late > 0) {
      const tFall = Math.min(late, Math.max(0, (py[k] - (S + r)) / FALL_SPEED));
      px[k] += (dx0 / len) * FALL_SPEED * tFall; py[k] += (dy0 / len) * FALL_SPEED * tFall; pz[k] += (dz0 / len) * FALL_SPEED * tFall;
      age[k] = tFall;
    }
    air[k] = 1;
    bsp[k] = T.v[0] + (T.v[1] - T.v[0]) * rnd();
    dep[k] = T.d[0] + (T.d[1] - T.d[0]) * rnd();
    typ[k] = ty;
    // 約25%が奥行きを往復。そのうち約40%（全体の約10%）はまっすぐカメラへ向かう。
    const wh = h32(nid * 17 + 3) % 100;
    wand[k] = wh < 25 ? (wh < 10 ? 2 : 1) : 0;
    wgo[k] = wand[k] === 2 ? (h32(nid * 5 + 1) % 100 < 70 ? 1 : 0) : (h32(nid * 5 + 1) % 100 < 50 ? 1 : 0);
    callPh[k] = 0; callT[k] = 0; callKind[k] = 0;
    const tm = (nid & 1) === 0 ? 1 : 0; // 偶数IDが犬、奇数が猫。注ぐ速さは1体ずつ（ベンチの匹/秒はそのまま）。
    team[k] = tm;
    opp[k] = -1; pileSet[k] = 0; vicT[k] = 0; laneOf[k] = -1;
    const jid = h32(nid * 19 + 3) % JOBS.length;
    job[k] = jid;
    const base = JOBS[jid].hp * (0.88 + (h32(nid + 4) % 36) / 100);
    hpMax[k] = base; hp[k] = base;
    ko[k] = 0; boss[k] = 0; fmot[k] = h32(nid * 23 + 5) % FIGHT_MOTIONS.length; atkLeft[k] = 0;
    rad[k] = r * fighterScale(nid, tm === 1);
    if (tm) s.dogs++; else s.cats++;
    if (ty === 3) sch[k] = schoolSeq++ >> 3; else sch[k] = -1;
    if (sch[k] >= schoolN) { schoolN = sch[k] + 1; while (schoolN >= schoolCap) growSchools(); }
    // タイプごとの初期状態
    if (ty === 4 || ty === 13) stv[k] = (rnd() < 0.5 ? -1 : 1) * (1.3 + rnd() * 0.9);
    if (ty === 2) tmr[k] = 0.8 + rnd() * 1.6;
    if (ty === 8 || ty === 9 || ty === 11 || ty === 12) tmr[k] = 0.4 + rnd() * 0.8;
    if (onCat) onCat(nid, tm);
    return 1;
  };
  s.dropOne = s.pourOne;
  const smooth01 = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  s.step = () => {
    s.steps++;
    if (hitStop > 0) { hitStop--; return; }
    if (slowCd > 0) slowCd -= DT;
    if (slowLeft > 0) slowLeft = Math.max(0, slowLeft - DT);
    const dt = slowLeft > 0 ? DT * 0.38 : DT, t = s.steps * DT;
    const b = s.bucket;
    // 空間ハッシュ（近くの仲間を数えるため）
    cellCnt.fill(0);
    for (let k = 0; k < n; k++) {
      let cx = ((px[k] + ox) * inv) | 0, cy = ((py[k] + oy) * inv) | 0, cz = ((pz[k] + oz) * inv) | 0;
      if (cx < 0) cx = 0; else if (cx >= nx) cx = nx - 1; if (cy < 0) cy = 0; else if (cy >= ny) cy = ny - 1; if (cz < 0) cz = 0; else if (cz >= nz) cz = nz - 1;
      const c = (cz * ny + cy) * nx + cx; cellOf[k] = c; cellCnt[c]++;
    }
    let acc = 0;
    for (let c = 0; c < ncell; c++) { cellStart[c] = acc; acc += cellCnt[c]; cellCnt[c] = 0; }
    cellStart[ncell] = acc;
    for (let k = 0; k < n; k++) { const c = cellOf[k]; order[cellStart[c] + cellCnt[c]++] = k; }
    // 群れの重心（前のステップの値を使う）
    let sw = sCx; sCx = tCx; tCx = sw; sw = sCy; sCy = tCy; tCy = sw; sw = sCz; sCz = tCz; tCz = sw; sw = sFx; sFx = tFx; tFx = sw; sw = sFz; sFz = tFz; tFz = sw; sw = sN; sN = tN; tN = sw;
    for (let i = 0; i < schoolN; i++) { tCx[i] = 0; tCy[i] = 0; tCz[i] = 0; tFx[i] = 0; tFz[i] = 0; tN[i] = 0; }
    const bxs = b.x, bys = b.y;
    // カメラから約6だけ手前。ほかのねこより必ず前に出して重ならないようにする
    const callFrontZ = camZ - 6.0;
    const packZ = callFrontZ - 2.25;
    const callLookT = (0 - camZ) !== 0 ? (callFrontZ - camZ) / (0 - camZ) : 1;
    const callY0 = camY + callLookT * (lookY - camY);
    let showN = 0;
    if (callN) {
      for (let k = 0; k < n; k++) {
        const ph = callPh[k];
        if (ph !== 1 && ph !== 2) continue;
        if (showN < SHOW_MAX) showIdx[showN++] = k;
      }
      for (let i = 1; i < showN; i++) {
        const v = showIdx[i]; let j = i;
        while (j > 0 && id[showIdx[j - 1]] > id[v]) { showIdx[j] = showIdx[j - 1]; j--; }
        showIdx[j] = v;
      }
      const span = Math.min(1.0, 2.0 / Math.max(1, showN - 1));
      for (let i = 0; i < showN; i++) {
        const k = showIdx[i], slot = i - (showN - 1) * 0.5;
        showTx[i] = slot * span;
        showTy[i] = callY0 + (showN > 1 ? ((i & 1) ? 0.28 : -0.18) : 0);
        showTz[i] = callFrontZ;
        showPx[i] = px[k]; showPy[i] = py[k]; showPz[i] = pz[k];
        showPh[i] = callPh[k];
      }
    }
    for (let k = 0; k < n; k++) {
      if (flashT[k] > 0) flashT[k] = Math.max(0, flashT[k] - dt);
      if (buffT[k] > 0) buffT[k] = Math.max(0, buffT[k] - dt);
      if (knockT[k] > 0) {
        knockT[k] -= dt;
        px[k] += kx[k] * dt; py[k] += ky[k] * dt; pz[k] += kz[k] * dt;
        kx[k] *= 0.86; ky[k] *= 0.86; kz[k] *= 0.86;
      }
      const ty = typ[k], T = SWIM_TYPES[ty];
      let x = px[k], y = py[k], z = pz[k], yw = yaw[k], pt = pit[k], sp = spd[k];
      // 空中を落下中（水面に入るまでは泳がない）
      if (air[k]) {
        age[k] += dt;
        const cpt = Math.cos(pt);
        x += Math.sin(yw) * cpt * sp * dt;
        y += Math.sin(pt) * sp * dt;
        z += Math.cos(yw) * cpt * sp * dt;
        wph[k] = (wph[k] + TAU * 1.15 * dt) % TAU;
        const o = k * 10; pose[o + 8] = 0.045; pose[o + 9] = 0;
        if (y <= S) {
          air[k] = 0;
          age[k] = 0.9;
          spd[k] = Math.min(2.4, Math.max(bsp[k], 1.15));
          pit[k] = Math.max(-0.7, pt * 0.35);
          s.splashes.push(x, z);
          if (!boss[k]) enlist(k);
        }
        px[k] = x; py[k] = y; pz[k] = z;
        continue;
      }
      // 倒れた体は消さない。水底の端の山へ沈めて積む（戦闘の真ん中からはどける）。
      if (ko[k]) {
        if (!pileSet[k]) assignPile(k);
        if (atkLeft[k] > 0) atkLeft[k] = Math.max(0, atkLeft[k] - dt);
        age[k] += dt;
        const tx = pileX[k], ty = pileY[k], tz = pileZ[k];
        const u = Math.min(1, dt * 2.8);
        x += (tx - x) * u; z += (tz - z) * u;
        y += (ty - y) * Math.min(1, dt * (y > ty + 0.5 ? 2.2 : 1.5));
        pit[k] = 1.2; rol[k] = ((h32(id[k] * 3) % 9) - 4) * 0.08; spd[k] = 0;
        yaw[k] = Math.atan2(0 - x, -2 - z);
        px[k] = x; py[k] = y; pz[k] = z;
        wph[k] = (wph[k] + dt * 0.25) % TAU;
        const ok = k * 10; pose[ok + 8] = 0.02; pose[ok + 9] = 0;
        continue;
      }
      if (atkLeft[k] > 0) atkLeft[k] = Math.max(0, atkLeft[k] - dt);
      if (freezeT[k] > 0) { freezeT[k] = Math.max(0, freezeT[k] - dt); spd[k] *= 0.25; sp = spd[k]; }
      if (skCd[k] > 0) skCd[k] = Math.max(0, skCd[k] - dt);
      if (vicT[k] > 0) vicT[k] = Math.max(0, vicT[k] - dt);
      if (windT[k] > 0) {
        windT[k] -= dt;
        if (windT[k] <= 0 && windJ[k] >= 0) {
          const wj = windJ[k]; windJ[k] = -1;
          if (boss[k]) execBoss(k, wj);
          else if (wj >= 0 && wj < n && !ko[wj] && !ko[k]) {
            const list = skillsFor(job[k]);
            const sk = list[(windSk[k] | 0) % SKILL_N];
            if (sk) castSkill(k, wj, sk, 1);
          }
        }
      }
      // 遠くの子は数ステップに1回だけ本計算（向き変え・仲間よけ）。間のステップは今の速さで進めるだけ。消さない。ボスは毎ステップ。
      if (!boss[k] && z < zNear - 14 && !callPh[k] && ((s.steps + k) % 3) !== 0) {
        const cpt = Math.cos(pt);
        x += Math.sin(yw) * cpt * sp * dt; y += Math.sin(pt) * sp * dt; z += Math.cos(yw) * cpt * sp * dt;
        wph[k] = (wph[k] + TAU * (0.7 + 1.55 * (sp > 2.6 ? 2.6 : sp)) * T.freq * dt) % TAU;
        const sl = 2.4;
        if (x > xMax + sl) x = xMax + sl; else if (x < -xMax - sl) x = -xMax - sl;
        if (y > yMax + sl) y = yMax + sl; else if (y < yMin - sl) y = yMin - sl;
        const zHi = callPh[k] ? (camZ - 4.0) : (showN ? Math.min(zNear + sl, packZ) : (zNear + sl));
      if (z > zHi) z = zHi; else if (z < zFar - sl) z = zFar - sl;
        px[k] = x; py[k] = y; pz[k] = z;
        const o = k * 10; pose[o + 8] = Math.min(0.3, (0.088 + 0.028 * Math.min(sp, 2.6)) * T.amp);
        continue;
      }
      const a = (age[k] += dt);
      const spawnW = smooth01(a / 1.3);
      const cp = Math.cos(pt), fx = Math.sin(yw) * cp, fy = Math.sin(pt), fz = Math.cos(yw) * cp;
      // --- タイプ別のねらい ---
      let sDes = bsp[k], bias = 0, depthT = dep[k], pitchT = null, kAcc = 2.0, turnMax = T.turn;
      const ph = sed[k] * TAU;
      switch (ty) {
        case 0: bias = Math.sin(t * 0.37 + ph) * 0.35; sDes *= 0.85 + 0.3 * Math.sin(t * 0.5 + ph); break;
        case 1: bias = Math.sin(t * 0.21 + ph) * 0.12; break;
        case 2: // 静かに待って、ぱっと突進
          if ((tmr[k] -= dt) <= 0) { if (stv[k] <= 0) { stv[k] = 0.45 + rr() * 0.4; tmr[k] = stv[k]; yaw[k] = yw += (rr() - 0.5) * 2.4; spd[k] = sp = Math.max(sp, 2.6 + rr() * 1.2); } else { stv[k] = 0; tmr[k] = 1.2 + rr() * 2.0; } }
          if (stv[k] > 0) { sDes = 3.2; kAcc = 5; } else { sDes = bsp[k] * 0.7; kAcc = 1.5; }
          break;
        case 3: break;
        case 4: bias = stv[k]; if ((tmr[k] -= dt) <= 0) { stv[k] = -stv[k]; tmr[k] = 4 + rr() * 5; } pitchT = 0.25 * Math.sin(t * 0.9 + ph); break;
        case 5: depthT = dep[k] + 0.2 * Math.sin(t * 0.95 + ph); break;
        case 6: break;
        case 7: break;
        case 8: // 急に向きを変えてジグザグ
          if ((tmr[k] -= dt) <= 0) { tmr[k] = 0.45 + rr() * 0.7; stv[k] = (stv[k] > 0 ? -1 : 1) * (1.2 + rr() * 1.6); }
          bias = stv[k]; break;
        case 9: // 動く・止まるを小刻みに
          if ((tmr[k] -= dt) <= 0) { if (stv[k] > 0) { stv[k] = 0; tmr[k] = 0.2 + rr() * 0.35; } else { stv[k] = 1; tmr[k] = 0.3 + rr() * 0.45; yaw[k] = yw += (rr() - 0.5) * 1.6; } }
          sDes = stv[k] > 0 ? bsp[k] : 0.06; kAcc = 6; break;
        case 10: bias = Math.sin(t * 0.33 + ph) * 0.62; break;
        case 11: // ひとかき → すいーっと滑る
          if ((tmr[k] -= dt) <= 0) { tmr[k] = 1.5 + rr() * 1.2; spd[k] = sp = Math.max(sp, bsp[k]); }
          sDes = 0.15; kAcc = 0.55; break;
        case 12: // ほとんど動かず、ときどき場所を変える
          if ((tmr[k] -= dt) <= 0) { if (stv[k] > 0) { stv[k] = 0; tmr[k] = 4 + rr() * 5; } else { stv[k] = 1; tmr[k] = 0.9 + rr() * 0.6; yaw[k] = yw += (rr() - 0.5) * 3; } }
          sDes = stv[k] > 0 ? 0.75 : bsp[k]; kAcc = 1.2; break;
        case 13: bias = stv[k] * 0.8; pitchT = 0.55 * Math.sin(t * 0.8 + ph); if ((tmr[k] -= dt) <= 0) { stv[k] = -stv[k]; tmr[k] = 5 + rr() * 5; } break;
        default: break;
      }
      // --- 行きたい向き（壁・水面・水底・仲間・岩・猫出しをよける） ---
      let dx = fx, dy = fy * 0.7, dz = fz;
      const mx = 2.2, my = 0.9, mzN = 2.2, mzF = 4.0;
      if (x > xMax - mx) dx -= (x - (xMax - mx)) / mx * 3.2; else if (x < -xMax + mx) dx += ((-xMax + mx) - x) / mx * 3.2;
      if (y > yMax - my) dy -= (y - (yMax - my)) / my * 3.2; else if (y < yMin + my) dy += ((yMin + my) - y) / my * 3.2;
      const approaching = (wand[k] && wgo[k]) || callPh[k] === 1 || callPh[k] === 2;
      if (z > zNear - mzN) {
        if (!approaching) dz -= (z - (zNear - mzN)) / mzN * 3.0;
      } else if (z < zFar + mzF) {
        if (!(wand[k] && !wgo[k])) dz += ((zFar + mzF) - z) / mzF * 3.0;
      }
      const zMid = (zNear + zFar) * 0.5;
      if (!wand[k] && !callPh[k]) dz += (zMid - z) * 0.06; // 奥へゆるく広がる（壁ではない）
      if (wand[k] && !callPh[k]) {
        // 奥行きを往復。2 はまっすぐカメラへ向かい、ガラス（zNear+1.15）の手前で引き返す。
        const backZ = sed[k] < 0.55 ? (zFar + 5.5 + sed[k] * 8.0) : (zMid - 2.0 - sed[k] * 10.0);
        let frontZ = wand[k] === 2 ? (zNear + 1.55 + sed[k] * 0.5) : (zNear - 1.2 - sed[k] * 3.0);
        if (showN && frontZ > packZ) frontZ = packZ;
        if (wgo[k]) { if (z >= frontZ - 0.8) wgo[k] = 0; }
        else if (z <= backZ + 1.6) wgo[k] = 1;
        const zT = wgo[k] ? frontZ : backZ;
        let zPull = (zT - z) * (wand[k] === 2 && wgo[k] ? 0.32 : 0.18);
        if (zPull > 3.6) zPull = 3.6; else if (zPull < -3.6) zPull = -3.6;
        dz += zPull;
        if (wand[k] === 2 && wgo[k]) {
          const xT = (sed[k] - 0.5) * 1.15;
          dx += (xT - x) * 0.22;
          sDes = Math.max(sDes, 2.15 + sed[k] * 0.35);
          if (z > frontZ - 3.2) turnMax = Math.max(turnMax, 3.4);
        } else sDes = Math.max(sDes, 1.65);
        const glass = showN ? Math.min(zNear + 1.15, packZ) : (zNear + 1.15); // 硬いクランプ（zNear+2.4）より手前
        if (z > glass) { dz -= (z - glass) * 6.0; wgo[k] = 0; turnMax = Math.max(turnMax, 3.6); }
      }
      if (callPh[k]) {
        // タップされたねこ: 正立のまま顔をカメラへ向け、近づいてかわいいポーズ、それから奥へ去る
        // 同時に呼ばれたねこは横にずらした位置へ（重ならない）
        let sI = -1;
        if (callPh[k] !== 3) {
          for (let i = 0; i < showN; i++) if (showIdx[i] === k) { sI = i; break; }
        }
        const frontZ = sI >= 0 ? showTz[sI] : callFrontZ;
        const yShow = sI >= 0 ? showTy[sI] : callY0;
        const xShow = sI >= 0 ? showTx[sI] : 0;
        const leaveZ = zNear - 10.0;
        const faceY = callPh[k] === 3
          ? Math.atan2(0 - x, leaveZ - z)
          : Math.atan2(0 - x, camZ - z);
        const yawErr = wrapPI(faceY - yw);
        const facing = Math.abs(yawErr) < 0.55;
        pitchT = 0;
        if (callPh[k] === 1) {
          // まずその場で向きを変え、顔が向いてから魚のように加速して近づく（後ろ向きのまま押さない）
          dz += (frontZ - z) * (facing ? 0.48 : 0.06);
          dx += (xShow - x) * 0.16;
          dy += (yShow - y) * 0.22;
          sDes = facing ? Math.max(sDes, 2.4 + Math.min(3.0, Math.max(0, frontZ - z) * 0.11)) : 0.42;
          turnMax = Math.max(turnMax, 4.6);
          if (!air[k] && z >= frontZ - 0.45 && Math.abs(x - xShow) < 1.15 && facing) { callPh[k] = 2; callT[k] = callHold > 0 ? callHold : (2.8 + sed[k] * 1.2); }
        } else if (callPh[k] === 2) {
          dz += (frontZ - z) * 0.85; dx += (xShow - x) * 0.22;
          dy += (yShow - y) * 0.18;
          sDes = 0.08; turnMax = Math.max(turnMax, 4.4);
          callT[k] -= dt;
          if (callT[k] <= 0) { callPh[k] = 3; callT[k] = 8.0; }
        } else {
          dz += (leaveZ - z) * (Math.abs(yawErr) < 0.85 ? 0.36 : 0.07);
          sDes = Math.abs(yawErr) < 0.85 ? Math.max(sDes, 2.2) : 0.55;
          turnMax = Math.max(turnMax, 4.2);
          callT[k] -= dt;
          if (z <= leaveZ + 1.4 || callT[k] <= 0) { callPh[k] = 0; callT[k] = 0; if (callN > 0) callN--; }
        }
      }
      const yT = yMin + depthT * (yMax - yMin);
      let ddy = (yT - y) * T.kd; dy += ddy > 1.6 ? 1.6 : ddy < -1.6 ? -1.6 : ddy;
      // 戦隊がいれば陣形と標的へ。いないときだけ敵の重心へ寄る。
      if (!callPh[k] && vicT[k] > 0) {
        sDes = 0.12; fmot[k] = 29;
      } else if (!callPh[k] && opp[k] >= 0 && opp[k] < n && !ko[opp[k]] && !boss[k]) {
      const o = opp[k];
      let slot = laneOf[k];
      if (slot < 0 || slot > 29) slot = h32(Math.min(id[k], id[o]) * 13 + 5) % 30;
      const col = slot % 5, row = (slot / 5) | 0;
      const cx = -3.1 + col * 1.55;
      const gz = -1.5 - row * 1.85;
      const ranged = !!(JOB_STYLE[job[k]] || JOB_STYLE[1]).ranged;
      const half = ranged ? 1.05 : 0.78;
      const gx = cx + (team[k] ? half : -half);
      dx += (gx - x) * 2.1;
      dz += (gz - z) * 2.1;
      sDes = Math.max(sDes, 1.9);
    } else if (!callPh[k] && sqOf[k] >= 0 && sqUsed[sqOf[k]]) {
        const sid = sqOf[k], slot = slotOf[k] < 5 ? slotOf[k] : 0;
        const own = team[k] ? 1 : -1;
        const fxO = [0.75, 0.4, 0.05, -0.95, -1.25][slot];
        const fzO = [0, 0.5, -0.75, 0.15, -0.4][slot];
        let gx = sqAx[sid] + fxO * (-own);
        let gz = sqAz[sid] + fzO;
        const stt = sqState[sid];
        const foc = focus[k];
        const ranged = !!(JOB_STYLE[job[k]] || JOB_STYLE[1]).ranged;
        if (stt === 2 && sqDet[sid] && foc >= 0 && foc < n && !ko[foc] && !air[foc]) {
          const dxe = px[foc] - x, dze = pz[foc] - z;
          const dist = Math.hypot(dxe, dze) || 1;
          const span = (rad[k] + rad[foc]) / Math.max(r * 2.05, 1e-4);
          const want = (ranged ? 2.6 : 1.15) * Math.max(0.7, Math.min(1.85, span));
          gx = px[foc] - (dxe / dist) * want;
          gz = pz[foc] - (dze / dist) * want;
          const strafe = Math.sin(t * 2.4 + id[k] * 0.2) * (ranged ? 0.35 : 0.55);
          gx += (-dze / dist) * strafe;
          gz += (dxe / dist) * strafe;
          if (ranged && dist < 1.45) gx += own * 1.4;
          sDes = Math.max(sDes, ranged ? 1.15 : 1.85);
        } else sDes = Math.max(sDes, stt === 3 ? 1.7 : 1.3);
        if (stt === 3) gx = own * 2.55;
        else if (stt !== 2) gx = own > 0 ? Math.max(gx, 0.2) : Math.min(gx, -0.2);
        else gx = own > 0 ? Math.max(gx, -0.85) : Math.min(gx, 0.85);
        dx += (gx - x) * (stt === 3 ? 1.7 : 1.25);
        dz += (gz - z) * 1.05;
      } else if (!callPh[k]) {
        const eTeam = team[k] ^ 1;
        const stl = JOB_STYLE[job[k]] || JOB_STYLE[1];
        const ranged = !boss[k] && stl.ranged;
        if (cenN[eTeam] > 0) {
          const ex = cenX[eTeam] - x, ey = cenY[eTeam] - y, ez = cenZ[eTeam] - z;
          const el = Math.hypot(ex, ez) || 1;
          const pull = boss[k] ? 1.7 : ranged ? 0.28 : (stl.role === 'heal' || stl.role === 'song') ? 0.5 : 1.35;
          dx += (ex / el) * pull;
          dz += (ez / el) * pull * (ranged ? 0.35 : 1);
          const eyC = ey * 0.12; dy += eyC > 0.5 ? 0.5 : eyC < -0.5 ? -0.5 : eyC;
          if (boss[k]) sDes = Math.max(sDes, 2.5);
          else if (!ranged) sDes = Math.max(sDes, 1.35);
        }
        if (ranged) {
          const home = team[k] ? 1.7 : -1.7;
          dx += (home - x) * 0.55;
        }
      }
      // 仲間とぶつからない（ゆるく広がる）。呼ばれて手前に来るねこは押されず、周りが道を空ける
      const showing = callPh[k] === 1 || callPh[k] === 2;
      if (!showing) {
        const cx = ((x + ox) * inv) | 0, cy = ((y + oy) * inv) | 0, cz = ((z + oz) * inv) | 0;
        let seen = 0;
        for (let gz = cz - 1; gz <= cz + 1 && seen < 40; gz++) {
          if (gz < 0 || gz >= nz) continue;
          for (let gy = cy - 1; gy <= cy + 1; gy++) {
            if (gy < 0 || gy >= ny) continue;
            const row = (gz * ny + gy) * nx;
            for (let gx = cx - 1; gx <= cx + 1; gx++) {
              if (gx < 0 || gx >= nx) continue;
              const c = row + gx;
              for (let q = cellStart[c], e = cellStart[c + 1]; q < e; q++) {
                const j = order[q]; if (j === k) continue;
                const ex = x - px[j], ey = y - py[j], ez = z - pz[j], d2 = ex * ex + ey * ey + ez * ez;
                const reach = Math.max(0.28, rad[k] + rad[j]);
                if (d2 >= reach * reach || d2 < 1e-8) continue;
                const d = Math.sqrt(d2);
                const boost = (callPh[j] === 1 || callPh[j] === 2) ? 4.2 : 2.4;
                const w = (1 - d / reach) * (1 - d / reach) * boost / d;
                dx += ex * w; dy += ey * w * 0.8; dz += ez * w * 0.6; seen++;
              }
            }
          }
        }
      }
      // 群れ
      const sc = sch[k];
      if (sc >= 0) {
        tCx[sc] += x; tCy[sc] += y; tCz[sc] += z; tFx[sc] += fx; tFz[sc] += fz; tN[sc]++;
        const m = sN[sc];
        if (m > 1.5) {
          const gx = sCx[sc] / m - x, gy = sCy[sc] / m - y, gz = sCz[sc] / m - z;
          const gl = Math.hypot(gx, gy, gz);
          if (gl > 0.9) { const wc = Math.min(1.2, (gl - 0.9) * 0.45) / gl; dx += gx * wc; dy += gy * wc; dz += gz * wc * 0.5; }
          const al = Math.hypot(sFx[sc], sFz[sc]) || 1;
          dx += sFx[sc] / al * 0.7; dz += sFz[sc] / al * 0.4;
        }
      }
      // 左右の注ぎ口（出たて・落下中の子は通れる）
      if (a > 1.0) {
        const avoid = (bx0, by0) => {
          const bx = x - bx0, by2 = y - by0;
          if (Math.abs(bx) < 1.9 && by2 > -1.1 && by2 < 1.6 && Math.abs(z) < 1.7) {
            const bl = Math.hypot(bx, by2 * 0.8, z * 0.8) || 0.1, w = 2.4 * (1 - Math.min(1, bl / 2.3));
            dx += bx / bl * w; dy += by2 / bl * w * 0.8; dz += z / bl * w * 0.5;
          }
        };
        avoid(s.catBucket.x, s.catBucket.y);
        avoid(s.dogBucket.x, s.dogBucket.y);
      }
      // 水底の岩・サンゴ
      if (y < FLOOR_Y + 2.2) {
        for (let i = 0; i < decor.length; i++) {
          const D = decor[i], ex = x - D.x, ey = y - D.y, ez = z - D.z, rr2 = D.r + 0.55, d2 = ex * ex + ey * ey + ez * ez;
          if (d2 < rr2 * rr2 && d2 > 1e-6) { const d = Math.sqrt(d2), w = 2.6 * (1 - d / rr2) / d; dx += ex * w; dy += ey * w; dz += ez * w * 0.6; }
        }
      }
      // 呼ばれたねことの間（カメラ〜そのねこ）と周囲をほかのねこが魚のように避ける
      if (showN && !showing && z > zNear - 18) {
        for (let i = 0; i < showN; i++) {
          const ax = showPx[i] * 0.4 + showTx[i] * 0.6;
          const ay = showPy[i] * 0.4 + showTy[i] * 0.6;
          const az = showPz[i] * 0.4 + showTz[i] * 0.6;
          const rad = showPh[i] === 2 ? 2.45 : 2.15;
          let ex = x - ax, ey = y - ay, ez = z - az, d2 = ex * ex + ey * ey + ez * ez;
          if (d2 < rad * rad && d2 > 1e-8) {
            const d = Math.sqrt(d2), w = (showPh[i] === 2 ? 7.8 : 5.4) * (1 - d / rad) / d;
            dx += ex * w; dy += ey * w * 0.65; dz += ez * w * 0.8;
          }
          // カメラから展示位置へ向かう通路
          const c0y = camY, c0z = camZ, bx = ax, by = ay, bz = az - 1.35;
          const abx = bx - 0, aby = by - c0y, abz = bz - c0z;
          const apx = x - 0, apy = y - c0y, apz = z - c0z;
          const ab2 = abx * abx + aby * aby + abz * abz || 1;
          let tt = (apx * abx + apy * aby + apz * abz) / ab2;
          if (tt < 0.02) tt = 0.02; else if (tt > 1) tt = 1;
          const qx = abx * tt, qy = c0y + aby * tt, qz = c0z + abz * tt;
          ex = x - qx; ey = y - qy; ez = z - qz; d2 = ex * ex + ey * ey + ez * ez;
          const crad = 2.15 + (1 - tt) * 0.35;
          if (d2 < crad * crad) {
            if (d2 < 1e-6) { ex = x >= ax ? 1 : -1; ey = 0; ez = 0; d2 = 1; }
            const d = Math.sqrt(d2), w = 8.5 * (1 - d / crad) / d;
            dx += ex * w; dy += ey * w * 0.4; dz += ez * w * 0.3;
            if (z > az - 0.8) dz -= 3.6 * (1 - d / crad);
          }
        }
      }
      // --- 向きをなめらかに変える ---
      const lenH = Math.hypot(dx, dz);
      const yawT = lenH > 1e-4 ? Math.atan2(dx, dz) : yw;
      let tYaw = wrapPI(yawT - yw) * 3.2;
      if (tYaw > turnMax) tYaw = turnMax; else if (tYaw < -turnMax) tYaw = -turnMax;
      tYaw += bias * (0.5 + 0.5 * spawnW);
      let om = omg[k] += (tYaw - omg[k]) * (1 - Math.exp(-dt * 7));
      yw += om * dt; yaw[k] = wrapPI(yw);
      let pT = Math.atan2(dy, lenH || 1e-3);
      if (pitchT !== null) pT = pT * 0.5 + pitchT;
      const pLim = a < 1.3 ? 1.35 : 0.55;
      if (pT > pLim) pT = pLim; else if (pT < -pLim) pT = -pLim;
      let dp = (pT - pt) * 2.6; if (dp > 1.6) dp = 1.6; else if (dp < -1.6) dp = -1.6;
      pt += dp * dt; if (pt > pLim) pt = pLim; else if (pt < -pLim) pt = -pLim; pit[k] = pt;
      // --- 速さ（入水直後は少し勢いを残して、すぐにその子の泳ぎへ） ---
      let target = sDes * (1 - 0.22 * Math.min(1, Math.abs(om) / (turnMax + 0.5)));
      if (spawnW < 1) target = spd[k] * (1 - spawnW) + target * spawnW;
      sp += (target - sp) * (1 - Math.exp(-dt * kAcc)); spd[k] = sp;
      if (callPh[k]) {
        // ヨーだけでカメラ（去るときは進行方向）へ滑らかに向く。ピッチは浅く、上下逆さまを通らない
        const leaveZ = zNear - 10.0;
        const faceY = callPh[k] === 3 ? Math.atan2(0 - x, leaveZ - z) : Math.atan2(0 - x, camZ - z);
        const lookDx = 0 - x, lookDy = camY - y, lookDz = camZ - z;
        let faceP = 0;
        if (callPh[k] !== 3) {
          faceP = Math.atan2(lookDy, Math.hypot(lookDx, lookDz) || 1e-3);
          if (faceP > 0.22) faceP = 0.22; else if (faceP < -0.22) faceP = -0.22;
        }
        yw = wrapPI(yw + wrapPI(faceY - yw) * Math.min(1, dt * (callPh[k] === 2 ? 7 : 6)));
        yaw[k] = yw;
        pt += (faceP - pt) * Math.min(1, dt * 5);
        if (pt > 0.22) pt = 0.22; else if (pt < -0.22) pt = -0.22;
        pit[k] = pt;
      }
      const cpt = Math.cos(pt);
      x += Math.sin(yaw[k]) * cpt * sp * dt; y += Math.sin(pt) * sp * dt; z += Math.cos(yaw[k]) * cpt * sp * dt;
      if (callPh[k] === 2) {
        y += Math.sin(t * 2.15 + sed[k] * 6.0) * 0.035;
        let xShow = 0, yShow = callY0, frontZ = callFrontZ;
        for (let i = 0; i < showN; i++) if (showIdx[i] === k) { xShow = showTx[i]; yShow = showTy[i]; frontZ = showTz[i]; break; }
        const a = Math.min(1, dt * 4.5);
        x += (xShow - x) * a;
        y += (yShow - y) * Math.min(1, dt * 3.2);
        z += (frontZ - z) * Math.min(1, dt * 4.0);
      }
      // 大きくはみ出したときだけの安全網。縁は上の向き変えでゆるく引き返す（硬い衝突はしない）。
      const sl = 2.4;
      if (x > xMax + sl) x = xMax + sl; else if (x < -xMax - sl) x = -xMax - sl;
      if (y > yMax + sl) y = yMax + sl; else if (y < yMin - sl) y = yMin - sl;
      const zHi = callPh[k] ? (camZ - 4.0) : (showN ? Math.min(zNear + sl, packZ) : (zNear + sl));
      if (z > zHi) z = zHi; else if (z < zFar - sl) z = zFar - sl;
      // ボスはカメラに寄ると画面いっぱいになるので、見える中ほどに留める
      if (boss[k]) {
        if (z > -6) z = -6; else if (z < -16) z = -16;
        if (y > yMax - 0.3) y = yMax - 0.3; else if (y < yMin + 1.2) y = yMin + 1.2;
      }
      px[k] = x; py[k] = y; pz[k] = z;
      // --- 尾ふり（速いほど速く・大きく） ---
      const sp1 = sp > 2.6 ? 2.6 : sp;
      let amp = (0.088 + 0.028 * sp1) * T.amp;
      if (ty === 11) amp *= 0.35 + 0.65 * Math.min(1, Math.max(0, (sp - 0.4) / 1.4));
      if (ty === 9 && stv[k] <= 0) amp *= 0.4;
      wph[k] = (wph[k] + TAU * (0.7 + 1.55 * sp1) * T.freq * (0.9 + 0.2 * sed[k]) * dt) % TAU;
      let bank = -om * 0.18;
      if (bank > 0.28) bank = 0.28; else if (bank < -0.28) bank = -0.28;
      if (callPh[k]) { bank *= callPh[k] === 2 ? 0.15 : 0.35; amp = callPh[k] === 2 ? Math.min(amp, 0.05) : Math.max(amp, 0.07); }
      rol[k] = bank;
      // 出力用に一時保存（amp, bend）
      const o = k * 10; pose[o + 8] = amp > 0.3 ? 0.3 : amp; pose[o + 9] = om * 0.1 > 0.26 ? 0.26 : (om * 0.1 < -0.26 ? -0.26 : om * 0.1);
    }
    fightPass();
    stepShots(dt);
    pairUp();
    squadThink();
    pickSpot();
    updateCentroids();
    s.swimN = n;
  };
  const FX_CAP = 40;
  function emitFx(type, x, y, z, x2, y2, z2, pack) {
    if (fx.length >= FX_CAP * 8) return;
    if (z < -22 && type !== 1 && type !== 9 && type !== 10 && type !== 16) return;
    fx.push(type, x, y, z, x2, y2, z2, pack);
  }
  const crown = (k) => (boss[k] ? 2.1 : (team[k] ? 1.55 : 0.72));
  function packFx(job, team, boss, dmg, elem, crit, shape) {
    return (job & 15) + ((team & 1) << 4) + (boss ? 32 : 0) + ((Math.max(0, Math.min(255, dmg | 0))) << 6) + ((elem & 15) << 14) + (crit ? (1 << 18) : 0) + (((shape | 0) & 63) << 19);
  }
  function jobForSlot(slot, num) {
    if (slot === 0) return num % 2 ? 4 : 1;
    if (slot === 1) return num % 2 ? 1 : 8;
    if (slot === 2) return num % 2 ? 7 : 3;
    if (slot === 3) return num % 2 ? 0 : 5;
    return num % 3 === 2 ? 6 : (num % 2 ? 2 : 9);
  }
  function enlist(k) {
    if (k < 0 || boss[k] || sqOf[k] >= 0) return;
    const tm = team[k] & 1;
    let sid = -1;
    for (let i = 0; i < SQ; i++) if (sqUsed[i] && sqTeam[i] === tm && sqState[i] === 0 && sqCount[i] < SLOTN) { sid = i; break; }
    if (sid < 0) {
      for (let i = 0; i < SQ; i++) if (!sqUsed[i]) { sid = i; break; }
      if (sid < 0) return;
      sqUsed[sid] = 1; sqTeam[sid] = tm; sqState[sid] = 0; sqCount[sid] = 0; sqAlive[sid] = 0;
      sqNum[sid] = ++sqSerial[tm];
      sqAx[sid] = tm ? 2.35 : -2.35;
      sqAz[sid] = -5.5 - (sqNum[sid] % 4) * 1.6;
      sqLeader[sid] = k; sqTgt[sid] = -1;
      for (let s0 = 0; s0 < SLOTN; s0++) sqMem[sid * SLOTN + s0] = -1;
    }
    const slot = sqCount[sid]++;
    if (slot >= SLOTN) { sqCount[sid] = SLOTN; return; }
    sqMem[sid * SLOTN + slot] = k;
    sqOf[k] = sid; slotOf[k] = slot; focus[k] = -1;
    const jid = jobForSlot(slot, sqNum[sid]);
    job[k] = jid;
    hpMax[k] = JOBS[jid].hp; hp[k] = hpMax[k];
    fmot[k] = jid === 0 ? 6 : jid === 5 ? 15 : jid === 2 ? 13 : jid === 9 ? 19 : jid === 6 ? 16 : 5;
    if (slot === 0) sqLeader[sid] = k;
    sqAlive[sid]++;
    if (slot === 0) emitFx(16, sqAx[sid], 1.4, sqAz[sid], 0, 0, 0, tm * 100 + (sqNum[sid] % 50));
  }
  function squadThink() {
    if ((s.steps % 8) !== 0) return;
    const phase = (s.steps / 400) | 0;
    for (let tm = 0; tm < 2; tm++) {
      const ns = phase % 3;
      if (stratAnn[tm] !== ns) {
        strat[tm] = ns; stratAnn[tm] = ns;
        emitFx(16, tm ? 2.2 : -2.2, 2.4, -7, 0, 0, 0, 200 + tm * 10 + ns);
      }
    }
    for (let i = 0; i < SQ; i++) {
      if (!sqUsed[i]) continue;
      let alive = 0, hpS = 0, hpM = 0, leader = -1;
      for (let s0 = 0; s0 < SLOTN; s0++) {
        const m = sqMem[i * SLOTN + s0];
        if (m < 0 || m >= n || ko[m] || air[m]) { if (m >= 0 && m < n && ko[m]) sqMem[i * SLOTN + s0] = -1; continue; }
        alive++; hpS += hp[m]; hpM += hpMax[m];
        if (leader < 0 || s0 === 0) leader = m;
      }
      sqAlive[i] = alive; sqLeader[i] = leader;
      if (!alive) { sqUsed[i] = 0; continue; }
      const own = sqTeam[i] ? 1 : -1;
      const ratio = hpM > 0 ? hpS / hpM : 1;
      let near = 1e9, weak = 99, weakI = -1, nearI = -1;
      for (let j = 0; j < SQ; j++) {
        if (!sqUsed[j] || sqTeam[j] === sqTeam[i] || sqAlive[j] <= 0) continue;
        const d = Math.hypot(sqAx[i] - sqAx[j], sqAz[i] - sqAz[j]);
        if (d < near) { near = d; nearI = j; }
        if (sqAlive[j] < weak) { weak = sqAlive[j]; weakI = j; }
      }
      sqTgt[i] = (weakI >= 0 && near < 7) ? weakI : nearI;
      if (ratio < 0.36 || alive === 1) sqState[i] = 3;
      else if (near < 2.6) sqState[i] = 2;
      else sqState[i] = 1;
      const stg = strat[sqTeam[i]];
      let goal = sqState[i] === 3 ? own * 2.6 : stg === 1 ? own * 1.65 : own * 0.28;
      let gz = -6.2 + ((sqNum[i] % 4) - 1.5) * 1.7;
      if (stg === 2 && sqState[i] !== 3) gz += (sqNum[i] % 2 ? 2.4 : -2.4);
      if (sqState[i] === 2 && sqTgt[i] >= 0) {
        goal = sqAx[i] * 0.4 + sqAx[sqTgt[i]] * 0.6;
        goal = own > 0 ? Math.max(goal, -0.75) : Math.min(goal, 0.75);
        gz = sqAz[i] * 0.45 + sqAz[sqTgt[i]] * 0.55;
      }
      sqAx[i] += (goal - sqAx[i]) * 0.22;
      sqAz[i] += (gz - sqAz[i]) * 0.12;
      if (alive === 1 && leader >= 0) {
        for (let j = 0; j < SQ; j++) {
          if (j === i || !sqUsed[j] || sqTeam[j] !== sqTeam[i] || sqAlive[j] < 2 || sqAlive[j] >= SLOTN) continue;
          if (Math.hypot(sqAx[i] - sqAx[j], sqAz[i] - sqAz[j]) > 2.4) continue;
          let slot = -1;
          for (let s0 = 0; s0 < SLOTN; s0++) if (sqMem[j * SLOTN + s0] < 0) { slot = s0; break; }
          if (slot < 0) continue;
          if (slotOf[leader] < SLOTN) sqMem[i * SLOTN + slotOf[leader]] = -1;
          sqMem[j * SLOTN + slot] = leader;
          sqOf[leader] = j; slotOf[leader] = slot;
          sqAlive[j]++; sqAlive[i] = 0; sqUsed[i] = 0;
          break;
        }
      }
    }
    for (let tm = 0; tm < 2; tm++) {
      const ids = [];
      for (let i = 0; i < SQ; i++) if (sqUsed[i] && sqTeam[i] === tm && sqAlive[i] > 0) ids.push(i);
      ids.sort((a, b) => Math.abs(sqAx[a]) - Math.abs(sqAx[b]));
      for (let i = 0; i < SQ; i++) if (sqTeam[i] === tm) sqDet[i] = 0;
      for (let i = 0; i < ids.length && i < 8; i++) sqDet[ids[i]] = 1;
    }
  }
  function assignPile(k) {
    const tm = team[k] & 1;
    const slot = pileN[tm]++;
    const per = 5;
    const layer = Math.min(8, (slot / per) | 0);
    const ang = (slot % per) * (Math.PI * 2 / per) + layer * 0.55;
    const rad = 0.26 + (slot % per) * 0.07 + (slot > 40 ? ((slot / 5) % 6) * 0.1 : layer * 0.04);
    const baseX = tm ? 3.4 : -3.4, baseZ = -3.6;
    pileX[k] = baseX + Math.cos(ang) * rad;
    pileZ[k] = baseZ + Math.sin(ang) * rad * 0.72;
    pileY[k] = yMin + 0.05 + layer * 0.2;
    if (boss[k]) { pileX[k] = baseX + (tm ? -0.15 : 0.15); pileZ[k] = baseZ - 1.05; pileY[k] = yMin + 0.08; }
    pileSet[k] = 1;
  }
  function hurt(j, dmg, attacker, quiet) {
    if (j < 0 || ko[j] || air[j] || dmg <= 0) return 0;
    const dj = job[j] < JOBS.length ? job[j] : 0;
    const dodge = JOBS[dj].dodge + (FIGHT_MOTIONS[fmot[j]] ? FIGHT_MOTIONS[fmot[j]].dodge : 0);
    if (!quiet && attacker >= 0 && !boss[j] && rr() < dodge) {
      fmot[j] = dj === 4 ? 14 : 3;
      atkLeft[j] = 0.3;
      if (pz[j] > -8) emitFx(22, px[j], py[j] + crown(j), pz[j], 1, 0, 0, 0);
      return 0;
    }
    let parry = false;
    if (!quiet && attacker >= 0 && !boss[j] && (dj === 1 || dj === 4) && rr() < 0.16) {
      parry = true;
      dmg *= 0.28;
      fmot[j] = 14;
      atkLeft[j] = 0.28;
      const mx = (px[j] + px[attacker]) * 0.5, my = (py[j] + py[attacker]) * 0.5 + 0.15, mz = (pz[j] + pz[attacker]) * 0.5;
      emitFx(11, mx, my, mz, mx, my + 0.2, mz, packFx(dj, team[j], 0, 0, 0));
      if (pz[j] > -8) emitFx(22, px[j], py[j] + crown(j), pz[j], 2, 0, 0, 0);
    }
    const dealt = boss[j] ? dmg : Math.min(dmg, Math.max(1, hpMax[j] * 0.26));
    hp[j] -= dealt;
    flashT[j] = boss[attacker] ? 0.28 : 0.16;
    if (attacker >= 0) {
      const dx = px[j] - px[attacker], dy = py[j] - py[attacker], dz = pz[j] - pz[attacker];
      const L = Math.hypot(dx, dy, dz) || 1;
      const pow = boss[attacker] ? 5.2 : (job[attacker] === 7 ? 2.6 : job[attacker] === 4 ? 1.5 : 2.0);
      kx[j] += dx / L * pow; ky[j] += 0.7 + dy / L * 0.4; kz[j] += dz / L * pow;
      knockT[j] = boss[attacker] ? 0.42 : 0.26;
      const lx = px[attacker] - px[j], lz = pz[attacker] - pz[j];
      const Ll = Math.hypot(lx, lz) || 1;
      kx[attacker] += lx / Ll * (boss[attacker] ? 1.4 : 0.9);
      kz[attacker] += lz / Ll * (boss[attacker] ? 1.4 : 0.9);
      knockT[attacker] = 0.14;
    }
    if (hp[j] <= 0) {
      hp[j] = 0;
      if (!ko[j]) {
        ko[j] = 1;
        if (team[j] === 0) s.koCat++; else s.koDog++;
        const sid = sqOf[j];
        if (sid >= 0 && slotOf[j] < SLOTN && sqMem[sid * SLOTN + slotOf[j]] === j) {
          sqMem[sid * SLOTN + slotOf[j]] = -1;
          if (sqAlive[sid] > 0) sqAlive[sid]--;
          if (sqLeader[sid] === j) sqLeader[sid] = -1;
        }
        emitFx(9, px[j], py[j], pz[j], px[j], py[j] + 0.9, pz[j], packFx(job[j], team[j], boss[j], dealt, 0));
        assignPile(j);
        if (pz[j] > -9) { hitStop = Math.max(hitStop, boss[j] ? 6 : 4); slowLeft = Math.max(slowLeft, 0.28); }
        const rival = opp[j];
        if (rival >= 0 && rival < n && opp[rival] === j) {
          opp[rival] = -1;
          if (!ko[rival] && !boss[rival]) {
            emitFx(20, px[rival], py[rival] + crown(rival) + 0.22, pz[rival], 0, 1, 0, 0);
            fmot[rival] = 29; vicT[rival] = 1.05; atkLeft[rival] = 0.7;
          }
        }
        opp[j] = -1;
        releasePair(j);
      }
    } else if (!quiet && hpMax[j] > 0 && hp[j] / hpMax[j] < 0.22 && pz[j] > -8 && slowCd <= 0) {
      slowLeft = Math.max(slowLeft, 0.42); slowCd = 2.6;
    }
    if (parry && attacker >= 0 && attacker < n && !ko[attacker]) {
      if (pz[j] > -8) emitFx(22, px[attacker], py[attacker] + crown(attacker), pz[attacker], 3, 0, 0, 0);
      hurt(attacker, Math.max(1, dealt * 0.35), j, true);
    }
    return dealt | 0;
  }
  function pickSkill(list, k, dist, clustered, hpRatio, allyHurt) {
    const salt = (s.steps + (id[k] | 0)) % SKILL_N;
    let best = list[salt], score = -1e9;
    for (let t = 0; t < 8; t++) {
      const sk = list[(salt + t * 4) % SKILL_N];
      let s = rr() * 0.6;
      if (sk.i !== lastSk[k]) s += 1.6;
      if (sk.ult) s += 1.5;
      if (dist <= sk.range) s += 3; else s -= (dist - sk.range) * 2;
      if (sk.aoe > 0.5 && clustered >= 3) s += 3.5;
      if (hpRatio < 0.4 && sk.dmg >= 1.3) s += 2;
      if (allyHurt && sk.heal) s += 6;
      if (!allyHurt && sk.heal && dist < 99) s -= 2;
      if (sk.big && clustered >= 2) s += 1.2;
      if (s > score) { score = s; best = sk; }
      }
    return best;
  }
  function presentSkill(k, sk, big) {
    const featured = k === spotA || k === spotB;
    if (!big && !boss[k] && !featured && pz[k] < -7.2) return;
    const mate = opp[k];
    const key = mate >= 0 && mate < n ? Math.min(id[k] | 0, id[mate] | 0) : (id[k] | 0);
    if (!big && !boss[k]) {
      for (let i = 0; i < 16; i++) if (labKey[i] === key && s.steps - labAt[i] < 48) return;
    }
    labKey[labI] = key; labAt[labI] = s.steps; labI = (labI + 1) & 15;
    const banner = sk.ult ? 2 : (big || boss[k] || featured ? 1 : 0);
    emitFx(18, px[k], py[k] + crown(k), pz[k], sk.id, banner, sk.elem || 0, 0);
  }
  function campHurt(atk, dmg) {
    const foe = team[atk] ? 0 : 1;
    const bx = foe ? s.bossDogI : s.bossCatI;
    if (bx >= 0 && bx < n && bx !== atk && !ko[bx] && !air[bx]) hurt(bx, dmg * 0.8, atk, true);
    const stride = n > 4000 ? 8 : n > 1200 ? 4 : n > 400 ? 2 : 1;
    let hits = 0;
    for (let i = s.steps % stride; i < n && hits < 14; i += stride) {
      if (i === atk || i === bx || ko[i] || air[i] || team[i] !== foe) continue;
      if (foe === 1 && px[i] < 0.05) continue;
      if (foe === 0 && px[i] > -0.05) continue;
      hurt(i, dmg * 0.4, atk, true);
      hits++;
    }
  }
  function castSkill(k, j, sk, clustered) {
    fmot[k] = sk.motion;
    atkLeft[k] = 0.26 + sk.hits * 0.1;
    skCd[k] = sk.cd;
    lastSk[k] = sk.i;
    const big = sk.big || boss[k];
    const dmg = (JOBS[job[k]] || JOBS[1]).atk * sk.dmg * (boss[k] ? 2.4 : 1) * (buffT[k] > 0 ? 1.25 : 1);
    const shape = spellShape(sk);
    const magic = isMagicSkill(sk);
    presentSkill(k, sk, big);
    if (sk.ult) {
      const foeX = team[k] ? -2.3 : 2.3;
      hitStop = Math.max(hitStop, 5);
      emitFx(29, px[k], py[k], pz[k], sk.ult, foeX, -4.2, packFx(job[k], team[k], 1, 0, sk.elem, 0, shape));
      campHurt(k, dmg);
      if (j >= 0 && j < n && !ko[j] && team[j] !== team[k]) resolveHit(k, j, dmg, sk.aoe, sk.elem);
      return;
    }
    if (magic) emitFx(25, px[k], py[k] + 0.08, pz[k], sk.elem || 0, boss[k] ? 1.65 : 1.05, shape, packFx(job[k], team[k], boss[k], 0, sk.elem, 0, shape));
    if (sk.heal) {
      const target = j >= 0 && team[j] === team[k] ? j : k;
      const before = hp[target];
      hp[target] = Math.min(hpMax[target], hp[target] + dmg * 0.45);
      const got = Math.max(1, Math.round(hp[target] - before));
      buffT[target] = Math.max(buffT[target], sk.fx === 13 ? 2.4 : 1);
      emitFx(sk.fx === 13 ? 5 : 4, px[k], py[k], pz[k], px[target], py[target] + 0.4, pz[target], packFx(job[k], team[k], boss[k], got, sk.elem));
      return;
    }
    if (sk.fx === 5 || sk.fx === 7 || sk.fx === 14 || sk.fx === 15 || sk.fx === 6) {
      if (!magic) emitFx(8, px[k], py[k] - 0.3, pz[k], px[k], py[k] - 0.3, pz[k], packFx(job[k], team[k], big, 0, sk.elem, 0, shape));
      const kind = sk.fx === 6 ? 5 : sk.elem;
      launch(k, j, kind, dmg, sk.aoe, sk.elem, shape);
      if (sk.fx === 7 && shape !== 13) launch(k, j, kind, dmg * 0.6, sk.aoe * 0.5, sk.elem, shape);
      if (sk.fx === 15) emitFx(6, px[j], py[j], pz[j], px[j], py[j], pz[j], packFx(job[k], team[k], 1, 0, sk.elem));
      return;
    }
    emitFx(sk.fx === 2 || sk.fx === 4 || sk.fx === 9 ? 6 : 1, px[k], py[k] + 0.2, pz[k], px[j], py[j], pz[j], packFx(job[k], team[k], big, dmg, sk.elem, 0, shape));
    if (sk.fx <= 3 || sk.fx === 10 || sk.fx === 11) {
      const mx = (px[k] + px[j]) * 0.5, my = (py[k] + py[j]) * 0.5 + 0.2, mz = (pz[k] + pz[j]) * 0.5;
      emitFx(11, mx, my, mz, mx + 0.1, my + 0.15, mz, packFx(job[k], team[k], big, 0, sk.elem));
    }
    if (sk.fx === 8) emitFx(7, px[k], py[k], pz[k], px[j], py[j], pz[j], packFx(job[k], team[k], big, dmg, 5));
    resolveHit(k, j, dmg, sk.aoe, sk.freeze ? 4 : sk.elem);
    if (sk.hits > 1) resolveHit(k, j, dmg * 0.45, 0, sk.elem);
    if (sk.knock) { kx[j] += (px[j] - px[k]) * 0.8; ky[j] += sk.fx === 11 ? 2.2 : 0.4; knockT[j] = Math.max(knockT[j], 0.3); }
    if (sk.pull) { kx[j] -= (px[j] - px[k]) * 0.5; knockT[j] = Math.max(knockT[j], 0.25); }
    if (sk.stun) freezeT[j] = Math.max(freezeT[j], 0.35);
    if (sk.burn) flashT[j] = Math.max(flashT[j], 0.25);
  }
  function execBoss(k, j) {
    if (j < 0 || j >= n || ko[j]) return;
    const list = skillsFor(0, team[k] & 1);
    const sk = list[windSk[k] % SKILL_N];
    castSkill(k, j, sk, 4);
    for (let i = 0; i < n; i += n > 400 ? 3 : 1) {
      if (ko[i] || air[i] || team[i] !== team[k]) continue;
      if ((px[i] - px[k]) ** 2 + (pz[i] - pz[k]) ** 2 < 16) buffT[i] = Math.max(buffT[i], 2.5);
    }
  }
  function launch(k, j, kind, dmg, aoe, elem, shape) {
    let slot = -1;
    for (let i = 0; i < PMAX; i++) if (!palive[i]) { slot = i; break; }
    const x = px[k], y = py[k] + (boss[k] ? 0.55 : 0.2), z = pz[k];
    const tx = px[j], ty = py[j] + 0.12, tz = pz[j];
    const sh = shape | 0;
    const pack = packFx(job[k], team[k], boss[k], dmg, elem, 0, sh);
    if (sh === 13) emitFx(27, x, y, z, tx, ty, tz, pack);
    else emitFx(2, x, y, z, tx, ty, tz, pack);
    if (slot < 0) { resolveHit(k, j, dmg, aoe, elem); return; }
    palive[slot] = 1;
    ppx[slot] = x; ppy[slot] = y; ppz[slot] = z;
    ptx[slot] = tx; pty[slot] = ty; ptz[slot] = tz;
    pjob[slot] = job[k]; pteam[slot] = team[k]; pboss[slot] = boss[k] ? 1 : 0;
    pkind[slot] = kind; pdmg[slot] = dmg; paoe[slot] = aoe; pelem[slot] = elem; pshape[slot] = sh; ptgt[slot] = j; patk[slot] = k;
    const base = kind === 5 ? 11 : kind === 6 ? 8.6 : kind === 7 ? 5.1 : 6.3;
    pspd[slot] = boss[k] ? base * 1.25 : base;
    atkLeft[k] = boss[k] ? 0.5 : 0.32;
  }
  function resolveHit(atk, j, dmg, aoe, elem) {
    if (j < 0 || atk < 0) return;
    let crit = 0;
    let hit = dmg * (buffT[atk] > 0 ? 1.35 : 1);
    if (rr() < (boss[atk] ? 0.22 : 0.12)) { hit *= 1.8; crit = 1; }
    const dealt = hurt(j, hit, atk);
    if (elem === 4 && !ko[j]) freezeT[j] = Math.max(freezeT[j], boss[atk] ? 1.1 : 0.65);
    if (dealt > 0 && (pz[j] > -18 || boss[atk] || boss[j])) {
      emitFx(3, px[atk], py[atk], pz[atk], px[j], py[j], pz[j], packFx(job[atk], team[j], boss[atk] || boss[j], dealt, elem, crit));
      if (boss[atk] || crit) emitFx(6, px[j], py[j], pz[j], px[j], py[j], pz[j], packFx(job[atk], team[j], boss[atk], dealt, elem, crit));
    }
    if (elem === 5 && dealt > 0) {
      let hops = 0;
      const c0 = cellOf[j];
      for (let c = Math.max(0, c0 - 1); c <= Math.min(ncell - 1, c0 + 1) && hops < 2; c++) {
        for (let q = cellStart[c], e = cellStart[c + 1]; q < e && hops < 2; q++) {
          const u = order[q];
          if (u === j || u === atk || ko[u] || air[u] || team[u] === team[atk]) continue;
          const dx = px[u] - px[j], dz = pz[u] - pz[j];
          if (dx * dx + dz * dz > 2.8) continue;
          const d2 = hurt(u, hit * 0.45, atk);
          if (d2 > 0) { hops++; emitFx(7, px[j], py[j], pz[j], px[u], py[u], pz[u], packFx(job[atk], team[u], boss[atk], d2, 5)); }
        }
      }
    }
    if (aoe > 0.2 && boss[atk]) {
      let extra = 0;
      const rad = boss[atk] ? aoe * 1.8 : aoe;
      const r2 = rad * rad;
      const c0 = cellOf[j];
      const start = Math.max(0, c0 - 1), end = Math.min(ncell - 1, c0 + 1);
      for (let c = start; c <= end && extra < (boss[atk] ? 6 : 3); c++) {
        for (let q = cellStart[c], e = cellStart[c + 1]; q < e && extra < 6; q++) {
          const u = order[q];
          if (u === j || u === atk || ko[u] || air[u] || team[u] === team[atk]) continue;
          const dx = px[u] - px[j], dy = py[u] - py[j], dz = pz[u] - pz[j];
          if (dx * dx + dy * dy + dz * dz > r2) continue;
          const d2 = hurt(u, dmg * 0.55, atk);
          if (d2 > 0) { extra++; emitFx(3, px[j], py[j], pz[j], px[u], py[u], pz[u], packFx(job[atk], team[u], boss[atk], d2, elem)); }
        }
      }
    }
  }
  function stepShots(dt) {
    for (let i = 0; i < PMAX; i++) {
      if (!palive[i]) continue;
      const dx = ptx[i] - ppx[i], dy = pty[i] - ppy[i], dz = ptz[i] - ppz[i];
      const dist = Math.hypot(dx, dy, dz);
      const step = pspd[i] * dt;
      if (dist <= step + 0.28) {
        palive[i] = 0;
        if (pshape[i] === 13) hitStop = Math.max(hitStop, 4);
        const j = ptgt[i];
        if (j >= 0 && j < n && !ko[j] && !air[j]) resolveHit(patk[i], j, pdmg[i], paoe[i], pelem[i]);
        else emitFx(3, ppx[i], ppy[i], ppz[i], ptx[i], pty[i], ptz[i], packFx(pjob[i], pteam[i], pboss[i], 0, pelem[i]));
      } else {
        const invd = 1 / (dist || 1);
        ppx[i] += dx * invd * step; ppy[i] += dy * invd * step; ppz[i] += dz * invd * step;
      }
    }
  }
  function claimSlot(a, b) {
    let best = 0, bestS = 1e9;
    const mx = (px[a] + px[b]) * 0.5, mz = (pz[a] + pz[b]) * 0.5;
    for (let i = 0; i < 30; i++) {
      const col = i % 5, row = (i / 5) | 0;
      const cap = row < 3 ? 1 : 2;
      if (slotOcc[i] >= cap) continue;
      const cx = -2.8 + col * 1.4, cz = -1.5 - row * 1.65;
      const score = slotOcc[i] * 80 + (cx - mx) ** 2 + (cz - mz) ** 2;
      if (score < bestS) { bestS = score; best = i; }
    }
    if (slotOcc[best] >= (best < 15 ? 1 : 2)) {
      let low = 0;
      for (let i = 1; i < 30; i++) if (slotOcc[i] < slotOcc[low]) low = i;
      best = low;
    }
    slotOcc[best]++;
    laneOf[a] = laneOf[b] = best;
  }
  function releasePair(k) {
    const s = laneOf[k];
    if (s < 0 || s > 29) return;
    const o = opp[k];
    slotOcc[s] = Math.max(0, slotOcc[s] - 1);
    laneOf[k] = -1;
    if (o >= 0 && o < n && laneOf[o] === s) laneOf[o] = -1;
  }
  function beginDuel(a, b) {
    opp[a] = b; opp[b] = a;
    claimSlot(a, b);
  }
  function pairUp() {
    if (n < 2 || (s.steps % 6) !== 3) return;
    if ((s.steps % 12) === 3) {
      for (let k = 0; k < n; k++) {
        const o = opp[k];
        if (o < 0) continue;
        if (o >= n || ko[k] || ko[o] || air[o] || boss[k] || boss[o] || team[o] === team[k]) {
          releasePair(k);
          if (o < n && opp[o] === k) opp[o] = -1;
          opp[k] = -1;
        }
      }
    }
    let made = 0;
    const start = n ? (s.steps * 5) % n : 0;
    for (let t = 0; t < n && made < 8; t++) {
      const k = (start + t) % n;
      if (team[k] !== 0 || ko[k] || air[k] || boss[k] || opp[k] >= 0 || vicT[k] > 0) continue;
      if (job[k] === 2 || job[k] === 9) continue;
      let cx = ((px[k] + ox) * inv) | 0, cy = ((py[k] + oy) * inv) | 0, cz = ((pz[k] + oz) * inv) | 0;
      if (cx < 0) cx = 0; else if (cx >= nx) cx = nx - 1;
      if (cy < 0) cy = 0; else if (cy >= ny) cy = ny - 1;
      if (cz < 0) cz = 0; else if (cz >= nz) cz = nz - 1;
      let best = -1, bestD = 10;
      let seen = 0;
      scan: for (let gz = cz - 2; gz <= cz + 2; gz++) {
        if (gz < 0 || gz >= nz) continue;
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          if (gy < 0 || gy >= ny) continue;
          const row = (gz * ny + gy) * nx;
          for (let gx = cx - 2; gx <= cx + 2; gx++) {
            if (gx < 0 || gx >= nx) continue;
            const c = row + gx;
            for (let q = cellStart[c], e = cellStart[c + 1]; q < e; q++) {
              const j = order[q];
              if (j === k || team[j] !== 1 || ko[j] || air[j] || boss[j] || opp[j] >= 0) continue;
              if (job[j] === 2 || job[j] === 9) continue;
              if (++seen > 12) break scan;
              const dx = px[k] - px[j], dz = pz[k] - pz[j], d2 = dx * dx + dz * dz;
              if (d2 < bestD) { bestD = d2; best = j; }
            }
          }
        }
      }
      if (best >= 0 && bestD < 16) { beginDuel(k, best); made++; }
    }
  }
  /** 空間ハッシュの自分のセルと隣だけ。数が多いときは攻撃間隔を広げる。倒れた体は消さない。 */
  function fightPass() {
    if (n < 2) return;
    const strideN = n > 8000 ? 24 : n > 2000 ? 16 : 0;
    for (let k = 0; k < n; k++) {
      if (ko[k] || air[k] || age[k] < 0.45) continue;
      const jid = job[k] < JOBS.length ? job[k] : 0;
      const J = JOBS[jid];
      const style = JOB_STYLE[jid] || JOB_STYLE[1];
      const every = boss[k] ? 12 : (strideN || J.every);
      if (((s.steps + k) % every) !== 0) continue;
      if (!boss[k] && (jid === 2 || jid === 9)) {
        const sid = sqOf[k];
        let target = k;
        if (sid >= 0 && sqLeader[sid] >= 0 && sqLeader[sid] < n && !ko[sqLeader[sid]]) target = sqLeader[sid];
        const gain = J.heal || 4;
        const before = hp[target];
        hp[target] = Math.min(hpMax[target], hp[target] + gain);
        buffT[target] = Math.max(buffT[target], jid === 9 ? 2.2 : 1.1);
        if (pz[k] > -14) {
          const got = Math.max(0, Math.round(hp[target] - before));
          emitFx(jid === 9 ? 5 : 4, px[k], py[k], pz[k], px[target], py[target] + 0.4, pz[target], packFx(jid, team[k], 0, got, jid === 9 ? 9 : 8));
          const list = skillsFor(jid);
          presentSkill(k, list[(s.steps + id[k]) % SKILL_N], 0);
        }
        continue;
      }
      if (!boss[k]) {
        const j = opp[k];
        if (j < 0 || j >= n || ko[j] || air[j]) continue;
        const first = id[k] < id[j];
        const phase = ((s.steps / 18) | 0) & 1;
        if (first !== (phase === 0)) continue;
        if (skCd[k] > 0) continue;
        const dist = Math.hypot(px[k] - px[j], pz[k] - pz[j]);
        const list = skillsFor(jid);
        const sk = pickSkill(list, k, dist, 1, hpMax[j] > 0 ? hp[j] / hpMax[j] : 1, false);
        if (sk && (sk.heal || dist <= sk.range + 0.9)) {
          if (sk.big && !sk.heal && windT[k] <= 0) {
            windT[k] = 0.34; windJ[k] = j; windSk[k] = sk.i;
            fmot[k] = 6; atkLeft[k] = 0.34;
            if (isMagicSkill(sk)) emitFx(25, px[k], py[k] + 0.08, pz[k], sk.elem || 0, sk.hell ? 1.35 : 1.15, spellShape(sk), packFx(jid, team[k], 0, 0, sk.elem, 0, spellShape(sk)));
            else emitFx(8, px[k], py[k] + 0.05, pz[k], px[k], py[k] + 0.05, pz[k], packFx(jid, team[k], 0, 0, sk.elem));
          } else castSkill(k, j, sk, 1);
        }
        continue;
      }
      const mot = FIGHT_MOTIONS[fmot[k] < FIGHT_MOTIONS.length ? fmot[k] : 0];
      const range = boss[k] ? 3.6 : Math.max(style.ranged ? style.speed * 0.28 + 1.5 : (J.range * mot.range), style.ranged ? 2.05 : sepR * 1.15);
      const r2 = range * range;
      const x = px[k], y = py[k], z = pz[k], tm = team[k];
      let cx = ((x + ox) * inv) | 0, cy = ((y + oy) * inv) | 0, cz = ((z + oz) * inv) | 0;
      if (cx < 0) cx = 0; else if (cx >= nx) cx = nx - 1;
      if (cy < 0) cy = 0; else if (cy >= ny) cy = ny - 1;
      if (cz < 0) cz = 0; else if (cz >= nz) cz = nz - 1;
      const rad = boss[k] ? 2 : (style.ranged ? 1 : 1);
      let seen = 0, best = -1, bestD = r2, ally = -1, allyMiss = 1e9;
      const capSeen = boss[k] ? 24 : 8;
      scan: for (let gz = cz - rad; gz <= cz + rad; gz++) {
        if (gz < 0 || gz >= nz) continue;
        for (let gy = cy - rad; gy <= cy + rad; gy++) {
          if (gy < 0 || gy >= ny) continue;
          const row = (gz * ny + gy) * nx;
          for (let gx = cx - rad; gx <= cx + rad; gx++) {
            if (gx < 0 || gx >= nx) continue;
            const c = row + gx;
            for (let q = cellStart[c], e = cellStart[c + 1]; q < e; q++) {
              const j = order[q];
              if (j === k || air[j] || ko[j]) continue;
              if (++seen > capSeen) break scan;
              const ex = x - px[j], ey = y - py[j], ez = z - pz[j], d2 = ex * ex + ey * ey + ez * ez;
              if (team[j] === tm) {
                if (hp[j] < hpMax[j] * 0.995 && d2 < allyMiss) { allyMiss = d2; ally = j; }
                continue;
              }
              if (job[k] === 5) { if (d2 < r2 && (best < 0 || hp[j] < hp[best])) { best = j; bestD = d2; } }
              else if (d2 < bestD) { bestD = d2; best = j; }
            }
          }
        }
      }
      const show = boss[k] || z > -18;
      if (style.role === 'heal' || J.heal > 0) {
        const target = ally >= 0 && allyMiss < r2 * 1.4 ? ally : k;
        const gain = J.heal || 4;
        const before = hp[target];
        hp[target] = Math.min(hpMax[target], hp[target] + gain);
        const got = Math.round(hp[target] - before);
        buffT[target] = Math.max(buffT[target], 0.8);
        if (show) {
          emitFx(4, px[target], py[target] + 0.2, pz[target], px[target], py[target] + 0.55, pz[target], packFx(jid, team[target], 0, got, 8));
          if (got > 0) emitFx(3, px[k], py[k], pz[k], px[target], py[target], pz[target], packFx(jid, team[target], 0, got, 8));
        }
        if (style.role === 'heal' && best < 0) { atkLeft[k] = 0.35; continue; }
      }
      if (style.role === 'song') {
        const target = ally >= 0 ? ally : k;
        buffT[target] = 2.2;
        buffT[k] = Math.max(buffT[k], 1.2);
        if (show) emitFx(5, px[k], py[k] + 0.15, pz[k], px[target], py[target] + 0.4, pz[target], packFx(jid, tm, boss[k], 0, 9));
      }
      if (best < 0) continue;
      if (skCd[k] > 0) continue;
      if (sqOf[k] >= 0 && sqDet[sqOf[k]]) focus[k] = best;
      const dist = Math.sqrt(bestD);
      const hpRatio = hpMax[best] > 0 ? hp[best] / hpMax[best] : 1;
      const allyHurt = ally >= 0 && hpMax[ally] > 0 && hp[ally] < hpMax[ally] * 0.85;
      const list = boss[k] ? skillsFor(0, tm) : skillsFor(jid);
      const sk = pickSkill(list, k, boss[k] ? 1 : dist, seen, hpRatio, allyHurt);
      if (!sk) continue;
      if (!boss[k] && dist > sk.range + 0.35 && !sk.heal) continue;
      if (boss[k] && windT[k] <= 0) {
        windT[k] = sk.ult ? 0.9 : (sk.big ? 0.7 : 0.45); windJ[k] = best; windSk[k] = sk.i;
        if (sk.ult) emitFx(28, px[k], py[k], pz[k], sk.ult, tm, 3.4, packFx(jid, tm, 1, 0, sk.elem, 0, spellShape(sk)));
        else emitFx(10, px[best], py[best], pz[best], px[best], py[best], pz[best], packFx(jid, tm, 1, 0, sk.elem));
        if (!sk.ult) emitFx(16, px[k], py[k] + 1, pz[k], 0, 0, 0, 400 + tm);
        presentSkill(k, sk, 1);
        continue;
      }
      castSkill(k, best, sk, seen);
    }
  }
  function updateCentroids() {
    let sx0 = 0, sy0 = 0, sz0 = 0, c0 = 0, sx1 = 0, sy1 = 0, sz1 = 0, c1 = 0;
    const st = n > 5000 ? 8 : 2;
    for (let k = s.steps & (st - 1); k < n; k += st) {
      if (ko[k] || air[k]) continue;
      if (team[k]) { sx1 += px[k]; sy1 += py[k]; sz1 += pz[k]; c1++; }
      else { sx0 += px[k]; sy0 += py[k]; sz0 += pz[k]; c0++; }
    }
    if (c0) { cenX[0] = sx0 / c0; cenY[0] = sy0 / c0; cenZ[0] = sz0 / c0; cenN[0] = c0; }
    if (c1) { cenX[1] = sx1 / c1; cenY[1] = sy1 / c1; cenZ[1] = sz1 / c1; cenN[1] = c1; }
  }
  /** 残り20秒を切ったときに1回だけ。猫ボスと犬ボス。注いだ数には入れない。倒しても配列からは消さない。 */
  s.spawnBosses = () => {
    if (s.bossOn) return false;
    s.bossOn = 1;
    for (let t = 0; t < 2; t++) {
      s.pourOne(() => 0.5, null, 0);
      const k = n - 1;
      if (team[k]) s.dogs--; else s.cats--;
      team[k] = t;
      boss[k] = 1;
      rad[k] = r * (t === 1 ? dogScale(id[k]) : 1) * BOSS_SCALE;
      job[k] = t === 0 ? 4 : 8; // 猫王は騎士、犬王は竜騎士
      hp[k] = BOSS_HP; hpMax[k] = BOSS_HP;
      ko[k] = 0;
      fmot[k] = t === 0 ? 5 : 18;
      atkLeft[k] = 0.8;
      px[k] = t === 0 ? -2.2 : 2.2;
      py[k] = S + 4.2;
      pz[k] = -9;
      air[k] = 1;
      yaw[k] = t === 0 ? 0.55 : -0.55;
      pit[k] = -1.15;
      spd[k] = FALL_SPEED;
      bsp[k] = 2.5;
      age[k] = 0;
      wand[k] = 0;
      wgo[k] = 0;
      if (t === 0) s.bossCatI = k; else s.bossDogI = k;
    }
    return true;
  };
  /** 確認用。ボスを画面の中央、水面の下に置く。 */
  s.placeBosses = () => {
    const pair = [[0, s.bossCatI], [1, s.bossDogI]];
    for (let i = 0; i < pair.length; i++) {
      const t = pair[i][0], k = pair[i][1];
      if (k < 0 || k >= n) continue;
      px[k] = t ? 2.4 : -2.4;
      py[k] = 5.2;
      pz[k] = -5.6;
      air[k] = 0;
      yaw[k] = t ? -0.8 : 0.8;
      pit[k] = 0;
      spd[k] = 0.4;
    }
  };
  s.fillMeta = (dst) => {
    for (let k = 0; k < n; k++) {
      const o = k * 4;
      let f = team[k] & 1;
      if (ko[k]) f |= 2;
      if (boss[k]) f |= 4;
      if (atkLeft[k] > 0) f |= 8;
      if (flashT[k] > 0.02) f |= 16;
      if (buffT[k] > 0.02) f |= 32;
      if (freezeT[k] > 0.02) f |= 64;
      dst[o] = f;
      dst[o + 1] = job[k];
      dst[o + 2] = fmot[k];
      const h = hpMax[k] > 0 ? Math.round((hp[k] / hpMax[k]) * 255) : 0;
      dst[o + 3] = h < 0 ? 0 : h > 255 ? 255 : h;
    }
  };
  s.fightStats = () => {
    let ch = 0, cm = 0, dh = 0, dm = 0;
    if (s.bossCatI >= 0 && s.bossCatI < n) { ch = hp[s.bossCatI]; cm = hpMax[s.bossCatI]; }
    if (s.bossDogI >= 0 && s.bossDogI < n) { dh = hp[s.bossDogI]; dm = hpMax[s.bossDogI]; }
    let hc = 0, hcm = 0, hd = 0, hdm = 0;
    const st = n > 5000 ? 4 : 1;
    for (let k = 0; k < n; k += st) {
      if (team[k]) { hd += hp[k]; hdm += hpMax[k]; }
      else { hc += hp[k]; hcm += hpMax[k]; }
    }
    if (st > 1) { hc *= st; hcm *= st; hd *= st; hdm *= st; }
    s.hpCat = hc; s.hpCatMax = hcm; s.hpDog = hd; s.hpDogMax = hdm;
    return {
      cats: s.cats, dogs: s.dogs, koCat: s.koCat, koDog: s.koDog, bossOn: s.bossOn,
      bossCatHp: ch, bossCatMax: cm, bossDogHp: dh, bossDogMax: dm, n,
      hpCat: hc, hpCatMax: hcm, hpDog: hd, hpDogMax: hdm,
    };
  };
  s.takeFx = () => { const o = fx; fx = []; return o.length ? o : null; };
  function pickSpot() {
    if (s.steps < spotUntil && spotA >= 0 && spotA < n && spotB >= 0 && spotB < n && !ko[spotA] && !ko[spotB] && opp[spotA] === spotB) return;
    let best = -1, bestZ = -1e9;
    for (let k = 0; k < n; k++) {
      const o = opp[k];
      if (o <= k || o >= n || ko[k] || ko[o] || boss[k] || boss[o]) continue;
      const z = (pz[k] + pz[o]) * 0.5;
      if (z < -11) continue;
      if (z > bestZ) { bestZ = z; best = k; }
    }
    if (best >= 0) { spotA = best; spotB = opp[best]; spotUntil = s.steps + 220; }
  }
  s.spot = () => {
    if (spotA < 0 || spotB < 0 || spotA >= n || spotB >= n || ko[spotA] || ko[spotB]) return null;
    const a = spotA, b = spotB;
    const fin = (hpMax[a] > 0 && hp[a] / hpMax[a] < 0.28) || (hpMax[b] > 0 && hp[b] / hpMax[b] < 0.28) ? 1 : 0;
    return [id[a], id[b], job[a], job[b], team[a], hp[a], hpMax[a], hp[b], hpMax[b], px[a], py[a], pz[a], px[b], py[b], pz[b], fin];
  };
  s.duels = () => {
    const out = [];
    for (let k = 0; k < n && out.length < 72; k++) {
      const o = opp[k];
      if (o <= k || o >= n || ko[k] || ko[o]) continue;
      if (pz[k] < -15 && pz[o] < -15) continue;
      out.push(px[k], py[k], pz[k], px[o], py[o], pz[o]);
    }
    return out.length ? out : null;
  };
  s.marks = () => {
    const out = [];
    for (let i = 0; i < SQ; i++) {
      if (!sqUsed[i] || sqAlive[i] <= 0) continue;
      const L = sqLeader[i];
      const x = L >= 0 && L < n ? px[L] : sqAx[i];
      const y = L >= 0 && L < n ? py[L] + 0.85 : 1.2;
      const z = L >= 0 && L < n ? pz[L] : sqAz[i];
      out.push(x, y, z, sqTeam[i], sqNum[i] % 50, sqState[i], sqDet[i]);
      if (out.length >= 16 * 7) break;
    }
    return out.length ? out : null;
  };
  /** 描画用に姿勢を詰める（1匹10個）。毎ステップではなく、送るときだけ呼ぶ。 */
  s.sync = () => {
    for (let k = 0; k < n; k++) {
      const o = k * 10;
      // 呼ばれている間はバイアスなしで、鼻が進行／カメラ方向を向く（モデルの前方は +Z）
      let yw = callPh[k] ? yaw[k] : (yaw[k] - 0.5 * Math.sin(yaw[k]));
      if (!ko[k] && team[k] && opp[k] >= 0) yw = -1.02;
      let pv = pit[k], rv = rol[k];
      if (callPh[k]) {
        if (pv > 0.22) pv = 0.22; else if (pv < -0.22) pv = -0.22;
        if (rv > 0.16) rv = 0.16; else if (rv < -0.16) rv = -0.16;
      }
      const hy = yw * 0.5, hp = -pv * 0.5, hr = rv * 0.5;
      const sy = Math.sin(hy), cy = Math.cos(hy), sx = Math.sin(hp), cx = Math.cos(hp), sz = Math.sin(hr), cz = Math.cos(hr);
      // q = qy * qx * qz
      const ax = cy * sx, ay = sy * cx, az = -sy * sx, aw = cy * cx;
      pose[o] = px[k]; pose[o + 1] = py[k]; pose[o + 2] = pz[k];
      pose[o + 3] = ax * cz + ay * sz; pose[o + 4] = ay * cz - ax * sz; pose[o + 5] = az * cz + aw * sz; pose[o + 6] = aw * cz - az * sz;
      pose[o + 7] = wph[k];
    }
  };
  s.free = () => {};
  return s;
}
