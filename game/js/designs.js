// 猫ベンチ — 3000 種類のデザインカタログ（決定的・手続き生成）。
// 各デザイン = 「柄グループ」× 厳選パレット × スケール × 量 × 白斑 × しっぽ飾り。ルール上、すべて自然で可愛い組み合わせだけ。
// 本家ねこ柄 46% / どうぶつ柄 30% / 図形・和柄 16% / SF柄 8%。
export const DESIGN_N = 3000;
export const FAMILY_N = { real: 1380, animal: 900, graphic: 480, scifi: 240 };
export const FAMILY_NAME = { real: 'ねこ柄', animal: 'どうぶつ柄', graphic: 'もよう柄', scifi: 'SF柄' };

// シェーダー柄ID（cats.js の GLSL と一致）
export const PAT = {
  SOLID: 1, MACKEREL: 2, CLASSIC: 3, SPOTTEDTABBY: 4, TICKED: 5, BICOLOR: 6, VAN: 7, CALICO: 8, TORTIE: 9, POINT: 10, SHADED: 11, HACHIWARE: 12,
  PANDA: 20, REDPANDA: 21, MASKBAND: 22, BACKSTRIPE: 23, BLOBS: 24, PIG: 25, EXTREM: 26, TIGER: 27, ZEBRA: 28, GIRAFFE: 29, SPOTS: 30, ROSETTE: 31,
  FOX: 34, SHIBA: 35, HUSKY: 36, CORGI: 37, CHIPMUNK: 38, HEDGEHOG: 39, ORCA: 42, PENGUIN: 43, BEAK: 44, OMBRE: 45, PEACOCK: 46, PARROT: 47, OWL: 48,
  CLOWN: 50, LADYBUG: 52, CHICK: 57, BANDS: 53, TURTLE: 55, SCALES: 56, COUNTER: 58,
  DOTS: 70, STRIPES: 71, GINGHAM: 72, TARTAN: 73, HEARTS: 74, STARS: 75, FLOWERS: 76, MOONS: 77, RAINBOW: 78, SEIGAIHA: 79, ASANOHA: 80, ICHIMATSU: 81, ARGYLE: 82, ZIGZAG: 83, CONFETTI: 84, CANDY: 85, SHIPPO: 86,
  SAKURA: 87, PAW: 88, CLOUD: 89, FISH: 90, SWEETS: 91, ROBOT: 100, CIRCUIT: 101, LEDCHEEK: 102, ASTRO: 103, MECHA: 104, HEXGRID: 105, HOLO: 106, GALAXY: 107, PLANET: 108, UFO: 109,
};

const WT_NAME = ['', 'くつした', 'タキシード', 'ハチワレ', 'ロケット', 'ぶち'];
const P = (label, c1, c2, c3) => ({ label, c1, c2, c3 });

/* ---------- ねこ（本物の毛色） ---------- */
const SOLIDP = [
  P('くろ', 0x3b3640, 0x57515c, 0x25222a), P('しろ', 0xf8f4ee, 0xffffff, 0xe6ddd2), P('はいいろ', 0x9aa2ad, 0xb9bfc8, 0x6f7783),
  P('シルバー', 0xcbd0d7, 0xe7eaee, 0x8f96a0), P('クリーム', 0xf4dcb6, 0xfbeed6, 0xd9b27f), P('オレンジ', 0xec9f58, 0xf7c995, 0xc9702f),
  P('ファーン', 0xdfc7a9, 0xefe0cd, 0xb59678), P('チョコ', 0x7d5848, 0x9c7766, 0x4c3329), P('シナモン', 0xc28a62, 0xdcae8c, 0x8d5b3c),
  P('ライラック', 0xc2b3be, 0xdacfd6, 0x948493), P('ゴールド', 0xeec47c, 0xf8dcaa, 0xc99543), P('ブラウン', 0xa98a66, 0xc7ad8d, 0x6e5337),
  P('セーブル', 0x65483c, 0x846456, 0x3a2a22),
];
const TABBYP = [
  P('ちゃトラ', 0xf0aa62, 0xc6692e, 0xf8d2a4), P('キジトラ', 0xb69b6e, 0x4a392b, 0xd6c3a0), P('サバトラ', 0xc4c9cf, 0x4f5359, 0xe4e7ea),
  P('ブルータビー', 0xa9b0ba, 0x687079, 0xcdd3da), P('クリームトラ', 0xf6e3c2, 0xdcb083, 0xfcf1dc), P('チョコトラ', 0xa4806a, 0x5d4034, 0xcbb09b),
  P('シナモントラ', 0xcf976c, 0x9b603d, 0xe8c4a4), P('ゴールデントラ', 0xe9c37e, 0xb98a3f, 0xf6e1b4), P('グレートラ', 0x8d9199, 0x464a52, 0xb5b9bf),
];
const TICKEDP = [
  P('ルディ', 0xc9803f, 0x6d4326, 0xeabf8c), P('ソレル', 0xd69a68, 0x93573a, 0xf0cba9), P('ブルーティックド', 0xa7aeb8, 0x5f6772, 0xd0d5dc),
  P('ファーンティックド', 0xdcc3a2, 0x9a7e62, 0xf0e2cf), P('シルバーティックド', 0xc9ced4, 0x676c75, 0xe9ecef), P('チョコティックド', 0x9c7761, 0x5b3e30, 0xccb09d),
];
const BICP = [
  P('くろしろ', 0x3b3640, 0x55505a, 0xf8f4ee), P('はいしろ', 0x9aa2ad, 0x7f8792, 0xf8f4ee), P('ちゃしろ', 0xec9f58, 0xd4833e, 0xf9f4ec),
  P('ブラウンしろ', 0xa98a66, 0x7d6346, 0xf8f4ee), P('クリームしろ', 0xf1d3a3, 0xe2bb82, 0xfbf6ee), P('ライラックしろ', 0xc2b3be, 0xa393a0, 0xf8f4ee),
  P('チョコしろ', 0x7d5848, 0x654435, 0xf8f4ee), P('シルバーしろ', 0xb7bdc6, 0x959ca8, 0xfaf7f2),
];
const CALIP = [
  P('みけ', 0xec9f58, 0x3b3640, 0xf9f4ec), P('みけ(うす)', 0xf4d3a0, 0x9aa2ad, 0xfaf6ee), P('みけ(チョコ)', 0xe69a5a, 0x7d5848, 0xf9f4ec),
  P('みけ(グレー)', 0xe9a867, 0x7b828d, 0xf9f4ec), P('みけ(ライラック)', 0xf2d7b0, 0xb4a5b1, 0xfaf6ee), P('みけ(ゴールド)', 0xeec47c, 0x8b6a4a, 0xf9f4ec),
];
const TORTIEP = [
  P('サビ', 0xeb9a52, 0x34303a, 0xf3dcb8), P('サビ(うす)', 0xf2d09a, 0x8f97a2, 0xf7e8cf), P('サビ(チョコ)', 0xe29a5c, 0x6d4a3a, 0xf3dcb8),
  P('サビ(ゴールド)', 0xeabf78, 0x5c4033, 0xf6e3bd), P('サビ(ライラック)', 0xeed2a8, 0xa99aa6, 0xf8ebd6), P('サビ(レッド)', 0xe98a4c, 0x4b4750, 0xf5deb8),
];
const POINTP = [
  P('シール', 0xf1e6d6, 0x5a4034, 0xe2d2bd), P('ブルーポイント', 0xf3f0ee, 0x8e98a8, 0xe3e1e1), P('チョコポイント', 0xf6ebde, 0x9c7664, 0xe7d9c8),
  P('ライラックポイント', 0xf5efee, 0xb5a5b3, 0xe6dfe0), P('フレームポイント', 0xf9ead8, 0xe49a57, 0xeedbc2), P('クリームポイント', 0xfbf2e2, 0xeccb9c, 0xf0e3cd),
  P('シナモンポイント', 0xf6e8da, 0xc58e68, 0xe9d8c4), P('ファーンポイント', 0xf8efe4, 0xd3b99d, 0xeadfd0), P('ブルーリンクス', 0xf1efee, 0x7f8a9b, 0xe2e0e0),
];
const SHADEDP = [
  P('シルバーシェード', 0x727782, 0xf1f3f5, 0x4d515a), P('ゴールデンシェード', 0xd9a455, 0xfff1d8, 0xa9772f), P('スモークブラック', 0x3b3640, 0xe7e5ea, 0x25222a),
  P('ブルースモーク', 0x8b94a1, 0xeff1f4, 0x606874), P('レッドシェード', 0xe39a58, 0xfce5c8, 0xb96e33), P('カメオ', 0xe8b894, 0xfdf1e6, 0xc58b66), P('チョコスモーク', 0x7d5848, 0xf0e6df, 0x523829),
];
const HACHIP = [
  P('ハチワレ(くろ)', 0x3b3640, 0x57515c, 0xf8f4ee), P('ハチワレ(ちゃ)', 0xec9f58, 0xc9702f, 0xf9f4ec), P('ハチワレ(はい)', 0x9aa2ad, 0x737b86, 0xf8f4ee),
  P('ハチワレ(ブラウン)', 0xa98a66, 0x6e5337, 0xf8f4ee), P('ハチワレ(チョコ)', 0x7d5848, 0x4c3329, 0xf8f4ee), P('ハチワレ(ライラック)', 0xc2b3be, 0x948493, 0xf8f4ee),
];

