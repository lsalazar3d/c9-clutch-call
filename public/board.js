import { getBoard } from './store.js';
const scope = new URLSearchParams(location.search).get('scope') === 'all' ? 'all' : 'today';
document.getElementById('board-title').textContent = scope === 'all' ? 'ALL-TIME TOP 10' : "TODAY'S TOP 10";
const list = document.getElementById('board');
const foot = document.getElementById('board-foot');
let last = '';

function row(r, i) {
  const li = document.createElement('li');
  if (i === 0) li.className = 'first';
  const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = String(i + 1);
  const who = document.createElement('span'); who.className = 'who'; who.textContent = r.initials;
  const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = r.score.toLocaleString();
  const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = r.accuracy + '% - streak ' + r.bestStreak;
  li.append(rank, who, sc, meta);
  return li;
}

async function refresh() {
  try {
    const data = await getBoard(scope, 10);
    const sig = JSON.stringify(data.rows);
    if (sig !== last) {
      last = sig;
      list.replaceChildren(...data.rows.map(row));
      if (!data.rows.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No scores yet. Be the first!'; list.append(li); }
    }
    foot.textContent = (data.offline ? 'Demo mode: scores saved on this device \u00b7 ' : 'Play at the booth to get on the board \u00b7 ') + 'unofficial fan project';
  } catch {
    foot.textContent = 'Waiting for the booth server...';
  }
}
refresh();
setInterval(refresh, 2500);
