import { getScenarios, getBoard, saveScore } from './store.js';
import { GAME_SECONDS, scoreAnswer, newDeck, summarize, mmss, multiplierFor } from './logic.js';
import { detectLang, saveLang, t, callsFor, localizeScenario, tierLabel } from './i18n.js';
import { isMuted, setMuted, unlock, sfx } from './audio.js';
import { arenaArt, brandMark } from './art.js';

const REVEAL_MS = 1600;
const OVER_IDLE_MS = 30000;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

const screens = { attract: $('screen-attract'), play: $('screen-play'), over: $('screen-over') };
function show(name) { for (const [k, s] of Object.entries(screens)) s.classList.toggle('active', k === name); state.screen = name; }

const state = {
  screen: 'attract', lang: detectLang(), scenarios: [], dataset: null, deck: [], lastId: null,
  run: null, idleTimer: null, lastUrgent: 0,
};

function applyChrome() {
  document.documentElement.lang = state.lang;
  document.title = t(state.lang, 'title');
  $('mark').innerHTML = brandMark();
  $('lang-en').classList.toggle('on', state.lang === 'en');
  $('lang-es').classList.toggle('on', state.lang === 'es');
  const muteBtn = $('btn-mute');
  muteBtn.textContent = isMuted() ? t(state.lang, 'unmute') : t(state.lang, 'mute');
  muteBtn.setAttribute('aria-pressed', isMuted() ? 'true' : 'false');
  $('attract-kicker').textContent = t(state.lang, 'attractKicker');
  $('attract-title').textContent = t(state.lang, 'attractTitle');
  $('attract-lead').textContent = t(state.lang, 'attractLead');
  $('btn-start').replaceChildren(document.createTextNode(t(state.lang, 'start') + ' '), Object.assign(el('small'), { textContent: t(state.lang, 'startHint') }));
  $('keys-hint').textContent = t(state.lang, 'keysHint');
  $('mini-title').textContent = t(state.lang, 'todayTop');
  $('disclaimer').textContent = t(state.lang, 'disclaimer');
  $('lbl-score').textContent = t(state.lang, 'score');
  $('lbl-streak').textContent = t(state.lang, 'streak');
  $('ask').textContent = t(state.lang, 'ask');
  const calls = callsFor(state.lang);
  $('attract-calls').replaceChildren(...calls.map((c) => {
    const li = el('li');
    li.append(el('span', 'k', c.key), el('b', '', c.label), el('span', 'call-sub', c.sub));
    return li;
  }));
  paintBadge();
}

function paintBadge() {
  const b = $('badge');
  if (!state.dataset) { b.textContent = t(state.lang, 'loading'); return; }
  const grid = state.dataset.mode === 'grid';
  b.textContent = t(state.lang, grid ? 'gridBadge' : 'placeholderBadge');
  b.className = 'badge ' + state.dataset.mode;
  b.title = t(state.lang, grid ? 'gridNote' : 'placeholderNote');
}

async function loadScenarios() {
  const data = await getScenarios();
  state.scenarios = data.scenarios;
  state.dataset = data.dataset;
  paintBadge();
}

async function drawMini() {
  const { rows } = await getBoard('today', 5);
  const ol = $('mini-board');
  ol.replaceChildren(...rows.map((r) => { const li = el('li'); li.append(el('b', '', r.initials), el('span', '', r.score.toLocaleString())); return li; }));
  if (!rows.length) ol.append(el('li', 'empty', t(state.lang, 'noScores')));
}

