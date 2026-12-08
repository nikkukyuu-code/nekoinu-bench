// 猫ベンチ — 画質ティア（低・中・高・最高）と、フレーム時間の余裕から自動で切りかえる制御。
// 見るのは「描画にかかった時間（GPU ms）」と画面の更新間隔。30Hz の画面でも fps だけで決めない。
export const TIER_LABEL = ['低', '中', '高', '最高'];
// post: 1 = いったん MSAA のオフスクリーンに描いてから合成（ACES・ブルーム）。0 = 直接描く。
export const TIERS = [
  { id: 0, label: '低', post: 0, samples: 0, bloom: 0, shadow: 0, dprCap: { pc: 1, mobile: 2 }, budget: { pc: 1.4e6, mobile: 2.2e6 }, hi: { pc: 80, mobile: 120 }, q: 0, rays: 3, plank: 40, bubbles: 24, weed: 36, reef: 1, sparks: 8, hiRes: 0, detail: 0, tex: 256 },
  { id: 1, label: '中', post: 1, samples: 2, bloom: 0, shadow: 0, dprCap: { pc: 1.25, mobile: 2 }, budget: { pc: 2.4e6, mobile: 2.4e6 }, hi: { pc: 110, mobile: 150 }, q: 1, rays: 6, plank: 120, bubbles: 60, weed: 64, reef: 2, sparks: 26, hiRes: 1, detail: 1, tex: 256 },
  { id: 2, label: '高', post: 1, samples: 4, bloom: 1, shadow: 1, dprCap: { pc: 1.75, mobile: 2.5 }, budget: { pc: 3.2e6, mobile: 3.2e6 }, hi: { pc: 160, mobile: 190 }, q: 2, rays: 9, plank: 260, bubbles: 100, weed: 96, reef: 3, sparks: 50, hiRes: 1, detail: 2, tex: 512 },
  { id: 3, label: '最高', post: 1, samples: 4, bloom: 2, shadow: 2, dprCap: { pc: 3, mobile: 3 }, budget: { pc: 4.4e6, mobile: 4.4e6 }, hi: { pc: 220, mobile: 220 }, q: 3, rays: 12, plank: 420, bubbles: 140, weed: 128, reef: 4, sparks: 80, hiRes: 2, detail: 3, tex: 512 },
];
const K_Q = 'nekoinu-quality-v1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** ?q=0..3 / low,mid,high,ultra で固定（確認用）。なければ自動。 */
export function parseForcedTier() {
  try {
    const v = new URLSearchParams(location.search).get('q');
    if (v == null || v === '') return null;
    const names = { low: 0, mid: 1, medium: 1, high: 2, ultra: 3, '低': 0, '中': 1, '高': 2, '最高': 3 };
    if (v in names) return names[v];
    const n = parseInt(v, 10); return Number.isFinite(n) ? clamp(n, 0, 3) : null;
  } catch (_) { return null; }
}

