// 猫ベンチ — タッチした猫が最接近でとる「かわいいポーズ」30種。
// 体の回転・ジャンプなどは描画行列に後がけ（正立・正面に戻る）、手足・顔・耳は cats.js の頂点シェーダ（静止ポーズ／モーション）と顔を切り替えて作る。
// 物理側（physics-core）は一切触らない。表示専用。
const TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (t, a, b) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); };          // smoothstep a→b
const env = (t, a, b, c, d) => sm(t, a, b) * (1 - sm(t, c, d));                                       // 立ち上がり・保持・戻り
const arc = (t, a, b) => { const x = cl((t - a) / (b - a)); return Math.sin(Math.PI * x); };       // a〜b の山（ジャンプ）
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; };

// 顔: 0にっこり 1ねむねむ 2びっくり 3＞＿＜ 4ドヤ 6ハート目 7キラキラ 8ウインク 10まる目 11てへぺろ 12うっとり 13くるくる 18あくび 20ほし目 21おおわらい 23キリッ 24あせあせ 25ぷくー 27ちゅー 33すいすい
// 静止ポーズ(cats.js POSES): 0おててあわせ 1ばんざい 2こたつまんまる 5てふり 6いないいないばー 7のびー 8おすわり 9あごてのせ 12かたあしピーン 13みみぺたん 16おじぎ 17うさぎさん 21まるまり 22ひこうき 24いねむり 27おすわりてふり 29のぞきこみ / 新: 30敬礼 31りょうて上げ
// モーション: 0いきする 1しっぽふりふり 2しっぽくるくる 3みみピクッ 4くびかしげ 12のびー 16ぶるぶる 17ダンス 18ふみふみ 24こうばこずわり 25おいでおいで 26ゆらゆら 28しっぽとみみ 29ドキドキ / 新: 50りょうてまねき 51ほっぺぷくー 53かたみみピクッ
// look: [[秒, 顔, モーション, 静止ポーズ], …]（その秒から有効）／ pops: [[秒, 記号], …] 画面にぽわっと出す／ key: 一覧画像用の見せ場の秒／ blink: ゆっくりまばたきを重ねる
export const SHOW_POSES = [
  { id: 'twirl', dur: 1.7, key: 0.62, // くるりん：正面を向いたまま一回転して、ウインク
    look: [[0, 0, 0, 8], [1.05, 8, 1, 8]], pops: [[1.1, '✨']],
    fn(u, o) { const s = sm(u, 0.2, 1.0); o.yaw = TAU * s; o.oy = 0.2 * arc(u, 0.2, 1.0); o.sy = 1 + 0.06 * arc(u, 0.2, 1.0); } },
  { id: 'pirouette', dur: 2.2, key: 0.9, // ピルエット：ばんざいでゆっくり1回転（v39: 2回転は速すぎて目が回るので1回転に）
    look: [[0, 7, 0, 1], [1.5, 0, 0, 8]], pops: [[1.5, '✨']],
    fn(u, o) { const s = sm(u, 0.15, 1.45); o.yaw = TAU * s; const e = env(u, 0.1, 0.4, 1.2, 1.6); o.oy = 0.14 * e; o.sy = 1 + 0.08 * e; o.sx = 1 - 0.04 * e; o.sz = o.sx; } },
  { id: 'glide', dur: 2.2, key: 0.7, // ひこうきすいー：ひこうきポーズで左右にかたむいて滑空（v39: さかさまになるバレルロールの代わり）
    look: [[0, 0, 0, 22], [0.3, 7, 0, 22], [1.8, 0, 0, 8]], pops: [[0.8, '♪']],
    fn(u, o, sg) { const e = env(u, 0.1, 0.4, 1.6, 2.0), a = TAU * u / 1.5; o.roll = -sg * 0.35 * Math.sin(a) * e; o.yaw = sg * 0.3 * Math.sin(a) * e; o.ox = 0.1 * sg * Math.sin(a) * e; o.oy = 0.1 * e + 0.03 * Math.sin(2 * a) * e; } },
  { id: 'wiggle', dur: 2.4, key: 0.55, // ふりふりダンス：おしりをふって左右にゆれる
    look: [[0, 7, 17, 8]], pops: [[0.4, '♪'], [1.4, '♪']],
    fn(u, o) { const e = env(u, 0, 0.25, 2.0, 2.4), a = TAU * 2.2 * u; o.roll = 0.3 * Math.sin(a) * e; o.ox = 0.1 * Math.sin(a * 0.5) * e; o.oy = 0.05 * Math.abs(Math.sin(a)) * e; o.yaw = 0.28 * Math.sin(a * 0.5) * e; } },
  { id: 'hops', dur: 2.2, key: 0.35, // ぴょんぴょん：うさぎさんで3回はねる
    look: [[0, 0, 0, 17]], pops: [],
    fn(u, o) { const e = env(u, 0, 0.1, 2.0, 2.2), h = Math.abs(Math.sin(Math.PI * u / 0.7)); o.oy = 0.34 * h * e; const sq = Math.pow(1 - h, 6) * e; o.sy = 1 + 0.1 * h * e - 0.14 * sq; o.sx = 1 / Math.sqrt(o.sy); o.sz = o.sx; } },
  { id: 'peekaboo', dur: 2.2, key: 0.6, // いないいないばあ：おててで顔をかくして、ばあっ！
    look: [[0, 0, 0, 6], [1.1, 21, 0, 1]], pops: [[1.12, '✨']],
    fn(u, o) { const hide = 1 - sm(u, 1.0, 1.1); o.pitch = 0.1 * hide; o.roll = 0.08 * Math.sin(u * 7) * hide; const b = env(u, 1.05, 1.18, 1.25, 1.75); o.oy = 0.14 * b; o.sx = o.sy = o.sz = 1 + 0.1 * b; } },
  { id: 'maneki', dur: 2.4, key: 0.9, // まねきねこ：右手でおいでおいで
    look: [[0, 0, 25, 27]], pops: [],
    fn(u, o) { const e = env(u, 0, 0.3, 2.1, 2.4); o.roll = 0.07 * Math.sin(u * 3.0) * e; o.oy = 0.03 * Math.sin(u * 6.0) * e; } },
  { id: 'dbwave', dur: 2.4, key: 0.8, // りょうてまねき：両手をあげてふりふり
    look: [[0, 0, 50, 31]], pops: [[0.5, '♪']],
    fn(u, o) { const e = env(u, 0, 0.3, 2.1, 2.4); o.roll = 0.1 * Math.sin(u * 4.5) * e; o.oy = 0.05 * Math.abs(Math.sin(u * 4.5)) * e; } },
  { id: 'heartpaws', dur: 2.2, key: 0.9, // ハートおてて：おててをあわせてドキドキ
    look: [[0, 6, 29, 0]], pops: [[0.5, '♡'], [1.1, '♡'], [1.7, '♡']],
    fn(u, o) { const e = env(u, 0, 0.3, 1.9, 2.2); o.roll = 0.06 * Math.sin(u * 3.0) * e; o.pitch = 0.08 * e; } },
  { id: 'bow', dur: 2.2, key: 0.85, // おじぎ：ていねいにぺこり
    look: [[0, 0, 0, 16], [0.35, 1, 0, 16], [1.5, 0, 0, 8]], pops: [[1.6, '♡']],
    fn(u, o) { o.pitch = 0.5 * env(u, 0.2, 0.85, 1.25, 1.85); o.oy = -0.04 * env(u, 0.2, 0.85, 1.25, 1.85); } },
  { id: 'wink', dur: 2.0, key: 0.9, // ウインク：首をかしげてぱちっ
    look: [[0, 0, 4, 8], [0.45, 8, 4, 8], [1.55, 0, 4, 8]], pops: [[0.55, '✨']],
    fn(u, o) { const e = env(u, 0.1, 0.5, 1.4, 1.9); o.roll = 0.2 * e; o.pitch = -0.05 * e; o.oy = 0.04 * e; } },
  { id: 'tilt', dur: 2.4, key: 0.5, // くびかしげ：右へ、左へ、こてん
    look: [[0, 10, 4, 29]], pops: [[1.8, '?']],
    fn(u, o) { const e = env(u, 0, 0.3, 2.0, 2.4); o.roll = 0.36 * Math.sin(TAU * u / 1.8) * e; o.pitch = 0.04 * e; } },
  { id: 'boop', dur: 2.0, key: 0.55, // はなタッチ：ちょん、ちょん、と画面に鼻タッチ
    look: [[0, 0, 0, 29]], pops: [[0.55, '♡'], [1.3, '♡']],
    fn(u, o) { const b = Math.max(env(u, 0.25, 0.55, 0.62, 0.9), env(u, 1.0, 1.28, 1.35, 1.65)); o.oz = 0.5 * b; o.sx = o.sy = o.sz = 1 + 0.1 * b; o.pitch = 0.08 * b; } },
  { id: 'kiss', dur: 2.2, key: 0.7, // ちゅっ：投げキッス
    look: [[0, 0, 0, 5], [0.3, 27, 0, 5], [1.15, 8, 0, 5]], pops: [[0.85, '♡'], [1.05, '♡'], [1.25, '♡']],
    fn(u, o) { o.pitch = 0.2 * env(u, 0.25, 0.75, 0.95, 1.4); o.roll = 0.1 * env(u, 0.25, 0.75, 1.0, 1.6); o.oy = 0.08 * arc(u, 0.95, 1.3); } },
  { id: 'sneeze', dur: 1.9, key: 0.98, // くしゃみ：すうー…はっくしょん！
    look: [[0, 2, 0, 8], [0.85, 3, 0, 8], [1.4, 11, 0, 8]], pops: [[0.95, '💦']],
    fn(u, o, sg) { const w = env(u, 0.15, 0.8, 0.82, 0.88); o.pitch = -0.3 * w + 0.4 * env(u, 0.82, 0.92, 0.97, 1.3); o.sx = o.sz = 1 + 0.07 * w - 0.05 * env(u, 0.85, 0.92, 0.95, 1.2); o.sy = 1 + 0.05 * w - 0.12 * env(u, 0.85, 0.92, 0.95, 1.2); o.ox = 0.03 * sg * env(u, 0.88, 0.98, 1.05, 1.35); } }, // v39: ガタガタ揺れ（けいれん風）を、ふわっと一回よろけるだけに
  { id: 'yawn', dur: 2.6, key: 1.0, // あくびのび：ふわぁ〜っと、のびー
    look: [[0, 0, 12, 7], [0.3, 18, 12, 7], [1.9, 1, 0, 8], [2.3, 0, 0, 8]], pops: [[2.0, '💤']],
    fn(u, o) { const e = env(u, 0.2, 1.0, 1.7, 2.2); o.pitch = -0.2 * e; o.sy = 1 + 0.05 * e; } },
  { id: 'loaf', dur: 2.6, key: 1.0, // こうばこずわり：まんまるパンになって、うっとり
    look: [[0, 12, 24, 2]], blink: true, pops: [[0.8, '♡']],
    fn(u, o) { const e = env(u, 0, 0.5, 2.2, 2.6); o.oy = -0.05 * e; o.sy = 1 + 0.025 * Math.sin(u * 3.4) * e; o.sx = 1 + 0.015 * Math.sin(u * 3.4 + 3) * e; } },
  { id: 'knead', dur: 2.4, key: 0.5, // ふみふみ：うっとりしながらふみふみ
    look: [[0, 12, 18, 8]], blink: true, pops: [[0.6, '♡'], [1.5, '♡']],
    fn(u, o) { const e = env(u, 0, 0.25, 2.1, 2.4); o.oy = -0.035 * Math.abs(Math.sin(u * 3.5)) * e; o.roll = 0.04 * Math.sin(u * 3.5) * e; } },
  { id: 'tailchase', dur: 2.6, key: 1.2, // しっぽおいかけ：ぐるぐる自分のしっぽを追いかける
    look: [[0, 13, 2, 8], [2.0, 0, 1, 8]], pops: [[1.0, '💫']],
    fn(u, o, sg) { const s = sm(u, 0.2, 2.0); o.yaw = sg * 1.5 * TAU * s; const e = env(u, 0.15, 0.5, 1.7, 2.1); o.roll = -sg * 0.15 * e; o.pitch = 0.08 * e; o.ox = 0.08 * Math.sin(o.yaw) * e; o.oy = 0.03 * Math.abs(Math.sin(u * 4)) * e; } }, // v39: 回転をゆるめ、上下の小刻みも減らす
  { id: 'spindoya', dur: 2.2, key: 1.4, // くるりドヤ：くるっと回って、ドヤ顔でビシッ
    look: [[0, 0, 0, 8], [0.75, 4, 28, 12]], pops: [[0.85, '✨'], [0.95, '✨']],
    fn(u, o, sg) { o.yaw = sg * TAU * sm(u, 0.05, 0.75); o.oy = 0.12 * arc(u, 0.05, 0.75) + 0.04 * env(u, 0.75, 0.9, 1.7, 2.1); o.pitch = -0.12 * env(u, 0.75, 0.95, 1.8, 2.2); const p = env(u, 0.75, 0.82, 0.95, 1.1); o.sx = o.sy = o.sz = 1 + 0.07 * p; } },
  { id: 'fig8', dur: 2.6, key: 0.65, // 8の字およぎ：魚みたいに8の字にすいすい
    look: [[0, 33, 1, 8]], pops: [[1.3, '♪']],
    fn(u, o) { const e = env(u, 0, 0.35, 2.2, 2.6), a = TAU * u / 2.1; o.ox = 0.17 * Math.sin(a) * e; o.oy = 0.09 * Math.sin(2 * a) * e; o.yaw = 0.4 * Math.cos(a) * e; o.roll = -0.2 * Math.cos(a) * e; } },
  { id: 'curlbounce', dur: 2.0, key: 0.6, // まるまりころん：まんまるになって、ぽよんと2回はずむ（v39: さかさまになるでんぐり返しの代わり）
    look: [[0, 0, 0, 8], [0.25, 12, 0, 21], [1.5, 0, 0, 8]], pops: [[0.6, '✨']],
    fn(u, o, sg) { const e = env(u, 0.15, 0.35, 1.3, 1.6); const h = Math.max(arc(u, 0.35, 0.8), 0.6 * arc(u, 0.8, 1.2)); o.oy = 0.22 * h * e; o.roll = sg * 0.12 * Math.sin(TAU * u / 0.9) * e; const sq = (1 - h) * e; o.sy = 1 + 0.06 * h - 0.06 * sq; o.sx = o.sz = 1 / Math.sqrt(o.sy); } },
  { id: 'shy', dur: 2.6, key: 0.85, // はずかしチラ見：くるっと恥ずかしがって、そっとチラ見
    look: [[0, 0, 0, 8], [0.2, 24, 0, 13], [1.3, 6, 0, 8], [2.0, 0, 0, 8]], pops: [[1.35, '♡']],
    fn(u, o, sg) { const away = env(u, 0.15, 0.6, 1.1, 1.5); const peek = env(u, 1.0, 1.35, 1.9, 2.3); o.yaw = sg * (1.05 * away + 0.5 * peek); o.roll = -sg * 0.1 * peek; o.pitch = 0.1 * away; o.sx = o.sy = o.sz = 1 - 0.04 * away; } },
  { id: 'joyjump', dur: 2.0, key: 0.62, // おおよろこびジャンプ：ばんざいで大ジャンプ
    look: [[0, 0, 0, 8], [0.3, 21, 0, 1]], pops: [[0.6, '🎉'], [0.62, '✨']],
    fn(u, o) { const a = env(u, 0.05, 0.25, 0.25, 0.3); const j = arc(u, 0.28, 0.92); const j2 = arc(u, 1.1, 1.5); const l = Math.max(env(u, 0.9, 0.96, 0.96, 1.15), 0); o.oy = 0.5 * j + 0.2 * j2; o.sy = 1 - 0.15 * a + 0.1 * j - 0.12 * l; o.sx = o.sz = 1 / Math.sqrt(o.sy); } },
  { id: 'sway', dur: 2.6, key: 0.4, // ゆらゆらスウェイ：音楽に合わせて左右にゆらり
    look: [[0, 12, 26, 8]], blink: true, pops: [[0.3, '♪'], [1.4, '♪']],
    fn(u, o) { const e = env(u, 0, 0.4, 2.2, 2.6), a = TAU * u / 1.4; o.ox = 0.18 * Math.sin(a) * e; o.roll = -0.14 * Math.sin(a) * e; o.yaw = 0.12 * Math.sin(a + 1.0) * e; } },
  { id: 'banzai', dur: 2.0, key: 0.9, // ばんざい：ほしめでばんざーい！
    look: [[0, 20, 28, 1]], pops: [[0.4, '✨'], [1.0, '✨']],
    fn(u, o) { const e = env(u, 0.05, 0.4, 1.7, 2.0); o.sy = 1 + 0.08 * e; o.sx = o.sz = 1 - 0.03 * e; o.oy = 0.08 * e + 0.06 * Math.abs(Math.sin(u * 5)) * e; } },
  { id: 'purr', dur: 2.6, key: 1.0, // ごろごろ：あごをのせてぶるぶる、のどをならす
    look: [[0, 12, 16, 9], [1.4, 22, 16, 9]], pops: [[0.6, '♡'], [1.6, '♡']],
    fn(u, o) { const e = env(u, 0, 0.4, 2.2, 2.6); o.sy = 1 + 0.015 * Math.sin(u * 7) * e; o.oy = -0.03 * e; } }, // v39: 細かい振動をゆっくりに
  { id: 'earflick', dur: 2.2, key: 0.7, // みみピクッ：かたほうの耳だけピクピク
    look: [[0, 10, 53, 8], [0.4, 2, 53, 8], [1.2, 10, 53, 8]], pops: [],
    fn(u, o, sg) { const e = env(u, 0.2, 0.6, 1.6, 2.0); o.yaw = sg * 0.28 * e; o.roll = sg * 0.07 * e; o.pitch = -0.04 * e; } },
  { id: 'puff', dur: 2.2, key: 0.7, // ほっぺぷくー：ほっぺをぷくーっとふくらませる
    look: [[0, 25, 51, 8], [1.6, 0, 0, 8]], pops: [[0.5, '💢']],
    fn(u, o, sg) { const e = env(u, 0.1, 0.5, 1.4, 1.7); o.sx = 1 + 0.04 * e; o.sz = o.sx; o.pitch = 0.06 * e; const p = env(u, 1.3, 1.45, 1.55, 1.75); o.yaw = sg * 0.25 * p; } },
  { id: 'salute', dur: 2.2, key: 0.8, // びしっと敬礼：キリッとびしっ
    look: [[0, 0, 0, 8], [0.25, 23, 0, 30], [1.7, 0, 0, 8]], pops: [[0.4, '★']],
    fn(u, o) { const e = env(u, 0.2, 0.35, 1.6, 1.8); o.sy = 1 + 0.06 * e; o.sx = o.sz = 1 - 0.02 * e; o.pitch = -0.06 * e; o.oy = 0.03 * e; } },
];
export const SHOW_POSE_N = SHOW_POSES.length;

