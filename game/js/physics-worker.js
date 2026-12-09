// 猫ベンチ — 泳ぎ専用 Web Worker。描画とは別スレッドで、ねこの泳ぎを固定 1/60 秒ステップで計算する。
// ねこは猫出しの出口から空中に出て水面まで落ちる。出す間隔はメインスレッドが測った描画FPSに合わせて送ってくる。
// 計算が実時間に遅れそうなときはこちらでも間隔を広げる（動きがスローモーションにならないように）。
import { createSim, catKind, DT } from './physics-core.js?v=20261209153624';
import { dogKind } from './dogs.js?v=20261209153624';

const RUN_MS = 60000, SNAP_MS = 16;
let sim = null, mode = 'idle', frozen = false; // idle | demo | run | settle
let runEnd = 0, autoPour = true, runKinds = new Uint8Array(3000), newKinds = [];
let dogKinds = new Uint8Array(3000), newDogs = [];
let bufPose = null, bufMeta = null, haveBuf = true, lastSnap = 0, paceT = 0, demoT = 0, pendingView = null;
let spsWin = 0, spsT = 0, sps = 0, poured = 0;
let pourInterval = 150, pourNext = 0, stepMsEma = 1, epoch = 0;
let seed = (Math.random() * 2 ** 32) >>> 0;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const onRunCat = (id, team) => {
  poured++;
  if (team) { const k = dogKind(id); if (!dogKinds[k]) { dogKinds[k] = 1; newDogs.push(k); } }
  else { const k = catKind(id); if (!runKinds[k]) { runKinds[k] = 1; newKinds.push(k); } }
};

const mc = new MessageChannel();
mc.port1.onmessage = tick;
let ticking = false;
function kick() { if (!ticking) { ticking = true; mc.port2.postMessage(0); } }

function tick() {
  ticking = false;
  if (!sim) return;
  const t0 = performance.now();
  if (mode === 'run' || mode === 'demo' || mode === 'settle') {
    // 実時間ペースでステップする。遅れが大きいときはまとめすぎない（注ぎ側がゆるめる）。
    let n = Math.floor((t0 - paceT) / (DT * 1000));
    if (n > 5) { n = 5; paceT = t0; } else if (n > 0) paceT += n * DT * 1000;
    if (frozen) n = 0;
    for (let i = 0; i < n; i++) {
      const nowS = performance.now();
      if (mode === 'run' && autoPour) {
        let spawned = 0;
        // 1ステップで追いつける匹数。9匹/秒（間隔約111ms）でも足りるよう、約8ステップ分＋余裕。
        // ブースト×64（PC 約576匹/秒 ＝ 1ステップ約10匹）でも足りる数。1ステップの暴走だけ防ぐ上限 180（いまの3割）。
        const spawnMax = Math.min(180, Math.max(6, Math.ceil((DT * 1000 * 8) / Math.max(0.2, pourInterval)) + 2));
        while (pourNext <= nowS && spawned < spawnMax) { const late = Math.max(0, (nowS - pourNext) / 1000); sim.pourOne(rnd, onRunCat, late); pourNext += pourInterval; spawned++; }
        // 大きく遅れた分だけ捨てる（時間窓は速さに依らず約8ステップ＝約133ms）
        if (pourNext < nowS - DT * 1000 * 8) pourNext = nowS;
      } else if (mode === 'demo' && sim.count < 40 && t0 - demoT > 450) { demoT = t0; sim.pourOne(rnd, null); }
      const s0 = performance.now();
      sim.step(); spsWin++;
      stepMsEma += (performance.now() - s0 - stepMsEma) * 0.15;
    }
    if (mode === 'run' && t0 >= runEnd) {
      mode = 'settle'; paceT = performance.now();
      sim.sync(); snapshot(performance.now(), true);
      postMessage({ t: 'done', poured, kinds: runKinds.reduce((a, b) => a + b, 0), dogKinds: dogKinds.reduce((a, b) => a + b, 0), steps: sim.steps, sps, fight: sim.fightStats() });
    }
  }
  const now = performance.now();
  if (now - spsT >= 1000) { sps = spsWin * 1000 / (now - spsT); spsWin = 0; spsT = now; }
  if (!haveBuf && now - lastSnap > 400) { bufPose = null; haveBuf = true; } // 返ってこなかったときの保険
  if (haveBuf && now - lastSnap >= SNAP_MS) { sim.sync(); snapshot(now, false); }
  if (mode === 'run') setTimeout(kick, 4); else if (mode !== 'idle') setTimeout(kick, 8);
}

