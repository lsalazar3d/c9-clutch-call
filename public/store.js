// Data layer shared by the game and the leaderboard screen.
// Booth mode: talks to server.js (/api/...). Static mode (GitHub Pages, file://, ?static=1):
// never calls /api, uses bundled scenarios + a localStorage leaderboard, so the demo works 100% standalone.
const LOCAL_KEY = 'c9cc.board.v1';
const STATIC_HOSTS = /\.(github\.io|workers\.dev|pages\.dev|vercel\.app|netlify\.app|onrender\.com)$/i;
const qs = new URLSearchParams(location.search);
export const isStatic = location.protocol === 'file:' || STATIC_HOSTS.test(location.hostname) || qs.get('static') === '1';
let apiDown = isStatic;

const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch { return []; } };
const writeLocal = (rows) => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(rows.slice(0, 50))); } catch { /* storage blocked: keep playing */ } };
const dayKey = (iso) => new Date(iso).toDateString();

export async function getScenarios() {
  if (!apiDown) {
    try {
      const res = await fetch('api/scenarios', { cache: 'no-store' });
      if (res.ok) return await res.json();
    } catch { /* fall through */ }
    apiDown = true;
  }
  return (await fetch('scenarios.sample.json', { cache: 'no-store' })).json();
}

export async function getBoard(scope = 'today', limit = 10) {
  if (!apiDown) {
    try {
      const res = await fetch('api/leaderboard?scope=' + scope, { cache: 'no-store' });
      if (res.ok) return { rows: (await res.json()).rows.slice(0, limit), offline: false };
    } catch { /* fall through */ }
    apiDown = true;
  }
  let rows = readLocal();
  if (scope !== 'all') rows = rows.filter((r) => dayKey(r.at) === dayKey(new Date().toISOString()));
  return { rows: rows.sort((a, b) => b.score - a.score).slice(0, limit), offline: true };
}

export async function saveScore(rec) {
  if (!apiDown) {
    try {
      const res = await fetch('api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) });
      if (res.ok) return await res.json();
    } catch { /* fall through */ }
    apiDown = true;
  }
  const all = readLocal();
  const entry = { ...rec, at: new Date().toISOString() };
  all.push(entry);
  all.sort((a, b) => b.score - a.score);
  writeLocal(all);
  const today = all.filter((r) => dayKey(r.at) === dayKey(entry.at));
  return { rankToday: today.indexOf(entry) + 1, offline: true };
}
