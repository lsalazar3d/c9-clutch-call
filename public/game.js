import { getScenarios, getBoard, saveScore } from './store.js';
import { GAME_SECONDS, CALLS, scoreAnswer, newDeck, tierFor, summarize, mmss } from './logic.js';

const REVEAL_MS = 1500;
const OVER_IDLE_MS = 30000;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

const screens = { attract: $('screen-attract'), play: $('screen-play'), over: $('screen-over') };
function show(name) { for (const [k, s] of Object.entries(screens)) s.classList.toggle('active', k === name); state.screen = name; }

const state = { screen: 'attract', scenarios: [], dataset: null, deck: [], lastId: null, run: null, idleTimer: null, offline: false };

// ---------- data (see store.js: server first, localStorage/static fallback) ----------
async function loadScenarios() {
  const data = await getScenarios();
  state.scenarios = data.scenarios;
  state.dataset = data.dataset;
  const b = $('badge');
  b.textContent = data.dataset.mode === 'grid' ? 'OFFICIAL GRID DATA' : 'PLACEHOLDER DATA';
  b.className = 'badge ' + data.dataset.mode;
  b.title = data.dataset.note || '';
}
async function postScore(rec) { return saveScore(rec); }
async function drawMini() {
  const { rows } = await getBoard('today', 5);
  const ol = $('mini-board');
  ol.replaceChildren(...rows.map((r) => { const li = el('li'); li.append(el('b', '', r.initials), el('span', '', r.score.toLocaleString())); return li; }));
  if (!rows.length) ol.append(el('li', 'empty', 'No scores yet - be the first!'));
}

// ---------- game ----------
function startGame() {
  clearTimeout(state.idleTimer);
  state.deck = newDeck(state.scenarios, state.lastId);
  state.run = { score: 0, streak: 0, rounds: [], current: null, shownAt: 0, endsAt: performance.now() + GAME_SECONDS * 1000, locked: false, raf: 0, reveal: null };
  show('play');
  hud();
  nextScenario();
  tick();
}

function nextScenario() {
  const run = state.run;
  if (!state.deck.length) state.deck = newDeck(state.scenarios, state.lastId);
  const s = state.deck.shift();
  state.lastId = s.id;
  run.current = s; run.shownAt = performance.now(); run.locked = false;
  $('reveal').hidden = true;
  $('c-arena').textContent = s.arena;
  $('c-side').textContent = s.side === 'attack' ? 'ATTACKING' : 'DEFENDING';
  $('c-side').className = s.side;
  $('c-vs').textContent = '1v' + s.enemiesAlive;
  $('c-ally').replaceChildren(el('i', 'pip on'));
  $('c-foe').replaceChildren(...Array.from({ length: s.enemiesAlive }, () => el('i', 'pip on')));
  $('c-name').textContent = s.clutcher + ' (' + s.team + ')';
  const tags = [mmss(s.secondsIntoRound) + ' into the round'];
  tags.push(s.spikePlanted ? 'SPIKE PLANTED' : 'NO PLANT');
  if (s.weapon) tags.push(s.weapon);
  if (s.health) tags.push(s.health + ' HP');
  $('c-tags').replaceChildren(...tags.map((t) => el('li', t === 'SPIKE PLANTED' ? 'hot' : '', t)));
  const card = $('card'); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
  const box = $('buttons');
  box.replaceChildren(...CALLS.map((c) => {
    const b = el('button', 'call'); b.dataset.id = c.id;
    b.append(el('span', 'k', c.key), el('span', 'lbl', c.label), el('span', 'sub', c.sub));
    b.addEventListener('click', () => answer(c.id));
    return b;
  }));
}

function answer(choice) {
  const run = state.run;
  if (!run || run.locked || state.screen !== 'play') return;
  run.locked = true;
  const s = run.current;
  const ms = performance.now() - run.shownAt;
  const correct = choice === s.answer;
  const res = scoreAnswer({ correct, streak: run.streak, ms });
  run.score += res.points; run.streak = res.streak;
  run.rounds.push({ scenario: s, choice, correct, ms, points: res.points, multiplier: res.multiplier, bonus: res.bonus });
  for (const b of document.querySelectorAll('#buttons .call')) {
    b.disabled = true;
    if (b.dataset.id === s.answer) b.classList.add('right');
    else if (b.dataset.id === choice) b.classList.add('wrong');
  }
  const r = $('reveal');
  r.hidden = false; r.className = 'reveal ' + (correct ? 'good' : 'bad');
  r.replaceChildren(el('b', '', correct ? '+' + res.points + (res.multiplier > 1 ? '  (x' + res.multiplier + ')' : '') : 'MISSED'), el('span', '', s.reveal));
  hud(true);
  run.reveal = setTimeout(() => { if (state.screen === 'play' && state.run === run) nextScenario(); }, REVEAL_MS);
}

