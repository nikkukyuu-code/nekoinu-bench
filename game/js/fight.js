// 猫VS犬ベンチ — 職業・戦闘モーション・ボス出現判定。物理と描画の両方から使う（決定的・軽い）。
// ボスは残り20秒を切ってから。ブーストは boost.js のまま残り30秒から。

export const BOSS_BELOW_SEC = 20;
export const BOSS_SCALE = 4.8;
export const BOSS_HP = 14000;

/** 残り時間 left 秒。まだ出していなければ、20秒を切ったときだけ true。 */
export function shouldSpawnBoss(left, asked) {
  return !asked && left < BOSS_BELOW_SEC;
}

/** 10職業。hp/atk/range/every は水中の個体戦。heal は味方回復、dodge は被弾回避率。 */
export const JOBS = [
  { id: 0, name: '魔法使い', hp: 28, atk: 9, range: 2.15, every: 14, heal: 0, dodge: 0.05 },
  { id: 1, name: '戦士', hp: 46, atk: 12, range: 1.05, every: 10, heal: 0, dodge: 0.05 },
  { id: 2, name: '僧侶', hp: 34, atk: 5, range: 1.7, every: 16, heal: 6, dodge: 0.05 },
  { id: 3, name: '盗賊', hp: 26, atk: 10, range: 1.05, every: 8, heal: 0, dodge: 0.28 },
  { id: 4, name: '騎士', hp: 62, atk: 8, range: 1.15, every: 14, heal: 0, dodge: 0.08 },
  { id: 5, name: '弓使い', hp: 30, atk: 8, range: 2.35, every: 12, heal: 0, dodge: 0.08 },
  { id: 6, name: '召喚士', hp: 32, atk: 11, range: 2.0, every: 16, heal: 0, dodge: 0.05 },
  { id: 7, name: '忍者', hp: 30, atk: 11, range: 1.15, every: 8, heal: 0, dodge: 0.32 },
  { id: 8, name: '竜騎士', hp: 48, atk: 14, range: 1.35, every: 12, heal: 0, dodge: 0.06 },
  { id: 9, name: '吟遊詩人', hp: 28, atk: 6, range: 1.8, every: 14, heal: 3, dodge: 0.08 },
];
export const JOB_N = JOBS.length;

/**
 * 見た目と役割。kind: 0斬撃 1突き 2槍 3火球 4氷 5雷 6矢 7召喚 8回復 9歌。
 * ranged は後ろ、melee は中央の前線。
 */
export const JOB_STYLE = [
  { role: 'magic', kind: 3, ranged: 1, aoe: 0.85, speed: 6.2 },
  { role: 'slash', kind: 0, ranged: 0, aoe: 0, speed: 0 },
  { role: 'heal', kind: 8, ranged: 0, aoe: 0, speed: 0 },
  { role: 'stab', kind: 1, ranged: 0, aoe: 0, speed: 0 },
  { role: 'slash', kind: 0, ranged: 0, aoe: 0, speed: 0 },
  { role: 'arrow', kind: 6, ranged: 1, aoe: 0, speed: 9.0 },
  { role: 'summon', kind: 7, ranged: 1, aoe: 1.15, speed: 5.0 },
  { role: 'stab', kind: 1, ranged: 0, aoe: 0, speed: 0 },
  { role: 'spear', kind: 2, ranged: 0, aoe: 0, speed: 0 },
  { role: 'song', kind: 9, ranged: 1, aoe: 0, speed: 5.5 },
];
export function mageElement(id) {
  return h32((id | 0) * 41 + 3) % 3;
}

/**
 * 戦闘で使う30モーション。dmg/range は職業ステータスへの倍率。dodge は追加回避。
 * シェーダーの戦闘モーション番号（0..29）と一致する。
 */
export const FIGHT_MOTIONS = [
  { name: '泳ぎ', dmg: 0.75, range: 1.0, dodge: 0 },
  { name: '噛みつき', dmg: 1.35, range: 0.9, dodge: 0 },
  { name: '前足打ち', dmg: 1.15, range: 1.0, dodge: 0 },
  { name: '回避', dmg: 0.7, range: 0.95, dodge: 0.22 },
  { name: '回転', dmg: 1.05, range: 1.05, dodge: 0.06 },
  { name: '突進', dmg: 1.5, range: 1.25, dodge: 0 },
  { name: '詠唱', dmg: 1.25, range: 1.35, dodge: 0 },
  { name: 'ひっかき', dmg: 1.2, range: 0.95, dodge: 0 },
  { name: '尻尾打ち', dmg: 1.05, range: 1.05, dodge: 0 },
  { name: '頭突き', dmg: 1.3, range: 0.95, dodge: 0 },
  { name: 'ジャンプ斬り', dmg: 1.4, range: 1.1, dodge: 0 },
  { name: '回転蹴り', dmg: 1.2, range: 1.1, dodge: 0.04 },
  { name: '魔法弾', dmg: 1.22, range: 1.4, dodge: 0 },
  { name: '回復の光', dmg: 0.55, range: 1.1, dodge: 0 },
  { name: '盾ガード', dmg: 0.8, range: 0.9, dodge: 0.16 },
  { name: '弓を構える', dmg: 1.15, range: 1.45, dodge: 0 },
  { name: '召喚陣', dmg: 1.28, range: 1.3, dodge: 0 },
  { name: '煙隠れ', dmg: 1.05, range: 1.0, dodge: 0.2 },
  { name: '竜槍', dmg: 1.55, range: 1.2, dodge: 0 },
  { name: '歌声', dmg: 0.65, range: 1.15, dodge: 0.04 },
  { name: '潜行', dmg: 1.25, range: 0.95, dodge: 0.12 },
  { name: '体当たり', dmg: 1.4, range: 1.15, dodge: 0 },
  { name: '回転咬み', dmg: 1.32, range: 0.95, dodge: 0 },
  { name: '波乗り', dmg: 0.9, range: 1.05, dodge: 0.05 },
  { name: '氷の息', dmg: 1.18, range: 1.35, dodge: 0 },
  { name: '炎の息', dmg: 1.22, range: 1.3, dodge: 0 },
  { name: '雷撃', dmg: 1.36, range: 1.35, dodge: 0 },
  { name: '踊り', dmg: 0.7, range: 1.0, dodge: 0.1 },
  { name: '背負い', dmg: 1.45, range: 0.9, dodge: 0 },
  { name: 'ふんばり', dmg: 0.85, range: 0.95, dodge: 0.1 },
];
export const FIGHT_MOTION_N = FIGHT_MOTIONS.length;

export function jobOf(id) {
  return h32(id * 19 + 3) % JOB_N;
}
export function motionOf(id) {
  return h32(id * 23 + 5) % FIGHT_MOTION_N;
}

function h32(n) {
  n = (n ^ 61) ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d);
  n ^= n >>> 15;
  return n >>> 0;
}
