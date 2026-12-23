#!/usr/bin/env node
/**
 * Turn official GRID VALORANT series feeds (zstd-compressed JSON Lines from the hackathon data repo)
 * into C9 Clutch Call scenarios.
 *
 * A "clutch" = the first moment a team is down to its LAST living player while 2+ enemies are alive.
 * The outcome label is derived from what really happened afterwards:
 *   win   -> that team won the round
 *   kills -> lost the round, but the clutcher killed at least one enemy after the clutch began
 *   none  -> lost the round without a kill after the clutch began
 *
 * LICENSE NOTE: the GRID data may only be used for the hackathon and must NEVER be committed or published.
 * Keep the data repo OUTSIDE this project (set STL_DATA_DIR) and keep the output in data/generated/ (git-ignored).
 *
 * Usage:
 *   node tools/grid-import.mjs --data ../stl-hackathon-2026-grid-starter [--team Cloud9] [--series 2748750,2748754] [--limit-series 6] [--max 40]
 *   node tools/grid-import.mjs --file path/to/events_123_grid.jsonl.zst [--team Cloud9]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { ROOT, validateDoc } from '../lib/scenarios.js';

const KILL_TYPES = new Set(['player-killed-player', 'player-selfkilled-player', 'player-teamkilled-player']);
const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : 'Unknown');

function prettyWinType(winType, lang = 'en') {
  const en = {
    bombExploded: 'spike detonated',
    bombDefused: 'defused',
    opponentEliminated: 'elimination',
    elimination: 'elimination',
    timeExpired: 'time expired',
  };
  const es = {
    bombExploded: 'spike detonado',
    bombDefused: 'desactivado',
    opponentEliminated: 'eliminación',
    elimination: 'eliminación',
    timeExpired: 'tiempo agotado',
  };
  const map = lang === 'es' ? es : en;
  return map[winType] || winType;
}

function spanishEvent(text, name) {
  if (text === 'Round won') return 'Ronda ganada';
  if (text === name + ' is eliminated') return name + ' es eliminado';
  const kill = text.match(new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' eliminates (.+)$'));
  if (kill) return name + ' elimina a ' + kill[1];
  const left = text.match(/ is left alone against (\d+)$/);
  if (left) return name + ' queda solo contra ' + left[1];
  return text;
}

/** Stream envelopes (one JSON object per line) out of a .jsonl.zst or plain .jsonl file. */
export async function* readEnvelopes(file) {
  let input = fs.createReadStream(file);
  if (file.endsWith('.zst')) {
    if (typeof zlib.createZstdDecompress !== 'function') throw new Error('This Node.js has no zstd support. Use Node 22.15+ (or 24).');
    input = input.pipe(zlib.createZstdDecompress());
  }
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try { yield JSON.parse(line); } catch { /* skip a corrupt line rather than lose a whole match */ }
  }
}

/**
 * Walk the envelopes of ONE series feed and return clutch scenarios.
 * Only the GRID event types and fields documented in the starter README are used.
 */