/* ---------- どうぶつ ---------- */
const PANDAP = [
  P('パンダ', 0x2f2b30, 0x2f2b30, 0xfbf8f3), P('ブラウンパンダ', 0x7a5a48, 0x7a5a48, 0xf6ecdc), P('ブルーパンダ', 0x7f93b8, 0x7f93b8, 0xf7f9fc),
  P('ピンクパンダ', 0xe79db4, 0xe79db4, 0xfff7f9), P('ミントパンダ', 0x7fc0aa, 0x7fc0aa, 0xf6fdf9), P('グレーパンダ', 0x6d7078, 0x6d7078, 0xf8f8f8),
];
const REDPANDAP = [P('レッサーパンダ', 0xd2692f, 0x4a2b22, 0xfbf3ea), P('レッサーパンダ(うす)', 0xe39055, 0x6b4332, 0xfdf5ec), P('レッサーパンダ(こい)', 0xb9501f, 0x3a2019, 0xf8ece0), P('レッサーパンダ(ミルク)', 0xeab88c, 0x8a5e46, 0xfffaf2)];
const MASKP = [
  P('アライグマ', 0x9a9ca3, 0x3d3a40, 0xf3f1ee), P('タヌキ', 0x9a7b5e, 0x3c2f2a, 0xefe3d1), P('アライグマ(シルバー)', 0xbfc3ca, 0x55525b, 0xf8f7f6),
  P('アライグマ(ブラウン)', 0xa88a6f, 0x4b3b33, 0xf2e8da), P('タヌキ(ミルク)', 0xcaa986, 0x5a463a, 0xf8f0e4), P('アライグマ(ブルー)', 0x8c99ad, 0x434858, 0xf4f4f6),
];
const SKUNKP = [P('スカンク', 0x3b3640, 0x3b3640, 0xfaf7f3), P('スカンク(ブラウン)', 0x6b4a3b, 0x6b4a3b, 0xf8efe3), P('スカンク(ブルー)', 0x6d7fa6, 0x6d7fa6, 0xf6f8fb), P('スカンク(ピンク)', 0xd98fab, 0xd98fab, 0xfff4f7)];
const COWP = [
  P('ウシ', 0x34303a, 0x6a5547, 0xfbf8f3), P('ウシ(ブラウン)', 0x9a6a4a, 0x5d3f2d, 0xfbf6ee), P('ウシ(いちご)', 0xf0a2b6, 0xd9798f, 0xfffaf8),
  P('ウシ(ブルー)', 0x8fa5c6, 0x5f7596, 0xfbfcff), P('ウシ(ミント)', 0x9bd1bc, 0x6aa992, 0xfbfffc), P('ウシ(キャラメル)', 0xd0955c, 0x8b5a34, 0xfdf7ee),
];
const PIGP = [
  P('ブタ', 0xee9aae, 0xd9809a, 0xfbc4cf), P('ブタ(うす)', 0xf5b6c4, 0xe496aa, 0xfdd7de), P('ブタ(くろぶち)', 0xf2a9bb, 0x4b4650, 0xfbc4cf), P('ブタ(ももいろ)', 0xf5b6b0, 0xe08a8a, 0xfde0d8),
];
const SHEEPP = [
  P('ヒツジ', 0xf4ead6, 0x5a4a44, 0xfdf6e6), P('ヒツジ(しろ)', 0xfbf8f2, 0x3f3a3f, 0xffffff), P('ヒツジ(ピンク)', 0xf8dce3, 0xb8909a, 0xfde8ec),
  P('ヒツジ(ブルー)', 0xdfeaf7, 0x8896ab, 0xeef5fc), P('ヤギ', 0xe9ddc6, 0x7d6753, 0xf9f2e3), P('ラマ', 0xd5bd98, 0x7b624d, 0xf0e3cc),
];
const TIGERP = [
  P('トラ', 0xf0993f, 0x2f2523, 0xfdf3e4), P('ホワイトタイガー', 0xf7f2e8, 0x6e6a73, 0xffffff), P('ブルータイガー', 0x9fb9de, 0x3b4d73, 0xf2f7ff),
  P('ゴールデンタイガー', 0xf1c774, 0x7a4a2c, 0xfff2d4), P('ピンクタイガー', 0xf3adbf, 0x8b4a5f, 0xfff0f4), P('ミントタイガー', 0xa6dcc3, 0x3d6b5b, 0xf1fffa),
];
const ZEBRAP = [
  P('シマウマ', 0xf8f5ee, 0x2b2830, 0xfffdf8), P('シマウマ(ブラウン)', 0xf3e6cf, 0x6b4a36, 0xfffaf0), P('シマウマ(ブルー)', 0xf3f8ff, 0x5a77a8, 0xffffff),
  P('シマウマ(ピンク)', 0xfff3f6, 0xd0708f, 0xffffff), P('シマウマ(ミント)', 0xf3fffa, 0x4fa68a, 0xffffff), P('シマウマ(パープル)', 0xf7f3ff, 0x7c68b8, 0xffffff),
];
const GIRAFFEP = [
  P('キリン', 0xf3d89a, 0xa8682f, 0xfff0cc), P('キリン(うす)', 0xf8e7b8, 0xc98b4e, 0xfff6dc), P('キリン(ミルク)', 0xf6ecd8, 0xb58a5b, 0xfffaf0),
];
const DALP = [P('ダルメシアン', 0xfbf8f3, 0x2b2830, 0xfffdf8), P('ダルメシアン(レバー)', 0xfbf6ee, 0x7a4a36, 0xfffdf8), P('ダルメシアン(ブルー)', 0xf6fafe, 0x5f78a6, 0xffffff), P('ダルメシアン(ピンク)', 0xfff6f8, 0xd8758f, 0xffffff)];
const CHEETAHP = [P('チーター', 0xe9c07a, 0x4a372a, 0xf8e8c8), P('チーター(うす)', 0xf1d6a0, 0x6d5543, 0xfcf0d8), P('チーター(ゴールド)', 0xeab85e, 0x5a3f2c, 0xfaeacb), P('チーター(ミルク)', 0xf0dfc2, 0x8b6c58, 0xfdf6e8)];
const FAWNP = [P('こじか', 0xb98558, 0xfaf3e8, 0xf5e8d4), P('こじか(うす)', 0xd2a678, 0xfffaf0, 0xf8eedb), P('こじか(ピンク)', 0xe4aa9a, 0xfff5ee, 0xfae7de), P('こじか(こい)', 0xa06f45, 0xf7efe2, 0xeadcc6)];
const SEALP = [P('ゴマフアザラシ', 0xc9ced6, 0x4a4f5a, 0xeef1f4), P('アザラシ(しろ)', 0xeef1f4, 0x7b828d, 0xfafbfc), P('アザラシ(ブルー)', 0xaebdd2, 0x56657c, 0xe6edf6), P('アザラシ(ピンク)', 0xe4cfd6, 0x8a6c78, 0xf8eef1)];
const WSHARKP = [P('ジンベエザメ', 0x5f86ad, 0xf4f8fb, 0xcfe0ef), P('ジンベエザメ(うす)', 0x86a9c9, 0xfbfdff, 0xdfeaf5), P('ジンベエザメ(ミント)', 0x6ab0a2, 0xf6fffc, 0xd3efe8), P('ジンベエザメ(パープル)', 0x8a82b9, 0xf8f6ff, 0xe0dcf3)];
const FROGP = [P('ヤドクガエル', 0x4aa6b8, 0xf4cf4a, 0xbfe8ee), P('ヤドクガエル(きいろ)', 0xf2d34f, 0x2e3a4a, 0xfcf0b8), P('アマガエル', 0x8fcf6a, 0xf8fff0, 0xe3f6d4), P('ヤドクガエル(あか)', 0xe5604f, 0x3a2f35, 0xf7c1b8)];
const GECKOP = [P('ヒョウモントカゲモドキ', 0xf2cf72, 0x7a5236, 0xfbeab8), P('トカゲ(ミルク)', 0xf8e4b0, 0x9a7050, 0xfdf3d4), P('トカゲ(オレンジ)', 0xf0a55a, 0x6d4630, 0xf9d9a8), P('トカゲ(ピンク)', 0xf2c4b8, 0x8f6a62, 0xfbe4de)];
const LEOP = [P('ヒョウ', 0xe8bd72, 0x3b2d27, 0xf9e8c6), P('ヒョウ(うす)', 0xf0d19a, 0x5b463a, 0xfcf1d8), P('ヒョウ(ゴールド)', 0xe7b24f, 0x4a3326, 0xf8e3b8), P('ヒョウ(ミルク)', 0xf1dec0, 0x7d6150, 0xfdf6e8)];
const SNOWLP = [P('ユキヒョウ', 0xdfe2e6, 0x5f646d, 0xfafbfc), P('ユキヒョウ(ブルー)', 0xc7d3e2, 0x4c5a70, 0xf3f7fb), P('ユキヒョウ(クリーム)', 0xeae4d6, 0x75685a, 0xfbf8f0), P('ユキヒョウ(ピンク)', 0xe9d6dc, 0x7b6470, 0xfaf1f4)];
const JAGP = [P('ジャガー', 0xe0a04c, 0x2e2420, 0xf7dfae), P('ジャガー(ブラック)', 0x4b4650, 0x1f1c22, 0x6d6672), P('ジャガー(うす)', 0xeabf78, 0x4a3a30, 0xfae9c4), P('ジャガー(ミルク)', 0xefd6a8, 0x6d5646, 0xfcf1d8)];
const FOXP = [P('キツネ', 0xe8873e, 0x3a2b26, 0xfdf4e8), P('キツネ(うす)', 0xf0a868, 0x6b4a3c, 0xfffaf2), P('キツネ(ぎん)', 0xa8aab2, 0x2f2d33, 0xf6f6f6), P('キツネ(ゴールド)', 0xeab062, 0x5a4033, 0xfdf3e0), P('キツネ(ピンク)', 0xf0a89a, 0x7b5050, 0xfff4f0)];
const SHIBAP = [P('しば', 0xe0954f, 0xfdf3e4, 0xfaecd6), P('しば(くろ)', 0x3f3a41, 0xd9a774, 0xf0e4d0), P('しば(しろ)', 0xf8f3ea, 0xfaecd6, 0xffffff), P('しば(ごま)', 0xb88a5c, 0xf8ecd8, 0xefe0c8), P('しば(あか)', 0xd6773c, 0xfcefdc, 0xf9e8d0)];
const HUSKYP = [P('ハスキー', 0x7c828d, 0x4b4f58, 0xfbfbfb), P('ハスキー(くろ)', 0x3f3d46, 0x2a282e, 0xf8f8f8), P('ハスキー(あか)', 0xc9824a, 0x8c5230, 0xfdf6ec), P('ハスキー(ブルー)', 0x93a8c8, 0x5c6f90, 0xf8fbff), P('ハスキー(ピンク)', 0xe0a8b8, 0x9a6878, 0xfff8fa)];
const CORGIP = [P('コーギー', 0xe8a05a, 0xcf8340, 0xfdf6ea), P('コーギー(トライ)', 0xd09452, 0x3a312d, 0xfdf6ea), P('コーギー(レッド)', 0xd88a48, 0xb26a2c, 0xfdf4e6), P('コーギー(ゴールド)', 0xeeb870, 0xd69a50, 0xfef8ec), P('コーギー(ピンク)', 0xf0b4a0, 0xd8907c, 0xfff6f2)];
const CHIPP = [P('シマリス', 0xc79663, 0x4a3326, 0xf6ead6), P('シマリス(うす)', 0xdcb687, 0x6b4c38, 0xfbf2e2), P('シマリス(あか)', 0xd18652, 0x4d2f22, 0xf8e6cc), P('シマリス(グレー)', 0xaaa296, 0x4f4a48, 0xf1ece4)];
const HEDGEP = [P('ハリネズミ', 0x6f5a4c, 0xe6d5bd, 0xfaeedc), P('ハリネズミ(しろ)', 0xd8d0c2, 0xfffaf0, 0xfdf6e8), P('ハリネズミ(ピンク)', 0xb88a90, 0xf6dfe0, 0xfdeef0), P('ハリネズミ(アプリコット)', 0xc79a6c, 0xf6e2c4, 0xfcf0dc)];
const ORCAP = [P('シャチ', 0x2f2f38, 0x5d6068, 0xfafbfc), P('シャチ(ブルー)', 0x3d5a8a, 0x7f9ccc, 0xf6faff), P('シャチ(ピンク)', 0x8b5a73, 0xcc93ae, 0xfff6fa), P('シャチ(ミント)', 0x3f7a70, 0x86c2b6, 0xf5fffb)];
const PENGP = [P('ペンギン', 0x2f323c, 0xf0a63a, 0xfbfbfc), P('コウテイペンギン', 0x363a46, 0xf3c14a, 0xf9f9fa), P('ペンギン(ブルー)', 0x4a6a9a, 0xf4b24a, 0xf6faff), P('ペンギン(ピンク)', 0x8c5f79, 0xf6b25a, 0xfff7fa), P('ペンギン(ミント)', 0x4a8a80, 0xf4b64a, 0xf5fffb)];
const BEAKP = [P('ツノメドリ', 0x2c2f38, 0xf07a38, 0xfafbfc), P('オオハシ', 0x2b2a30, 0xf5a623, 0xfff2b0), P('オオハシ(あお)', 0x3b4a78, 0xf49a28, 0xfdeeb0), P('ツノメドリ(ピンク)', 0x7a5870, 0xf3894a, 0xfff6fa)];
const FLAMP = [P('フラミンゴ', 0xf6a1b0, 0xfcd2da, 0xe9708b), P('フラミンゴ(コーラル)', 0xf6a08a, 0xfdd8cc, 0xe6705a), P('フラミンゴ(うす)', 0xfbc2cd, 0xfeeaee, 0xf08aa0), P('フラミンゴ(ライラック)', 0xdcb0e2, 0xf5e4f8, 0xb97ac8)];
const BETTAP = [P('ベタ', 0x4a74d6, 0x8a5fd0, 0xe85aa8), P('ベタ(ピンク)', 0xf08cb8, 0xb487e8, 0x6aa4f0), P('ベタ(ミント)', 0x5cc7b0, 0x4a8ee0, 0xb48ae8), P('ベタ(サンセット)', 0xf4a04e, 0xe85a82, 0x8a5fd0)];
const GOLDP = [P('キンギョ', 0xf08a3c, 0xfbd4a8, 0xe85a2c), P('キンギョ(しろ)', 0xfbf3ea, 0xffffff, 0xf4a870), P('キンギョ(ピンク)', 0xf5a0a0, 0xfde0dc, 0xe6706a), P('キンギョ(さらさ)', 0xf4f0ea, 0xf08a3c, 0xe85a2c)];
const PEAP = [P('クジャク', 0x2f9aa8, 0x3a3f9a, 0xe6c04a), P('クジャク(みどり)', 0x4ab07c, 0x2a6f8a, 0xe8cf54), P('シロクジャク', 0xf6f6fa, 0x9aa6d8, 0xf3e29a), P('クジャク(むらさき)', 0x8a6fd0, 0x4a3f9a, 0xeccf6a)];
const PARROTP = [P('ルリコンゴウインコ', 0x3a8ad8, 0x3a8ad8, 0xf6d04a), P('コンゴウインコ', 0xe2483c, 0xf6d04a, 0x3a8ad8), P('セキセイインコ', 0x7acf6a, 0xf6e04e, 0x3a3a46), P('オカメインコ', 0xf4e48a, 0xe58a3c, 0xf8f6f0), P('インコ(ブルー)', 0x7ab4ea, 0xf8fcff, 0x3a4a8a)];
const OWLP = [P('フクロウ', 0xb08a64, 0x5d4636, 0xf3e4cc), P('シロフクロウ', 0xf3f1ec, 0x8b8782, 0xffffff), P('フクロウ(グレー)', 0x9a9aa2, 0x4d4d56, 0xf0eeea), P('フクロウ(ピンク)', 0xd8a8a8, 0x7d5a5a, 0xf8ecea), P('フクロウ(キャラメル)', 0xcf9a62, 0x6d4a30, 0xf6e6cc)];
const CLOWNP = [P('カクレクマノミ', 0xf27a28, 0x2a2428, 0xfbf8f4), P('クマノミ(うす)', 0xf6a35e, 0x4a3a3a, 0xfdfaf6), P('クマノミ(ピンク)', 0xf4a0a0, 0x7a4a5a, 0xfff8f8), P('クマノミ(きいろ)', 0xf5c23a, 0x5a4220, 0xfffaf0)];
const KOIP = [P('コイ(こうはく)', 0xf26a4a, 0xf6a24a, 0xfbf8f2), P('コイ(たんちょう)', 0xe83c3c, 0xd4a86a, 0xfbf8f2), P('コイ(さんけ)', 0xef6a44, 0x34303a, 0xfbf8f2), P('コイ(きんぎん)', 0xf2c25a, 0xd6a63a, 0xfdf9ee), P('コイ(あさぎ)', 0x6fa2cc, 0xf08a5a, 0xf6f8fa)];
const LADYP = [P('てんとう虫', 0xe5483c, 0x2b2830, 0xfbf4ea), P('てんとう虫(きいろ)', 0xf4c43c, 0x2b2830, 0xfff6d8), P('てんとう虫(ピンク)', 0xf08aa0, 0x4a2f3a, 0xfff2f6), P('てんとう虫(オレンジ)', 0xf08a3c, 0x2b2830, 0xfff0dc)];
const BEEP = [P('ミツバチ', 0xf6c93c, 0x34292a, 0xf6c93c), P('ミツバチ(うす)', 0xf9e08a, 0x5a4330, 0xf9e08a), P('ミツバチ(ピンク)', 0xf8b8c8, 0x5a3a48, 0xf8b8c8), P('マルハナバチ', 0xf3d34e, 0x2b2830, 0xf8f4ee)];
const SNAKEP = [P('ミルクヘビ', 0xe5604f, 0x2b2830, 0xf8e5a0), P('ヘビ(パステル)', 0xf4a0a8, 0x5a4a60, 0xfaf0c0), P('ヘビ(ミント)', 0x8fd0b4, 0x3a5a52, 0xf6f0c0), P('ヘビ(ブルー)', 0x8fb4e0, 0x3a4a6a, 0xf6f0c0)];
const TURTP = [P('ウミガメ', 0x8fb480, 0x7a5a34, 0xd9bd78), P('カメ(ミント)', 0x93d0b8, 0x4a8a78, 0xdff3e6), P('カメ(ピンク)', 0xf0b6b0, 0xb87a74, 0xf8e0d8), P('カメ(ゴールド)', 0xc9c47a, 0x8b6a34, 0xf0d994), P('カメ(ブルー)', 0x9ac0e0, 0x4a6f9a, 0xe0eef8)];
const SCALEP = [P('熱帯魚', 0x3ab6d8, 0x7ae0b4, 0xf0fbff), P('熱帯魚(ピンク)', 0xf08cb8, 0xf6c06e, 0xfff6fa), P('金色のうろこ', 0xe6bd5a, 0xf6e0a0, 0xfff6d8), P('熱帯魚(パープル)', 0x8a7ad8, 0xe8a0e0, 0xf8f4ff), P('マーメイド', 0x5ac8c0, 0xb48ae8, 0xf0fffe), P('熱帯魚(オレンジ)', 0xf29a4a, 0xf6d070, 0xfff8ee)];
const SHARKP = [P('サメ', 0x7f8ca0, 0x5d6a80, 0xf6f8fa), P('イルカ', 0x7ea8d0, 0x5a86b4, 0xf6fafe), P('サメ(ピンク)', 0xcf9aae, 0xa87088, 0xfff6f9), P('イルカ(ミント)', 0x7ec8b8, 0x58a898, 0xf6fffc), P('クジラ', 0x5c7aa6, 0x3f5a86, 0xeef4fb)];
const CHICKP = [P('ひよこ', 0xf8dc5a, 0xfbeaa0, 0xf2a43a), P('ひよこ(うす)', 0xfbea98, 0xfdf4c8, 0xf5b45a), P('ひよこ(ピンク)', 0xf8c0c8, 0xfde0e4, 0xf29a8a), P('ひよこ(みずいろ)', 0xb8dcf0, 0xe0f0fa, 0xf2b45a)];
const ARCP = [P('ホッキョクギツネ', 0xf1f4f8, 0xffffff, 0xcfd8e4), P('ホッキョクグマ', 0xf8f2e6, 0xffffff, 0xe4d8c4), P('ウサギ(しろ)', 0xfcf8f4, 0xffffff, 0xf4e4e4), P('ウサギ(ブルー)', 0xdce6f2, 0xf4f8fc, 0xb8c8dc)];
const OTTERP = [P('カワウソ', 0x8f6a52, 0xe6d3bb, 0x5e4132), P('コツメカワウソ', 0xb08a68, 0xf2e2cb, 0x72523c), P('ラッコ', 0x6a5448, 0xe9dccc, 0x3f3029), P('ビーバー', 0xa7794e, 0xe4cba8, 0x6a4a30)];