function startGame() {
  unlock();
  sfx.start();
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
  const raw = state.deck.shift();
  const s = localizeScenario(raw, state.lang);
  state.lastId = raw.id;
  run.current = { raw, view: s }; run.shownAt = performance.now(); run.locked = false;
  $('reveal').hidden = true;
  $('c-art').innerHTML = arenaArt(raw.arena, raw.side);
  $('c-arena').textContent = s.arena;
  $('c-side').textContent = raw.side === 'attack' ? t(state.lang, 'attacking') : t(state.lang, 'defending');
  $('c-side').className = raw.side;
  $('c-vs').textContent = '1v' + raw.enemiesAlive;
  $('c-ally').replaceChildren(el('i', 'pip on'));
  $('c-foe').replaceChildren(...Array.from({ length: raw.enemiesAlive }, () => el('i', 'pip on')));
  $('c-name').textContent = raw.clutcher + ' · ' + raw.team;
  $('c-brief').textContent = s.brief || '';
  const tags = [t(state.lang, 'intoRound', { t: mmss(raw.secondsIntoRound) })];
  tags.push(raw.spikePlanted ? t(state.lang, 'spikePlanted') : t(state.lang, 'noPlant'));
  if (s.weapon) tags.push(s.weapon);
  if (raw.health) tags.push(t(state.lang, 'hp', { n: raw.health }));
  $('c-tags').replaceChildren(...tags.map((tag) => el('li', tag === t(state.lang, 'spikePlanted') ? 'hot' : '', tag)));
  const hp = $('c-hpwrap');
  if (raw.health) { hp.hidden = false; $('c-hp').style.width = Math.max(8, Math.min(100, raw.health)) + '%'; }
  else hp.hidden = true;
  const card = $('card');
  card.classList.remove('in', 'shake', 'flash-good', 'flash-bad');
  void card.offsetWidth;
  card.classList.add('in');
  sfx.card();
  const box = $('buttons');
  const calls = callsFor(state.lang);
  box.replaceChildren(...calls.map((c) => {
    const b = el('button', 'call'); b.dataset.id = c.id;
    b.append(el('span', 'k', c.key), el('span', 'lbl', c.label), el('span', 'sub', c.sub));
    b.addEventListener('click', () => answer(c.id));
    return b;
  }));
}

function flash(kind) {
  const fx = $('fx');
  fx.hidden = false;
  fx.className = 'fx show ' + kind;
  setTimeout(() => { fx.className = 'fx'; fx.hidden = true; }, 280);
}

function answer(choice) {
  const run = state.run;
  if (!run || run.locked || state.screen !== 'play') return;
  run.locked = true;
  const { raw, view } = run.current;
  const ms = performance.now() - run.shownAt;
  const correct = choice === raw.answer;
  const prevMult = multiplierFor(run.streak);
  const res = scoreAnswer({ correct, streak: run.streak, ms });
  run.score += res.points; run.streak = res.streak;
  run.rounds.push({ scenario: raw, view, choice, correct, ms, points: res.points, multiplier: res.multiplier, bonus: res.bonus });
  for (const b of document.querySelectorAll('#buttons .call')) {
    b.disabled = true;
    if (b.dataset.id === raw.answer) b.classList.add('right');
    else if (b.dataset.id === choice) b.classList.add('wrong');
  }
  const card = $('card');
  card.classList.add(correct ? 'flash-good' : 'flash-bad');
  if (!correct) card.classList.add('shake');
  flash(correct ? 'good' : 'bad');
  if (correct) {
    sfx.correct(res.multiplier);
    if (multiplierFor(run.streak) > prevMult) sfx.streak();
  } else sfx.wrong();
  const r = $('reveal');
  r.hidden = false; r.className = 'reveal ' + (correct ? 'good' : 'bad');
  const pts = correct
    ? t(state.lang, 'plusPoints', { n: res.points }) + (res.multiplier > 1 ? t(state.lang, 'timesMult', { n: res.multiplier }) : '')
    : t(state.lang, 'missed');
  r.replaceChildren(el('b', '', pts), el('span', '', view.reveal));
  hud(true);
  run.reveal = setTimeout(() => { if (state.screen === 'play' && state.run === run) nextScenario(); }, REVEAL_MS);
}

function hud(pop) {
  const run = state.run;
  $('hud-score').textContent = run.score.toLocaleString();
  $('hud-streak').textContent = String(run.streak);
  const mult = multiplierFor(run.streak);
  const m = $('hud-mult'); m.textContent = 'x' + mult; m.classList.toggle('hot', mult > 1);
  const filled = mult >= 5 ? 3 : run.streak % 3;
  [...$('mult-pips').children].forEach((pip, i) => pip.classList.toggle('on', i < filled));
  if (mult >= 5) $('next-mult').textContent = t(state.lang, 'maxMult');
  else $('next-mult').textContent = t(state.lang, 'nextMult', { n: 3 - filled, m: mult + 1 });
  if (pop) { m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); }
}

