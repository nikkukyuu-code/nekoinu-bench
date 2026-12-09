// 猫ベンチ — 注ぐ速さのコントローラ。描画FPS（約0.5秒でならした値）で、出す速さ（匹/秒）だけを決める。
// 最速はモードによる。出る量はいまのさらに3割（元の3%）。PC版 約9匹/秒（約111ミリ秒に1匹）、モバイル版 約2.25匹/秒（約444ミリ秒に1匹）。
// 20fpsを切る直前（目安 24〜26fps）までは最速のまま。切らないよう先にゆるめる。
// 一度出たねこは計測が終わるまで消さない（画面上の上限や再利用はしない）。
// 描画ループ自体は制限しない。長いフレームは測らない。
export const PACE_TARGET = 26, PACE_HEADROOM = 24, PACE_FLOOR = 20;
export const RATE_MIN = 0.25;
export const RATE_MAX_MOBILE = 2.25, RATE_MAX_PC = 9;
export const rateMaxOf = (mode) => (mode === 'pc' ? RATE_MAX_PC : RATE_MAX_MOBILE);
export const GRACE_SEC = 0.25;
export const FRAME_IGNORE = 0.2;
export const LIVE_MIN = 1e9, LIVE_MAX = 1e9, LIVE_START = 1e9; // 使わない（ねこは消さない）

export function createPace() {
  let rateMax = RATE_MAX_MOBILE;
  const c = {
    fpsSmooth: 60, fpsInst: 60, fpsLow: 60, fpsEma: 60, fpsMin: 99,
    rate: rateMax, interval: 1000 / rateMax, protect: false, validN: 0,
    liveCap: LIVE_START,
    refresh: 60, target: PACE_TARGET, headroom: PACE_HEADROOM, floor: PACE_FLOOR,
    get rateMax() { return rateMax; },
  };
  c.setMode = (mode) => {
    rateMax = rateMaxOf(mode);
    c.rate = rateMax;
    c.interval = 1000 / rateMax;
  };
  c.setRefresh = (hz) => {
    // 注ぎのしきい値は常に 26/24/20。リフレッシュは診断表示用に覚えるだけ。
    c.refresh = Math.max(30, Math.min(240, Number(hz) || 60));
  };
  c.reset = () => {
    c.fpsSmooth = 60; c.fpsInst = 60; c.fpsLow = 60; c.fpsEma = 60; c.fpsMin = 99;
    c.rate = rateMax; c.interval = 1000 / rateMax; c.protect = false; c.validN = 0;
    c.liveCap = LIVE_START;
  };
  c.update = (dt, rawDt, run, sinceStart) => {
    const meas = rawDt > 0 ? rawDt : dt;
    const valid = meas >= 0.002 && meas < FRAME_IGNORE;
    if (valid) {
      c.fpsInst = 1 / meas;
      const a = 1 - Math.exp(-Math.max(dt, 1e-3) / 0.5);
      c.fpsSmooth += (c.fpsInst - c.fpsSmooth) * a;
      c.fpsEma += (c.fpsInst - c.fpsEma) * 0.05;
      c.validN++;
    }
    if (!run) return c;
    if (valid) {
      c.fpsLow = Math.min(c.fpsInst, c.fpsLow + 25 * dt);
      if (sinceStart > 0.5) c.fpsMin = Math.min(c.fpsMin, c.fpsInst, c.fpsSmooth);
    }
    // 開始直後は測りが安定するまで最速。ただし極端に遅いときだけはすぐ守る
    if ((sinceStart < GRACE_SEC || c.validN < 6) && !(valid && c.fpsInst < 18 && sinceStart > 0.12)) {
      c.rate = rateMax; c.interval = 1000 / rateMax; c.protect = false;
      return c;
    }
    let r = c.rate;
    const fps = c.fpsSmooth, low = c.fpsLow;
    if (fps >= PACE_TARGET && low >= PACE_TARGET) {
      // 26fps以上: 最速を維持（または戻す）。描画を30〜45に落とすための調整はしない。
      if (r < rateMax) r += dt * 10.0;
      c.protect = r < rateMax * 0.95;
    } else if (fps >= PACE_HEADROOM) {
      // 24〜26: 20fpsを切る手前の予測。少しだけゆるめる
      if (r > rateMax * 0.6) r -= dt * 4.0;
      c.protect = true;
    } else if (fps >= PACE_FLOOR) {
      // 20〜24: さらにゆるめ
      r *= Math.exp(-dt * 2.8);
      c.protect = true;
    } else if (fps >= 16) {
      r *= Math.exp(-dt * 3.6);
      c.protect = true;
    } else {
      r *= Math.exp(-dt * 5.0);
      c.protect = true;
    }
    c.rate = Math.min(rateMax, Math.max(RATE_MIN, r));
    c.interval = 1000 / c.rate;
    c.liveCap = LIVE_START;
    return c;
  };
  return c;
}