// 名前（日本語 + 16言語。表示専用。ゲームの i18n ランタイム nkUiLang と同じコード）
const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'ru', 'id', 'th', 'vi', 'tr', 'ar', 'hi'];
const NAMES = [
  ['くるりん', 'Twirl', '转圈圈', '轉圈圈', '빙글빙글', 'Giro', 'Giro', 'Tourbillon', 'Drehung', 'Giravolta', 'Вертушка', 'Berputar', 'หมุนติ้ว', 'Xoay vòng', 'Fırıl fırıl', 'دوران', 'गोल-गोल'],
  ['ピルエット', 'Pirouette', '芭蕾旋转', '芭蕾旋轉', '피루엣', 'Pirueta', 'Pirueta', 'Pirouette', 'Pirouette', 'Piroetta', 'Пируэт', 'Piruet', 'ปีรูเอต', 'Xoay ba lê', 'Piruet', 'دوران الباليه', 'पिरोएट'],
  ['ひこうきすいー', 'Airplane glide', '飞机滑翔', '飛機滑翔', '비행기 활공', 'Planeo de avión', 'Voo de aviãozinho', 'Vol plané', 'Flugzeug-Gleiten', 'Planata ad aereo', 'Самолётик', 'Meluncur pesawat', 'เครื่องบินร่อน', 'Lượn máy bay', 'Uçak süzülüşü', 'انزلاق الطائرة', 'हवाई जहाज़ उड़ान'],
  ['ふりふりダンス', 'Wiggle dance', '扭扭舞', '扭扭舞', '흔들흔들 춤', 'Baile meneo', 'Dança remelexo', 'Danse déhanchée', 'Wackeltanz', 'Danza dondolante', 'Танец-виляние', 'Goyang dansa', 'เต้นส่ายก้น', 'Nhảy lắc lư', 'Sallanma dansı', 'رقصة التمايل', 'मटकने वाला डांस'],
  ['ぴょんぴょん', 'Bunny hops', '蹦蹦跳跳', '蹦蹦跳跳', '깡충깡충', 'Saltitos', 'Pulinhos', 'Petits bonds', 'Häschenhüpfer', 'Saltelli', 'Прыг-скок', 'Lompat-lompat', 'กระโดดโลดเต้น', 'Nhảy tưng tưng', 'Hoplayış', 'قفزات', 'उछल-कूद'],
  ['いないいないばあ', 'Peekaboo', '躲猫猫', '躲貓貓', '까꿍', 'Cucú', 'Achou', 'Coucou !', 'Kuckuck', 'Cucù', 'Ку-ку', 'Cilukba', 'จ๊ะเอ๋', 'Ú òa', 'Ce-ee', 'بوو', 'कू-कू'],
  ['まねきねこ', 'Lucky wave', '招财猫', '招財貓', '마네키네코', 'Maneki-neko', 'Maneki-neko', 'Maneki-neko', 'Winkekatze', 'Maneki-neko', 'Манэки-нэко', 'Maneki-neko', 'แมวกวัก', 'Mèo vẫy tay', 'Maneki-neko', 'قطة الحظ', 'मानेकी-नेको'],
  ['りょうてまねき', 'Double wave', '双手招手', '雙手招手', '두 손 흔들기', 'Saludo doble', 'Aceno duplo', 'Double salut', 'Doppelwinken', 'Doppio saluto', 'Машу двумя', 'Lambai dua tangan', 'โบกสองมือ', 'Vẫy hai tay', 'İki el sallama', 'تلويح بكلتا اليدين', 'दोनों हाथ हिलाना'],
  ['ハートおてて', 'Heart paws', '爱心小爪', '愛心小爪', '하트 발', 'Patitas corazón', 'Patinhas coração', 'Pattes cœur', 'Herzpfoten', 'Zampette cuore', 'Лапки-сердечком', 'Cakar hati', 'อุ้งมือหัวใจ', 'Chân trái tim', 'Kalpli patiler', 'مخالب القلب', 'दिल वाले पंजे'],
  ['おじぎ', 'Bow', '鞠躬', '鞠躬', '인사', 'Reverencia', 'Reverência', 'Révérence', 'Verbeugung', 'Inchino', 'Поклон', 'Membungkuk', 'โค้งคำนับ', 'Cúi chào', 'Selam', 'انحناءة', 'झुककर नमस्ते'],
  ['ウインク', 'Wink', '眨眼', '眨眼', '윙크', 'Guiño', 'Piscadela', 'Clin d\'œil', 'Zwinkern', 'Occhiolino', 'Подмигивание', 'Kedip', 'ขยิบตา', 'Nháy mắt', 'Göz kırpma', 'غمزة', 'आँख मारना'],
  ['くびかしげ', 'Head tilt', '歪头', '歪頭', '갸웃갸웃', 'Cabeza ladeada', 'Cabecinha torta', 'Tête penchée', 'Kopfneigen', 'Testa inclinata', 'Наклон головы', 'Miring kepala', 'เอียงคอ', 'Nghiêng đầu', 'Baş eğme', 'إمالة الرأس', 'सिर झुकाना'],
  ['はなタッチ', 'Nose boop', '碰鼻子', '碰鼻子', '코 콕', 'Toque de nariz', 'Toque no nariz', 'Toc sur le nez', 'Nasenstups', 'Tocco col naso', 'Тык носом', 'Colek hidung', 'จิ้มจมูก', 'Chạm mũi', 'Burun dokunuşu', 'لمسة الأنف', 'नाक छूना'],
  ['ちゅっ', 'Blow a kiss', '飞吻', '飛吻', '쪽', 'Beso volado', 'Beijinho', 'Bisou', 'Luftkuss', 'Bacio', 'Воздушный поцелуй', 'Kiss bye', 'ส่งจุ๊บ', 'Gửi nụ hôn', 'Öpücük', 'قبلة', 'फ्लाइंग किस'],
  ['くしゃみ', 'Sneeze', '打喷嚏', '打噴嚏', '재채기', 'Estornudo', 'Espirro', 'Éternuement', 'Niesen', 'Starnuto', 'Чихание', 'Bersin', 'จาม', 'Hắt hơi', 'Hapşırma', 'عطسة', 'छींक'],
  ['あくびのび', 'Yawn & stretch', '哈欠伸懒腰', '哈欠伸懶腰', '하품 기지개', 'Bostezo y estirón', 'Bocejo e espreguiçar', 'Bâillement', 'Gähnen & Strecken', 'Sbadiglio e stiracchio', 'Зевок и потягушки', 'Menguap & meregang', 'หาวและบิดขี้เกียจ', 'Ngáp & vươn vai', 'Esneme ve gerinme', 'تثاؤب وتمدد', 'जम्हाई और अंगड़ाई'],
  ['こうばこずわり', 'Loaf', '蜷成面包', '蜷成麵包', '식빵 자세', 'Posición pan', 'Posição de pão', 'En boule', 'Brotlaib', 'Pagnotta', 'Буханка', 'Meringkuk roti', 'นั่งขนมปัง', 'Ngồi ổ bánh mì', 'Ekmek pozu', 'جلسة الرغيف', 'ब्रेड-लोफ़ बैठक'],
  ['ふみふみ', 'Kneading', '踩奶', '踩奶', '꾹꾹이', 'Amasar', 'Amassadinho', 'Pétrissage', 'Treteln', 'Impastare', 'Месить лапками', 'Menguli', 'นวดแป้ง', 'Nhồi bột', 'Yoğurma', 'عجن', 'आटा गूँधना'],
  ['しっぽおいかけ', 'Tail chase', '追尾巴', '追尾巴', '꼬리잡기', 'Persigue su cola', 'Perseguir o rabo', 'Chasse la queue', 'Schwanzjagd', 'Insegue la coda', 'Ловит хвост', 'Kejar ekor', 'ไล่จับหาง', 'Đuổi theo đuôi', 'Kuyruk kovalama', 'مطاردة الذيل', 'पूँछ का पीछा'],
  ['くるりドヤ', 'Spin & ta-da', '旋转得意', '旋轉得意', '빙글 뽐내기', 'Giro y ¡tachán!', 'Giro e tchan', 'Tour & ta-da', 'Dreh & Tada', 'Giro e ta-da', 'Вертушка и та-дам', 'Putar & ta-da', 'หมุนแล้วอวด', 'Xoay & khoe', 'Dön ve gösteriş', 'دوران وتباهٍ', 'घूमो और ठाठ'],
  ['8の字およぎ', 'Figure-8 swim', '8字游', '8字游', '8자 헤엄', 'Nado en 8', 'Nado em 8', 'Nage en 8', 'Achter-Schwimmen', 'Nuoto a 8', 'Плавание восьмёркой', 'Renang angka 8', 'ว่ายเลข 8', 'Bơi số 8', '8 çizerek yüzme', 'سباحة على شكل 8', '8 की तैराकी'],
  ['まるまりころん', 'Curl-up bounce', '缩成一团蹦蹦', '縮成一團蹦蹦', '동글동글 통통', 'Bolita saltarina', 'Bolinha saltitante', 'Boule rebondissante', 'Kugel-Hüpfer', 'Pallina rimbalzante', 'Клубочек-прыгун', 'Bola memantul', 'ม้วนกลมเด้งดึ๋ง', 'Cuộn tròn nảy nảy', 'Top olup zıplama', 'كرة تقفز', 'गोल-मटोल उछाल'],
  ['はずかしチラ見', 'Shy peek', '害羞偷看', '害羞偷看', '수줍은 힐끗', 'Mirada tímida', 'Espiadinha tímida', 'Coup d\'œil timide', 'Schüchterner Blick', 'Sguardo timido', 'Робкий взгляд', 'Intip malu-malu', 'แอบมองเขิน ๆ', 'Ngượng ngùng liếc', 'Utangaç bakış', 'نظرة خجولة', 'शर्मीली झलक'],
  ['おおよろこびジャンプ', 'Joy jump', '开心跳跃', '開心跳躍', '기쁨 점프', 'Salto de alegría', 'Pulo de alegria', 'Saut de joie', 'Freudensprung', 'Salto di gioia', 'Прыжок радости', 'Lompat senang', 'กระโดดดีใจ', 'Nhảy mừng', 'Sevinç zıplaması', 'قفزة الفرح', 'खुशी की छलाँग'],
  ['ゆらゆらスウェイ', 'Sway', '左右摇摆', '左右搖擺', '살랑살랑', 'Balanceo', 'Balançar', 'Balancement', 'Wiegen', 'Dondolio', 'Покачивание', 'Bergoyang', 'โยกไปมา', 'Lắc lư', 'Sallanma', 'تمايل', 'झूमना'],
  ['ばんざい', 'Hooray!', '万岁', '萬歲', '만세', '¡Hurra!', 'Viva!', 'Hourra !', 'Hurra!', 'Evviva!', 'Ура!', 'Hore!', 'ชูสองมือ', 'Vạn tuế', 'Yaşasın!', 'هورا!', 'हुर्रे!'],
  ['ごろごろ', 'Purr', '咕噜咕噜', '咕嚕咕嚕', '그르릉', 'Ronroneo', 'Ronronar', 'Ronron', 'Schnurren', 'Fusa', 'Мурлыканье', 'Dengkur', 'ครืดคราด', 'Gừ gừ', 'Mırıltı', 'خرخرة', 'घुरघुर'],
  ['みみピクッ', 'Ear flick', '耳朵一抖', '耳朵一抖', '쫑긋', 'Oreja inquieta', 'Orelhinha mexe', 'Oreille qui frétille', 'Ohrzucken', 'Orecchio che guizza', 'Ушко дёрг', 'Telinga bergerak', 'หูกระดิก', 'Vẫy tai', 'Kulak oynatma', 'رفة الأذن', 'कान फड़कना'],
  ['ほっぺぷくー', 'Cheek puff', '鼓腮帮子', '鼓腮幫子', '볼빵빵', 'Mejillas hinchadas', 'Bochechas infladas', 'Joues gonflées', 'Pausbacken', 'Guance gonfie', 'Надутые щёчки', 'Pipi menggembung', 'ป่องแก้ม', 'Phồng má', 'Yanak şişirme', 'نفخ الخدين', 'गाल फुलाना'],
  ['びしっと敬礼', 'Salute', '敬礼', '敬禮', '경례', 'Saludo militar', 'Continência', 'Salut militaire', 'Salutieren', 'Saluto', 'Салют', 'Hormat', 'ทำความเคารพ', 'Chào nghiêm', 'Selam durma', 'تحية عسكرية', 'सलामी'],
];
export const SHOW_POSE_NAMES = NAMES;
export function showPoseName(idx, lang) {
  let i = LANGS.indexOf(lang); if (i < 0) i = 1; // 未知の言語は英語
  const row = NAMES[idx]; return row ? (row[i] || row[1] || row[0]) : '';
}
export function uiLang() { try { return (window.NKI18N && window.NKI18N.lang) || localStorage.getItem('nkUiLang') || 'ja'; } catch (_) { return 'ja'; } }