export function createQuality({ mobile, forced }) {
  let stored = null; try { const s = localStorage.getItem(K_Q); if (s != null) stored = clamp(parseInt(s, 10) | 0, 0, 3); } catch (_) {}
  // PC は最高から始めて余裕がなければすぐ下げる。モバイルは「中」から始めて余裕があれば上げる。
  let start = mobile ? (stored != null ? Math.max(1, stored) : 1) : (stored != null ? Math.min(3, stored + 1) : 3);
  if (forced != null) start = forced;
  const q = {
    tier: start, auto: forced == null, ceiling: 3, refreshMs: 33.4, budget: 16.7, load: 0, loadN: 0, miss: 0,
    log: [], changes: 0, lastChange: 0, stableSince: 0, noUpUntil: 0, lastUpAt: 0, hotMs: 0, coolMs: 0, severeMs: 0,
    cfg: () => TIERS[q.tier],
  };
  const ring = new Float32Array(90); let rn = 0, rcount = 0, frames = 0;
  const missRing = new Uint8Array(90);
  q.slowRun = 0;
  q.feed = (now, frameMs, loadMs, ok = true) => {
    if (!ok || !(frameMs > 0)) { q.slowRun = 0; return -1; } // タブ復帰・切りかえ直後などは測らない
    frames++;
    // 4フレーム続けて 100ms を超える（約10fps未満）ときは、余裕の測定を待たずにすぐ1段下げる
    q.slowRun = frameMs > 100 ? q.slowRun + 1 : 0;
    if (q.auto && q.tier > 0 && q.slowRun >= 4 && frames > 30 && now - q.lastChange > 700) { q.slowRun = 0; return q.set(q.tier - 1, now, false); }
    if (frameMs > 250) return -1;
    ring[rn % 90] = frameMs; missRing[rn % 90] = frameMs > q.refreshMs * 1.45 ? 1 : 0; rn++; rcount = Math.min(90, rcount + 1);
    if (rn % 20 === 0 && rcount >= 60) {
      const s = Array.from(ring.subarray(0, rcount)).sort((a, b) => a - b), p = s[Math.floor(s.length * 0.2)];
      if (p > 5.5 && p < q.refreshMs) q.refreshMs = p; // 画面の更新間隔（これより短くはならない）
    }
    // 予算は 8〜20ms（30Hz の画面でも 20ms まで。60Hz は 16.7ms）
    q.budget = clamp(q.refreshMs, 8, 20);
    if (loadMs != null && loadMs > 0) { q.load = q.loadN ? q.load + (loadMs - q.load) * 0.1 : loadMs; q.loadN++; }
    let ms = 0; for (let i = 0; i < rcount; i++) ms += missRing[i]; q.miss = rcount ? ms / rcount : 0;
    if (!q.auto || q.loadN < 12 || frames < 36) return -1;
    const load = q.load, B = q.budget, dt = frameMs;
    const severe = load > B * 1.8, hot = load > B * 0.85 || (q.miss > 0.35 && now - q.lastChange > 1500 && rn > 40), cool = load < B * 0.5 && q.miss < 0.12;
    q.severeMs = severe ? q.severeMs + dt : 0; q.hotMs = hot ? q.hotMs + dt : Math.max(0, q.hotMs - dt * 2); q.coolMs = cool ? q.coolMs + dt : 0;
    const sinceChange = now - q.lastChange;
    let to = -1;
    if (q.tier > 0 && ((severe && q.severeMs > 300) || (q.hotMs > 700 && sinceChange > 900))) {
      to = q.tier - (severe && load > B * 2.6 && q.tier > 1 ? 2 : 1);
      if (q.lastUpAt && now - q.lastUpAt < 25000) q.ceiling = Math.min(q.ceiling, Math.max(0, q.tier - 1)); // 上げてすぐ重くなった → ここが上限
    } else if (q.tier < q.ceiling && q.coolMs > (q.changes < 2 && mobile ? 2200 : 5000) && now > q.noUpUntil && sinceChange > 2000) {
      const s = q.seen[q.tier + 1]; // 前にそのティアにいたとき重かったなら、また上げて失敗しない（90秒は覚えておく）
      if (!(s && now - s.t < 90000 && s.load > B * 0.8)) to = q.tier + 1;
    }
    if (to >= 0) return q.set(clamp(to, 0, 3), now, to > q.tier);
    return -1;
  };
  q.lastChangeFrame = 0;
  q.seen = {};
  q.set = (t, now, up) => {
    const from = q.tier;
    if (q.loadN >= 12) q.seen[from] = { load: q.load, t: now }; q.tier = t; q.lastChange = now; q.lastChangeFrame = frames; q.changes++;
    if (up) q.lastUpAt = now; else q.noUpUntil = now + 15000;
    q.load = 0; q.loadN = 0; q.hotMs = q.coolMs = q.severeMs = 0;
    q.log.push({ t: Math.round(now), from, to: t, budget: +q.budget.toFixed(1) });
    if (q.log.length > 40) q.log.shift();
    return t;
  };
  q.remember = () => { try { localStorage.setItem(K_Q, String(q.tier)); } catch (_) {} };
  return q;
}
