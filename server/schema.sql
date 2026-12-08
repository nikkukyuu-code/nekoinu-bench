-- 猫VS犬ベンチ β 用の新規スキーマ。未適用。
-- 猫ベンチの neko_bench_* や stb / house のテーブルには触らない。
-- 本番 D1 に対して実行しないこと。

CREATE TABLE IF NOT EXISTS nekoinu_players (
  id TEXT PRIMARY KEY,
  secret TEXT NOT NULL,
  nickname TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS nekoinu_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  score INTEGER NOT NULL,
  cats INTEGER,
  dogs INTEGER,
  ko_cat INTEGER,
  ko_dog INTEGER,
  win TEXT,
  fps INTEGER,
  boost_max INTEGER,
  created_at INTEGER NOT NULL
);