function tick() {
  const run = state.run;
  if (!run) return;
  const left = Math.max(0, run.endsAt - performance.now());
  $('timer-bar').style.width = (left / (GAME_SECONDS * 1000)) * 100 + '%';
  $('timer-text').textContent = mmss(Math.ceil(left / 1000));
  const urgent = left < 10000;
  $('screen-play').classList.toggle('urgent', urgent);
  if (urgent && left > 0 && performance.now() - state.lastUrgent > 900) { sfx.urgent(); state.lastUrgent = performance.now(); }
  if (left <= 0) return finish();
  run.raf = requestAnimationFrame(tick);
}

function finish() {
  const run = state.run;
  cancelAnimationFrame(run.raf); clearTimeout(run.reveal);
  sfx.over();
  const sum = summarize(run.rounds);
  show('over');
  const box = $('summary');
  box.replaceChildren();
  box.append(el('p', 'tier', tierLabel(state.lang, sum.score)), el('h2', 'final', sum.score.toLocaleString() + ' ' + t(state.lang, 'pts')));
  const stats = el('div', 'stats');
  for (const [lbl, val] of [
    [t(state.lang, 'accuracy'), sum.accuracy + '%'],
    [t(state.lang, 'bestStreak'), String(sum.bestStreak)],
    [t(state.lang, 'topMult'), 'x' + sum.maxMultiplier],
    [t(state.lang, 'avgRead'), sum.avgReadSeconds + 's'],
  ]) {
    const d = el('div'); d.append(el('b', '', val), el('span', '', lbl)); stats.append(d);
  }
  box.append(stats);

  const replay = el('div', 'replay');
  replay.append(el('h3', '', t(state.lang, 'instantReplay')));
  if (!run.rounds.length) replay.append(el('p', 'empty', t(state.lang, 'noCalls')));
  const calls = callsFor(state.lang);
  run.rounds.forEach((r, i) => {
    const view = localizeScenario(r.scenario, state.lang);
    const d = document.createElement('details'); d.className = r.correct ? 'ok' : 'miss';
    const sm = document.createElement('summary');
    const mine = calls.find((c) => c.id === r.choice).label;
    const real = calls.find((c) => c.id === r.scenario.answer).label;
    sm.append(
      el('span', 'n', String(i + 1)),
      el('span', 'what', '1v' + r.scenario.enemiesAlive + ' · ' + view.arena),
      el('span', 'mycall', r.correct ? mine : mine + ' / ' + t(state.lang, 'was') + ' ' + real),
      el('span', 'pts', r.correct ? '+' + r.points : '0'),
    );
    d.append(sm);
    const ul = el('ul', 'tl');
    ul.append(el('li', 'headline', view.reveal));
    for (const e of view.timeline) ul.append(el('li', '', mmss(e.t) + '  ' + e.text));
    d.append(ul); replay.append(d);
  });
  box.append(replay);

  const form = el('form', 'save');
  const input = el('input');
  input.maxLength = 3; input.placeholder = 'AAA'; input.setAttribute('aria-label', t(state.lang, 'initials'));
  input.autocomplete = 'off'; input.autocapitalize = 'characters';
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  const save = el('button', 'big small', t(state.lang, 'saveScore')); save.type = 'submit';
  const again = el('button', 'ghost compact', t(state.lang, 'playAgain')); again.type = 'button';
  again.addEventListener('click', () => { startGame(); });
  const msg = el('p', 'msg');
  const pad = el('div', 'pad');
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
  for (const ch of letters) {
    const b = el('button', '', ch); b.type = 'button';
    b.addEventListener('click', () => { if (input.disabled) return; input.value = (input.value + ch).slice(0, 3); sfx.tap(); });
    pad.append(b);
  }
  const del = el('button', 'wide', '⌫'); del.type = 'button';
  del.addEventListener('click', () => { if (!input.disabled) input.value = input.value.slice(0, -1); });
  pad.append(del);
  const row = el('div', 'save-row');
  row.append(input, save, again);
  form.append(row, pad);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    save.disabled = true; input.disabled = true;
    const out = await saveScore({ initials: input.value || 'AAA', score: sum.score, accuracy: sum.accuracy, bestStreak: sum.bestStreak });
    sfx.save();
    msg.textContent = (out.rankToday ? t(state.lang, 'rankToday', { n: out.rankToday }) + ' ' : '') + (out.offline ? t(state.lang, 'savedLocal') : t(state.lang, 'checkBooth'));
    armIdle(8000);
  });
  box.append(form, msg);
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
  applyChrome();
  drawMini();
}