function hud(pop) {
  const run = state.run;
  $('hud-score').textContent = run.score.toLocaleString();
  $('hud-streak').textContent = String(run.streak);
  const mult = Math.min(5, 1 + Math.floor(run.streak / 3));
  const m = $('hud-mult'); m.textContent = 'x' + mult; m.classList.toggle('hot', mult > 1);
  if (pop) { m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); }
}

function tick() {
  const run = state.run;
  if (!run) return;
  const left = Math.max(0, run.endsAt - performance.now());
  $('timer-bar').style.width = (left / (GAME_SECONDS * 1000)) * 100 + '%';
  $('timer-text').textContent = mmss(Math.ceil(left / 1000));
  $('screen-play').classList.toggle('urgent', left < 10000);
  if (left <= 0) return finish();
  run.raf = requestAnimationFrame(tick);
}

// ---------- summary / instant replay ----------
function finish() {
  const run = state.run;
  cancelAnimationFrame(run.raf); clearTimeout(run.reveal);
  const sum = summarize(run.rounds);
  show('over');
  const box = $('summary');
  box.replaceChildren();
  box.append(el('p', 'tier', tierFor(sum.score)), el('h2', 'final', sum.score.toLocaleString() + ' pts'));
  const stats = el('div', 'stats');
  for (const [lbl, val] of [['Accuracy', sum.accuracy + '%'], ['Best streak', String(sum.bestStreak)], ['Top multiplier', 'x' + sum.maxMultiplier], ['Avg read', sum.avgReadSeconds + 's']]) {
    const d = el('div'); d.append(el('b', '', val), el('span', '', lbl)); stats.append(d);
  }
  box.append(stats);

  const replay = el('div', 'replay');
  replay.append(el('h3', '', 'INSTANT REPLAY'));
  if (!run.rounds.length) replay.append(el('p', 'empty', 'Time ran out before a call - go again!'));
  run.rounds.forEach((r, i) => {
    const d = document.createElement('details'); d.className = r.correct ? 'ok' : 'miss';
    const sm = document.createElement('summary');
    const mine = CALLS.find((c) => c.id === r.choice).label; const real = CALLS.find((c) => c.id === r.scenario.answer).label;
    sm.append(el('span', 'n', String(i + 1)), el('span', 'what', '1v' + r.scenario.enemiesAlive + ' - ' + r.scenario.arena),
      el('span', 'mycall', r.correct ? mine : mine + ' / was ' + real), el('span', 'pts', r.correct ? '+' + r.points : '0'));
    d.append(sm);
    const ul = el('ul', 'tl');
    ul.append(el('li', 'headline', r.scenario.reveal));
    for (const e of r.scenario.timeline) ul.append(el('li', '', mmss(e.t) + '  ' + e.text));
    d.append(ul); replay.append(d);
  });
  box.append(replay);

  const form = el('form', 'save');
  const input = el('input'); input.maxLength = 3; input.placeholder = 'AAA'; input.setAttribute('aria-label', 'Your initials'); input.autocomplete = 'off'; input.autocapitalize = 'characters';
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  const save = el('button', 'big small', 'SAVE SCORE'); save.type = 'submit';
  const again = el('button', 'ghost', 'PLAY AGAIN'); again.type = 'button'; again.addEventListener('click', () => { startGame(); });
  const msg = el('p', 'msg');
  form.append(input, save);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    save.disabled = true; input.disabled = true;
    const out = await postScore({ initials: input.value || 'AAA', score: sum.score, accuracy: sum.accuracy, bestStreak: sum.bestStreak });
    msg.textContent = (out.rankToday ? 'You are #' + out.rankToday + ' today! ' : '') + (out.offline ? '(saved on this device - demo mode)' : 'Check the booth screen.');
    armIdle(8000);
  });
  box.append(form, msg, again);
  input.focus();
  armIdle(OVER_IDLE_MS);
}

function armIdle(ms) {
  clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(toAttract, ms);
}
function toAttract() {
  clearTimeout(state.idleTimer);
  state.run = null;
  show('attract');
  drawMini();
}

// ---------- input ----------
document.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (state.screen === 'attract' && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); startGame(); }
  else if (state.screen === 'play') { const c = CALLS.find((x) => x.key === e.key); if (c) answer(c.id); }
});
document.addEventListener('pointerdown', () => { if (state.screen === 'over') armIdle(OVER_IDLE_MS); });
$('btn-start').addEventListener('click', startGame);
// Booth hygiene: block the context menu and pinch zoom.
document.addEventListener('contextmenu', (e) => e.preventDefault());

loadScenarios().then(drawMini).catch(() => { $('badge').textContent = 'SERVER OFFLINE'; });
setInterval(() => { if (state.screen === 'attract') drawMini(); }, 5000);
