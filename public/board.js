import { getBoard } from './store.js';
import { detectLang, saveLang, t } from './i18n.js';
import { brandMark } from './art.js';

const scope = new URLSearchParams(location.search).get('scope') === 'all' ? 'all' : 'today';
const list = document.getElementById('board');
const podium = document.getElementById('podium');
const foot = document.getElementById('board-foot');
let last = '';
let lang = detectLang();

function applyChrome() {
  document.documentElement.lang = lang;
  document.title = t(lang, 'boardTitle');
  document.getElementById('mark').innerHTML = brandMark();
  document.getElementById('lang-en').classList.toggle('on', lang === 'en');
  document.getElementById('lang-es').classList.toggle('on', lang === 'es');
  document.getElementById('live-pill').textContent = t(lang, 'live');
  document.getElementById('board-title').textContent = t(lang, scope === 'all' ? 'allTimeTop10' : 'todayTop10');
}

function row(r, i) {
  const li = document.createElement('li');
  if (i === 0) li.className = 'first';
  const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = String(i + 1);
  const who = document.createElement('span'); who.className = 'initials'; who.textContent = r.initials;
  const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = r.score.toLocaleString();
  const meta = document.createElement('span'); meta.className = 'meta';
  meta.textContent = t(lang, 'boardMeta', { acc: r.accuracy, n: r.bestStreak });
  li.append(rank, who, sc, meta);
  return li;
}

function podiumItem(r, place, cls) {
  const li = document.createElement('li');
  if (cls) li.className = cls;
  const rank = document.createElement('div'); rank.className = 'rank'; rank.textContent = '#' + place;
  const who = document.createElement('span'); who.className = 'initials'; who.textContent = r.initials;
  const sc = document.createElement('div'); sc.className = 'sc'; sc.textContent = r.score.toLocaleString();
  const meta = document.createElement('div'); meta.className = 'meta';
  meta.textContent = t(lang, 'boardMeta', { acc: r.accuracy, n: r.bestStreak });
  li.append(rank, who, sc, meta);
  return li;
}

function paint(rows) {
  if (rows.length >= 3) {
    podium.hidden = false;
    podium.replaceChildren(podiumItem(rows[1], 2), podiumItem(rows[0], 1, 'gold'), podiumItem(rows[2], 3));
    list.replaceChildren(...rows.slice(3).map((r, i) => row(r, i + 3)));
  } else {
    podium.hidden = true;
    podium.replaceChildren();
    list.replaceChildren(...rows.map(row));
  }
  if (!rows.length) {
    const li = document.createElement('li'); li.className = 'empty'; li.textContent = t(lang, 'boardEmpty'); list.append(li);
  }
}

async function refresh() {
  try {
    const data = await getBoard(scope, 10);
    const sig = JSON.stringify({ rows: data.rows, lang });
    if (sig !== last) {
      last = sig;
      paint(data.rows);
    }
    foot.textContent = data.offline ? t(lang, 'boardFootDemo') : t(lang, 'boardFoot');
  } catch {
    foot.textContent = t(lang, 'boardWait');
  }
}

function setLang(next) {
  lang = next === 'es' ? 'es' : 'en';
  saveLang(lang);
  applyChrome();
  last = '';
  refresh();
}

document.getElementById('lang-en').addEventListener('click', () => setLang('en'));
document.getElementById('lang-es').addEventListener('click', () => setLang('es'));
applyChrome();
refresh();
setInterval(refresh, 2500);
