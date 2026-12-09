// 犬3000種。約40犬種の寸法（マズル・耳・胴・脚・尾・被毛）に、毛色とわずかな個体差を掛けたもの。
// 形の数値は dogmesh.js の共有メッシュが読む。名前は「柴犬（赤）」のように犬種と毛色。

export const DOG_N = 3000;

const C = (name, c1, c2, c3, pat) => ({ name, c1, c2, c3, pat });
// pat: 0無地 1裏白 2マスク 3斑点 4三色 5黒タン 6マール 7虎 8セーブル 9ブチ
const BREEDS = [
  { name: '柴犬', head: 0, muzzle: 0.95, mW: 0.85, ear: 0, eS: 1.15, body: 1.05, chest: 1.0, leg: 0.92, tail: 0, fluff: 0.35, beard: 0, wrinkle: 0, size: 2,
    colors: [C('赤', 0xc45a28, 0xf2efe6, 0x8a3014, 1), C('黒', 0x1c1c1e, 0xf4f1ea, 0x0e0e10, 1), C('白', 0xf7f4ee, 0xfffaf4, 0xd9d0c4, 0), C('胡麻', 0x8a7564, 0xf3efe6, 0x4a3c32, 1)] },
  { name: '秋田犬', head: 0, muzzle: 1.05, mW: 0.95, ear: 0, eS: 1.05, body: 1.15, chest: 1.15, leg: 1.05, tail: 0, fluff: 0.55, beard: 0, wrinkle: 0, size: 3,
    colors: [C('赤', 0xb5522a, 0xf6f1e8, 0x7a3018, 1), C('白', 0xf4f0e8, 0xfffaf3, 0xddd4c6, 0), C('虎', 0x8d5a32, 0xf2ebe2, 0x3a2418, 7)] },
  { name: '紀州犬', head: 0, muzzle: 1.0, mW: 0.9, ear: 0, eS: 1.1, body: 1.1, chest: 1.05, leg: 1.0, tail: 1, fluff: 0.3, beard: 0, wrinkle: 0, size: 2,
    colors: [C('白', 0xf6f3ec, 0xfffaf4, 0xe4dcd0, 0), C('赤', 0xc86a38, 0xf7f2ea, 0x8a3c1c, 1)] },
  { name: '北海道犬', head: 0, muzzle: 1.05, mW: 0.8, ear: 0, eS: 1.2, body: 1.08, chest: 0.95, leg: 1.0, tail: 0, fluff: 0.6, beard: 0, wrinkle: 0, size: 2,
    colors: [C('赤', 0xb85a30, 0xf3eee6, 0x6e341c, 1), C('虎', 0x6e5344, 0xe8e2d8, 0x2e241c, 7), C('白', 0xf3efe8, 0xfffaf4, 0xddd6cc, 0)] },
  { name: '甲斐犬', head: 0, muzzle: 1.0, mW: 0.82, ear: 0, eS: 1.15, body: 1.05, chest: 0.95, leg: 1.0, tail: 0, fluff: 0.4, beard: 0, wrinkle: 0, size: 2,
    colors: [C('虎', 0x6a4632, 0xe6d8c8, 0x2a1c14, 7), C('赤虎', 0xa85a32, 0xf0e6d8, 0x4a2818, 7)] },
  { name: '日本スピッツ', head: 0, muzzle: 0.85, mW: 0.7, ear: 0, eS: 1.25, body: 1.0, chest: 0.9, leg: 0.95, tail: 4, fluff: 0.85, beard: 0, wrinkle: 0, size: 1,
    colors: [C('白', 0xf8f6f2, 0xffffff, 0xe8e4de, 0)] },
  { name: 'トイプードル', head: 2, muzzle: 0.72, mW: 0.62, ear: 1, eS: 1.35, body: 1.0, chest: 0.85, leg: 0.88, tail: 3, fluff: 1.15, beard: 0, wrinkle: 0, size: 0,
    colors: [C('アプリコット', 0xe8a878, 0xf6d8c0, 0xb87848, 0), C('黒', 0x2a2a2e, 0x4a4a50, 0x141416, 0), C('白', 0xf7f4ef, 0xfffaf6, 0xe4ddd4, 0), C('茶', 0x8a5a3a, 0xc49878, 0x5a3824, 0)] },
  { name: 'チワワ', head: 2, muzzle: 0.55, mW: 0.7, ear: 3, eS: 1.65, body: 0.9, chest: 0.8, leg: 0.78, tail: 1, fluff: 0.15, beard: 0, wrinkle: 0, size: 0,
    colors: [C('フォーン', 0xe0b080, 0xf6e6d4, 0xb88858, 0), C('ブラックタン', 0x1a1a1c, 0xc4864a, 0x0e0e10, 5), C('ホワイト', 0xf6f3ee, 0xfffaf6, 0xe0d8ce, 0)] },
  { name: 'ミニチュアダックス', head: 1, muzzle: 1.15, mW: 0.7, ear: 1, eS: 1.45, body: 1.45, chest: 0.85, leg: 0.42, tail: 2, fluff: 0.2, beard: 0, wrinkle: 0, size: 1,
    colors: [C('レッド', 0xc45a28, 0xe8a070, 0x8a3414, 0), C('ブラックタン', 0x161618, 0xc48a48, 0x0c0c0e, 5), C('チョコ', 0x6a4030, 0xa87858, 0x3e261c, 0)] },
  { name: 'ポメラニアン', head: 0, muzzle: 0.62, mW: 0.6, ear: 0, eS: 1.05, body: 0.95, chest: 0.9, leg: 0.75, tail: 4, fluff: 1.35, beard: 0, wrinkle: 0, size: 0,
    colors: [C('オレンジ', 0xe88840, 0xf8d0a8, 0xb85c20, 0), C('黒', 0x242428, 0x3a3a40, 0x121214, 0), C('白', 0xf7f5f1, 0xffffff, 0xe6e2dc, 0)] },
  { name: 'フレンチブルドッグ', head: 3, muzzle: 0.38, mW: 1.15, ear: 3, eS: 1.4, body: 1.05, chest: 1.25, leg: 0.72, tail: 3, fluff: 0.1, beard: 0, wrinkle: 0.6, size: 1,
    colors: [C('フォーン', 0xd8a878, 0xf0dcc4, 0xa87848, 2), C('ブリンドル', 0x8a6848, 0xd8c0a0, 0x3a2a1c, 7), C('パイド', 0xf4f0ea, 0x2a2a2e, 0xc8c0b6, 9)] },
  { name: 'コーギー', head: 0, muzzle: 0.9, mW: 0.8, ear: 0, eS: 1.35, body: 1.4, chest: 1.05, leg: 0.4, tail: 3, fluff: 0.35, beard: 0, wrinkle: 0, size: 1,
    colors: [C('レッド', 0xd07030, 0xf6f1e8, 0x8a4018, 1), C('トライ', 0x2a2a2e, 0xf4f0ea, 0xc47a38, 4), C('セーブル', 0xc48a48, 0xf3eadc, 0x6a4830, 8)] },
  { name: 'ゴールデンレトリバー', head: 2, muzzle: 1.0, mW: 0.95, ear: 1, eS: 1.3, body: 1.15, chest: 1.1, leg: 1.0, tail: 4, fluff: 0.55, beard: 0, wrinkle: 0, size: 3,
    colors: [C('ゴールド', 0xe0a85c, 0xf6e2c0, 0xb07830, 0), C('クリーム', 0xf0d8b0, 0xfaf0de, 0xd0b080, 0)] },
  { name: 'ラブラドール', head: 2, muzzle: 0.95, mW: 1.05, ear: 1, eS: 1.15, body: 1.12, chest: 1.2, leg: 1.0, tail: 5, fluff: 0.2, beard: 0, wrinkle: 0, size: 3,
    colors: [C('チョコ', 0x6e4632, 0xa07858, 0x3e281c, 0), C('黒', 0x1a1a1c, 0x323236, 0x0c0c0e, 0), C('イエロー', 0xe6c890, 0xf8e8cc, 0xc4a060, 0)] },
  { name: 'シベリアンハスキー', head: 0, muzzle: 1.05, mW: 0.75, ear: 0, eS: 1.25, body: 1.1, chest: 0.95, leg: 1.05, tail: 4, fluff: 0.7, beard: 0, wrinkle: 0, size: 2,
    colors: [C('黒白', 0x1c1e22, 0xf5f2ec, 0x101214, 2), C('グレー', 0x8a9098, 0xf4f1ec, 0x4a5058, 2), C('赤白', 0xc47040, 0xf6f1ea, 0x8a4020, 2)] },
  { name: 'ダルメシアン', head: 2, muzzle: 1.0, mW: 0.8, ear: 1, eS: 1.15, body: 1.12, chest: 0.95, leg: 1.05, tail: 2, fluff: 0.1, beard: 0, wrinkle: 0, size: 2,
    colors: [C('白黒斑', 0xf7f4ef, 0x1a1a1c, 0xd8d2c8, 3), C('レバー斑', 0xf6f1ea, 0x8a4030, 0xe0d4c6, 3)] },
  { name: 'ビーグル', head: 1, muzzle: 1.0, mW: 0.75, ear: 1, eS: 1.55, body: 1.15, chest: 0.95, leg: 0.85, tail: 1, fluff: 0.2, beard: 0, wrinkle: 0, size: 1,
    colors: [C('トライカラー', 0x2c2c30, 0xf6f3ee, 0xc46a30, 4), C('レモン', 0xf2e2b8, 0xfaf6ee, 0xd8c090, 9)] },
  { name: 'パグ', head: 3, muzzle: 0.32, mW: 1.05, ear: 1, eS: 0.7, body: 1.0, chest: 1.1, leg: 0.7, tail: 0, fluff: 0.05, beard: 0, wrinkle: 1, size: 1,
    colors: [C('フォーン', 0xe0b888, 0x1a1a1c, 0xc09060, 2), C('黒', 0x1c1c1e, 0x2e2e32, 0x101012, 0)] },
  { name: 'シーズー', head: 3, muzzle: 0.36, mW: 0.9, ear: 1, eS: 1.5, body: 1.0, chest: 0.9, leg: 0.62, tail: 4, fluff: 1.2, beard: 1, wrinkle: 0.3, size: 0,
    colors: [C('金白', 0xe0a850, 0xf7f4ee, 0xb07830, 9), C('黒白', 0x1e1e22, 0xf6f3ee, 0x121214, 9)] },
  { name: 'マルチーズ', head: 2, muzzle: 0.55, mW: 0.6, ear: 1, eS: 1.4, body: 0.95, chest: 0.8, leg: 0.7, tail: 4, fluff: 1.25, beard: 0, wrinkle: 0, size: 0,
    colors: [C('白', 0xf8f6f2, 0xffffff, 0xe8e4de, 0)] },
  { name: 'パピヨン', head: 0, muzzle: 0.7, mW: 0.55, ear: 3, eS: 1.85, body: 0.95, chest: 0.75, leg: 0.8, tail: 4, fluff: 0.45, beard: 0, wrinkle: 0, size: 0,
    colors: [C('白茶', 0xf6f3ee, 0xc47040, 0xe0d8ce, 9), C('白黒', 0xf7f4ef, 0x1c1c20, 0xd8d4cc, 9)] },
  { name: 'ドーベルマン', head: 1, muzzle: 1.2, mW: 0.7, ear: 0, eS: 1.15, body: 1.15, chest: 1.0, leg: 1.15, tail: 3, fluff: 0.05, beard: 0, wrinkle: 0, size: 3,
    colors: [C('黒タン', 0x141416, 0xc48448, 0x0a0a0c, 5), C('赤タン', 0x8a2e28, 0xd8a060, 0x5a1c18, 5)] },
  { name: 'ジャーマンシェパード', head: 1, muzzle: 1.2, mW: 0.72, ear: 0, eS: 1.3, body: 1.18, chest: 1.0, leg: 1.08, tail: 1, fluff: 0.4, beard: 0, wrinkle: 0, size: 3,
    colors: [C('ブラックタン', 0x1a1a1c, 0xc48a46, 0x101012, 5), C('セーブル', 0xb08048, 0x2a241c, 0x6a5030, 8)] },
  { name: 'ボーダーコリー', head: 0, muzzle: 1.0, mW: 0.7, ear: 2, eS: 1.15, body: 1.12, chest: 0.9, leg: 1.0, tail: 4, fluff: 0.55, beard: 0, wrinkle: 0, size: 2,
    colors: [C('黒白', 0x16181c, 0xf6f4f0, 0x0e1014, 9), C('レッド', 0xc45a30, 0xf4f0ea, 0x8a3818, 9)] },
  { name: 'サモエド', head: 0, muzzle: 0.9, mW: 0.75, ear: 0, eS: 1.05, body: 1.1, chest: 1.05, leg: 1.0, tail: 0, fluff: 1.2, beard: 0, wrinkle: 0, size: 2,
    colors: [C('白', 0xf7f5f1, 0xfffdf8, 0xe6e2da, 0), C('クリーム', 0xf0e0c4, 0xfaf3e6, 0xd8c4a4, 0)] },
  { name: 'グレートデーン', head: 2, muzzle: 1.15, mW: 0.9, ear: 2, eS: 1.2, body: 1.2, chest: 1.15, leg: 1.35, tail: 2, fluff: 0.08, beard: 0, wrinkle: 0, size: 3,
    colors: [C('ハーレクイン', 0xf4f1ec, 0x1a1a1e, 0xd0ccc4, 9), C('フォーン', 0xd8a878, 0x1c1c1e, 0xb08050, 2), C('ブルー', 0x6a7078, 0xb0b6be, 0x3a4048, 0)] },
  { name: 'グレーハウンド', head: 1, muzzle: 1.45, mW: 0.55, ear: 2, eS: 0.85, body: 1.25, chest: 0.85, leg: 1.4, tail: 2, fluff: 0.05, beard: 0, wrinkle: 0, size: 3,
    colors: [C('ブルー', 0x8a9098, 0xf2f0ec, 0x5a6068, 0), C('ブリンドル', 0x8a6844, 0xd8c4a8, 0x3a2c20, 7), C('黒', 0x1a1a1c, 0x2e2e32, 0x101012, 0)] },
  { name: 'シュナウザー', head: 2, muzzle: 0.85, mW: 0.8, ear: 2, eS: 1.05, body: 1.05, chest: 0.95, leg: 0.9, tail: 3, fluff: 0.45, beard: 1, wrinkle: 0, size: 1,
    colors: [C('ソルトペッパー', 0xb0b4b8, 0x4a4e52, 0x8a9094, 7), C('黒', 0x1c1c1e, 0x3a3a3e, 0x101012, 0)] },
  { name: 'ブルドッグ', head: 3, muzzle: 0.34, mW: 1.25, ear: 2, eS: 0.75, body: 1.1, chest: 1.35, leg: 0.62, tail: 3, fluff: 0.08, beard: 0, wrinkle: 1, size: 2,
    colors: [C('ホワイト', 0xf3efe8, 0xfffaf4, 0xddd6cc, 0), C('フォーン', 0xd8a878, 0xf0dcc4, 0xa87848, 2), C('ブリンドル', 0x7a5a40, 0xd0b898, 0x3a2c20, 7)] },
  { name: 'セントバーナード', head: 2, muzzle: 0.9, mW: 1.1, ear: 1, eS: 1.35, body: 1.25, chest: 1.3, leg: 1.05, tail: 4, fluff: 0.75, beard: 0, wrinkle: 0.25, size: 3,
    colors: [C('赤白', 0xc45c30, 0xf6f3ee, 0x8a3418, 4)] },
  { name: 'バーニーズ', head: 2, muzzle: 0.95, mW: 0.9, ear: 1, eS: 1.25, body: 1.15, chest: 1.15, leg: 1.0, tail: 4, fluff: 0.7, beard: 0, wrinkle: 0, size: 3,
    colors: [C('トライカラー', 0x1a1c20, 0xf5f2ec, 0xc46a32, 4)] },
  { name: 'アフガンハウンド', head: 1, muzzle: 1.35, mW: 0.5, ear: 1, eS: 1.6, body: 1.15, chest: 0.8, leg: 1.3, tail: 4, fluff: 1.15, beard: 0, wrinkle: 0, size: 3,
    colors: [C('クリーム', 0xf0dcc0, 0xfaf3e6, 0xd0b48c, 0), C('黒', 0x1c1c1e, 0x323236, 0x101012, 0), C('レッド', 0xc46840, 0xe8b898, 0x8a4024, 0)] },
  { name: 'チャウチャウ', head: 2, muzzle: 0.7, mW: 0.85, ear: 0, eS: 0.7, body: 1.1, chest: 1.15, leg: 0.85, tail: 0, fluff: 0.9, beard: 0, wrinkle: 0.2, size: 2,
    colors: [C('赤', 0xc45a32, 0xe09870, 0x8a3418, 0), C('黒', 0x1a1a1c, 0x2e2e32, 0x101012, 0), C('シナモン', 0xc48858, 0xe8c098, 0x8a5830, 0)] },
  { name: 'シャーペイ', head: 3, muzzle: 0.48, mW: 0.95, ear: 1, eS: 0.55, body: 1.08, chest: 1.1, leg: 0.8, tail: 0, fluff: 0.1, beard: 0, wrinkle: 1, size: 2,
    colors: [C('フォーン', 0xd8a878, 0xf0d8b8, 0xa07848, 0), C('黒', 0x1c1c1e, 0x323236, 0x101012, 0)] },
  { name: '豆柴', head: 0, muzzle: 0.85, mW: 0.8, ear: 0, eS: 1.2, body: 0.95, chest: 0.9, leg: 0.78, tail: 0, fluff: 0.4, beard: 0, wrinkle: 0, size: 0,
    colors: [C('赤', 0xc85e2e, 0xf4efe6, 0x8a3818, 1), C('黒', 0x1a1a1c, 0xf3efe8, 0x101012, 1)] },
  { name: 'ボストンテリア', head: 3, muzzle: 0.42, mW: 0.85, ear: 3, eS: 1.35, body: 1.0, chest: 1.0, leg: 0.85, tail: 3, fluff: 0.05, beard: 0, wrinkle: 0.2, size: 1,
    colors: [C('黒白', 0x1a1a1e, 0xf6f4f0, 0x101014, 9)] },
  { name: 'キャバリア', head: 3, muzzle: 0.5, mW: 0.75, ear: 1, eS: 1.6, body: 1.05, chest: 0.9, leg: 0.75, tail: 4, fluff: 0.55, beard: 0, wrinkle: 0, size: 1,
    colors: [C('ブレンハイム', 0xf6f3ee, 0xc45048, 0xe8e0d6, 9), C('トライ', 0x2a2a2e, 0xf5f2ec, 0xc45a30, 4)] },
  { name: 'シェットランドシープドッグ', head: 1, muzzle: 0.95, mW: 0.6, ear: 2, eS: 0.95, body: 1.05, chest: 0.85, leg: 0.9, tail: 4, fluff: 0.95, beard: 0, wrinkle: 0, size: 1,
    colors: [C('セーブル', 0xc48a40, 0xf6f1e8, 0x6a4828, 8), C('トライ', 0x1c1e22, 0xf4f1ea, 0xc47038, 4)] },
  { name: 'ボルゾイ', head: 1, muzzle: 1.55, mW: 0.48, ear: 2, eS: 1.1, body: 1.2, chest: 0.8, leg: 1.38, tail: 2, fluff: 0.45, beard: 0, wrinkle: 0, size: 3,
    colors: [C('白', 0xf6f4f0, 0xfffaf6, 0xe4e0d8, 0), C('ゴールド', 0xe0b070, 0xf6e6cc, 0xb08040, 0)] },
  { name: 'ジャックラッセル', head: 0, muzzle: 0.85, mW: 0.7, ear: 1, eS: 1.1, body: 1.05, chest: 0.85, leg: 0.82, tail: 3, fluff: 0.15, beard: 0, wrinkle: 0, size: 0,
    colors: [C('白茶', 0xf7f4ef, 0xc45a28, 0xe0d8ce, 9), C('白黒', 0xf6f3ee, 0x1a1a1e, 0xd8d4cc, 9)] },
  { name: 'ロットワイラー', head: 2, muzzle: 0.9, mW: 1.05, ear: 1, eS: 1.05, body: 1.12, chest: 1.25, leg: 0.95, tail: 3, fluff: 0.08, beard: 0, wrinkle: 0, size: 3,
    colors: [C('黒タン', 0x141416, 0xc48440, 0x0c0c0e, 5)] },
  { name: 'ペキニーズ', head: 3, muzzle: 0.3, mW: 1.0, ear: 1, eS: 1.2, body: 1.05, chest: 1.0, leg: 0.48, tail: 4, fluff: 1.05, beard: 0, wrinkle: 0.4, size: 0,
    colors: [C('金', 0xe0a040, 0xf6e0b0, 0xa86820, 0), C('白', 0xf7f4ef, 0xfffaf6, 0xe6e0d6, 0)] },
  { name: 'ヨークシャーテリア', head: 0, muzzle: 0.6, mW: 0.5, ear: 0, eS: 1.15, body: 0.9, chest: 0.7, leg: 0.7, tail: 3, fluff: 1.1, beard: 1, wrinkle: 0, size: 0,
    colors: [C('青茶', 0x3a4558, 0xc48a48, 0x242c38, 5)] },
];