/* ---------- もよう（共通パレット：背景 / もよう / 差し色） ---------- */
const GP = [
  P(null, 0xfaf1e0, 0xf29bb0, 0xbfe0f2), P(null, 0xf9cfd9, 0xffffff, 0xf08fa8), P(null, 0xbfe0f2, 0xffffff, 0x7cc3ea), P(null, 0xc7ecd9, 0xffffff, 0x8fcfb0),
  P(null, 0xfbeeb0, 0xf29bb0, 0xffffff), P(null, 0xd9cdf0, 0xffffff, 0xa890e0), P(null, 0xfbd5bd, 0xffffff, 0xf4a6a0), P(null, 0xfaf7f2, 0xe85d63, 0xf2c14e),
  P(null, 0xfaf7f2, 0x37457a, 0x7cc3ea), P(null, 0x37457a, 0xfaf1e0, 0xf2c14e), P(null, 0xf4a6a0, 0xfaf7f2, 0xf2c14e), P(null, 0xa9cfa3, 0xfaf7f2, 0xf2c14e),
  P(null, 0xf2c14e, 0xfaf7f2, 0x37457a), P(null, 0xf08fa8, 0xfbeeb0, 0xffffff), P(null, 0x7cc3ea, 0xfaf7f2, 0xf9cfd9), P(null, 0xfaf1e0, 0x9b6a4a, 0xf2c14e),
  P(null, 0xf4a09a, 0xfaf7f2, 0xf2c14e), P(null, 0xfaf7f2, 0x6aa4d8, 0xf6a0b8), P(null, 0xf9e3d0, 0xe0788a, 0xa9cfa3), P(null, 0xdceaf6, 0x6a8ac8, 0xf6c0d0),
  P(null, 0xf7e9f4, 0xb07ad0, 0x7cc3ea), P(null, 0xfcefe0, 0xf29a52, 0xa9cfa3), P(null, 0xe6f2e0, 0x5aa86a, 0xf8e08a), P(null, 0xfaf7f2, 0x5a6070, 0xf4a0b0),
];
const SAKP = [P(null, 0xfaf1e0, 0xf4a7bb, 0xfff6f8), P(null, 0xfdeef2, 0xf08fa8, 0xffffff), P(null, 0xf4a7bb, 0xfff6f8, 0xe0788a), P(null, 0xe9f2e0, 0xf6b8c8, 0xa9cfa3), P(null, 0xdceaf6, 0xf8c4d2, 0xffffff), P(null, 0xf8e3d4, 0xf29aaf, 0xfff3ea), P(null, 0xfaf7f2, 0xf6a8bd, 0xa9cfa3)];
const WAGP = [
  P(null, 0xfaf1e0, 0xc0392b, 0x37457a), P(null, 0x37457a, 0xfaf7f2, 0xf2c14e), P(null, 0xf9cfd9, 0xfaf7f2, 0xc0392b), P(null, 0xfaf7f2, 0x37457a, 0xe85d63),
  P(null, 0xa9cfa3, 0xfaf7f2, 0x37457a), P(null, 0xf2c14e, 0x37457a, 0xfaf7f2), P(null, 0xdceaf6, 0x37457a, 0xf6a0b8), P(null, 0xe85d63, 0xfaf7f2, 0xf2c14e),
  P(null, 0x7cc3ea, 0xfaf7f2, 0x37457a), P(null, 0xd9cdf0, 0x5a4a98, 0xfaf7f2),
];
const SCIP_ROBOT = [P(null, 0xcfd6de, 0x7b8794, 0x62d6ff), P(null, 0xf0c6d4, 0x9a7a8a, 0xff7ac0), P(null, 0xbfe3d4, 0x6a8a80, 0x5ae0a0), P(null, 0xe8d29a, 0x9a8650, 0xffd05a), P(null, 0xaecbe6, 0x6a86a6, 0x6ab0ff), P(null, 0xeef1f4, 0x8a96a6, 0xff8a5a), P(null, 0xd8cdf0, 0x7a6a9a, 0xb48aff)];
// v39: 暗い地に光る線は「傷あと」に見えたので、明るいパステル地＋あざやかな線に
const SCIP_CIRCUIT = [P(null, 0xdfe8f8, 0x3aa8e8, 0xff7ac0), P(null, 0xf6e4ef, 0xe0559a, 0x3ac8e0), P(null, 0xdff4ec, 0x22b07a, 0x3aa8e8), P(null, 0xe9e2f8, 0x8a5ae0, 0x3ac8e0), P(null, 0xe4ecf8, 0xe0a020, 0x3aa8e8), P(null, 0xf8e8e0, 0xf07a4a, 0xe0559a)];
const SCIP_LED = [P(null, 0xeef1f4, 0xff7ac0, 0x62d6ff), P(null, 0xf6e9f0, 0x62d6ff, 0xff7ac0), P(null, 0xe6f2f0, 0xffd05a, 0x5ae0a0), P(null, 0xdceaf6, 0xff8a6a, 0xb48aff), P(null, 0xf0e8f8, 0x5ae0a0, 0xff7ac0), P(null, 0xfaf1e0, 0x62d6ff, 0xffd05a)];
const SCIP_ASTRO = [P(null, 0xf3f4f6, 0xf5833a, 0x62a4e6), P(null, 0xf6f2f8, 0xf06aa0, 0x62a4e6), P(null, 0xeef6f4, 0x4ac8a0, 0xf5833a), P(null, 0xf2f1ea, 0x5a7ad0, 0xf2c14e), P(null, 0xf8f0f0, 0xe0485c, 0x4a6ad0)];
const SCIP_MECHA = [P(null, 0xf3f4f6, 0x3a6ad8, 0xe0485c), P(null, 0xeef1f4, 0xf2c14e, 0x3a6ad8), P(null, 0xf6f0f2, 0xf06aa0, 0x62d6ff), P(null, 0xeef6f2, 0x4ac8a0, 0xf5833a), P(null, 0xf0f0f6, 0x7a5ad8, 0xffd05a), P(null, 0xf6f3ea, 0xe0485c, 0x3a3a46)];
const SCIP_HEX = [P(null, 0xe8f2f8, 0x62b4e6, 0x8a9ad6), P(null, 0xf3e8f4, 0xb48ad6, 0x62b4e6), P(null, 0xe8f4ee, 0x5ac8a0, 0x62b4e6), P(null, 0xfdeef2, 0xf08fb8, 0x62b4e6), P(null, 0xf6f1e0, 0xe8a850, 0x62b4e6), P(null, 0xeaf0fa, 0x8a7ad8, 0xf08fb8)];
const SCIP_HOLO = [P(null, 0xdcd0f4, 0xa0e0f4, 0xf6b8e0), P(null, 0xcfe8f6, 0xe6c0f4, 0xb8f4d8), P(null, 0xf4d8e8, 0xb8e4f6, 0xf4f0b0), P(null, 0xd8f4e8, 0xf4c0e0, 0xb8c8f6), P(null, 0xf2ecfa, 0xb0f0e6, 0xf6c0d8)];
// v39: まっ黒に近い地は顔がフードのように見えたので、夕焼け〜夜空のやさしい中間色に
const SCIP_GALAXY = [P(null, 0x6a62b8, 0xf8e8ff, 0xff8ac8), P(null, 0x4f6ab0, 0xf8f4d0, 0x62d6ff), P(null, 0x8a5ab0, 0xffe0f4, 0xb48aff), P(null, 0x4a82a0, 0xf0f8ff, 0x5ae0c0), P(null, 0x7a62a8, 0xfff0c0, 0xff9a8a), P(null, 0x5a68b8, 0xe8e0ff, 0xf0a0ff)];
const SCIP_PLANET = [P(null, 0xf3d8a8, 0xd8905a, 0xf8ecd0), P(null, 0xbfd8f2, 0x6a9ad8, 0xe8f2fc), P(null, 0xf3c0c8, 0xd8708a, 0xfce6ea), P(null, 0xc8e8d0, 0x6ab08a, 0xf0fcf2), P(null, 0xdccef0, 0x8a6ad0, 0xf4eefc), P(null, 0xf6e6a0, 0xe0a83a, 0xfdf6d4)];
const SCIP_UFO = [P(null, 0xcfd6de, 0x5ae0a0, 0xff7ac0), P(null, 0xdcd8f0, 0x62d6ff, 0xffd05a), P(null, 0xe6e8ee, 0xff7ac0, 0x62d6ff), P(null, 0xd0e6e0, 0xffd05a, 0xb48aff), P(null, 0xefe0e8, 0x5ae0ff, 0xff9a6a)];

