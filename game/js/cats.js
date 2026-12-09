// 猫ベンチ — 1000 kinds of cats, 48 facial expressions, 30 land + 18 swim motions, 30 cute static poses (vertex shader).
// Everything is drawn by ONE InstancedMesh + ONE ShaderMaterial so thousands of cats stay cheap.
import * as THREE from './vendor/three.module.min.js';
import { NOISE_GLSL, WATERFOG_GLSL, CAUSTIC_GLSL } from './waterlib.js?v=20261209134831';
import { COAT_GLSL } from './coat.js?v=20261209134831';
import { designs, DESIGN_N } from './designs.js?v=20261209134831';

export const COLORS = [
  ['しろ', 0xf6f1ea], ['くろ', 0x2b2627], ['ちゃトラ', 0xe8963f], ['はいいろ', 0x9a9a9e], ['クリーム', 0xf2d6a2],
  ['こげちゃ', 0x7a4a2c], ['ブルー', 0x7f8fa6], ['シナモン', 0xc07a4a], ['ミルクティー', 0xd9b48f], ['さくら', 0xf3b6c4],
];
export const PATTERNS = ['無地', 'しま', 'ぶち', 'タキシード', 'みけ', 'ポイント', 'ツートン', 'サビ', 'くつした', 'ハチワレ'];
export const ACCS = ['', '', '', 'リボン', 'ぼうし', 'おうかん', 'リボン', 'ぼうし', '', 'おうかん'];
// accessory bitmask: 4 bow, 8 hat, 16 crown（v39: 首輪・すず・マフラーは廃止）
const ACC_MASK = [0, 0, 0, 4, 8, 16, 4, 8, 0, 16];
const SECOND = [0x2b2627, 0x6b4a33, 0xf6f1ea, 0xd27a2e, 0x55565c, 0xa86b3c, 0xe9c58f, 0x3d4250, 0x8b5a3c, 0xbf8f6a];
const ACC_COL = [0xe8453c, 0x3b82f6, 0xf59e0b, 0x10b981, 0xec4899, 0x8b5cf6, 0xf97316, 0x06b6d4, 0x84cc16, 0xef4444, 0x6366f1, 0xfacc15];

export const FACES = ['にっこり', 'ねむねむ', 'びっくり', '＞＿＜', 'ドヤ', 'なみだ', 'ハート目', 'キラキラ', 'ウインク', 'ぷんぷん',
  'まる目', 'てへぺろ', 'うっとり', 'くるくる', 'バタンキュー', 'ジト目', 'にやり', 'しょんぼり', 'あくび', 'ぽかーん',
  'ほし目', 'おおわらい', 'ぐっすり', 'キリッ', 'あせあせ', 'ぷくー', 'びえーん', 'ちゅー', 'ぼーっ', 'ねこ目',
  'あわくち', 'もぐり目', 'ぷくあわ', 'すいすい', 'ぬれぬれ', 'がぼがぼ', 'にこあわ', 'とじめもぐり',
  'ほっぺぷく', 'しぶき', 'きんぎょ目', 'ふーあわ', 'びしょびしょ', 'きょろ水中', 'にこもぐり', 'ちゅーあわ',
  'うきわ目', 'ぱちぱち'];
export const MOTIONS = ['いきする', 'しっぽふりふり', 'しっぽくるくる', 'みみピクッ', 'くびかしげ', 'いやいや', 'うなずき', 'てあしバタバタ',
  'ぽよんぽよん', 'むにゅー', 'くねくね', 'くるりん', 'のびー', 'まるまる', 'あくびのけぞり', 'ぷるぷるゼリー', 'ぶるぶる', 'ダンス',
  'ふみふみ', 'しっぽプロペラ', 'あたまゆらゆら', 'ごろーん', 'ふくらむ', 'みみペタン', 'こうばこずわり', 'おいでおいで', 'ゆらゆら',
  'ぴょんぴょん', 'しっぽとみみ', 'ドキドキ',
  '犬かき', 'あおむけ浮き', 'ダイビング', 'あわふき', 'ばしゃばしゃ', '水中スピン', '水面ふるふる', '平泳ぎキック',
  'すいすい滑空', 'ごろりんロール', '壁沿いすいすい', '急浮上', 'もぐりこみ', 'ぱたぱたキック', 'ゆらゆら浮遊', 'らせん泳ぎ',
  'びゅんとダッシュ', 'ひらりターン'];
export const LAND_MOTIONS = 30, SWIM_MOTIONS = 18, FACE_COLS = 6, FACE_ROWS = 8, LAND_FACES = 30, SWIM_FACES = 18;
export const POSES = [
  'おててあわせ', 'ばんざい', 'こたつまんまる', 'あおむけヘソ天', 'ハートしっぽ',
  'てふり', 'いないいないばー', 'のびー', 'おすわり', 'あごてのせ',
  'ちんきん', 'ぺたんこ', 'かたあしピーン', 'みみぺたん', 'しっぽピン',
  'ほっぺてのせ', 'おじぎ', 'うさぎさん', 'だきつき', 'ふんぞりかえり',
  'うつぶせねんね', 'まるまり', 'ひこうき', 'おててモグモグ', 'いねむり',
  'えびぞり', 'しっぽまきつき', 'おすわりてふり', 'かえるすわり', 'のぞきこみ',
];
export const POSE_N = 30;
export const catPose = (id) => hash(id * 11 + 29) % POSE_N;


function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; }

/** kind id 0..2999 → 3000 種のデザイン（designs.js）。key = 柄ID + 128×白斑 + 1024×しっぽ先。 */
export function kindInfo(id) {
  const d = designs[((id % DESIGN_N) + DESIGN_N) % DESIGN_N];
  return {
    id: d.id, no: d.no, name: d.name, label: d.label, family: d.family, pat: d.pat, pattern: d.pat,
    key: d.pat + 128 * d.wt + 1024 * d.tip, sc: d.sc, am: d.am, sd: d.sd,
    accMask: d.accMask, accCol: d.accCol, c1: d.c1, c2: d.c2, c3: d.c3, ear: d.ear, tail: d.tail, width: d.width,
  };
}

