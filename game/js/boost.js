// 猫ベンチ — ブースト（残り30秒から、30fps以上なら5秒ごとに注ぐ猫の数が倍に）。
// ・チェック時刻：残り30 / 25 / 20 / 15 / 10 / 5 秒。各時刻で「ならしたFPS」が30以上なら倍にする（×2 → ×4 → ×8 → ×16 → ×32 → ×64）。上限なし。
// ・チェック時にFPSが30未満なら、その時点で倍増はストップ（倍率はそのまま・猫は注ぎ続ける）。以降は二度と増えない。
// ・残り30秒でFPSが30未満なら、ブーストは始まらない。
// ・倍率は「注ぐ速さ（匹/秒）」にかけるだけ。20fpsを守る既存の調整（pace.js）はそのまま効く。猫は消さない。
export const BOOST_CHECKS = [30, 25, 20, 15, 10, 5];
export const BOOST_FPS = 30;

export function createBoost() {
  const b = { mult: 1, level: 0, stopped: false, idx: 0, maxMult: 1, startedAt: -1 };
  b.reset = () => { b.mult = 1; b.level = 0; b.stopped = false; b.idx = 0; b.maxMult = 1; b.startedAt = -1; };
  /** 毎フレーム呼ぶ。イベント（start / double / stop / none）か null を返す。 */
  b.update = (left, fps) => {
    if (b.stopped || b.idx >= BOOST_CHECKS.length) return null;
    if (left > BOOST_CHECKS[b.idx]) return null;
    b.idx++;
    if (fps >= BOOST_FPS) {
      b.mult *= 2; b.level++; b.maxMult = b.mult;
      return { type: b.level === 1 ? 'start' : 'double', mult: b.mult, level: b.level };
    }
    b.stopped = true;
    return { type: b.level === 0 ? 'none' : 'stop', mult: b.mult, level: b.level };
  };
  return b;
}