function snapshot(now, force) {
  if (!haveBuf && !force) return;
  const total = sim.count;
  if (!bufPose || bufPose.length < total * 10) { let c = 1024; while (c < Math.max(total, 1)) c *= 2; bufPose = new Float32Array(c * 10); }
  if (!bufMeta || bufMeta.length < total * 4) { let c = 1024; while (c < Math.max(total, 1)) c *= 2; bufMeta = new Uint8Array(c * 4); }
  bufPose.set(sim.pose().subarray(0, total * 10));
  if (total) sim.fillMeta(bufMeta);
  const ids = new Int32Array(total);
  if (total) ids.set(sim.ids().subarray(0, total));
  const splashes = sim.splashes.length ? sim.splashes.splice(0, sim.splashes.length) : null;
  const msg = {
    t: 'snap', ep: epoch, n: total, pose: bufPose, meta: bufMeta, ids, poured, steps: sim.steps, sps, mode,
    waterY: sim.waterY, stepMs: stepMsEma, interval: pourInterval, liveCap: sim.liveCap,
    newKinds: newKinds.length ? newKinds : null,
    newDogs: newDogs.length ? newDogs : null,
    splashes,
    shows: sim.collectShows(),
    fight: sim.fightStats(),
    fx: sim.takeFx(),
    marks: sim.marks ? sim.marks() : null,
    duels: sim.duels ? sim.duels() : null,
    spot: sim.spot ? sim.spot() : null,
  };
  if (newKinds.length) newKinds = [];
  if (newDogs.length) newDogs = [];
  postMessage(msg, [bufPose.buffer, bufMeta.buffer]);
  bufPose = null; bufMeta = null; haveBuf = false; lastSnap = now;
}

function reset(opt) {
  sim = createSim(opt);
  if (pendingView && sim.setView) sim.setView(pendingView);
  poured = 0; runKinds = new Uint8Array(3000); newKinds = []; dogKinds = new Uint8Array(3000); newDogs = []; spsWin = 0; spsT = performance.now();
  pourInterval = 150; pourNext = 0; stepMsEma = 1;
}

onmessage = (e) => {
  const m = e.data;
  if (m.t === 'buf') { bufPose = m.pose; if (m.meta) bufMeta = m.meta; haveBuf = true; return; }
  if (m.t === 'bucket') {
    if (sim) {
      const y = m.y, catX = Number.isFinite(m.catX) ? m.catX : m.x, dogX = Number.isFinite(m.dogX) ? m.dogX : (Number.isFinite(catX) ? -catX : sim.dogBucket.x);
      if (sim.catBucket) { sim.catBucket.x = catX; sim.catBucket.y = y; sim.catBucket.rot = m.rot || 0; }
      if (sim.dogBucket) { sim.dogBucket.x = dogX; sim.dogBucket.y = y; sim.dogBucket.rot = m.dogRot || 0; }
      if (sim.bucket) { sim.bucket.x = catX; sim.bucket.y = y; sim.bucket.rot = m.rot || 0; sim.bucket.vel = m.vel || 0; }
    }
    return;
  }
  if (m.t === 'auto') { autoPour = !!m.on; return; }
  if (m.t === 'pace') { if (Number.isFinite(m.interval) && m.interval > 0) pourInterval = m.interval; if (Number.isFinite(m.liveCap) && m.liveCap > 0) sim && sim.setLiveCap(m.liveCap); return; }
  if (m.t === 'init') { epoch = m.ep | 0; reset(m.opt); mode = m.demo ? 'demo' : 'idle'; paceT = performance.now(); demoT = 0; kick(); postMessage({ t: 'loaded', version: 'swim-1' }); postMessage({ t: 'ready' }); return; }
  if (m.t === 'start') { // 計測開始（60秒は Worker 自身の時計で測る）
    if (!sim) return;
    sim.clear(); poured = 0; runKinds = new Uint8Array(3000); newKinds = []; dogKinds = new Uint8Array(3000); newDogs = []; autoPour = m.auto !== false;
    if (Number.isFinite(m.interval) && m.interval > 0) pourInterval = m.interval;
    if (Number.isFinite(m.liveCap) && m.liveCap > 0) sim.setLiveCap(m.liveCap);
    mode = 'run'; runEnd = performance.now() + RUN_MS; spsWin = 0; spsT = performance.now();
    paceT = performance.now(); pourNext = paceT; stepMsEma = 1; kick();
    return;
  }
  if (m.t === 'boss') {
    try { if (sim && sim.spawnBosses) sim.spawnBosses(); }
    catch (err) { postMessage({ t: 'bossErr', message: String(err && err.stack || err) }); }
    return;
  }
  if (m.t === 'freeze') { frozen = !!m.on; return; }
  if (m.t === 'placeBoss') { try { if (sim && sim.placeBosses) sim.placeBosses(); } catch (_) {} return; }
  if (m.t === 'call') { if (sim) sim.call(m.id | 0); return; }
  if (m.t === 'holdCall') { if (sim && sim.holdCalls) sim.holdCalls(m.sec); return; }
  if (m.t === 'view') { pendingView = m; if (sim && sim.setView) sim.setView(m); return; }
  if (m.t === 'stop') { mode = m.demo ? 'demo' : 'settle'; paceT = performance.now(); kick(); return; }
};
postMessage({ t: 'loaded', version: 'swim-1' });