function setLang(lang) {
  state.lang = lang === 'es' ? 'es' : 'en';
  saveLang(state.lang);
  applyChrome();
  if (state.screen === 'attract') drawMini();
  if (state.screen === 'play' && state.run && state.run.current) {
    const run = state.run;
    const raw = run.current.raw;
    const view = localizeScenario(raw, state.lang);
    run.current.view = view;
    $('c-arena').textContent = view.arena;
    $('c-brief').textContent = view.brief || '';
    $('c-side').textContent = raw.side === 'attack' ? t(state.lang, 'attacking') : t(state.lang, 'defending');
    $('ask').textContent = t(state.lang, 'ask');
    const tags = [t(state.lang, 'intoRound', { t: mmss(raw.secondsIntoRound) })];
    tags.push(raw.spikePlanted ? t(state.lang, 'spikePlanted') : t(state.lang, 'noPlant'));
    if (view.weapon) tags.push(view.weapon);
    if (raw.health) tags.push(t(state.lang, 'hp', { n: raw.health }));
    $('c-tags').replaceChildren(...tags.map((tag) => el('li', tag === t(state.lang, 'spikePlanted') ? 'hot' : '', tag)));
    const calls = callsFor(state.lang);
    // While the answer feedback is showing the round is locked; keep the buttons disabled and their right/wrong marks.
    const answered = run.locked ? run.rounds[run.rounds.length - 1] : null;
    $('buttons').replaceChildren(...calls.map((c) => {
      const b = el('button', 'call'); b.dataset.id = c.id;
      b.append(el('span', 'k', c.key), el('span', 'lbl', c.label), el('span', 'sub', c.sub));
      if (answered) {
        b.disabled = true;
        if (c.id === raw.answer) b.classList.add('right');
        else if (c.id === answered.choice) b.classList.add('wrong');
      }
      b.addEventListener('click', () => answer(c.id));
      return b;
    }));
    const reveal = $('reveal');
    if (answered && !reveal.hidden) {
      const pts = answered.correct
          ? t(state.lang, 'plusPoints', { n: answered.points }) + (answered.multiplier > 1 ? t(state.lang, 'timesMult', { n: answered.multiplier }) : '')
          : t(state.lang, 'missed');
      reveal.replaceChildren(el('b', '', pts), el('span', '', view.reveal));
      answered.view = view;
    }
    hud();
  }
}

document.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (state.screen === 'attract' && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); startGame(); }
  else if (state.screen === 'play') { const c = callsFor(state.lang).find((x) => x.key === e.key); if (c) answer(c.id); }
});
document.addEventListener('pointerdown', () => {
  unlock();
  if (state.screen === 'over') armIdle(OVER_IDLE_MS);
});
$('btn-start').addEventListener('click', startGame);
$('lang-en').addEventListener('click', () => setLang('en'));
$('lang-es').addEventListener('click', () => setLang('es'));
$('btn-mute').addEventListener('click', () => { setMuted(!isMuted()); applyChrome(); if (!isMuted()) sfx.tap(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

applyChrome();
loadScenarios().then(drawMini).catch(() => { $('badge').textContent = t(state.lang, 'offlineBadge'); });
setInterval(() => { if (state.screen === 'attract') drawMini(); }, 5000);