export async function extractClutches(envelopes, { team = '', seriesId = '' } = {}) {
  const wanted = String(team).toLowerCase();
  const found = [];            // { gameId, scenario }
  let game = null;             // { id, map, teamName: {id:name}, playerName: {id:name}, roundNo }
  let round = null;

  const aliveOf = (tid) => round.alive.get(tid) || new Set();

  const maybeStartClutch = (tid, ts) => {
    if (round.checked.has(tid)) return;
    const mine = aliveOf(tid);
    const others = [...round.alive.entries()].filter(([k]) => k !== tid);
    const enemies = others.reduce((n, [, set]) => n + set.size, 0);
    if (mine.size !== 1) return;
    round.checked.add(tid);                       // only the FIRST time a team is down to one player
    if (enemies < 2) return;                      // 1v1 is not a clutch scenario
    const pid = [...mine][0];
    round.clutches.push({
      teamId: tid, playerId: pid, enemies: Math.min(5, enemies),
      t: Math.max(0, Math.round((ts - round.t0) / 1000)), planted: round.plantedAt !== null,
      side: round.sideByTeam.get(tid) || null, killsAfter: 0, timeline: [],
    });
  };

  for await (const env of envelopes) {
    const ts = Date.parse(env.occurredAt);
    for (const ev of env.events || []) {
      const type = ev.type;
      if (type === 'series-!started-game') {
        // an abandoned/replayed map: drop everything recorded for that game
        const gid = ev.target && ev.target.id;
        for (let i = found.length - 1; i >= 0; i--) if (found[i].gameId === gid) found.splice(i, 1);
        continue;
      }
      if (type === 'game-started-round') {
        const gs = ev.actor && ev.actor.state;
        if (!gs) continue;
        if (!game || game.id !== gs.id) game = { id: gs.id, map: gs.map && gs.map.name, teamName: {}, playerName: {}, roundNo: 0 };
        if (gs.map && gs.map.name) game.map = gs.map.name;
        round = { alive: new Map(), t0: ts, plantedAt: null, checked: new Set(), clutches: [], sideByTeam: new Map() };
        game.roundNo += 1;
        for (const t of gs.teams || []) {
          game.teamName[t.id] = t.name || game.teamName[t.id] || t.id;
          if (t.side) round.sideByTeam.set(t.id, t.side);
          const set = new Set();
          for (const p of t.players || []) { set.add(p.id); game.playerName[p.id] = p.name || game.playerName[p.id] || p.id; }
          round.alive.set(t.id, set);
        }
        continue;
      }
      if (!game || !round) continue;
      if (type === 'round-ended-freezetime') { round.t0 = ts; continue; }
      if (type === 'player-completed-plantBomb') { if (round.plantedAt === null) round.plantedAt = Math.round((ts - round.t0) / 1000); continue; }
      if (KILL_TYPES.has(type)) {
        const victim = ev.target && ev.target.state;
        const killer = ev.actor && ev.actor.state;
        if (!victim) continue;
        const vTeam = victim.teamId;
        if (victim.side) round.sideByTeam.set(vTeam, victim.side);
        if (victim.name) game.playerName[victim.id] = victim.name;
        if (killer && killer.name) game.playerName[killer.id] = killer.name;
        const set = round.alive.get(vTeam);
        if (set) set.delete(victim.id);
        const sec = Math.max(0, Math.round((ts - round.t0) / 1000));
        for (const c of round.clutches) {
          if (c.playerId === victim.id) c.timeline.push({ t: sec, text: (game.playerName[victim.id] || 'Clutcher') + ' is eliminated' });
          else if (killer && c.playerId === killer.id && type === 'player-killed-player') {
            c.killsAfter += 1;
            c.timeline.push({ t: sec, text: (game.playerName[killer.id] || 'Clutcher') + ' eliminates ' + (game.playerName[victim.id] || 'an opponent') });
          }
        }
        maybeStartClutch(vTeam, ts);
        continue;
      }
      if (type === 'team-won-round') {
        const winner = ev.actor && ev.actor.id;
        const winType = ev.actor && ev.actor.stateDelta && ev.actor.stateDelta.round && ev.actor.stateDelta.round.winType;
        for (const c of round.clutches) {
          const tname = game.teamName[c.teamId] || '';
          if (wanted && !tname.toLowerCase().includes(wanted)) continue;
          if (!c.side) continue;
          const name = game.playerName[c.playerId] || 'Clutcher';
          const answer = c.teamId === winner ? 'win' : (c.killsAfter > 0 ? 'kills' : 'none');
          const reveal = answer === 'win'
            ? name + ' wins the 1v' + c.enemies + (winType ? ' (' + prettyWinType(winType) + ')' : '') + '.'
            : answer === 'kills'
              ? name + ' takes ' + c.killsAfter + ' down but the round is lost.'
              : name + ' loses the 1v' + c.enemies + ' without a kill.';
          const revealEs = answer === 'win'
            ? name + ' gana el 1v' + c.enemies + (winType ? ' (' + prettyWinType(winType, 'es') + ')' : '') + '.'
            : answer === 'kills'
              ? name + ' elimina a ' + c.killsAfter + ' pero pierde la ronda.'
              : name + ' pierde el 1v' + c.enemies + ' sin baja.';
          const timeline = c.timeline.length ? c.timeline.slice() : [{ t: c.t, text: name + ' is left alone against ' + c.enemies }];
          if (answer === 'win' && !timeline.some((x) => /wins/.test(x.text))) timeline.push({ t: timeline[timeline.length - 1].t + 1, text: 'Round won' });
          const timelineEs = timeline.map((e) => ({ t: e.t, text: spanishEvent(e.text, name) }));
          const brief = name + ' is alone in a 1v' + c.enemies + (c.planted ? ' with the spike planted.' : '.');
          const briefEs = name + ' está solo en un 1v' + c.enemies + (c.planted ? ' con el spike plantado.' : '.');
          const scenario = {
            id: 'grid-' + (seriesId || 'x') + '-' + game.id.slice(0, 8) + '-r' + game.roundNo + '-p' + c.playerId,
            arena: cap(game.map), side: c.side === 'attacker' ? 'attack' : 'defense',
            clutcher: name, team: tname, enemiesAlive: c.enemies, secondsIntoRound: Math.min(299, c.t),
            spikePlanted: c.planted, answer, brief, reveal, timeline,
            es: { arena: cap(game.map), brief: briefEs, reveal: revealEs, timeline: timelineEs },
          };
          found.push({ gameId: game.id, scenario });
        }
        round = null;
      }
    }
  }
  return found.map((f) => f.scenario);
}