// 軸: sc = もようの大きさ, am = もようの量・濃さ, wt = 白斑タイプ(0なし 1くつした 2タキシード 3ハチワレ 4ロケット 5ぶち), tip = しっぽ(0なし 1白 2くろ 3リング)
const lumS = (h) => ((h >> 16 & 255) * 0.2126 + (h >> 8 & 255) * 0.7152 + (h & 255) * 0.0722) / 255;
const LIGHT = (arr) => arr.filter((p) => lumS(p.c1) > 0.66);
const ZERO = [0];
const A = (sc, am, wt, tip) => ({ sc, am, wt: wt === ONE ? ZERO : wt, tip: tip === ONE ? ZERO : tip });
const ONE = [1];
const S3 = [0.82, 1.0, 1.28], S2 = [0.9, 1.2], S4 = [0.7, 0.9, 1.1, 1.35], A2 = [0.5, 0.8], A3 = [0.3, 0.6, 0.9], A3b = [0.4, 0.7, 1.0];
const WT_ALL = [0, 1, 2, 3, 4, 5], WT4 = [0, 1, 2, 4], WT3 = [0, 1, 2], WT5 = [0, 1, 2, 3, 5];

// グループ: [family, pat, 名前(null=パレット名), パレット, 軸, 重み, 名前サフィックス]
const G = (family, pat, name, pal, ax, w, suffix = '柄') => ({ family, pat, name, pal, ax, w, suffix });
const GROUPS = [
  // --- 本家ねこ柄 1380 ---
  G('real', PAT.SOLID, null, SOLIDP, A(ONE, A2, WT_ALL, [0, 1, 2]), 270, ''),
  G('real', PAT.MACKEREL, null, TABBYP, A(S3, A2, WT5, [0, 1, 2]), 190, ''),
  G('real', PAT.CLASSIC, null, TABBYP.slice(0, 7), A(S2, A2, WT4, [0, 1]), 100, ''),
  G('real', PAT.SPOTTEDTABBY, null, [TABBYP[0], TABBYP[1], TABBYP[2], TABBYP[4], TABBYP[5], TABBYP[7], TABBYP[3]], A(S3, A2, WT3, [0, 1]), 70, ''),
  G('real', PAT.TICKED, null, TICKEDP, A(ONE, A3b, WT3, [0, 1, 2]), 50, ''),
  G('real', PAT.BICOLOR, null, BICP, A(S3, A3, ONE, [0, 1, 2]), 110, ''),
  G('real', PAT.VAN, null, BICP, A(S2, A2, ONE, [0, 1, 2]), 60, ''),
  G('real', PAT.CALICO, null, CALIP, A(S4, A3, ONE, [0, 1, 2]), 150, ''),
  G('real', PAT.TORTIE, null, TORTIEP, A(S4, A2, [0, 1, 2, 3], [0, 1]), 110, ''),
  G('real', PAT.POINT, null, POINTP, A([0, 1], A3b, [0, 1, 3], ONE), 140, ''),
  G('real', PAT.SHADED, null, SHADEDP, A(S2, A3b, [0, 1], [0, 1]), 60, ''),
  G('real', PAT.HACHIWARE, null, HACHIP, A(S2, A3b, ONE, [0, 1, 2]), 70, ''),
  // --- どうぶつ 900 ---
  G('animal', PAT.PANDA, null, PANDAP, A(S2, A3b, ONE, ONE), 30),
  G('animal', PAT.REDPANDA, null, REDPANDAP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.MASKBAND, null, MASKP, A(S2, A3b, ONE, ONE), 30),
  G('animal', PAT.BACKSTRIPE, null, SKUNKP, A(S2, A3b, ONE, [0, 1]), 18),
  G('animal', PAT.BLOBS, null, COWP, A(S4, A3, ONE, ONE), 36),
  G('animal', PAT.PIG, null, PIGP, A(S3, A3, ONE, ONE), 20),
  G('animal', PAT.EXTREM, null, SHEEPP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.TIGER, null, TIGERP, A(S3, A2, ONE, [0, 1]), 36),
  G('animal', PAT.ZEBRA, null, ZEBRAP, A(S3, A2, ONE, ONE), 30),
  G('animal', PAT.GIRAFFE, null, GIRAFFEP, A(S3, A3, ONE, ONE), 24),
  G('animal', PAT.SPOTS, null, DALP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.SPOTS, null, CHEETAHP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.SPOTS, null, FAWNP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.SPOTS, null, SEALP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.SPOTS, null, WSHARKP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.SPOTS, null, FROGP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.SPOTS, null, GECKOP, A(S3, A3, ONE, ONE), 16),
  G('animal', PAT.ROSETTE, null, LEOP, A(S3, A2, ONE, [0, 1]), 22),
  G('animal', PAT.ROSETTE, null, SNOWLP, A(S3, A2, ONE, [0, 1]), 22),
  G('animal', PAT.ROSETTE, null, JAGP, A(S3, A2, ONE, [0, 1]), 20),
  G('animal', PAT.FOX, null, FOXP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.SHIBA, null, SHIBAP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.HUSKY, null, HUSKYP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.CORGI, null, CORGIP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.CHIPMUNK, null, CHIPP, A(S3, A2, ONE, ONE), 18),
  G('animal', PAT.HEDGEHOG, null, HEDGEP, A(S3, A2, ONE, ONE), 18),
  G('animal', PAT.ORCA, null, ORCAP, A(S2, A3b, ONE, ONE), 16),
  G('animal', PAT.PENGUIN, null, PENGP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.BEAK, null, BEAKP, A(S2, A3b, ONE, ONE), 16),
  G('animal', PAT.OMBRE, null, FLAMP, A(S2, A3b, ONE, ONE), 14),
  G('animal', PAT.OMBRE, null, BETTAP, A(S2, A3b, ONE, ONE), 14),
  G('animal', PAT.OMBRE, null, GOLDP, A(S2, A3b, ONE, ONE), 14),
  G('animal', PAT.PEACOCK, null, PEAP, A(S3, A3, ONE, ONE), 18),
  G('animal', PAT.PARROT, null, PARROTP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.OWL, null, OWLP, A(S3, A3, ONE, ONE), 24),
  G('animal', PAT.CLOWN, null, CLOWNP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.CALICO, null, KOIP, A(S3, A3, ONE, ONE), 24),
  G('animal', PAT.LADYBUG, null, LADYP, A(S3, A3, ONE, ONE), 20),
  G('animal', PAT.BANDS, null, BEEP, A(S3, A3, ONE, ONE), 14),
  G('animal', PAT.BANDS, null, SNAKEP, A(S3, A3, ONE, ONE), 14),
  G('animal', PAT.TURTLE, null, TURTP, A(S3, A3, ONE, ONE), 18),
  G('animal', PAT.SCALES, null, SCALEP, A(S3, A3, ONE, ONE), 24),
  G('animal', PAT.COUNTER, null, SHARKP, A(S2, A3b, ONE, ONE), 24),
  G('animal', PAT.CHICK, null, CHICKP, A(S2, A3b, ONE, ONE), 12),
  G('animal', PAT.SOLID, null, ARCP, A(S2, A3b, ONE, ONE), 10),
  G('animal', PAT.SOLID, null, OTTERP, A(S2, A3b, ONE, ONE), 10),
  // --- もよう（図形・和柄） 480 ---
  G('graphic', PAT.DOTS, '水玉', GP, A(S3, A3, ONE, ONE), 60),
  G('graphic', PAT.STRIPES, 'ボーダー', GP, A(S3, A2, ONE, ONE), 36),
  G('graphic', PAT.GINGHAM, 'ギンガムチェック', LIGHT(GP), A(S3, A2, ONE, ONE), 36),
  G('graphic', PAT.TARTAN, 'タータンチェック', LIGHT(GP), A(S3, A2, ONE, ONE), 30),
  G('graphic', PAT.HEARTS, 'ハート', GP, A(S3, A3, ONE, ONE), 36),
  G('graphic', PAT.STARS, '星', GP, A(S3, A3, ONE, ONE), 36),
  G('graphic', PAT.FLOWERS, 'おはな', GP, A(S3, A3, ONE, ONE), 20),
  G('graphic', PAT.SAKURA, 'さくら', SAKP, A(S3, A3, ONE, ONE), 20),
  G('graphic', PAT.MOONS, '月', GP, A(S3, A3, ONE, ONE), 24),
  G('graphic', PAT.RAINBOW, 'にじ', GP, A(S3, A2, ONE, ONE), 24),
  G('graphic', PAT.SEIGAIHA, '青海波', LIGHT(WAGP), A(S3, A2, ONE, ONE), 24),
  // v39: 細い線の和柄（麻の葉・七宝）・アーガイル・紙ふぶきの枠を、かわいいモチーフ柄に入れかえ（番号の範囲はそのまま）
  G('graphic', PAT.PAW, '肉球', GP, A(S3, A3, ONE, ONE), 24),
  G('graphic', PAT.ICHIMATSU, '市松', WAGP, A(S3, A2, ONE, ONE), 24),
  G('graphic', PAT.FISH, 'さかな', GP, A(S3, A3, ONE, ONE), 24),
  G('graphic', PAT.ZIGZAG, 'ジグザグ', GP, A(S3, A2, ONE, ONE), 24),
  G('graphic', PAT.SWEETS, 'おかし', GP, A(S3, A3, ONE, ONE), 24),
  G('graphic', PAT.CANDY, 'キャンディ', GP, A(S3, A2, ONE, ONE), 24),
  G('graphic', PAT.CLOUD, 'くも', GP, A(S3, A3, ONE, ONE), 20),
  // --- SF柄 240 ---
  G('scifi', PAT.ROBOT, 'ロボット', SCIP_ROBOT, A(S3, A3, ONE, ONE), 40),
  G('scifi', PAT.CIRCUIT, 'ネオン回路', SCIP_CIRCUIT, A(S3, A3, ONE, ONE), 30),
  G('scifi', PAT.LEDCHEEK, 'LEDほっぺ', SCIP_LED, A(S3, A3, ONE, ONE), 24),
  G('scifi', PAT.ASTRO, '宇宙飛行士', SCIP_ASTRO, A(S3, A3, ONE, ONE), 24),
  G('scifi', PAT.MECHA, 'メカ', SCIP_MECHA, A(S3, A3, ONE, ONE), 28),
  G('scifi', PAT.HEXGRID, 'サイバーハニカム', SCIP_HEX, A(S3, A3, ONE, ONE), 24),
  G('scifi', PAT.HOLO, 'ホログラム', SCIP_HOLO, A(S3, A3, ONE, ONE), 24),
  G('scifi', PAT.GALAXY, 'ぎんが', SCIP_GALAXY, A(S3, A3, ONE, ONE), 28),
  G('scifi', PAT.PLANET, 'わくせい', SCIP_PLANET, A(S3, A3, ONE, ONE), 20),
  G('scifi', PAT.UFO, 'UFO', SCIP_UFO, A(S3, A3, ONE, ONE), 18),
];