// 直近4回と同じポーズは避けて、タップごとにランダムで選ぶ
const recent = [];
const chosen = new Map(); // 猫ID → { idx, t }
export function pickShowPose(id, forceNew) {
  if (dbg.idx >= 0) return dbg.idx;
  const now = performance.now();
  const cur = chosen.get(id);
  if (cur && !forceNew) return cur.idx;
  let idx = dbg.force >= 0 ? dbg.force % SHOW_POSE_N : -1;
  if (idx < 0) {
    for (let tries = 0; tries < 20; tries++) { idx = Math.floor(Math.random() * SHOW_POSE_N); if (!recent.includes(idx)) break; }
  }
  recent.push(idx); if (recent.length > 4) recent.shift();
  chosen.set(id, { idx, t: now });
  return idx;
}
/** 呼ばれていない猫の記録を捨てる（active: いまショー中のID集合） */
export function pruneShowPoses(active) {
  const now = performance.now();
  for (const [id, v] of chosen) if (!active.has(id) && now - v.t > 12000) chosen.delete(id);
}

export const dbg = { force: -1, idx: -1, u: -1, solo: false }; // 一覧画像用：force=ポーズ番号を固定、u=その秒に固定（-1で通常）

const out = { yaw: 0, pitch: 0, roll: 0, ox: 0, oy: 0, oz: 0, sx: 1, sy: 1, sz: 1, face: 0, motion: 0, pose: 8 };
/** ポーズ idx の u 秒目の姿勢を out に入れて返す（共有オブジェクト）。 */
export function evalShowPose(idx, u, id) {
  const def = SHOW_POSES[idx] || SHOW_POSES[0];
  const o = out; o.yaw = o.pitch = o.roll = o.ox = o.oy = o.oz = 0; o.sx = o.sy = o.sz = 1;
  const sg = (hash(id * 7 + 3) & 1) ? 1 : -1;
  if (u > def.dur) u = def.dur + 1; // 終わったら中立（look は最後を保つ）
  if (u < def.dur) def.fn(u, o, sg);
  let L = def.look[0];
  for (let i = 0; i < def.look.length; i++) if (u >= def.look[i][0]) L = def.look[i];
  o.face = L[1]; o.motion = L[2]; o.pose = L[3];
  return o;
}
export function showPoseDef(idx) { return SHOW_POSES[idx]; }

