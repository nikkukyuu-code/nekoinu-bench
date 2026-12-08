// サウンド (WebAudio シンセ、ファイル不要) と紙吹雪・花火 (2D canvas、粒数上限あり)。
let ac = null, master = null, enabled = true;
export function setSound(on) { enabled = on; if (master) master.gain.value = on ? 0.5 : 0; }
export function soundOn() { return enabled; }
export function unlockAudio() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = enabled ? 0.5 : 0; master.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
  } catch (_) {}
}
function tone(freq, dur, { type = 'sine', vol = 0.3, at = 0, slide = 0 } = {}) {
  if (!ac || !enabled) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let lastPlop = 0;
export function plop() {
  if (!ac || !enabled) return;
  const now = ac.currentTime; if (now - lastPlop < 0.07) return; lastPlop = now;
  tone(500 + Math.random() * 500, 0.09, { type: 'sine', vol: 0.06, slide: 1.8 });
}
export function meow() { tone(700, 0.25, { type: 'triangle', vol: 0.12, slide: 1.4 }); tone(980, 0.2, { type: 'sine', vol: 0.06, at: 0.08, slide: 0.7 }); }
export function beep(n) { tone(n ? 660 : 1320, n ? 0.18 : 0.5, { type: 'square', vol: 0.12 }); if (!n) tone(1760, 0.4, { type: 'triangle', vol: 0.1, at: 0.05 }); }
export function chime() { [784, 988, 1175].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.07 })); }
export function fanfare() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i === 6 ? 0.7 : 0.18, { type: 'square', vol: 0.1, at: i * 0.11 })); [262, 330, 392].forEach((f) => tone(f, 1.2, { type: 'triangle', vol: 0.08, at: 0.66 })); }
export function whistle() { tone(1500, 0.7, { type: 'sine', vol: 0.12, slide: 0.6 }); tone(1046, 0.5, { type: 'triangle', vol: 0.1, at: 0.6 }); }

/** ブースト用の効果音。level 0 = ブースト発動、1〜6 = 倍猫投入（×2〜×64）。高いほど音数・高さ・低音の迫力が増える。 */
export function boostSfx(level = 0) {
  if (!ac || !enabled) return;
  if (level === 0) { tone(300, 0.5, { type: 'sawtooth', vol: 0.09, slide: 3.2 }); [659, 880, 1175].forEach((f, i) => tone(f, 0.2, { type: 'square', vol: 0.08, at: 0.1 + i * 0.08 })); return; }
  const base = 440 * Math.pow(1.122, level * 2), n = 3 + level;
  for (let i = 0; i < n; i++) tone(base * Math.pow(1.26, i % 4) * (i >= 4 ? 2 : 1), 0.16 + level * 0.02, { type: i % 2 ? 'triangle' : 'square', vol: 0.07 + level * 0.012, at: i * 0.06 });
  tone(110 + level * 18, 0.35 + level * 0.08, { type: 'sawtooth', vol: 0.09 + level * 0.015, slide: 0.4 });
  if (level >= 3) { tone(2200, 0.5, { type: 'sine', vol: 0.06, at: 0.25, slide: 0.5 }); }
}

/* ---------- confetti / fireworks ---------- */
const COLS = ['#ff6b6b', '#ffb347', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff', '#ff8fab'];
let cv, g, parts = [], running = false;
const MAX = 260;
export function initFx(canvas) { cv = canvas; g = cv.getContext('2d'); if (cv) cv.style.visibility = 'hidden'; resize(); addEventListener('resize', resize); }
function resize() { if (!cv) return; const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }
export function confetti(n = 80, x = innerWidth / 2, y = innerHeight * 0.3, spread = 1) {
  for (let i = 0; i < n && parts.length < MAX; i++) {
    const a = Math.random() * Math.PI * 2, s = (3 + Math.random() * 7) * spread;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, c: COLS[(Math.random() * COLS.length) | 0], life: 1, star: false });
  }
  start();
}
let fxTimers = [];
export function clearFx() { for (const id of fxTimers) clearTimeout(id); fxTimers = []; parts = []; if (g) g.clearRect(0, 0, innerWidth, innerHeight); running = false; if (cv) cv.style.visibility = 'hidden'; }
export function fireworks(bursts = 4) {
  for (let b = 0; b < bursts; b++) fxTimers.push(setTimeout(() => {
    const x = innerWidth * (0.2 + Math.random() * 0.6), y = innerHeight * (0.15 + Math.random() * 0.3), c = COLS[(Math.random() * COLS.length) | 0];
    for (let i = 0; i < 46 && parts.length < MAX; i++) { const a = (i / 46) * Math.PI * 2, s = 4 + Math.random() * 2.5; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 0, vr: 0, w: 3, h: 3, c, life: 1, star: true }); }
    tone(200 + Math.random() * 120, 0.35, { type: 'sawtooth', vol: 0.05, slide: 0.4 });
  }, b * 260));
}
function start() { if (!running) { running = true; if (cv) cv.style.visibility = 'visible'; requestAnimationFrame(step); } }
function step() {
  g.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 20);
  for (const p of parts) {
    p.vy += p.star ? 0.08 : 0.22; p.vx *= p.star ? 0.97 : 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= p.star ? 0.016 : 0.006;
    g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); g.fillStyle = p.c;
    if (p.star) { g.beginPath(); g.arc(p.x, p.y, 2.6, 0, 7); g.fill(); }
    else { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); g.restore(); }
  }
  g.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(step); else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); if (cv) cv.style.visibility = 'hidden'; }
}

export function popTap(x, y, glyph) {
  const el = document.createElement('div');
  el.className = 'tap-pop';
  el.textContent = glyph || (Math.random() < 0.55 ? '♡' : '♪');
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
}