function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; }
function gcd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }

// 最大剰余法で家族ごとの枠をグループの重みに割り振る
function allocate(groups, total) {
  const sum = groups.reduce((a, g) => a + g.w, 0);
  const raw = groups.map((g) => g.w * total / sum);
  const n = raw.map(Math.floor);
  let rest = total - n.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < rest; k++) n[order[k][1]]++;
  return n;
}

const CAT = []; // id → { g, j }
let base = 0;
for (const fam of ['real', 'animal', 'graphic', 'scifi']) {
  const gs = GROUPS.filter((g) => g.family === fam);
  const ns = allocate(gs, FAMILY_N[fam]);
  gs.forEach((g, gi) => {
    g.n = ns[gi]; g.start = base;
    const ax = g.ax;
    g.cap = g.pal.length * ax.sc.length * ax.am.length * ax.wt.length * ax.tip.length;
    if (g.n > g.cap) throw new Error(`group capacity: ${g.name || g.pal[0].label} need ${g.n} cap ${g.cap}`);
    let s = Math.max(1, Math.round(g.cap * 0.6180339887)); while (gcd(s, g.cap) !== 1) s++;
    g.stride = s; g.off = hash(g.pat * 977 + g.start) % g.cap;
    for (let j = 0; j < g.n; j++) CAT.push({ g, j });
    base += g.n;
  });
}
if (CAT.length !== DESIGN_N) throw new Error('design count ' + CAT.length);

