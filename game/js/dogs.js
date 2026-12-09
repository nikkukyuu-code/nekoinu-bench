// 猫VS犬ベンチ — 犬3000種。体型25 × 毛色8 × 柄5 × 耳3 = 3000。名前は日本語＋No.で一意。
// 見た目は手続き生成（外部画像なし）。毛色は cats.js のコートシェーダーに渡す。

export const DOG_N = 3000;

const BREEDS = [
  '柴犬', '秋田犬', '北海道犬', '甲斐犬', '紀州犬', '四国犬', '日本スピッツ', '豆柴',
  'トイプードル', 'ゴールデン', 'ラブラドール', 'コーギー', 'ダックス', 'ハスキー',
  'サモエド', 'ポメラニアン', 'チワワ', 'パグ', 'ビーグル', 'フレブル',
  'ダルメシアン', 'シェパード', 'マルチーズ', 'パピヨン', 'ボーダーコリー',
];
const COLORS = [
  { name: 'しろ', c1: 0xf7f4ef, c2: 0xffffff, c3: 0xe4ddd2 },
  { name: 'くろ', c1: 0x2c292c, c2: 0x4a4548, c3: 0x161416 },
  { name: 'あか', c1: 0xc45a28, c2: 0xe88848, c3: 0x8a3414 },
  { name: 'チョコ', c1: 0x6e4632, c2: 0x946850, c3: 0x3e2618 },
  { name: 'クリーム', c1: 0xf0d7a8, c2: 0xfbeed4, c3: 0xd2b07a },
  { name: 'ゴールド', c1: 0xe2b15a, c2: 0xf6d898, c3: 0xb6842e },
  { name: 'シルバー', c1: 0xc5ccd4, c2: 0xeef2f6, c3: 0x8d97a4 },
  { name: 'ごま', c1: 0x8d8072, c2: 0xc8b6a2, c3: 0x4e4338 },
];
// シェーダー柄ID（coat.js / designs.js の PAT と一致）
const PATS = [
  { name: '無地', pat: 1 },
  { name: 'ぶち', pat: 30 },
  { name: 'しま', pat: 2 },
  { name: 'まだら', pat: 31 },
  { name: 'マスク', pat: 36 },
];
const EARS = ['立ち耳', 'たれ耳', '半たれ耳'];
const TAILS = ['巻き尾', '差し尾', '垂れ尾', '鎌尾', 'サーベル尾'];
const SIZES = ['豆', '小', '中', '大'];
const SIZE_SCALE = [0.78, 0.92, 1.05, 1.22];

function h32(n) {
  n = (n ^ 61) ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d);
  n ^= n >>> 15;
  return n >>> 0;
}

/** 個体ID → 犬種 0..2999（猫の kind とは別ハッシュ）。 */
export function dogKind(id) {
  return h32((id | 0) * 29 + 7) % DOG_N;
}

function parts(kind) {
  kind = ((kind % DOG_N) + DOG_N) % DOG_N;
  const breed = kind % 25;
  const color = Math.floor(kind / 25) % 8;
  const pat = Math.floor(kind / 200) % 5;
  const ear = Math.floor(kind / 1000) % 3;
  const tail = kind % 5;
  const size = Math.floor(kind / 5) % 4;
  return { kind, breed, color, pat, ear, tail, size };
}

/** 図鑑・タップ表示用。label は No. 付きで3000種すべて違う。 */
export function dogInfo(kind) {
  const p = parts(kind);
  const col = COLORS[p.color];
  const pat = PATS[p.pat];
  const no = p.kind + 1;
  const noS = String(no).padStart(4, '0');
  const name = `${BREEDS[p.breed]}（${col.name}・${pat.name}）`;
  const label = `No.${noS} ${BREEDS[p.breed]}・${col.name}・${pat.name}・${EARS[p.ear]}・${TAILS[p.tail]}・${SIZES[p.size]}`;
  const wt = p.kind % 6;
  const tip = p.kind % 3;
  const earScale = p.ear === 0 ? 1.28 : p.ear === 1 ? 0.62 : 0.92;
  const tailScale = 0.75 + (p.tail % 5) * 0.12;
  const width = 0.86 + (p.size === 3 ? 0.28 : p.size === 0 ? 0 : 0.12) + (p.breed % 3) * 0.04;
  return {
    id: p.kind,
    no,
    name,
    label,
    family: '犬',
    pat: pat.pat,
    pattern: pat.name,
    key: pat.pat + 128 * wt + 1024 * tip,
    sc: 0.85 + (p.kind % 7) * 0.06,
    am: 0.62 + (p.color % 4) * 0.08,
    sd: (p.kind % 97) * 0.37,
    accMask: 0,
    accCol: p.kind % 12,
    c1: col.c1,
    c2: col.c2,
    c3: col.c3,
    ear: earScale,
    tail: tailScale,
    width: Math.min(1.28, width),
    breed: BREEDS[p.breed],
    earName: EARS[p.ear],
    tailName: TAILS[p.tail],
    sizeName: SIZES[p.size],
  };
}

/** 描画スケール（豆〜大）。ボス倍率は別。 */
export function dogScale(id) {
  const p = parts(dogKind(id));
  return SIZE_SCALE[p.size];
}

/** 犬は犬種サイズのまま。猫は同じサイズの半分。ボスはこの値を使わず従来の倍率。 */
export function fighterScale(id, isDog) {
  const s = dogScale(id);
  return isDog ? s : s * 0.5;
}