const SIZE_SCALE = [0.72, 0.9, 1.05, 1.28];

function h32(n) {
  n = (n ^ 61) ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d);
  n ^= n >>> 15;
  return n >>> 0;
}

export const BREED_N = BREEDS.length;

export function dogKind(id) {
  return h32((id | 0) * 29 + 7) % DOG_N;
}

function decode(kind) {
  kind = ((kind % DOG_N) + DOG_N) % DOG_N;
  const bi = kind % BREED_N;
  const rest = Math.floor(kind / BREED_N);
  const b = BREEDS[bi];
  const col = b.colors[rest % b.colors.length];
  const micro = Math.floor(rest / b.colors.length);
  const j = (micro % 5) - 2;
  const clamp = (v, a, c) => Math.max(a, Math.min(c, v));
  return {
    kind, bi, b, col, j,
    muzzle: clamp(b.muzzle * (1 + j * 0.04), 0.28, 1.7),
    leg: clamp(b.leg * (1 + ((micro >> 2) % 3 - 1) * 0.05), 0.34, 1.5),
    fluff: clamp(b.fluff + ((micro >> 3) % 3 - 1) * 0.08, 0, 1.45),
    body: clamp(b.body * (1 + (micro % 3 - 1) * 0.04), 0.85, 1.6),
    sizeJ: (micro % 3) - 1,
  };
}