/* ---------- face atlas (6 × 5 cells) ---------- */
export function makeFaceAtlas() {
  const S = 256, C = FACE_COLS, R = FACE_ROWS, unit = 128;
  const cv = document.createElement('canvas'); cv.width = S * C; cv.height = S * R;
  const g = cv.getContext('2d');
  const ink = '#3a2418';
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  for (let i = 0; i < C * R; i++) {
    g.save(); g.translate((i % C) * S, Math.floor(i / C) * S); g.scale(S / unit, S / unit);
    drawFace(g, i, unit, ink);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
function drawFace(g, i, S, ink) {
  const L = S * 0.3, Rr = S * 0.7, EY = S * 0.44, MY = S * 0.64, cx = S / 2;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = S * 0.045;
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const eyeDot = (r = S * 0.07) => { [L, Rr].forEach((x) => { dot(x, EY, r); g.save(); g.fillStyle = '#fff'; dot(x - r * 0.35, EY - r * 0.35, r * 0.32); g.restore(); }); };
  const arcUp = (x, y, w = S * 0.08) => { g.beginPath(); g.arc(x, y + w * 0.4, w, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); };
  const arcDown = (x, y, w = S * 0.08) => { g.beginPath(); g.arc(x, y - w * 0.4, w, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); };
  const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const omega = (y = MY, w = S * 0.06) => { g.beginPath(); g.arc(cx - w, y, w, 0.1, Math.PI - 0.1); g.arc(cx + w, y, w, 0.1, Math.PI - 0.1); g.stroke(); };
  const blush = (a = 0.55) => { g.save(); g.fillStyle = `rgba(255,120,140,${a})`; g.beginPath(); g.ellipse(S * 0.18, S * 0.58, S * 0.08, S * 0.045, 0, 0, 7); g.ellipse(S * 0.82, S * 0.58, S * 0.08, S * 0.045, 0, 0, 7); g.fill(); g.restore(); };
  const heart = (x, y, s, col = '#ff3d6e') => { g.save(); g.fillStyle = col; g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9); g.fill(); g.restore(); };
  const star = (x, y, r, col = '#ffc21a') => { g.save(); g.fillStyle = col; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); g.restore(); };
  const tear = (x, y, l) => { g.save(); g.fillStyle = '#5ab4ff'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + S * 0.05, y + l * 0.7, x, y + l); g.quadraticCurveTo(x - S * 0.05, y + l * 0.7, x, y); g.fill(); g.restore(); };
  const nose = () => { g.save(); g.fillStyle = '#ff8fa3'; g.beginPath(); g.moveTo(cx - S * 0.035, S * 0.55); g.lineTo(cx + S * 0.035, S * 0.55); g.lineTo(cx, S * 0.59); g.fill(); g.restore(); };
  switch (i) {
    case 0: arcUp(L, EY); arcUp(Rr, EY); nose(); omega(); blush(); break;
    case 1: line(L - 12, EY + 2, L + 12, EY + 2); line(Rr - 12, EY + 2, Rr + 12, EY + 2); nose(); dot(cx, MY + 4, 5); break;
    case 2: g.lineWidth = S * 0.035; [L, Rr].forEach((x) => { g.beginPath(); g.arc(x, EY, S * 0.09, 0, 7); g.stroke(); dot(x, EY, S * 0.035); }); g.beginPath(); g.ellipse(cx, MY + 6, 9, 12, 0, 0, 7); g.stroke(); break;
    case 3: line(L - 12, EY - 9, L + 10, EY); line(L + 10, EY, L - 12, EY + 9); line(Rr + 12, EY - 9, Rr - 10, EY); line(Rr - 10, EY, Rr + 12, EY + 9); line(cx - 12, MY + 2, cx + 12, MY + 2); blush(); break;
    case 4: line(L - 13, EY - 3, L + 13, EY - 3); dot(L + 2, EY + 3, 6); line(Rr - 13, EY - 3, Rr + 13, EY - 3); dot(Rr + 2, EY + 3, 6); nose(); g.beginPath(); g.moveTo(cx - 14, MY); g.quadraticCurveTo(cx + 4, MY + 10, cx + 16, MY - 6); g.stroke(); break;
    case 5: eyeDot(); tear(L, EY + 10, S * 0.25); tear(Rr, EY + 10, S * 0.25); nose(); arcDown(cx, MY + 10, 10); break;
    case 6: heart(L, EY, S * 0.09); heart(Rr, EY, S * 0.09); nose(); omega(); blush(0.7); break;
    case 7: eyeDot(S * 0.1); star(L + 10, EY - 12, 6, '#fff'); star(Rr + 10, EY - 12, 6, '#fff'); nose(); omega(); break;
    case 8: arcUp(L, EY); eyeDot(); g.save(); g.globalCompositeOperation = 'destination-out'; dot(L, EY, S * 0.12); g.restore(); arcUp(L, EY); nose(); omega(); star(Rr + 22, EY - 16, 7); break;
    case 9: line(L - 14, EY - 18, L + 10, EY - 10); line(Rr + 14, EY - 18, Rr - 10, EY - 10); eyeDot(S * 0.06); arcDown(cx, MY + 12, 10); g.save(); g.strokeStyle = '#ff3d3d'; g.lineWidth = 4; line(S * 0.8, S * 0.12, S * 0.92, S * 0.2); line(S * 0.86, S * 0.08, S * 0.86, S * 0.24); g.restore(); break;
    case 10: dot(L, EY, 6); dot(Rr, EY, 6); nose(); omega(); break;
    case 11: arcUp(L, EY); line(Rr - 12, EY - 8, Rr + 10, EY); line(Rr + 10, EY, Rr - 12, EY + 8); omega(); g.save(); g.fillStyle = '#ff6f8a'; g.beginPath(); g.ellipse(cx + 6, MY + 10, 7, 9, 0, 0, 7); g.fill(); g.restore(); break;
    case 12: arcDown(L, EY - 4); arcDown(Rr, EY - 4); nose(); omega(); blush(0.85); break;
    case 13: [L, Rr].forEach((x) => { g.beginPath(); for (let a = 0; a < 14; a += 0.3) g.lineTo(x + Math.cos(a) * a * 1.1, EY + Math.sin(a) * a * 1.1); g.lineWidth = 3; g.stroke(); }); g.lineWidth = S * 0.045; g.beginPath(); g.moveTo(cx - 14, MY + 4); for (let k = 0; k <= 4; k++) g.lineTo(cx - 14 + k * 7, MY + (k % 2 ? 10 : 2)); g.stroke(); break;
    case 14: [L, Rr].forEach((x) => { line(x - 10, EY - 10, x + 10, EY + 10); line(x + 10, EY - 10, x - 10, EY + 10); }); g.beginPath(); g.ellipse(cx, MY + 6, 7, 5, 0, 0, 7); g.stroke(); break;
    case 15: line(L - 14, EY - 2, L + 14, EY - 2); line(Rr - 14, EY - 2, Rr + 14, EY - 2); dot(L, EY + 4, 5); dot(Rr, EY + 4, 5); line(cx - 10, MY + 4, cx + 10, MY + 4); break;
    case 16: line(L - 13, EY, L + 13, EY); line(Rr - 13, EY, Rr + 13, EY); nose(); g.beginPath(); g.moveTo(cx - 14, MY); g.lineTo(cx - 7, MY + 7); g.lineTo(cx, MY); g.lineTo(cx + 7, MY + 7); g.lineTo(cx + 14, MY); g.stroke(); break;
    case 17: line(L - 12, EY - 10, L + 10, EY - 16); line(Rr + 12, EY - 10, Rr - 10, EY - 16); eyeDot(S * 0.055); arcDown(cx, MY + 12, 11); break;
    case 18: arcDown(L, EY); arcDown(Rr, EY); g.save(); g.fillStyle = '#7a2b2b'; g.beginPath(); g.ellipse(cx, MY + 8, 13, 16, 0, 0, 7); g.fill(); g.fillStyle = '#ff7a8f'; g.beginPath(); g.ellipse(cx, MY + 16, 8, 6, 0, 0, 7); g.fill(); g.restore(); tear(Rr + 14, EY, 12); break;
    case 19: dot(L, EY, 4); dot(Rr, EY, 4); g.beginPath(); g.ellipse(cx, MY + 8, 5, 14, 0, 0, 7); g.stroke(); break;
    case 20: star(L, EY, S * 0.1); star(Rr, EY, S * 0.1); nose(); omega(); break;
    case 21: arcUp(L, EY); arcUp(Rr, EY); g.save(); g.fillStyle = '#7a2b2b'; g.beginPath(); g.moveTo(cx - 18, MY - 2); g.quadraticCurveTo(cx, MY + 30, cx + 18, MY - 2); g.closePath(); g.fill(); g.fillStyle = '#ff7a8f'; g.beginPath(); g.ellipse(cx, MY + 12, 8, 5, 0, 0, 7); g.fill(); g.restore(); blush(); break;
    case 22: arcDown(L, EY); arcDown(Rr, EY); nose(); dot(cx, MY + 4, 3); g.save(); g.font = `bold ${S * 0.18}px sans-serif`; g.fillStyle = '#6b8cff'; g.fillText('z', S * 0.78, S * 0.24); g.font = `bold ${S * 0.12}px sans-serif`; g.fillText('z', S * 0.9, S * 0.12); g.restore(); break;
    case 23: line(L - 14, EY - 6, L + 12, EY + 2); line(Rr + 14, EY - 6, Rr - 12, EY + 2); dot(L, EY + 6, 5); dot(Rr, EY + 6, 5); line(cx - 9, MY + 4, cx + 9, MY + 4); break;
    case 24: eyeDot(); nose(); arcDown(cx, MY + 10, 8); tear(S * 0.86, S * 0.12, S * 0.18); break;
    case 25: line(L - 12, EY, L + 12, EY); line(Rr - 12, EY, Rr + 12, EY); g.save(); g.fillStyle = 'rgba(255,120,140,.75)'; g.beginPath(); g.arc(S * 0.17, S * 0.6, S * 0.11, 0, 7); g.arc(S * 0.83, S * 0.6, S * 0.11, 0, 7); g.fill(); g.restore(); dot(cx, MY + 4, 5); break;
    case 26: line(L - 12, EY - 4, L + 12, EY + 4); line(Rr + 12, EY - 4, Rr - 12, EY + 4); tear(L, EY + 6, S * 0.32); tear(Rr, EY + 6, S * 0.32); g.save(); g.fillStyle = '#7a2b2b'; g.beginPath(); g.ellipse(cx, MY + 10, 16, 12, 0, Math.PI, 0); g.fill(); g.restore(); break;
    case 27: arcDown(L, EY); arcDown(Rr, EY); g.beginPath(); g.arc(cx, MY, 5, -Math.PI / 2, Math.PI / 2); g.arc(cx, MY + 10, 5, -Math.PI / 2, Math.PI / 2); g.stroke(); heart(S * 0.86, S * 0.18, 8); blush(); break;
    case 28: g.lineWidth = 3; [L, Rr].forEach((x) => { g.beginPath(); g.arc(x, EY, 9, 0, 7); g.stroke(); }); g.lineWidth = S * 0.045; line(cx - 6, MY + 6, cx + 6, MY + 6); break;
    case 29: [L, Rr].forEach((x) => { g.save(); g.fillStyle = '#d6b21a'; g.beginPath(); g.ellipse(x, EY, 12, 13, 0, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); g.ellipse(x, EY, 3, 11, 0, 0, 7); g.fill(); g.restore(); }); nose(); omega(); break;
    case 30: arcUp(L, EY); arcUp(Rr, EY); nose(); omega(); g.save(); g.fillStyle = 'rgba(120,200,255,.7)'; for (const [x, y, rr] of [[cx + 16, MY - 8, 5], [cx + 22, MY - 20, 3.5], [cx + 28, MY - 30, 2.5]]) { g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); } g.restore(); blush(); break;
    case 31: [L, Rr].forEach((x) => { g.beginPath(); g.arc(x, EY, S * 0.1, 0, 7); g.stroke(); dot(x, EY + 2, 4); }); nose(); line(cx - 8, MY + 2, cx + 8, MY + 2); break;
    case 32: eyeDot(); nose(); g.save(); g.fillStyle = 'rgba(255,140,160,.8)'; g.beginPath(); g.arc(S * 0.2, S * 0.6, S * 0.12, 0, 7); g.arc(S * 0.8, S * 0.6, S * 0.12, 0, 7); g.fill(); g.fillStyle = 'rgba(120,200,255,.75)'; g.beginPath(); g.arc(cx, MY - 2, 6, 0, 7); g.arc(cx + 10, MY - 14, 4, 0, 7); g.fill(); g.restore(); break;
    case 33: arcUp(L, EY); arcUp(Rr, EY); nose(); omega(); blush(); g.save(); g.strokeStyle = 'rgba(80,180,255,.8)'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(S * 0.82, S * 0.2 + k * 8, 5 + k, 0.2, 2.2); g.stroke(); } g.restore(); break;
    case 34: line(L - 10, EY, L + 10, EY + 2); line(Rr - 10, EY + 2, Rr + 10, EY); nose(); omega(); g.save(); g.fillStyle = 'rgba(90,190,255,.55)'; for (const [x, y] of [[30, 20], [98, 16], [64, 10], [20, 40]]) { g.beginPath(); g.ellipse(x, y, 4, 6, 0, 0, 7); g.fill(); } g.restore(); break;
    case 35: eyeDot(S * 0.09); g.save(); g.fillStyle = '#3a7ad9'; g.beginPath(); g.arc(cx, MY + 4, 8, 0, 7); g.fill(); g.fillStyle = '#7ec8ff'; g.beginPath(); g.arc(cx, MY + 2, 4, 0, 7); g.fill(); g.restore(); blush(); break;
    case 36: arcUp(L, EY); arcUp(Rr, EY); nose(); omega(); blush(0.7); g.save(); g.fillStyle = 'rgba(130,210,255,.7)'; g.beginPath(); g.arc(cx + 8, MY - 6, 4, 0, 7); g.arc(S * 0.84, S * 0.22, 5, 0, 7); g.fill(); g.restore(); break;
    case 37: line(L - 11, EY - 2, L + 11, EY - 2); line(Rr - 11, EY - 2, Rr + 11, EY - 2); nose(); line(cx - 6, MY + 4, cx + 6, MY + 4); break;
    case 38: eyeDot(); nose(); g.save(); g.fillStyle = 'rgba(255,130,150,.7)'; g.beginPath(); g.arc(S * 0.18, S * 0.58, S * 0.13, 0, 7); g.arc(S * 0.82, S * 0.58, S * 0.13, 0, 7); g.fill(); g.restore(); omega(); break;
    case 39: arcUp(L, EY); arcUp(Rr, EY); nose(); g.save(); g.strokeStyle = '#5ab4ff'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(cx - 10 + k * 5, MY + (k % 2 ? 10 : 2)); g.stroke(); g.restore(); break;
    case 40: [L, Rr].forEach((x) => { g.save(); g.fillStyle = '#2aa0c8'; g.beginPath(); g.ellipse(x, EY, 11, 13, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, EY, 7, 8, 0, 0, 7); g.fill(); g.fillStyle = ink; dot(x, EY, 3.5); g.restore(); }); nose(); omega(); break;
    case 41: arcUp(L, EY); arcUp(Rr, EY); nose(); g.save(); g.fillStyle = 'rgba(110,200,255,.8)'; g.beginPath(); g.ellipse(cx, MY + 2, 7, 5, 0, 0, 7); g.ellipse(cx + 12, MY - 12, 5, 4, 0, 0, 7); g.ellipse(cx + 20, MY - 24, 3.5, 3, 0, 0, 7); g.fill(); g.restore(); break;
    case 42: eyeDot(); tear(L, EY + 8, S * 0.2); tear(Rr, EY + 8, S * 0.2); nose(); omega(); g.save(); g.fillStyle = 'rgba(80,170,255,.4)'; g.fillRect(8, 8, 112, 112); g.restore(); break;
    case 43: [L, Rr].forEach((x) => { g.beginPath(); g.arc(x, EY, 10, 0, 7); g.stroke(); dot(x + 2, EY, 3); }); nose(); omega(); blush(); break;
    case 44: arcUp(L, EY); arcUp(Rr, EY); nose(); omega(); blush(); g.save(); g.fillStyle = 'rgba(100,200,255,.75)'; g.beginPath(); g.arc(cx - 4, MY - 8, 3, 0, 7); g.arc(S * 0.22, S * 0.2, 4, 0, 7); g.arc(S * 0.8, S * 0.18, 5, 0, 7); g.fill(); g.restore(); break;
    case 45: heart(L, EY, S * 0.08, '#5ad0ff'); heart(Rr, EY, S * 0.08, '#5ad0ff'); nose(); omega(); blush(); break;
    case 46: star(L, EY, S * 0.09, '#7ec8ff'); star(Rr, EY, S * 0.09, '#7ec8ff'); nose(); omega(); break;
    case 47: arcUp(L, EY); eyeDot(); nose(); omega(); g.save(); g.fillStyle = 'rgba(120,200,255,.7)'; g.beginPath(); g.arc(S * 0.78, S * 0.2, 6, 0, 7); g.arc(S * 0.88, S * 0.1, 3, 0, 7); g.fill(); g.restore(); break;

  }
}