/** Pick up to max scenarios, keeping the three outcomes balanced so the game stays interesting. */
export function balance(scenarios, max = 40) {
  const buckets = { win: [], kills: [], none: [] };
  for (const s of scenarios) buckets[s.answer].push(s);
  const out = [];
  while (out.length < max && (buckets.win.length || buckets.kills.length || buckets.none.length)) {
    for (const k of ['win', 'kills', 'none']) { const s = buckets[k].shift(); if (s && out.length < max) out.push(s); }
  }
  return out;
}

function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { cells.push(cur); cur = ''; } else cur += ch;
    }
    cells.push(cur); rows.push(cells);
  }
  const head = rows.shift() || [];
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

function args(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { o[argv[i].slice(2)] = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true'; }
  return o;
}

async function main() {
  const a = args(process.argv.slice(2));
  const team = a.team ?? 'Cloud9';
  const max = Number(a.max) || 40;
  const dataDir = path.resolve(a.data || process.env.STL_DATA_DIR || path.join(ROOT, '..', 'stl-hackathon-2026-grid-starter'));
  if (path.relative(ROOT, dataDir) && !path.relative(ROOT, dataDir).startsWith('..')) {
    console.error('Refusing to run: the GRID data directory is INSIDE this project. Move it next to the project (licence: never commit the data).');
    process.exit(2);
  }
  const jobs = [];
  if (a.file) jobs.push({ file: path.resolve(a.file), seriesId: (a.file.match(/events_(\d+)_/) || [])[1] || 'file' });
  else {
    const csv = path.join(dataDir, 'val', 'series.csv');
    if (!fs.existsSync(csv)) { console.error('Cannot find ' + csv + '\nClone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter next to this project, or set STL_DATA_DIR / --data.'); process.exit(1); }
    let rows = parseCsv(fs.readFileSync(csv, 'utf8'));
    if (a.series) { const want = new Set(a.series.split(',')); rows = rows.filter((r) => want.has(r.series_id)); }
    else { if (team) rows = rows.filter((r) => (r.teams || '').toLowerCase().includes(team.toLowerCase())); rows.sort((x, y) => (y.scheduled_start || '').localeCompare(x.scheduled_start || '')); rows = rows.slice(0, Number(a['limit-series']) || 6); }
    for (const r of rows) jobs.push({ file: path.join(dataDir, r.file), seriesId: r.series_id });
  }
  if (!jobs.length) { console.error('No matching series found.'); process.exit(1); }
  let all = [];
  for (const j of jobs) {
    process.stdout.write('reading series ' + j.seriesId + ' ... ');
    const found = await extractClutches(readEnvelopes(j.file), { team, seriesId: j.seriesId });
    console.log(found.length + ' clutch situations');
    all = all.concat(found);
  }
  const picked = balance(all, max);
  const doc = {
    dataset: { mode: 'grid', label: 'OFFICIAL GRID DATA (local copy)', note: 'Generated locally from the Sky\'s The Limit 2026 GRID starter data. Licensed for the hackathon only. Do not commit or publish this file.' },
    scenarios: picked,
  };
  const errs = validateDoc(doc);
  if (errs.length) { console.error('Generated data failed validation:\n' + errs.slice(0, 10).join('\n')); process.exit(1); }
  const out = path.resolve(a.out || path.join(ROOT, 'data', 'generated', 'grid-scenarios.json'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(doc, null, 2));
  const counts = picked.reduce((m, s) => ((m[s.answer] = (m[s.answer] || 0) + 1), m), {});
  console.log('Wrote ' + picked.length + ' scenarios -> ' + out + '  ' + JSON.stringify(counts));
  if (picked.length < 5) console.warn('Fewer than 5 scenarios: the game falls back to placeholder data. Add more series (--limit-series 20) or drop --team.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