export function dogInfo(kind) {
  const d = decode(kind);
  const b = d.b;
  const no = d.kind + 1;
  const sizes = ['豆', '小', '中', '大'];
  const ears = ['立ち耳', 'たれ耳', '半たれ耳', 'コウモリ耳', '飾り耳'];
  const tails = ['巻き尾', '鎌尾', '差し尾', '短い尾', '飾り尾', 'カワウソ尾'];
  const name = `${b.name}（${d.col.name}）`;
  const label = `No.${String(no).padStart(4, '0')} ${name}・${sizes[b.size]}`;
  const earCode = b.ear * 10 + b.eS;
  const tailCode = b.tail * 10 + d.fluff;
  const propW = b.head + b.beard * 10 + (b.wrinkle > 0.5 ? 20 : 0);
  return {
    id: d.kind, no, name, label, family: '犬',
    pat: d.col.pat, pattern: d.col.name,
    key: d.col.pat,
    sc: 1, am: 0.4 + d.fluff * 0.2, sd: (d.kind % 97) * 0.37,
    accMask: 0, accCol: d.kind % 12,
    c1: d.col.c1, c2: d.col.c2, c3: d.col.c3,
    ear: b.eS, tail: 0.8 + (b.tail === 3 ? 0.35 : 0.9), width: b.chest,
    breed: b.name, earName: ears[b.ear] || ears[0], tailName: tails[b.tail] || tails[0], sizeName: sizes[b.size],
    muzzle: d.muzzle, mW: b.mW, earCode, leg: d.leg, tailCode,
    bodyL: d.body, chest: b.chest, fluff: d.fluff, propW,
    scale: SIZE_SCALE[b.size] * (1 + d.sizeJ * 0.04),
  };
}

export function dogScale(id) {
  return dogInfo(dogKind(id)).scale;
}

/** 固定カメラで輪郭が読める倍率。猫は犬のちょうど半分。ボスはこの値を使わず従来の巨大さ。 */
const READ_SCALE = 2.2;
export function fighterScale(id, isDog) {
  const s = dogScale(id) * READ_SCALE;
  return isDog ? s : s * 0.5;
}

/** 図鑑シート用。犬種の代表（毛色0）を先頭から。 */
export function breedSample(i) {
  const n = ((i % BREED_N) + BREED_N) % BREED_N;
  return dogInfo(n);
}
