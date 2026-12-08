// 猫VS犬ベンチ β のランキング Worker ひな型。
// DEPLOYED は false。デプロイしない。猫ベンチ本番（neko-bench-ranking / stb-ranking）には接続しない。
const DEPLOYED = false;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8',
};

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    if (!DEPLOYED) {
      return new Response(JSON.stringify({
        ok: false,
        message: 'オンラインランキングは準備中',
        worker: 'nekoinu-ranking',
        path: url.pathname,
      }), { status: 503, headers: CORS });
    }
    return new Response(JSON.stringify({ ok: false, message: '未実装' }), { status: 501, headers: CORS });
  },
};