export const GROUP_LIST = GROUPS;

// v39: くびわ・すず・マフラー（首まわりのもの）は廃止。頭のかざり（リボン・ぼうし・おうかん）だけ残す。
// 抽選の重み表は据え置き（他の項目の乱数をずらさない）で、首もの枠は「なし」に読み替える。
const ACC_NAMES = ['', '', '', 'リボン', 'ぼうし', 'おうかん', 'リボン', 'ぼうし', '', 'おうかん'];
// accessory bitmask: 4 bow, 8 hat, 16 crown（1 collar / 2 bell / 32 scarf は使わない）
const ACC_MASK = [0, 0, 0, 4, 8, 16, 4, 8, 0, 16];
const ACC_W = [46, 10, 9, 9, 6, 4, 6, 3, 5, 2]; // ぼうし・おうかんは少なめ。半分近くは何もつけない
const ACC_TOTAL = ACC_W.reduce((a, b) => a + b, 0);
const ACC_COL = [0xe8453c, 0x3b82f6, 0xf59e0b, 0x10b981, 0xec4899, 0x8b5cf6, 0xf97316, 0x06b6d4, 0x84cc16, 0xef4444, 0x6366f1, 0xfacc15];

export const designs = (() => {
  const out = new Array(DESIGN_N);
  for (let id = 0; id < DESIGN_N; id++) {
    const { g, j } = CAT[id];
    const ax = g.ax;
    let v = (g.off + j * g.stride) % g.cap;
    const take = (n) => { const r = v % n; v = Math.floor(v / n); return r; };
    const pi = take(g.pal.length), sci = take(ax.sc.length), ami = take(ax.am.length), wti = take(ax.wt.length), tpi = take(ax.tip.length);
    const pal = g.pal[pi];
    const h = hash(id * 2654435 + 12345);
    const wt = ax.wt[wti], tip = ax.tip[tpi];
    let label = pal.label;
    if (g.name) label = g.name + g.suffix;
    else if (g.family === 'animal') label = pal.label + (pal.suf != null ? pal.suf : g.suffix);
    else if (g.family === 'real') label = pal.label + (WT_NAME[wt] ? '・' + WT_NAME[wt] : '') + (g.pat === PAT.SOLID ? 'ねこ' : '');
    let ar = (h >>> 3) % ACC_TOTAL, acc = 0; while (ar >= ACC_W[acc]) { ar -= ACC_W[acc]; acc++; }
    out[id] = {
      id, no: id + 1, family: g.family, pat: g.pat, label, name: label,
      c1: pal.c1, c2: pal.c2, c3: pal.c3,
      sc: ax.sc[sci], am: ax.am[ami], wt, tip, sd: ((h >>> 9) & 1023) / 1024,
      accMask: ACC_MASK[acc], accName: ACC_NAMES[acc], accCol: (h >>> 19) % ACC_COL.length,
      ear: 0.8 + ((h >>> 11) % 50) / 100, tail: 0.7 + ((h >>> 16) % 60) / 100, width: 0.92 + ((h >>> 22) % 18) / 100,
      sig: [g.pat, pal.c1, pal.c2, pal.c3, ax.sc[sci], ax.am[ami], wt, tip].join('|'),
    };
  }
  return out;
})();
export const ACC_COLORS = ACC_COL;