/** base（インスタンス行列16個, 列優先）に姿勢 o を後がけして dst に書く。回転は猫の中心まわり。 */
export function composeShow(dst, d0, base, b0, o) {
  const a0x = base[b0], a0y = base[b0 + 1], a0z = base[b0 + 2];
  const a1x = base[b0 + 4], a1y = base[b0 + 5], a1z = base[b0 + 6];
  const a2x = base[b0 + 8], a2y = base[b0 + 9], a2z = base[b0 + 10];
  const sc = Math.hypot(a0x, a0y, a0z) || 1;
  const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cx = Math.cos(o.pitch), sx = Math.sin(o.pitch), cz = Math.cos(o.roll), sz = Math.sin(o.roll);
  // Re = Ry * Rx * Rz（行優先で r[row][col]）
  const r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r02 = sy * cx;
  const r10 = cx * sz, r11 = cx * cz, r12 = -sx;
  const r20 = -sy * cz + cy * sx * sz, r21 = sy * sz + cy * sx * cz, r22 = cy * cx;
  // A' = A * Re * diag(sx,sy,sz)
  const m0 = [a0x * r00 + a1x * r10 + a2x * r20, a0y * r00 + a1y * r10 + a2y * r20, a0z * r00 + a1z * r10 + a2z * r20];
  const m1 = [a0x * r01 + a1x * r11 + a2x * r21, a0y * r01 + a1y * r11 + a2y * r21, a0z * r01 + a1z * r11 + a2z * r21];
  const m2 = [a0x * r02 + a1x * r12 + a2x * r22, a0y * r02 + a1y * r12 + a2y * r22, a0z * r02 + a1z * r12 + a2z * r22];
  dst[d0] = m0[0] * o.sx; dst[d0 + 1] = m0[1] * o.sx; dst[d0 + 2] = m0[2] * o.sx; dst[d0 + 3] = 0;
  dst[d0 + 4] = m1[0] * o.sy; dst[d0 + 5] = m1[1] * o.sy; dst[d0 + 6] = m1[2] * o.sy; dst[d0 + 7] = 0;
  dst[d0 + 8] = m2[0] * o.sz; dst[d0 + 9] = m2[1] * o.sz; dst[d0 + 10] = m2[2] * o.sz; dst[d0 + 11] = 0;
  dst[d0 + 12] = base[b0 + 12] + o.ox * sc; dst[d0 + 13] = base[b0 + 13] + o.oy * sc; dst[d0 + 14] = base[b0 + 14] + o.oz * sc; dst[d0 + 15] = 1;
}
