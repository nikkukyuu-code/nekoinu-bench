// 共通の魔法100種。職業の30技はこの中から引く。見た目は fx 種別のパラメータ。
// fx: 5弾 6ビーム 7雨 8連鎖 9円 4地波 12回復 13歌 14門 15隕石
export const SPELL_N = 100;

const ROW = (school, fx, elem, heal, names) => names.map((name) => ({ school, fx, elem, heal, name }));

const ROWS = [
  ROW('fire', 5, 3, 0, ['ファイア', 'ファイジャ', 'メラ', 'メラゾーマ', '炎槍', '火炎球', '業火', 'バーニング']),
  ROW('ice', 5, 4, 0, ['ブリザド', 'ブリザジャ', 'ヒャド', 'ヒャダルコ', '氷槍', '氷結弾', 'フロスト', '絶対零度']),
  ROW('thunder', 8, 5, 0, ['サンダー', 'サンダガ', 'ギラ', 'ベギラマ', '雷槍', '稲妻', 'プラズマ', '雷雨']),
  ROW('wind', 4, 2, 0, ['エアロ', 'エアロガ', 'バギ', 'バギクロス', '風刃', '突風', '竜巻', 'カマイタチ']),
  ROW('earth', 4, 0, 0, ['ストーン', 'ストンガ', 'イオ', 'イオナズン', '岩槍', '地震', '土砂', 'ロックフォール']),
  ROW('water', 7, 4, 0, ['ウォータ', 'ウォータガ', 'ヒャドライン', '水流', '水弾', '大波', '霧雨', 'アクア']),
  ROW('light', 6, 9, 0, ['ライト', 'フラッシュ', 'ルミナス', '光槍', '閃光', 'レイ', 'オーロラ', 'ホーリーライト']),
  ROW('dark', 5, 7, 0, ['ダーク', 'ダークガ', 'ドルマ', 'ドルモーア', '闇弾', '影矢', 'ナイトメア', '黒霧']),
  ROW('holy', 12, 8, 1, ['ヒール', 'ケアル', 'ケアルラ', 'レイズ', 'ベネディクション', 'サンクチュアリ', 'リジェネ', 'ミラクル']),
  ROW('buff', 13, 9, 1, ['プロテクト', 'シェル', 'ブレイブ', 'ヘイスト', 'リフレシュ', 'オーラ', 'ファランクス', 'エール']),
  ROW('summon', 14, 7, 0, ['サモン', 'ゲート', '使い魔', '契約陣', '召雷', '召炎', '召氷', '終焉門']),
  ROW('time', 9, 5, 0, ['スロー', 'ストップ', 'グラビデ', 'グラビガ', 'タイム', 'メテオ', 'ディレイ', 'リワインド']),
  ROW('arcane', 6, 1, 0, ['アルカナ', 'マナショット', 'ルーン', 'マジックミサイル']),
];

export const SPELLS = [];
for (const row of ROWS) {
  row.forEach((sp, i) => {
    const fx = sp.fx;
    SPELLS.push({
      id: SPELLS.length,
      name: sp.name,
      school: sp.school,
      fx, elem: sp.elem,
      dmg: Math.round((0.8 + (i % 4) * 0.2 + (fx === 15 || sp.name === 'メテオ' ? 0.7 : 0)) * 100) / 100,
      range: fx === 12 || fx === 13 ? 1.6 : 2.0 + (i % 3) * 0.35,
      aoe: fx === 9 || fx === 4 || fx === 7 || fx === 15 || sp.name === 'メテオ' ? 0.8 + (i % 3) * 0.3 : (fx === 8 ? 0.6 : 0),
      heal: sp.heal,
      freeze: sp.school === 'ice' || sp.school === 'water' ? 1 : 0,
      burn: sp.school === 'fire' ? 1 : 0,
      big: i >= 6 || sp.name === 'メテオ' || sp.name === '終焉門' || sp.name === 'イオナズン' ? 1 : 0,
      hell: sp.name === '業火' ? 1 : 0,
    });
    if (sp.name === '業火') {
      const last = SPELLS[SPELLS.length - 1];
      last.dmg = 1.7;
      last.aoe = 1.45;
      last.big = 1;
    }
  });
}
if (SPELLS.length !== SPELL_N) throw new Error('spell count ' + SPELLS.length);

const bySchool = {};
for (const sp of SPELLS) (bySchool[sp.school] || (bySchool[sp.school] = [])).push(sp.id);

function take(schools, n) {
  const ids = [];
  for (const s of schools) ids.push(...(bySchool[s] || []));
  const out = [];
  for (let i = 0; i < n; i++) out.push(ids[i % ids.length]);
  return out;
}
/** 魔法使いは100種を均等に30。他の魔法職は系統を絞る。 */
export function spellIdsForJob(job) {
  if (job === 0) { const a = []; for (let i = 0; i < 30; i++) a.push(Math.floor(i * SPELL_N / 30)); return a; }
  if (job === 2) return take(['holy', 'light', 'buff'], 30);
  if (job === 6) return take(['summon', 'dark', 'earth'], 30);
  if (job === 8) return take(['fire', 'thunder', 'wind'], 30);
  if (job === 9) return take(['buff', 'wind', 'water', 'holy'], 30);
  return null;
}
export function spellById(id) { return SPELLS[id | 0]; }
