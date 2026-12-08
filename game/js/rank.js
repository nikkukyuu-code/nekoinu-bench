/**
 * 猫VS犬ベンチ β — ランキングは端末内だけ。
 * 猫ベンチの本番 Worker / D1 には接続しない。オンライン掲示板は未公開。
 * localStorage は nekoinu- だけを読む／書く。
 */
export const RANK_API = null;
export const ONLINE_NOTE = 'オンラインランキングは準備中';
export const DEFAULT_NICK = '名無し';
export const DUP_MSG = '';
export const FAIL_MSG = ONLINE_NOTE;

const K_NICK = 'nekoinu-nick';
const K_HIST = 'nekoinu-history-v1';

function lsGet(k) { try { return localStorage.getItem(k) || localStorage.getItem(k + '-bak') || ''; } catch (_) { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); localStorage.setItem(k + '-bak', v); } catch (_) {} }
function loadHist() { try { const a = JSON.parse(lsGet(K_HIST) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
function saveHist(a) { lsSet(K_HIST, JSON.stringify(a.slice(0, 30))); }

export function rankIdentity() {
  return { id: 'local', secret: '', nickname: (lsGet(K_NICK) || DEFAULT_NICK).slice(0, 12) };
}
export async function ensurePlayer() {
  return { ok: true, ...rankIdentity(), adjusted: false };
}
export async function setNickname(name) {
  const nickname = String(name || '').trim().slice(0, 12) || DEFAULT_NICK;
  lsSet(K_NICK, nickname);
  return { ok: true, nickname, adjusted: false };
}
export async function fetchMe() { return null; }
export async function startRun() { return { ok: true, local: true }; }
export async function submitRun(rec) {
  const row = {
    id: 'local-' + (rec.at || Date.now()),
    nickname: rankIdentity().nickname,
    score: rec.score | 0,
    kinds: rec.kinds | 0,
    fps: rec.fps | 0,
    device: String(rec.device || '').slice(0, 180),
    bm: rec.boost | 0,
    tl: Array.isArray(rec.tl) ? rec.tl.slice(0, 61) : null,
    mode: rec.mode === 'pc' ? 'pc' : 'mobile',
    at: rec.at || Date.now(),
    win: rec.win || '',
    fight: rec.fight || null,
  };
  const a = loadHist();
  a.unshift(row);
  saveHist(a);
  return { ok: true, local: true, rank: null, total: a.length };
}
export async function retryPending() { return 0; }

function inDay(at, now) {
  try {
    const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' });
    return fmt.format(new Date(at)) === fmt.format(new Date(now));
  } catch (_) { return false; }
}

export function getRanking(mode, period) {
  const now = Date.now();
  let rows = loadHist().filter((r) => r.mode === (mode === 'pc' ? 'pc' : 'mobile'));
  if (period === 'day') rows = rows.filter((r) => inDay(r.at, now));
  rows.sort((a, b) => b.score - a.score || b.at - a.at);
  const top = rows.slice(0, 100).map((r, i) => ({ ...r, rank: i + 1 }));
  return Promise.resolve({ ok: true, top, total: rows.length, me: top[0] ? { rank: 1, score: top[0].score } : null, local: true });
}
export function getDetail(_mode, _period, id) {
  const row = loadHist().find((r) => r.id === id);
  if (!row) return Promise.resolve({ ok: false });
  return Promise.resolve({ ok: true, score: row.score, bm: row.bm, tl: row.tl });
}
