# nekoinu-ranking（未デプロイ）

猫VS犬ベンチ β 用の Cloudflare Worker ひな型です。**デプロイしていません。** `worker.js` の `DEPLOYED` は `false` で、呼ぶと「オンラインランキングは準備中」を返します。

- スクリプト名: `nekoinu-ranking`（`wrangler.jsonc`）
- データベース名の予定: `nekoinu-ranking`（ID はプレースホルダ。実在の D1 には紐付けていません）
- テーブル接頭辞: `nekoinu_`（`schema.sql`）。未適用です。

猫ベンチの本番 Worker `neko-bench-ranking` と、その D1（`stb-ranking` や `neko_bench_*` テーブル）には向けません。本番データは読み書きしません。ゲーム本体もこの Worker を呼びません。ベストはブラウザの `localStorage`（`nekoinu-`）だけです。