/* ---------- geometry: one merged chibi cat, every vertex tagged with a part id ---------- */
// parts: 0 body, 1 head, 2 ears, 3 tail, 4 paws, 5 face, 6 collar, 7 bell, 8 bow, 9 hat, 10 crown
function merge(list) {
  let nv = 0, ni = 0;
  for (const [geo] of list) { nv += geo.attributes.position.count; ni += geo.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), part = new Float32Array(nv), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const [geo, id] of list) {
    const n = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, vo * 3); nor.set(geo.attributes.normal.array, vo * 3); uv.set(geo.attributes.uv.array, vo * 2);
    part.fill(id, vo, vo + n);
    const gi = geo.index.array; for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
    vo += n; io += gi.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function bendTail(g, amount) {
  const pos = g.attributes.position, h = g.parameters?.height || 0.9;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), t = Math.max(0, Math.min(1, (y + h * 0.5) / h)), t2 = t * t;
    pos.setZ(i, pos.getZ(i) - amount * t2);
    pos.setX(i, pos.getX(i) + amount * 0.22 * t2 * t);
  }
  g.computeVertexNormals();
  return g;
}
function sculptPear(g) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ny = (y + 0.28) / 0.55;
    const w = 1 + 0.14 * Math.max(0, -ny) + 0.04 * Math.exp(-ny * ny * 3);
    pos.setXYZ(i, x * w, y, z * w);
  }
  g.computeVertexNormals();
  return g;
}
function sculptHead(g) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const fx = x, fy = y - 0.18, fz = z - 0.06;
    const face = Math.exp(-(fx * fx * 5 + fy * fy * 5.5)) * Math.max(0, fz);
    z -= face * 0.035;
    const brow = Math.exp(-(fx * fx * 9 + (fy - 0.18) * (fy - 0.18) * 22)) * Math.max(0, fz);
    y += brow * 0.028; z += brow * 0.016;
    const cheek = Math.exp(-((Math.abs(fx) - 0.32) * (Math.abs(fx) - 0.32) * 18 + (fy + 0.06) * (fy + 0.06) * 14 + (fz - 0.15) * (fz - 0.15) * 8));
    x += Math.sign(x || 1) * cheek * 0.03;
    z += cheek * 0.02;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
function sculptEar(g, side, inner) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (z < 0) z *= inner ? 0.35 : 0.42;
    if (y < 0) { const k = Math.max(0.25, 1 + y * 0.85); x *= k; z *= k; }
    if (y > 0) { const k = 1 - y * 0.18; x *= k; z *= k * 0.9; }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  g.scale(inner ? 0.72 : 1, inner ? 0.85 : 1, inner ? 0.55 : 0.78);
  g.rotateZ(-side * 0.38);
  g.rotateX(-0.12);
  g.translate(side * 0.36, inner ? 0.74 : 0.80, inner ? 0.07 : 0.02);
  return g;
}
function curveFace(g) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, 0.055 - (x * x + y * y) * 0.14);
  }
  g.computeVertexNormals();
  return g;
}
function sculptBlade(g) {
  const p = g.attributes.position;
  let minY = 1e9, maxY = -1e9;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const span = maxY - minY || 1;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - minY) / span;
    const taper = t > 0.62 ? Math.max(0.1, 1 - (t - 0.62) / 0.38) : 0.55 + 0.45 * t;
    p.setX(i, p.getX(i) * taper);
    if (Math.abs(p.getX(i)) < 0.045 && t > 0.1 && t < 0.78) p.setZ(i, p.getZ(i) * 0.3);
  }
  g.computeVertexNormals();
  return g;
}
function twistShaft(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const a = y * 4.2;
    const x = p.getX(i), z = p.getZ(i);
    const c = Math.cos(a), s = Math.sin(a);
    p.setX(i, x * c - z * s);
    p.setZ(i, x * s + z * c);
    const ring = 0.5 + 0.5 * Math.sin(y * 18);
    p.setX(i, p.getX(i) * (0.82 + ring * 0.35));
    p.setZ(i, p.getZ(i) * (0.82 + ring * 0.35));
  }
  g.computeVertexNormals();
  return g;
}
/** 職業武器。インスタンスは共有。シェーダーが職業に合う部品だけを手の位置へ出す。 */
function addWeaponKit(L, hi) {
  const seg = hi ? 6 : 4;
  const add = (geo, id, f) => { if (f) f(geo); L.push([geo, id]); };
  add(sculptBlade(new THREE.BoxGeometry(0.52, 1.85, 0.1, 1, hi ? 8 : 4, 1)), 16, (g) => g.translate(0, 1.1, 0));
  add(new THREE.BoxGeometry(0.98, 0.1, 0.16), 17, (g) => g.translate(0, 0.22, 0));
  add(new THREE.CylinderGeometry(0.055, 0.06, 0.42, seg), 18, (g) => g.translate(0, -0.02, 0));
  add(new THREE.SphereGeometry(0.09, seg, hi ? 5 : 3), 19, (g) => g.translate(0, -0.28, 0));
  add(twistShaft(new THREE.CylinderGeometry(0.1, 0.12, 1.9, seg, hi ? 10 : 5)), 20, (g) => g.translate(0, 0.85, 0));
  add(new THREE.ConeGeometry(0.18, 0.36, hi ? 6 : 4), 21, (g) => g.translate(0, 1.95, 0));
  for (const x of [-0.22, 0, 0.22]) add(new THREE.SphereGeometry(0.045, seg, 3), 22, (g) => g.translate(x, 1.95, 0));
  add(new THREE.CylinderGeometry(0.045, 0.05, 1.9, seg), 23, (g) => g.translate(0, 0.9, 0));
  add(new THREE.ConeGeometry(0.16, 0.42, seg), 24, (g) => g.translate(0, 1.95, 0));
  add(new THREE.BoxGeometry(0.55, 0.08, 0.04), 24, (g) => g.translate(0.28, 1.72, 0));
  add(new THREE.BoxGeometry(0.55, 0.08, 0.04), 24, (g) => g.translate(-0.28, 1.72, 0));
  add(new THREE.TorusGeometry(0.62, 0.045, hi ? 5 : 3, hi ? 14 : 8, Math.PI * 1.25), 25, (g) => { g.rotateZ(Math.PI * 0.9); g.translate(0, 0.55, 0); });
  add(new THREE.BoxGeometry(0.02, 1.15, 0.02), 26, (g) => g.translate(0.15, 0.55, 0));
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.85, seg), 27, (g) => g.translate(0.32, 0.7, 0));
  add(sculptBlade(new THREE.BoxGeometry(0.16, 0.55, 0.04, 1, 3, 1)), 28, (g) => g.translate(0.15, 0.45, 0));
  add(sculptBlade(new THREE.BoxGeometry(0.12, 0.48, 0.035, 1, 3, 1)), 29, (g) => g.translate(-0.15, 0.42, 0));
}
/** hi ≈ 10,000 三角の高詳細、lo = 数が増えたとき用の軽量版（形は同じでセグメントを落とす）。 */
export function makeCatGeometry(lod = 'hi') {
  const hi = lod !== 'lo';
  const B = hi
    ? { bw: 30, bh: 22, hw: 36, hh: 30, cw: 14, ch: 10, mw: 18, mh: 12, ew: 14, eh: 12, iew: 10, ieh: 8, tw: 12, th: 14, tp: [12, 10], lw: 10, lh: 6, pw: 14, ph: 10, bean: [8, 6], face: 10, colT: 10, colR: 28, accW: 12, accH: 8, hat: 16, crown: 14 }
    : { bw: 16, bh: 12, hw: 18, hh: 14, cw: 10, ch: 8, mw: 12, mh: 8, ew: 10, eh: 8, iew: 8, ieh: 6, tw: 8, th: 8, tp: [8, 6], lw: 8, lh: 4, pw: 10, ph: 8, bean: [6, 4], face: 4, colT: 6, colR: 16, accW: 8, accH: 6, hat: 10, crown: 8 };
  const L = [];
  const add = (geo, id, f) => { if (f) f(geo); L.push([geo, id]); };
  add(new THREE.SphereGeometry(0.6, B.bw, B.bh), 0, (g) => { g.scale(1.0, 0.86, 0.96).translate(0, -0.28, -0.02); sculptPear(g); });
  add(new THREE.SphereGeometry(0.6, B.hw, B.hh), 1, (g) => { g.scale(1.06, 0.98, 1.02).translate(0, 0.22, 0.05); sculptHead(g); });
  // 頬
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.22, B.cw, B.ch), 1, (g) => g.scale(0.95, 0.78, 0.82).translate(s * 0.38, 0.10, 0.30));
  // マズル
  add(new THREE.SphereGeometry(0.26, B.mw, B.mh), 1, (g) => g.scale(1.12, 0.72, 1.08).translate(0, 0.05, 0.46));
  // まるい耳（外側＋内側）
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.20, B.ew, B.eh), 2, (g) => sculptEar(g, s, false));
    add(new THREE.SphereGeometry(0.12, B.iew, B.ieh), 2, (g) => sculptEar(g, s, true));
  }
  add(bendTail(new THREE.CylinderGeometry(0.045, 0.115, 0.95, B.tw, B.th), 0.52), 3, (g) => g.translate(0, 0.475, 0).rotateX(-0.58).translate(0, -0.48, -0.48));
  add(new THREE.SphereGeometry(0.068, B.tp[0], B.tp[1]), 3, (g) => g.translate(0.112, 0.024, -1.425)); // v39: しっぽの先の玉がしっぽから離れて宙に浮いていたのを、しっぽの先端にくっつける
  const paws = [[-0.28, 0.34], [0.28, 0.34], [-0.32, -0.24], [0.32, -0.24]];
  for (const [x, z] of paws) {
    const lean = z > 0 ? 0.12 : -0.08;
    add(new THREE.CylinderGeometry(0.065, 0.10, 0.24, B.lw, B.lh), 4, (g) => g.rotateX(lean).translate(x, -0.70, z));
    add(new THREE.SphereGeometry(0.145, B.pw, B.ph), 4, (g) => g.scale(1.05, 0.68, 1.18).translate(x, -0.88, z + (z > 0 ? 0.04 : -0.02)));
    const beans = [[-0.055, 0.07], [0.0, 0.10], [0.055, 0.07], [0.0, -0.02]];
    for (let b = 0; b < beans.length; b++) {
      const [dx, dz] = beans[b], pr = b === 3 ? 0.055 : 0.038;
      add(new THREE.SphereGeometry(pr, B.bean[0], B.bean[1]), 4, (g) => g.scale(1, 0.55, 1).translate(x + dx, -0.95, z + dz + (z > 0 ? 0.04 : -0.02)));
    }
  }
  add(curveFace(new THREE.PlaneGeometry(0.80, 0.78, B.face, B.face)), 5, (g) => g.translate(0, 0.16, 0.74));
  // v39: くびわ（part 6）とすず（part 7）のジオメトリは廃止（首輪に見えて気持ち悪いので）
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.13, B.accW, B.accH), 8, (g) => g.scale(1.2, 0.75, 0.5).translate(s * 0.14 + 0.32, 0.68, 0.2));
  add(new THREE.ConeGeometry(0.28, 0.55, B.hat, hi ? 4 : 1), 9, (g) => g.rotateZ(0.2).translate(-0.06, 0.98, 0.02));
  add(new THREE.CylinderGeometry(0.27, 0.22, 0.2, B.crown, 1, true), 10, (g) => g.translate(0, 0.84, 0.02));
  // 戦闘服。ヘルメット・胸当て・肩・マント。職業ごとにシェーダーで形を変える。
  const seg = hi ? 8 : 5;
  add(new THREE.SphereGeometry(0.34, seg, hi ? 6 : 4), 11);
  add(new THREE.BoxGeometry(0.9, 0.62, 0.34), 12);
  add(new THREE.SphereGeometry(0.22, seg, hi ? 5 : 4), 13);
  add(new THREE.SphereGeometry(0.22, seg, hi ? 5 : 4), 14);
  add(new THREE.PlaneGeometry(1.15, 1.35), 15, (g) => g.translate(0, 0, 0));
  addWeaponKit(L, hi);
  const geo = merge(L);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.35);
  return geo;
}

