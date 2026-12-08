// 猫ベンチ — ブーストの演出（DOM/CSS の薄いオーバーレイ。transform と opacity だけ動かすので、計測への影響は小さい）。
// 倍率が上がるほど（level 1〜6 ＝ ×2〜×64）文字が大きく、色が派手に、画面フラッシュ・シェイク・紙吹雪・絵文字・効果音が増える。
const EMO = ['🐱', '🐾', '🔥', '⭐', '🐟', '✨'];
export function createBoostFx(fx) {
  const $ = (id) => document.getElementById(id);
  const layer = $('boost-layer'), stack = $('bst-stack'), flash = $('bst-flash'), edge = $('bst-edge'), chip = $('bst-chip'), chipMult = $('bst-chip-mult'), note = $('bst-note');
  const timers = new Set();
  let holdMs = 2200; // テスト撮影用に延ばせる
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const addTemp = (el, ms) => { stack.appendChild(el); later(() => el.remove(), Math.max(ms, holdMs)); };
  function rays(level) { // ×32・×64：後ろで光のすじが回る
    if (level < 5) return;
    const r = document.createElement('div'); r.className = 'bst-rays lv' + level; stack.appendChild(r); later(() => r.remove(), 2400);
  }
  function setShake(level) {
    const cl = document.body.classList;
    for (let i = 1; i <= 6; i++) cl.remove('bst-shake-' + i);
    void document.body.offsetWidth;
    cl.add('bst-shake-' + level);
    later(() => cl.remove('bst-shake-' + level), 650);
  }
  function doFlash(level) { flash.className = ''; void flash.offsetWidth; flash.className = 'go lv' + level; }
  function emojis(level) {
    const n = Math.min(40, 5 + level * 5);
    for (let i = 0; i < n; i++) {
      const e = document.createElement('span'); e.className = 'bst-emo'; e.textContent = EMO[(Math.random() * EMO.length) | 0];
      e.style.left = (4 + Math.random() * 92) + '%'; e.style.fontSize = (18 + Math.random() * 14 + level * 4) + 'px';
      e.style.animationDuration = (1.1 + Math.random() * 0.9) + 's'; e.style.animationDelay = (Math.random() * 0.35) + 's';
      layer.appendChild(e); later(() => e.remove(), 2600);
    }
  }
  function setChip(mult, level, held) {
    const hl = document.querySelector('.hud-l'); if (hl) { const r = hl.getBoundingClientRect(); const top = Math.round(r.bottom + 6); chip.style.top = top + 'px'; chip.style.left = Math.round(r.left) + 'px'; note.style.left = Math.round(r.left) + 'px'; note.style.top = (top + 34) + 'px'; }
    chip.hidden = false; chip.className = 'lv' + level + (held ? ' held' : '');
    chipMult.textContent = '×' + mult;
    edge.className = 'on lv' + level;
  }
  const api = {
    /** 「ブースト発動！」 */
    start() {
      const t = document.createElement('div'); t.className = 'bst-title'; t.textContent = 'ブースト発動！'; addTemp(t, 2200);
      doFlash(1); setShake(1); fx.confetti(40, innerWidth / 2, innerHeight * 0.35, 1); fx.boostSfx(0);
    },
    /** 「倍猫投入！ ×N」 level 1〜4 */
    double(mult, level) {
      const w = document.createElement('div'); w.className = 'bst-dbl lv' + level;
      const a = document.createElement('div'); a.className = 'bst-dbl-t'; a.textContent = '倍猫投入！';
      const m = document.createElement('div'); m.className = 'bst-dbl-m'; m.textContent = '×' + mult;
      w.append(a, m); addTemp(w, 2300);
      rays(level); doFlash(level); setShake(level); emojis(level);
      fx.confetti([0, 36, 70, 120, 200, 260, 260][level], innerWidth / 2, innerHeight * 0.4, 0.9 + level * 0.25);
      if (level >= 3) fx.fireworks([0, 0, 0, 3, 6, 8, 10][level]);
      fx.boostSfx(level);
      setChip(mult, level, false);
    },
    /** 30fps未満になって、これ以上は倍にしない */
    stop(mult, level) {
      setChip(mult, level, true);
      note.textContent = '30fps未満！ ここで倍増ストップ'; note.className = 'show'; later(() => { note.className = ''; }, 2600);
    },
    reset() {
      for (const id of timers) clearTimeout(id); timers.clear();
      stack.innerHTML = ''; chip.hidden = true; chip.className = ''; edge.className = ''; flash.className = ''; note.className = '';
      layer.querySelectorAll('.bst-emo').forEach((e) => e.remove());
      const cl = document.body.classList; for (let i = 1; i <= 6; i++) cl.remove('bst-shake-' + i);
      stack.querySelectorAll('.bst-rays').forEach((e) => e.remove());
    },
    /** 終了時：チップと縁の光だけ消す */
    set holdMs(v) { holdMs = v; },
    hideLive() { chip.hidden = true; edge.className = ''; },
  };
  return api;
}