const VERT = /* glsl */`
attribute float aPart;
attribute vec3 aCol1; attribute vec3 aCol2; attribute vec3 aCol3;
attribute vec4 aParams; // pattern, face, motion, accessory mask
attribute vec4 aShape;  // ear, tail, width, phase
attribute vec4 aDes;    // coat scale, amount, seed, 0..29 static cute pose (held while swimming or resting)
attribute vec3 aWig;    // swim: tail-beat phase, amplitude, bend (turning)
attribute vec4 aVital;  // species(0 cat/1 dog), hp01, job, packed motion+ko+boss+atk
uniform float uTime; uniform float uAnimFrom;
varying vec4 vDes; varying vec3 vN; varying vec3 vObj; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec2 vUv; varying float vPart; varying float vPat; varying float vFace; varying vec3 vView; varying float vFogDepth; varying vec3 vWP; varying vec3 vNW;
varying float vHp; varying float vJob; varying float vKo; varying float vBoss; varying float vSpecies; varying float vFlash; varying float vBuff; varying float vIce; varying float vForm;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float bit(float m, float b){ return mod(floor(m / b + 0.001), 2.0); }
void main(){
  vec3 p = position; vec3 n = normal; float part = aPart; float acc = mod(aParams.w, 64.0);
  float species = aVital.x;
  float hp01 = clamp(aVital.y, 0.0, 1.0);
  float jobf = clamp(aVital.z, 0.0, 9.0);
  float bits = floor(aVital.w + 0.5);
  float fmotion = mod(bits, 32.0);
  float ko = mod(floor(bits / 32.0), 2.0);
  float boss = mod(floor(bits / 64.0), 2.0);
  float atk = step(0.5, mod(floor(bits / 128.0), 2.0));
  float flash = step(0.5, mod(floor(bits / 256.0), 2.0));
  float buff = step(0.5, mod(floor(bits / 512.0), 2.0));
  float ice = step(0.5, mod(floor(bits / 1024.0), 2.0));
  float form = step(0.5, mod(floor(bits / 2048.0), 2.0));
  float hide = 0.0;
  if (part > 5.5 && part < 6.5) { hide = 1.0 - max(bit(acc,1.0), bit(acc,32.0)); if (bit(acc,32.0) > 0.5) { p.xz *= 1.06; p.y += (p.y + 0.2) * 1.8; } }
  if (part > 6.5 && part < 7.5) hide = 1.0 - bit(acc, 2.0);
  if (part > 7.5 && part < 8.5) hide = 1.0 - bit(acc, 4.0);
  if (part > 8.5 && part < 9.5) hide = 1.0 - bit(acc, 8.0);
  if (part > 9.5) hide = 1.0 - bit(acc, 16.0);
  // 職業ごとに帽子・剣・槍・弓・輪・リボンを出す（アクセサリのランダムより優先）
  if (part > 7.5 && part < 8.5) hide = 1.0;
  if (part > 8.5 && part < 9.5) hide = 1.0;
  if (part > 9.5) hide = 1.0;
  if (part > 7.5 && part < 8.5) {
    if ((jobf > 2.5 && jobf < 3.5) || jobf > 8.5) hide = 0.0;
  }
  if (part > 8.5 && part < 9.5) hide = 1.0;
  if (part > 9.5) {
    if (jobf > 3.5 && jobf < 4.5) hide = 0.0;
    if (jobf > 5.5 && jobf < 6.5) { hide = 0.0; p.y += 0.34; p.xz *= 1.5; }
  }
  if (part > 0.5 && part < 1.5) {
    vec3 hc = vec3(0.0, 0.22, 0.02);
    p = hc + (p - hc) * vec3(1.25, 1.35, 1.55);
    if (p.z > 0.28) p.z += 0.34;
    n = normalize(n);
  }
  if (part > 1.5 && part < 2.5) {
    float s = sign(p.x);
    p.x = s * 0.72 + (p.x - s * 0.36) * 2.1;
    p.y = 1.22 + (p.y - 0.8) * 2.15;
    p.z += 0.04;
  }
  if (part > 4.5 && part < 5.5) { vec3 hc = vec3(0.0, 0.2, 0.55); p = hc + (p - hc) * 1.7; }
  if (part > 10.5 && part < 15.5) {
    hide = 0.0;
    float bulk = (form > 0.5 ? 1.45 : 1.15) * (boss > 0.5 ? 1.35 : 1.0);
    float robe = step(0.5, 1.0 - step(0.5, jobf) * step(jobf, 1.5)) * step(jobf, 0.5);
    robe = max(robe, step(1.5, jobf) * step(jobf, 2.5));
    robe = max(robe, step(5.5, jobf) * step(jobf, 6.5));
    robe = max(robe, step(8.5, jobf));
    float plate = max(step(0.5, jobf) * step(jobf, 1.5), step(3.5, jobf) * step(jobf, 4.5));
    plate = max(plate, step(7.5, jobf) * step(jobf, 8.5));
    float hood = max(step(2.5, jobf) * step(jobf, 3.5), max(step(4.5, jobf) * step(jobf, 5.5), step(6.5, jobf) * step(jobf, 7.5)));
    if (part < 11.5) {
      p = vec3(0.0, 1.28, 0.08) + p * vec3(0.85, 0.62, 0.7) * bulk;
      if (jobf < 0.5) p = vec3(0.0, 1.05, 0.0) + (p - vec3(0.0, 0.78, 0.06)) * vec3(0.72, 1.85, 0.72);
      if (hood > 0.5) p = vec3(0.0, 0.64, 0.02) + (p - vec3(0.0, 0.78, 0.06)) * vec3(1.35, 0.82, 1.2);
      if (plate > 0.5) p.y += 0.06 * bulk;
      if (boss > 0.5) p.y += 0.12;
    } else if (part < 12.5) {
      if (robe > 0.5) p = vec3(0.0, -0.32, 0.1) + p * vec3(0.95, 0.85, 0.42) * bulk;
      else p = vec3(0.0, -0.12, 0.22) + p * vec3(0.78, 0.48, 0.55) * bulk;
      if (plate > 0.5) { vec3 c = vec3(0.0, -0.12, 0.22); p = c + (p - c) * vec3(1.18, 1.08, 1.35); }
    } else if (part < 13.5) {
      vec3 c = vec3(-0.78, 0.28, 0.1);
      p = c + p * (0.7 + plate * 0.35) * bulk;
      if (robe > 0.5) p = c + (p - c) * 0.45;
    } else if (part < 14.5) {
      vec3 c = vec3(0.78, 0.28, 0.1);
      p = c + p * (0.7 + plate * 0.35) * bulk;
      if (robe > 0.5) p = c + (p - c) * 0.45;
    } else {
      p = vec3(0.0, -0.35, -0.62) + vec3(p.x * 0.55, p.y * 0.85, p.z * 0.08) * bulk;
      if (robe > 0.5) { p.y -= 0.22; p.x *= 1.2; p.z += 0.12; }
      if (hood > 0.5) { p.y += 0.28; p *= vec3(0.62, 0.5, 1.0); }
    }
  }
  if (form > 0.5) {
    p *= boss > 0.5 ? 1.1 : 1.16;
    if (part > 8.5 && part < 10.5) p *= 1.28;
    if (part < 0.5) {
      if (jobf < 0.5 || (jobf > 1.5 && jobf < 2.5) || (jobf > 5.5 && jobf < 6.5)) { p.y += 0.06; p.xz *= 1.08; }
      else if (jobf > 0.5 && jobf < 1.5) p.z += 0.05;
      else if (jobf > 3.5 && jobf < 4.5) { p.z += 0.08; p.y += 0.04; }
      else if (jobf > 8.5) p.y += 0.05;
    }
  }
  vObj = p;
  // per-kind shape
  if (part > 1.5 && part < 2.5) { vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0); p = b + (p - b) * aShape.x; }
  if (part > 2.5 && part < 3.5) { vec3 b = vec3(0.0, -0.5, -0.5); p = b + (p - b) * aShape.y; }
  p.x *= aShape.z;
  // 犬：マズルを前へ、耳のたれ具合、胴を長く、しっぽの巻き。猫は元の形のまま。
  if (species > 0.5) {
    if (part < 0.5) { p.z *= 1.22; p.y *= 0.92; }
    if (part > 0.5 && part < 1.5 && p.z > 0.1) {
      float sn = smoothstep(0.1, 0.55, p.z);
      p.z += 0.16 + 0.2 * sn;
      p.x *= mix(1.0, 0.72, sn);
    }
    if (part > 4.5 && part < 5.5) p.z += 0.2;
    if (part > 1.5 && part < 2.5) {
      float flop = clamp(1.35 - aShape.x, 0.0, 1.0);
      vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0);
      vec3 q = p - b;
      q.yz = rot(1.2 * flop) * q.yz;
      q.xy = rot(sign(p.x) * 0.25 * flop) * q.xy;
      p = b + q;
      p.y -= 0.08 * flop;
    }
    if (part > 2.5 && part < 3.5) {
      vec3 b = vec3(0.0, -0.5, -0.5);
      vec3 q = p - b;
      float curl = mix(0.15, 1.25, clamp(aShape.y, 0.2, 1.4) / 1.4);
      q.yz = rot(-curl) * q.yz;
      q.x += 0.12 * curl;
      p = b + q;
    }
  }
  // static cute poses (全ねこ。動きとは別。泳ぎ中も休憩中もこの形を保つ)
  {
    int pose = int(aDes.w + 0.5);
    bool headish = (part > 0.5 && part < 2.5) || (part > 4.5 && part < 5.5) || part > 7.5;
    bool tail = part > 2.5 && part < 3.5, ears = part > 1.5 && part < 2.5, paws = part > 3.5 && part < 4.5;
    bool front = paws && p.z > 0.05, back = paws && p.z < 0.05;
    vec3 hp = vec3(0.0, 0.22, 0.05), tp = vec3(0.0, -0.48, -0.48), eb = vec3(sign(p.x) * 0.36, 0.64, 0.0);
    if (pose == 0) { // おててあわせ
      if (front) { p.x *= 0.16; p.y += 1.05; p.z += 0.28; }
      if (back) p.y += 0.04;
    } else if (pose == 1) { // ばんざい
      if (front) { p.y += 1.58; p.x += sign(p.x) * 0.48; p.z += 0.1; }
      if (headish) { vec3 q = p - hp; q.yz = rot(-0.18) * q.yz; p = hp + q; }
    } else if (pose == 2) { // こたつまんまる
      p.y = mix(p.y, p.y * 0.62 - 0.12, 0.85); p.xz *= 1.18;
      if (paws) { p.y += 0.22; p.xz *= 0.55; }
      if (tail) { vec3 q = p - tp; q.xy = rot(1.4) * q.xy; p = tp + q; p.z += 0.25; }
    } else if (pose == 3) { // あおむけヘソ天
      p.yz = rot(3.1416) * p.yz; n.yz = rot(3.1416) * n.yz; p.y += 0.55;
      if (paws) { p.y += 0.25; p.x += sign(p.x) * 0.12; }
    } else if (pose == 4) { // ハートしっぽ
      if (tail) { vec3 q = p - tp; float t = clamp(length(q) / 0.95, 0.0, 1.0);
        q.yz = rot(1.15) * q.yz; q.x += 0.58 + sin(t * 6.2831) * 0.28; q.y += 0.28 + abs(sin(t * 3.1416)) * 0.2;
        p = tp + q; }
    } else if (pose == 5) { // てふり
      if (front && p.x > 0.0) { p.y += 1.45; p.x += 0.28; p.z += 0.12; }
    } else if (pose == 6) { // いないいないばー
      if (front) { p.y += 1.12; p.x *= 0.32; p.z += 0.42; }
    } else if (pose == 7) { // のびー
      p.z *= 1.55; p.y *= 0.78;
      if (front) { p.z += 0.62; p.y -= 0.06; }
      if (back) { p.z -= 0.5; }
      if (tail) { vec3 q = p - tp; q.yz = rot(0.85) * q.yz; p = tp + q; }
      if (headish) { vec3 q = p - hp; q.yz = rot(-0.22) * q.yz; p = hp + q; p.z += 0.12; }
    } else if (pose == 8) { // おすわり
      if (back) { p.y += 0.18; p.z += 0.42; p.x += sign(p.x) * 0.06; }
      if (front) { p.z += 0.22; p.y += 0.1; }
      if (headish) p.y += 0.1;
      p.y += 0.08;
    } else if (pose == 9) { // あごてのせ
      if (front) { p.x *= 0.28; p.y += 0.95; p.z += 0.38; p.y = mix(p.y, 0.06, 0.4); }
      if (headish) { vec3 q = p - hp; q.yz = rot(0.42) * q.yz; p = hp + q; p.y -= 0.1; }
    } else if (pose == 10) { // ちんきん
      if (back && p.x > 0.0) { p.y += 1.05; p.x += 0.5; p.z += 0.1; }
      if (back && p.x < 0.0) { p.y += 0.16; p.z += 0.28; }
      if (front) { p.x *= 0.45; p.y += 0.1; p.z += 0.14; }
      if (tail) { vec3 q = p - tp; q.xy = rot(1.2) * q.xy; p = tp + q; p.z += 0.2; }
      if (headish) p.y += 0.06;
    } else if (pose == 11) { // ぺたんこ
      p.y = p.y * 0.5 - 0.18; p.xz *= 1.28;
      if (paws) { p.y += 0.28; p.xz *= 0.7; }
    } else if (pose == 12) { // かたあしピーン
      if (front && p.x > 0.0) { p.z += 0.85; p.y += 0.16; p.x += 0.22; }
    } else if (pose == 13) { // みみぺたん
      if (ears) { vec3 q = p - eb; q.xy = rot(sign(p.x) * 1.65) * q.xy; p = eb + q; p.y -= 0.18; p.x += sign(p.x) * 0.08; }
    } else if (pose == 14) { // しっぽピン
      if (tail) { vec3 q = p - tp; q.yz = rot(1.72) * q.yz; q.x += 0.58; p = tp + q; p.y += 0.22; }
    } else if (pose == 15) { // ほっぺてのせ
      if (front) { p.y += 1.22; p.x += sign(p.x) * 0.12; p.z += 0.32; p.x *= 0.85; }
    } else if (pose == 16) { // おじぎ
      if (headish) { vec3 q = p - hp; q.yz = rot(1.05) * q.yz; p = hp + q; p.y -= 0.06; }
      if (front) p.z += 0.16;
      if (back) p.y += 0.08;
      if (tail) { vec3 q = p - tp; q.yz = rot(0.55) * q.yz; p = tp + q; }
    } else if (pose == 17) { // うさぎさん
      if (ears) { vec3 q = p - eb; q.x *= 0.62; q.y *= 1.35; p = eb + q; p.y += 0.16; p.x *= 0.92; }
      if (back) { p.y += 0.22; p.z += 0.1; }
      if (front) { p.x *= 0.35; p.y += 0.1; p.z += 0.08; }
    } else if (pose == 18) { // だきつき
      if (front) { p.x *= 0.35; p.z += 0.22; p.y += 0.95; p.x += sign(p.x) * 0.06; }
    } else if (pose == 19) { // ふんぞりかえり
      p.yz = rot(-0.72) * p.yz; n.yz = rot(-0.72) * n.yz; p.y += 0.22;
      if (front) { p.y += 0.2; p.z += 0.08; }
      if (tail) { vec3 q = p - tp; q.yz = rot(0.4) * q.yz; p = tp + q; }
    } else if (pose == 20) { // うつぶせねんね
      p.y *= 0.72; if (headish) { vec3 q = p - hp; q.xz = rot(0.7) * q.xz; q.yz = rot(0.35) * q.yz; p = hp + q; p.y -= 0.1; }
      if (paws) p.y += 0.1;
    } else if (pose == 21) { // まるまり
      p *= 0.78; p.y -= 0.12; p.xz *= 1.22;
      if (paws) { p.y += 0.28; p.xz *= 0.42; }
      if (tail) { vec3 q = p - tp; q.xy = rot(2.2) * q.xy; p = tp + q; p.z += 0.35; }
      if (headish) { p.y -= 0.08; p.z += 0.06; }
    } else if (pose == 22) { // ひこうき
      if (front) { p.x += sign(p.x) * 0.7; p.y += 0.95; p.z += 0.04; }
      if (tail) { vec3 q = p - tp; q.yz = rot(0.45) * q.yz; p = tp + q; }
    } else if (pose == 23) { // おててモグモグ
      if (front) { p.x *= 0.22; p.y += 1.02; p.z += 0.48; p.y = mix(p.y, 0.12, 0.35); }
    } else if (pose == 24) { // いねむり
      if (headish) { vec3 q = p - hp; q.yz = rot(0.55) * q.yz; q.xy = rot(0.45) * q.xy; p = hp + q; }
      if (ears) p.y -= 0.04;
      if (front) p.y += 0.04;
    } else if (pose == 25) { // えびぞり
      if (headish) { vec3 q = p - hp; q.yz = rot(-0.95) * q.yz; p = hp + q; p.y += 0.08; }
      if (tail) { vec3 q = p - tp; q.yz = rot(1.25) * q.yz; q.x += 0.18; p = tp + q; }
      if (paws) p.y += 0.12;
    } else if (pose == 26) { // しっぽまきつき
      if (tail) { vec3 q = p - tp; float t = clamp(length(q) / 0.9, 0.0, 1.0);
        q.yz = rot(0.9) * q.yz; q.xz = rot(t * 5.2) * q.xz; q.y += 0.2 + sin(t * 3.14) * 0.18; q.x += 0.15;
        p = tp + q; }
    } else if (pose == 27) { // おすわりてふり
      if (back) { p.y += 0.2; p.z += 0.36; }
      if (front && p.x > 0.0) { p.y += 1.42; p.x += 0.22; p.z += 0.08; }
      if (front && p.x < 0.0) { p.y += 0.1; p.z += 0.16; }
      if (headish) p.y += 0.08;
    } else if (pose == 28) { // かえるすわり
      if (back) { p.x += sign(p.x) * 0.42; p.y += 0.14; p.z += 0.12; }
      if (front) { p.x += sign(p.x) * 0.32; p.y += 0.12; p.z += 0.1; }
      if (headish) p.y += 0.04;
    } else if (pose == 29) { // のぞきこみ
      if (headish) { vec3 q = p - hp; q.yz = rot(0.85) * q.yz; p = hp + q; p.z += 0.16; p.y -= 0.08; }
      if (front) { p.x *= 0.28; p.z += 0.32; p.y += 0.16; }
      if (back) p.y += 0.08;
    } else if (pose == 30) { // 敬礼（右手をおでこへ）
      if (front && p.x > 0.0) { p.y += 1.2; p.x -= 0.36; p.z += 0.4; }
      if (headish) { vec3 q = p - hp; q.yz = rot(-0.1) * q.yz; p = hp + q; }
    } else if (pose == 31) { // りょうて上げ（まねき用）
      if (front) { p.y += 1.28; p.x += sign(p.x) * 0.34; p.z += 0.12; }
    }
  }
  // motions (newest cats only; older cats deep in the jar stay still → LOD)
  float on = float(gl_InstanceID) >= uAnimFrom ? 1.0 : 0.0;
  if (on > 0.5) {
    int m = int(aParams.z + 0.5);
    // carangiform: traveling wave, amplitude small at the head and rising toward the tail (≈ second-degree envelope).
    // Turns add a C-shaped bend in the posterior body. Pectoral paws paddle when hovering or steering.
    {
      // v39: 体のうねりが大きすぎて「いもむし」に見えたので、振幅に上限をつけて体は控えめ、しっぽで泳ぐ
      float wt = smoothstep(0.55, -1.15, p.z);
      float wa = min(aWig.y, 0.16), wb = clamp(aWig.z, -0.18, 0.18);
      float wave = sin(aWig.x - p.z * 2.85);
      p.x += wa * wave * (0.05 + 0.95 * wt * wt) + wb * wt * wt * 1.0;
      if (part > 2.5 && part < 3.5) p.x += wa * 0.75 * sin(aWig.x - p.z * 2.85 - 0.85);
      if (part > 3.5 && part < 4.5 && p.z > 0.05) {
        float padd = max(smoothstep(0.20, 0.06, aWig.y), smoothstep(0.04, 0.14, abs(aWig.z)));
        p.y += sin(aWig.x * 1.2 + sign(p.x) * 1.35) * 0.07 * padd;
        p.z += cos(aWig.x * 1.2 + sign(p.x)) * 0.035 * padd;
      }
    }
    // swim motions that would spin or flip the body are ignored; limb / tail / face motions stay (the swim style comes from the sim)
    if (m >= 30 && m < 48 && !(m == 30 || m == 33 || m == 34 || m == 36 || m == 37 || m == 38 || m == 43 || m == 44)) m = 100;
    float t = uTime + aShape.w * 6.2831;
    bool headish = (part > 0.5 && part < 2.5) || (part > 4.5 && part < 5.5) || part > 7.5;
    bool tail = part > 2.5 && part < 3.5, ears = part > 1.5 && part < 2.5, paws = part > 3.5 && part < 4.5;
    vec3 hp = vec3(0.0, -0.15, 0.0), tp = vec3(0.0, -0.5, -0.5);
    if (m == 1 && tail) { vec3 q = p - tp; q.xy = rot(sin(t * 5.0) * 0.45) * q.xy; p = tp + q; } // v39: ゆっくりめ
    if (m == 2 && tail) { vec3 q = p - tp; q.xz = rot(sin(t * 2.2) * 0.7) * q.xz; q.xy = rot(cos(t * 2.2) * 0.3) * q.xy; p = tp + q; } // v39: 体を貫いて一周していたのを、ゆるい円を描くゆれに
    if (m == 3 && ears) { float a = max(0.0, sin(t * 3.0)) * 0.5 * sign(p.x); vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0); vec3 q = p - b; q.xy = rot(-a) * q.xy; p = b + q; }
    if (m == 4 && headish) { vec3 q = p - hp; q.xy = rot(sin(t * 1.5) * 0.3) * q.xy; n.xy = rot(sin(t * 1.5) * 0.3) * n.xy; p = hp + q; }
    if (m == 5 && headish) { vec3 q = p - hp; q.xz = rot(sin(t * 5.0) * 0.22) * q.xz; p = hp + q; } // v39: はやすぎる首ふりを穏やかに
    if (m == 6 && headish) { vec3 q = p - hp; q.yz = rot(sin(t * 5.0) * 0.25) * q.yz; p = hp + q; }
    if (m == 7 && paws) { float ph = sign(p.x) * 1.57 + sign(p.z) * 3.14; p.y += sin(t * 9.0 + ph) * 0.09; p.z += cos(t * 9.0 + ph) * 0.04; } // v39: 頂点ごとに位相がずれて足がぐにゃぐにゃ→足ごとに一体で動かす
    if (m == 8) p.y += abs(sin(t * 4.0)) * 0.18;
    if (m == 9) { float s = sin(t * 3.2) * 0.08; p.y *= 1.0 - s; p.xz *= 1.0 + s * 0.5; }
    if (m == 10) { p.xy = rot(sin(t * 3.0) * 0.12) * p.xy; n.xy = rot(sin(t * 3.0) * 0.12) * n.xy; } // v39: 体がねじれる（いもむし風）のをやめて全体でゆらり
    if (m == 11) { float a = sin(t * 1.6) * 0.6; p.xz = rot(a) * p.xz; n.xz = rot(a) * n.xz; } // v39: 回り続ける→左右にふりむく
    if (m == 12) { float s = max(0.0, sin(t * 1.6)) * 0.22; p.y *= 1.0 + s; p.xz *= 1.0 - s * 0.35; }
    if (m == 13) { float s = 0.5 + 0.5 * sin(t * 1.2); p *= 1.0 - s * 0.12; if (headish) p.y -= s * 0.12; if (tail) { vec3 q = p - tp; q.xz = rot(s * 1.6) * q.xz; p = tp + q; } }
    if (m == 14 && headish) { float s = max(0.0, sin(t * 1.3)); vec3 q = p - hp; q.yz = rot(-s * 0.45) * q.yz; p = hp + q * (1.0 + s * 0.06); }
    if (m == 15) { float s = sin(t * 4.0) * 0.05; p.y *= 1.0 + s; p.xz *= 1.0 - s * 0.5; } // v39: ぐにゃぐにゃ波打つ→ぷるんと上下
    if (m == 16) { p.x += sin(t * 7.0) * 0.015; p.y += sin(t * 14.0) * 0.008; } // v39: 痙攣のような高速振動→ゆっくり小さく
    if (m == 17) { p.x += sin(t * 3.5) * 0.10; p.y += (0.5 - 0.5 * cos(t * 7.0)) * 0.07; p.xy = rot(sin(t * 3.5) * 0.12) * p.xy; }
    if (m == 18 && paws && p.z > 0.0) p.y += max(0.0, sin(t * 7.0 + sign(p.x) * 1.57)) * 0.16;
    if (m == 19 && tail) { vec3 q = p - tp; q.xz = rot(sin(t * 4.0) * 0.55) * q.xz; p = tp + q; } // v39: 高速回転（体にめりこむ）→大きくふりふり
    if (m == 20 && headish) { p.y += sin(t * 6.0) * 0.06; p.x += sin(t * 3.0) * 0.05; }
    if (m == 21) { p.yz = rot(sin(t * 2.0) * 0.6) * p.yz; n.yz = rot(sin(t * 2.0) * 0.6) * n.yz; }
    if (m == 22) p *= 1.0 + (0.5 + 0.5 * sin(t * 2.5)) * 0.14;
    if (m == 23 && ears) { vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0); vec3 q = p - b; q.xy = rot(sign(p.x) * (0.9 + 0.2 * sin(t * 2.0))) * q.xy; p = b + q; }
    if (m == 24) { if (paws) p.y += 0.16; p.y *= 0.9; p.xz *= 1.05; }
    if (m == 25 && paws && p.x > 0.0 && p.z > 0.0) { p.y += 0.45 + sin(t * 5.0) * 0.13; p.x += 0.12; }
    if (m == 26) { p.xy = rot(sin(t * 1.4) * 0.22) * p.xy; n.xy = rot(sin(t * 1.4) * 0.22) * n.xy; }
    if (m == 27) { float h = max(0.0, sin(t * 6.0)); p.y += h * h * 0.3; p.y *= 1.0 - (1.0 - h) * 0.08; }
    if (m == 28) { if (tail) { vec3 q = p - tp; q.xy = rot(sin(t * 7.0) * 0.5) * q.xy; p = tp + q; } if (ears) p.y += sin(t * 9.0) * 0.04; }
    if (m == 29) { float b = pow(max(0.0, sin(t * 7.0)), 8.0); p *= 1.0 + b * 0.1; }
    if (m == 50 && paws && p.z > 0.0) { float ph = p.x > 0.0 ? 0.0 : 3.1416; p.x += cos(t * 5.5 + ph) * 0.11; p.y += sin(t * 5.5 + ph) * 0.06; } // りょうてまねき
    if (m == 51 && headish) { float s = pow(0.5 + 0.5 * sin(t * 3.4), 2.0); vec3 q = p - hp; q.xy *= 1.0 + 0.15 * s; q.z *= 1.0 + 0.06 * s; p = hp + q; } // ほっぺぷくー
    if (m == 53 && ears && p.x > 0.0) { float a = pow(max(0.0, sin(t * 7.0)), 4.0) * 0.85; vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0); vec3 q = p - b; q.xy = rot(-a) * q.xy; p = b + q; } // かたみみピクッ
    if (m == 0) { float s = sin(t * 2.0) * 0.03; p.y *= 1.0 + s; p.xz *= 1.0 - s * 0.5; }
    // --- swim motions (30+) ---
    if (m == 30) { if (paws) { float ph = sign(p.x) * 1.6 + sign(p.z) * 3.1416; p.y += sin(t * 9.0 + ph) * 0.12; p.z += cos(t * 9.0 + ph) * 0.06; } p.y += sin(t * 4.5) * 0.03; } // v39: ゆっくり // 犬かき
    if (m == 31) { p.yz = rot(1.15 + sin(t * 1.4) * 0.08) * p.yz; n.yz = rot(1.15) * n.yz; p.y += sin(t * 2.0) * 0.05; } // あおむけ
    if (m == 32 && headish) { vec3 q = p - hp; q.yz = rot(-0.5 + sin(t * 3.0) * 0.2) * q.yz; p = hp + q; p.xz *= 0.92; p.y *= 1.08; } // ダイビング
    if (m == 33 && headish) { float s = 0.5 - 0.5 * cos(t * 3.0); vec3 q = p - hp; q.xy *= 1.0 + 0.05 * s; p = hp + q; } // v39: 頭が横にのびる→ほんのりふくらむ // あわふき
    if (m == 34 && paws) { float ph = sign(p.x) * 1.57 + sign(p.z) * 3.1416; p.y += (0.5 - 0.5 * cos(t * 9.0 + ph)) * 0.13; } // v39: じたばた高速→やさしいぱしゃぱしゃ // ばしゃばしゃ
    if (m == 35) { p.xz = rot(t * 5.0) * p.xz; n.xz = rot(t * 5.0) * n.xz; } // 水中スピン
    if (m == 36) { if (ears) { vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0); vec3 q = p - b; q.xy = rot(sign(p.x) * sin(t * 4.0) * 0.15) * q.xy; p = b + q; } p.y += sin(t * 2.0) * 0.02; } // v39: 全身ガタガタ振動（けいれん風）→耳だけふるふる // ふるふる
    if (m == 37 && paws) { float k = 0.5 - 0.5 * cos(t * 4.5); p.x += sign(p.x) * k * 0.13; p.z += (1.0 - k) * 0.08; p.y += k * 0.06; } // v39: カクッと折れる→なめらか // 平泳ぎ
    if (m == 38) { p.y += sin(t * 1.6) * 0.03; p.xz *= 1.0 + sin(t * 1.6) * 0.04; p.y *= 1.0 - sin(t * 1.6) * 0.04; } // 滑空
    if (m == 39) { p.xz = rot(t * 3.2) * p.xz; n.xz = rot(t * 3.2) * n.xz; p.yz = rot(sin(t * 1.2) * 0.4) * p.yz; } // ロール
    if (m == 40) { p.xy = rot(sin(t * 2.0) * 0.2) * p.xy; n.xy = rot(sin(t * 2.0) * 0.2) * n.xy; if (paws) p.y += sin(t * 10.0 + p.x) * 0.08; } // 壁沿い
    if (m == 41) { float h = max(0.0, sin(t * 4.0)); p.y += h * h * 0.28; p.xz *= 1.0 - h * 0.08; } // 急浮上
    if (m == 42) { float s = max(0.0, sin(t * 2.2)); p *= 1.0 - s * 0.14; if (headish) { vec3 q = p - hp; q.yz = rot(-s * 0.5) * q.yz; p = hp + q; } } // もぐり
    if (m == 43 && paws) { float ph = sign(p.x) * 3.1416 + sign(p.z) * 1.57; p.y += sin(t * 8.0 + ph) * 0.10; p.z += cos(t * 8.0 + ph) * 0.06; } // v39: 足が伸び縮み→足ごと一体で // キック
    if (m == 44) { p.y += sin(t * 1.8) * 0.07; p.x += sin(t * 1.1) * 0.04; p.xz *= 1.0 + sin(t * 2.0) * 0.03; } // 浮遊
    if (m == 45) { p.xz = rot(t * 2.4) * p.xz; n.xz = rot(t * 2.4) * n.xz; p.y += sin(t * 2.4) * 0.1; } // らせん
    if (m == 46) { float d = pow(max(0.0, sin(t * 5.0)), 4.0); p.z += d * 0.18; p.xz *= 1.0 - d * 0.08; } // ダッシュ
    if (m == 47) { p.xz = rot(sin(t * 3.5) * 0.7) * p.xz; n.xz = rot(sin(t * 3.5) * 0.7) * n.xz; if (tail) { vec3 q = p - tp; q.xy = rot(sin(t * 8.0) * 0.5) * q.xy; p = tp + q; } } // ターン
    if (m == 48) {
      // 挨拶泳ぎ：しっぽを立てて先をフック（友好のクエスチョンマーク）、耳を前へ、少し首かしげ
      if (tail) {
        vec3 q = p - tp;
        float tt = clamp(length(q) / 0.95, 0.0, 1.0);
        q.yz = rot(1.22 + sin(t * 2.2) * 0.08) * q.yz;
        q.x += 0.10 + tt * 0.28 + sin(t * 3.0) * 0.04 * tt;
        q.y += tt * 0.20;
        p = tp + q;
      }
      if (ears) {
        vec3 b = vec3(sign(p.x) * 0.36, 0.64, 0.0);
        vec3 q = p - b;
        q.yz = rot(-0.22) * q.yz;
        q.xy = rot(sign(p.x) * sin(t * 7.0) * 0.12) * q.xy;
        p = b + q;
      }
      if (headish) {
        vec3 q = p - hp;
        q.xy = rot(0.14 + sin(t * 1.3) * 0.08) * q.xy;
        q.z += 0.03 + sin(t * 2.0) * 0.02; // かすかにスニフ
        p = hp + q;
      }
    }
  }
  if (atk > 0.5 && ko < 0.5) {
    int fm = int(fmotion + 0.5);
    float tt = uTime * 7.0 + aShape.w * 6.2831;
    bool paws = part > 3.5 && part < 4.5;
    bool headish = (part > 0.5 && part < 2.5) || (part > 4.5 && part < 5.5);
    bool tailp = part > 2.5 && part < 3.5;
    bool front = paws && p.z > 0.02;
    if (fm == 0) p.y += sin(tt) * 0.05;
    else if (fm == 1 && headish) { p.z += 0.16 + sin(tt * 2.2) * 0.1; }
    else if (fm == 2 && front) { p.z += 0.22 + sin(tt * 2.4) * 0.16; p.y += 0.08; }
    else if (fm == 3) { p.x += sin(tt * 2.0) * 0.16; p.xz = rot(sin(tt) * 0.35) * p.xz; }
    else if (fm == 4) { p.xz = rot(tt * 1.4) * p.xz; n.xz = rot(tt * 1.4) * n.xz; }
    else if (fm == 5) { float d = pow(max(0.0, sin(tt)), 2.0); p.z += d * 0.28; p.x *= 1.0 - d * 0.08; }
    else if (fm == 6 && headish) { p.y += 0.12 + sin(tt) * 0.06; p.xz *= 1.06; }
    else if (fm == 7 && front) { p.x += sin(tt * 2.6) * 0.2; p.z += 0.12; }
    else if (fm == 8 && tailp) { vec3 q = p - vec3(0.0, -0.5, -0.5); q.xy = rot(sin(tt * 2.2) * 0.9) * q.xy; p = vec3(0.0, -0.5, -0.5) + q; }
    else if (fm == 9 && headish) { p.z += 0.2 * max(0.0, sin(tt * 1.6)); p.y -= 0.06; }
    else if (fm == 10) { p.y += max(0.0, sin(tt)) * 0.28; if (front) p.z += 0.18; }
    else if (fm == 11 && paws && p.x > 0.0) { p.x += 0.16; p.y += sin(tt * 1.8) * 0.22; p.z += 0.1; }
    else if (fm == 12 && headish) { p.z += 0.08; p.y += sin(tt * 3.0) * 0.05; }
    else if (fm == 13) { p.y += 0.06 + sin(tt) * 0.04; if (headish) p *= 1.04; }
    else if (fm == 14 && front && p.x < 0.0) { p.z += 0.2; p.x -= 0.12; }
    else if (fm == 15) { if (front && p.x > 0.0) { p.z += 0.16; p.x += 0.18; } if (headish) p.z += 0.06; }
    else if (fm == 16) { p.y += sin(tt) * 0.05; p.xz *= 1.0 + 0.06 * sin(tt); }
    else if (fm == 17) { p.x += sin(tt * 2.4) * 0.12; if (part > 1.5 && part < 2.5) p.y -= 0.08; }
    else if (fm == 18) { p.z += 0.22 * max(0.0, sin(tt)); if (front) p.y += 0.2; }
    else if (fm == 19) { p.y += sin(tt * 1.6) * 0.08; p.x += sin(tt) * 0.06; }
    else if (fm == 20) { p.y *= 0.82; p.z += 0.08; }
    else if (fm == 21) { p.z += 0.18 * pow(max(0.0, sin(tt * 1.3)), 2.0); }
    else if (fm == 22 && headish) { p.xz = rot(sin(tt) * 0.5) * p.xz; p.z += 0.1; }
    else if (fm == 23) { p.y += sin(tt) * 0.1; p.z += cos(tt) * 0.06; }
    else if (fm == 24 && headish) { p.z += 0.14; p.x += sin(tt * 2.0) * 0.04; }
    else if (fm == 25 && headish) { p.z += 0.16; p.y += 0.04; }
    else if (fm == 26 && headish) { p.y += 0.18 * max(0.0, sin(tt * 2.5)); p.z += 0.08; }
    else if (fm == 27) { p.x += sin(tt * 1.7) * 0.1; p.y += abs(sin(tt * 1.7)) * 0.08; }
    else if (fm == 28 && front) { p.y += 0.35; p.z += 0.2; p.x *= 0.7; }
    else if (fm == 29) { p.y *= 0.9; p.xz *= 1.08; if (paws) p.y -= 0.04; }
  }
  if (ko < 0.5) {
    bool shield = part > 9.5 && part < 10.5;
    bool kit = part > 15.5;
    if (part > 3.5 && part < 4.5 && p.z > 0.02 && !kit) {
      float s = p.x < 0.0 ? -1.0 : 1.0;
      p = vec3(s * 0.58, 0.02, 0.28) + (p - vec3(s * 0.28, -0.8, 0.34)) * vec3(0.55, 1.15, 0.55);
    }
    if (kit) {
      bool mage = jobf < 0.5 || (jobf > 5.5 && jobf < 6.5);
      bool sword = jobf > 0.5 && jobf < 1.5;
      bool priest = jobf > 1.5 && jobf < 2.5;
      bool thief = jobf > 2.5 && jobf < 3.5;
      bool knight = jobf > 3.5 && jobf < 4.5;
      bool archer = jobf > 4.5 && jobf < 5.5;
      bool ninja = jobf > 6.5 && jobf < 7.5;
      bool dragoon = jobf > 7.5 && jobf < 8.5;
      bool bard = jobf > 8.5;
      bool staff = mage || priest || bard;
      bool pole = knight || dragoon;
      hide = 1.0;
      if (sword && part < 19.5) hide = 0.0;
      else if (staff && part > 19.5 && part < 21.5) hide = 0.0;
      else if (mage && part > 21.5 && part < 22.5) hide = 0.0;
      else if (pole && part > 22.5 && part < 24.5) hide = 0.0;
      else if (archer && part > 24.5 && part < 27.5) hide = 0.0;
      else if ((thief || ninja) && part > 27.5) hide = 0.0;
      if (hide < 0.5) {
        p = position;
        if (part > 21.5 && part < 22.5) {
          float idm = position.x > 0.05 ? 2.0 : (position.x < -0.05 ? 1.0 : 0.0);
          float a = uTime * 2.6 + idm * 2.094;
          p = vec3(cos(a), sin(a * 1.2), sin(a)) * 0.38 + vec3(0.0, 1.95, 0.0);
        }
        if (sword && part < 16.5) {
          if (aShape.w > 0.67) { p.x *= 0.42; p.x += p.y * p.y * 0.015; p.y *= 1.12; }
          else if (aShape.w > 0.34) { p.x *= 1.28; p.y *= 1.22; }
        }
        if (part > 20.5 && part < 21.5) p *= priest ? vec3(1.7, 0.7, 1.7) : vec3(1.85);
        if (dragoon && part > 23.5 && part < 24.5) p.x *= 1.65;
        if (ninja && part > 27.5) { p.y *= 0.72; p.x *= 0.7; }
        float grow = 1.35 + form * 0.4 + boss * 0.2;
        float tt = uTime * 8.0 + fmotion;
        float sw = atk > 0.5 ? sin(tt) : 0.18;
        p.xy = rot(sw * 0.85) * p.xy;
        if (form > 0.5 && atk > 0.5) p.z += sw * 0.12;
        p *= grow;
        float side = (thief || ninja) && part > 28.5 ? -0.55 : 0.78;
        p += vec3(side, 0.28, 0.32);
        n = normalize(n);
      }
    } else if (!shield) {
      if (part < 0.5) { p.xz *= 0.7; p.y = (p.y + 0.2) * 1.2 - 0.2; }
      float step = sin(uTime * 5.5 + aShape.w * 6.2831 + (p.x > 0.0 ? 0.0 : 3.1416));
      if (part > 3.5 && part < 4.5 && p.y < 0.2) p.y += max(0.0, step) * 0.08;
      p.y += abs(sin(uTime * 5.5 + aShape.w * 4.0)) * 0.02;
    } else {
      bool showS = jobf > 3.5 && jobf < 4.5;
      hide = showS ? 0.0 : 1.0;
      float t = clamp((position.y - 0.74) / 0.22, 0.0, 1.0);
      p = vec3(position.x * mix(1.45, 0.42, t) * 2.4, (position.y - 0.84) * 4.6, position.z * 0.55);
      p += vec3(-0.82, 0.22, 0.3);
      if (atk > 0.5) p.z += sin(uTime * 8.0) * 0.08;
      if (form > 0.5) p *= 1.18;
    }
  }
  if (ko > 0.5) {
    p.yz = rot(1.05) * p.yz;
    n.yz = rot(1.05) * n.yz;
    if (part > 3.5 && part < 4.5) p.y -= 0.1;
    if (part > 1.5 && part < 2.5) p.y -= 0.05;
  }
  if (boss > 0.5) p *= 1.0 + sin(uTime * 3.0) * 0.012;
  p *= 1.0 - hide;
  vHp = hp01; vJob = jobf; vKo = ko; vBoss = boss; vSpecies = species; vFlash = flash; vBuff = buff; vIce = ice; vForm = form;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vec4 mv = viewMatrix * wp;
  vN = normalize(normalMatrix * mat3(instanceMatrix) * n);
  vView = -mv.xyz;
  vWP = wp.xyz; vNW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n);
  vC1 = aCol1; vC2 = aCol2; vC3 = aCol3; vUv = uv; vPart = part; vPat = aParams.x; vFace = ko > 0.5 ? 14.0 : aParams.y; vDes = vec4(aDes.xyz, floor(aParams.w / 64.0 + 0.001));
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform sampler2D uFaces;
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform float uTime; uniform float uQ; uniform float uOcean;
varying vec4 vDes; varying vec3 vN; varying vec3 vObj; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec2 vUv; varying float vPart; varying float vPat; varying float vFace; varying vec3 vView; varying float vFogDepth; varying vec3 vWP; varying vec3 vNW;
varying float vHp; varying float vJob; varying float vKo; varying float vBoss; varying float vSpecies; varying float vFlash; varying float vBuff; varying float vIce; varying float vForm;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
${WATERFOG_GLSL}${CAUSTIC_GLSL}
${COAT_GLSL}
vec3 accColor(float idx){ return pow(mix(vec3(1.0), hueRGB(idx / 12.0 + 0.01), 0.78) * 0.97, vec3(2.2)); }
void main(){
  vec3 W = vec3(0.97, 0.95, 0.92);
  vec3 p = vObj; vec3 col = vC1;
  int part = int(vPart + 0.5); int key = int(vPat + 0.5); int pat = key - (key / 128) * 128; int wt = (key / 128) - ((key / 128) / 8) * 8; int tip = key / 1024;
  vec3 coatC = vec3(0.5);
  { int cpart = part == 5 ? 1 : part; vec3 cpos = part == 5 ? vec3(vObj.x * 0.92, vObj.y, 0.62) : p; if (part <= 5) coatC = coat(cpos, cpart, pat, wt, tip); }
  if (part == 5) {
    float f = floor(vFace + 0.5);
    vec2 uv = (vec2(mod(f, 6.0), floor(f / 6.0)) + vec2(vUv.x, 1.0 - vUv.y)) / vec2(6.0, 8.0);
    vec4 t = texture2D(uFaces, vec2(uv.x, 1.0 - uv.y));
    if (t.a < 0.45) discard;
    { vec3 hc = coatC; float lk = 1.0 - smoothstep(0.045, 0.15, lum3(hc)); float isInk = 1.0 - smoothstep(0.16, 0.36, max(t.r, max(t.g, t.b))); t.rgb = mix(t.rgb, vec3(1.0, 0.92, 0.76), isInk * lk); }
    float fdep = max(uOcean - vWP.y, 0.0);
    vec3 fcol = t.rgb * (vWP.y < uOcean ? mix(vec3(1.0), absorbK(fdep * 0.35), 0.12) : vec3(1.0)) * 1.04;
    gl_FragColor = vec4(mix(fcol, fogColor, smoothstep(fogNear, fogFar, vFogDepth)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (part <= 4) {
    bool paw = part == 4, ear = part == 2;
    col = coatC;
    if (part == 1 && p.z > 0.42 && abs(p.x) < 0.07 && abs(p.y - 0.02) < 0.05) col = mix(col, vec3(0.95, 0.45, 0.52), 0.85);
    if (part == 1 && p.z > 0.32) {
      float whisk = smoothstep(0.015, 0.0, abs(p.y - 0.06)) * smoothstep(0.08, 0.28, abs(p.x));
      col = mix(col, vec3(0.2, 0.18, 0.16), whisk);
    }
    if (ear) {
      float inner = smoothstep(0.18, 0.03, length(vec2(abs(p.x) - 0.36, p.y - 0.76))) * smoothstep(-0.02, 0.10, p.z);
      col = mix(col, pat >= 100 ? vC3 : vec3(1.0, 0.72, 0.78), inner * (pat >= 100 ? 0.8 : 0.9));
    }
    if (paw) {
      float pad = smoothstep(0.14, 0.02, length(vec2(p.x - sign(p.x) * 0.3, p.z))) * smoothstep(-0.78, -0.96, p.y);
      col = mix(col, pat >= 100 ? vC3 : vec3(1.0, 0.72, 0.78), pad * (pat >= 100 ? 0.7 : 0.55));
    }
  } else if (part >= 11) {
    vec3 teamG = vSpecies > 0.5 ? vec3(0.08, 0.28, 0.95) : vec3(1.0, 0.32, 0.02);
    vec3 metal = vec3(0.62, 0.64, 0.68);
    vec3 leather = vec3(0.42, 0.26, 0.12);
    float j = floor(vJob + 0.5);
    float robe = (j < 0.5 || (j > 1.5 && j < 2.5) || (j > 5.5 && j < 6.5) || j > 8.5) ? 1.0 : 0.0;
    float plate = ((j > 0.5 && j < 1.5) || (j > 3.5 && j < 4.5) || (j > 7.5 && j < 8.5)) ? 1.0 : 0.0;
    col = mix(mix(leather, metal, plate), teamG, 0.42);
    if (robe > 0.5) col = mix(teamG, vec3(0.93, 0.88, 0.72), j > 1.5 && j < 2.5 ? 0.28 : 0.08);
    if (part == 15) col = teamG;
    if (vBoss > 0.5) col = mix(col, vec3(0.95, 0.72, 0.2), 0.28);
    float edge = step(0.92, vUv.x) + step(vUv.x, 0.08) + step(0.92, vUv.y) + step(vUv.y, 0.08);
    col = mix(col, mix(teamG, vec3(0.95, 0.78, 0.28), 0.45), clamp(edge, 0.0, 1.0) * 0.65);
    vec2 cell = fract(vUv * vec2(part == 12 ? 5.0 : 3.0, 3.0)) - 0.5;
    float riv = smoothstep(0.16, 0.05, length(cell));
    if (part == 12 || part == 11) col = mix(col, col * 0.45 + vec3(0.85, 0.7, 0.35), riv * 0.55);
  } else if (part == 7 || part == 10) { col = vec3(0.85, 0.62, 0.16); }
  else if (part == 9) {
    vec3 teamG = vSpecies > 0.5 ? vec3(0.2, 0.48, 0.95) : vec3(0.95, 0.4, 0.08);
    float j = floor(vJob + 0.5);
    float tip = smoothstep(0.62, 0.95, vUv.y);
    vec3 wood = vec3(0.42, 0.24, 0.1);
    vec3 steel = vec3(0.72, 0.75, 0.8);
    if (j < 0.5 || (j > 5.5 && j < 6.5) || (j > 1.5 && j < 2.5)) col = mix(wood, mix(vec3(0.2, 0.85, 1.0), vec3(1.0, 0.55, 0.12), tip), tip);
    else if (j > 4.5 && j < 5.5) col = mix(wood, teamG, 0.35);
    else col = mix(steel, teamG, 0.4);
    if (vBoss > 0.5) col = mix(col, teamG, 0.25);
  }
  else { col = accColor(vDes.w); }
  vec3 n = normalize(vN); vec3 v = normalize(vView);
  vec3 nW = normalize(vNW);
  if (uQ > 2.5 && part <= 4) { vec3 fn = vec3(noise(vObj * 31.0 + 1.7), noise(vObj * 38.0), noise(vObj * 27.0 + 4.1)) - 0.5; n = normalize(n + fn * 0.07); }
  vec3 L = normalize(vec3(0.4, 0.9, 0.55));
  float ndl = dot(n, L);
  float wrap = max(ndl * 0.82 + 0.1, 0.05);
  float hemi = 0.35 + 0.65 * n.y;
  float ao = 0.55 + 0.45 * smoothstep(-0.9, 0.2, p.y);
  if (part == 0) ao *= 0.82 + 0.18 * smoothstep(0.12, -0.25, p.y);
  if (part == 2) ao *= 0.88 + 0.12 * n.y;
  float dep = max(uOcean - vWP.y, 0.0);
  bool inW = vWP.y < uOcean;
  vec3 ab = inW ? mix(vec3(1.0), absorbK(dep * 0.35), 0.12) : vec3(1.0);
  vec3 sunC = vec3(1.0, 0.9, 0.72) * ab;
  vec3 skyL = mix(vec3(0.16, 0.32, 0.42), vec3(0.55, 0.72, 0.82), clamp(0.5 + 0.5 * nW.y, 0.0, 1.0)) * ab;
  vec3 c = col * (skyL * (0.12 + 0.22 * hemi) + sunC * 0.95 * wrap) * ao;
  c *= mix(0.28, 1.0, smoothstep(0.05, 0.38, max(dot(n, v), 0.0)));
  {
    float luma = dot(c, vec3(0.3, 0.5, 0.2));
    c = mix(vec3(luma), c, 1.32);
  }
  if (uQ > 1.5 && part <= 4) {
    float sheen = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    c += mix(col, vec3(0.95, 0.9, 0.82), 0.35) * sheen * (0.08 + 0.14 * wrap) * ab;
    if (part == 2) { float tr = pow(clamp(0.5 - 0.5 * ndl, 0.0, 1.0), 2.0); c += col * vec3(1.0, 0.50, 0.42) * tr * 0.22; }
  }
  if (uQ > 0.5 && inW) { // 水面から降ってくるゆれる光
    vec3 cs = causticRGB(vWP.xz * 0.40 + vWP.y * 0.12, uTime * 0.55, uQ);
    c += col * sunC * cs * clamp(nW.y * 0.7 + 0.3, 0.0, 1.0) * smoothstep(0.0, 0.5, dep) * 1.1 * ao;
  }
  float spec = pow(max(dot(reflect(-L, n), v), 0.0), mix(20.0, 40.0, float(part >= 6))) * mix(0.11, 0.4, float(part >= 6));
  if (part <= 4) spec *= 0.22;
  if (uQ > 1.5 && part <= 4) spec += pow(max(dot(reflect(-L, n), v), 0.0), 70.0) * 0.06;
  if (vFace > 29.5) { c = mix(c, c * vec3(0.82, 0.95, 1.08), 0.28); spec += 0.08; }
  if (gMetal > 0.01 && part <= 4) { spec += pow(max(dot(reflect(-L, n), v), 0.0), 18.0) * 0.30 * gMetal; c = mix(c, c * vec3(0.90, 0.97, 1.08) + skyL * 0.07, 0.6 * gMetal); }
  if (part >= 16 && vKo < 0.5) {
    vec3 teamG = vSpecies > 0.5 ? vec3(0.12, 0.42, 1.0) : vec3(1.0, 0.34, 0.02);
    float j = floor(vJob + 0.5);
    vec3 glow = teamG;
    if (j < 0.5 || (j > 5.5 && j < 6.5)) {
      float e = fract(vDes.z);
      glow = e < 0.34 ? vec3(1.0, 0.32, 0.05) : (e < 0.67 ? vec3(0.35, 0.82, 1.0) : vec3(0.62, 0.32, 1.0));
    } else if (j < 2.5) glow = vec3(1.0, 0.78, 0.22);
    else if (j < 3.5 || (j > 6.5 && j < 7.5)) glow = vec3(0.72, 0.28, 1.0);
    else if (j > 7.5 && j < 8.5) glow = vec3(0.25, 0.85, 1.0);
    else if (j > 4.5 && j < 5.5) glow = vec3(0.45, 1.0, 0.4);
    vec3 metal = vec3(0.16, 0.17, 0.2);
    float lit = clamp(wrap * 0.75 + 0.22, 0.18, 1.0);
    float edge = pow(1.0 - max(dot(n, v), 0.0), 2.2);
    bool gem = part == 19 || part == 21 || part == 22;
    bool grip = part == 18;
    bool blade = part == 16 || part == 28 || part == 29 || part == 24;
    if (gem) c = glow * (0.7 + lit);
    else if (grip) c = vec3(0.28, 0.14, 0.07) * (0.5 + lit);
    else c = mix(metal, teamG, part == 17 ? 0.72 : 0.28) * (0.4 + 0.9 * lit);
    if (blade) c = mix(c, glow, smoothstep(0.15, 0.85, abs(vUv.x - 0.5) * 2.0) * 0.85);
    c += glow * edge * (vForm > 0.5 ? 1.05 : 0.62);
    float rune = step(0.9, fract(vUv.y * (vForm > 0.5 ? 7.0 : 4.0)));
    if (vForm > 0.5 || vBoss > 0.5) c += glow * rune * 0.7;
    spec = pow(max(dot(reflect(-L, n), v), 0.0), gem ? 24.0 : 48.0) * (gem ? 0.2 : 0.16);
  }
  if (part == 10 && vKo < 0.5) {
    vec3 teamG = vSpecies > 0.5 ? vec3(0.1, 0.38, 1.0) : vec3(1.0, 0.32, 0.02);
    float lit = clamp(wrap * 0.7 + 0.25, 0.2, 1.0);
    c = mix(vec3(0.55, 0.58, 0.64), teamG, 0.48) * lit;
    float emblem = smoothstep(0.22, 0.12, length(vUv - 0.5));
    c = mix(c, teamG * 1.2, emblem);
    spec *= 1.4;
  }
  if (part >= 11 && part <= 15 && vKo < 0.5) {
    vec3 teamG = vSpecies > 0.5 ? vec3(0.08, 0.28, 0.95) : vec3(1.0, 0.32, 0.02);
    float lit = clamp(wrap * 0.65 + 0.3, 0.22, 1.0);
    c = mix(c, teamG, 0.72) * lit;
  }
  gl_FragColor = vec4(c + sunC * spec + gEm * (part <= 4 ? 1.0 : 0.0), 1.0);
  {
    vec3 aura = vec3(0.55, 0.45, 1.0);
    float j = floor(vJob + 0.5);
    if (j < 0.5) aura = vec3(0.55, 0.35, 1.0);
    else if (j < 1.5) aura = vec3(1.0, 0.28, 0.18);
    else if (j < 2.5) aura = vec3(1.0, 0.92, 0.45);
    else if (j < 3.5) aura = vec3(0.35, 0.32, 0.38);
    else if (j < 4.5) aura = vec3(0.82, 0.86, 0.95);
    else if (j < 5.5) aura = vec3(0.25, 0.85, 0.4);
    else if (j < 6.5) aura = vec3(0.72, 0.35, 1.0);
    else if (j < 7.5) aura = vec3(0.15, 0.16, 0.2);
    else if (j < 8.5) aura = vec3(0.25, 0.7, 1.0);
    else aura = vec3(1.0, 0.5, 0.72);
    float rimA = pow(1.0 - max(dot(normalize(vN), normalize(vView)), 0.0), 2.0);
    vec3 teamC = vSpecies > 0.5 ? vec3(0.12, 0.38, 1.0) : vec3(1.0, 0.28, 0.0);
    if (vKo < 0.5 && part > 4) {
      gl_FragColor.rgb += teamC * rimA * (vBoss > 0.5 ? 0.4 : 0.12);
      if (vBoss > 0.5) gl_FragColor.rgb += vec3(1.0, 0.72, 0.2) * rimA * 0.25;
    }
    if (part >= 8 && part < 11) gl_FragColor.rgb = mix(gl_FragColor.rgb, aura, 0.4);
    if (part >= 11 && part <= 15) gl_FragColor.rgb = mix(gl_FragColor.rgb, aura, vBoss > 0.5 ? 0.28 : 0.14);
    if (part >= 16 && vForm > 0.5) gl_FragColor.rgb += aura * 0.12;
    if (vBuff > 0.5) gl_FragColor.rgb += vec3(1.0, 0.86, 0.3) * 0.38;
    if (vIce > 0.5) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.65, 0.88, 1.0), 0.55);
    if (vFlash > 0.5) gl_FragColor.rgb = mix(gl_FragColor.rgb, teamC, 0.42);
    if (vKo > 0.5) {
      gl_FragColor.rgb = vec3(0.16, 0.16, 0.18);
    } else {
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(1.05, 0.55, 0.4), (1.0 - vHp) * 0.12);
    }
  }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
  if (vKo > 0.5) {
    float hsh = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
    if (hsh > 0.42) discard;
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeCatMaterial(faceTex, shared) {
  const sh = shared || {};
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 }, uAnimFrom: { value: 0 }, uFaces: { value: faceTex },
      fogColor: sh.fogColor || { value: new THREE.Color(0x0c4e66) }, fogNear: sh.fogNear || { value: 34 }, fogFar: sh.fogFar || { value: 80 },
      uQ: sh.uQ || { value: 3 }, uOcean: sh.uOcean || { value: 5.8 }, uShallow: sh.uShallow || { value: new THREE.Color(0x5fd2e4) }, uDeep: sh.uDeep || { value: new THREE.Color(0x1d6a9c) }, uWK: sh.uWK || { value: 0.42 },
    },
  });
}
