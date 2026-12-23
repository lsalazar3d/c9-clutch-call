import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { extractClutches, readEnvelopes, balance } from '../tools/grid-import.mjs';
import { validateDoc } from '../lib/scenarios.js';

// A tiny SYNTHETIC feed that follows the documented GRID event shapes. It is NOT GRID data.
const A = ['a1', 'a2', 'a3', 'a4', 'a5']; const B = ['b1', 'b2', 'b3', 'b4', 'b5'];
let seq = 0; let clock = Date.parse('2026-01-01T00:00:00Z');
const env = (events, dt = 1000) => ({ id: 'e' + ++seq, occurredAt: new Date((clock += dt)).toISOString(), seriesId: 'S1', sequenceNumber: seq, events });
const team = (id, name, side, ids) => ({ id, name, side, players: ids.map((p) => ({ id: p, name: 'P-' + p })) });
const startRound = () => env([{ id: 'x', type: 'game-started-round', actor: { type: 'game', id: 'game-1', state: { id: 'game-1', map: { name: 'lotus' }, teams: [team('1', 'Cloud9', 'attacker', A), team('2', 'Opponents', 'defender', B)] } }, action: 'started', target: { type: 'round', id: 'round-x' } }]);
const freeze = () => env([{ id: 'f', type: 'round-ended-freezetime', actor: { type: 'round', id: 'r' }, action: 'ended', target: { type: 'freezetime', id: 'f' } }], 20000);
const kill = (by, victim, vTeam, side) => env([{ id: 'k' + seq, type: 'player-killed-player', actor: { type: 'player', id: by, state: { id: by, name: 'P-' + by, teamId: vTeam === '1' ? '2' : '1' } }, action: 'killed', target: { type: 'player', id: victim, state: { id: victim, name: 'P-' + victim, teamId: vTeam, side } } }], 4000);
const won = (winner, winType) => env([{ id: 'w', type: 'team-won-round', actor: { type: 'team', id: winner, stateDelta: { round: { won: true, winType } } }, action: 'won', target: { type: 'round', id: 'round-x' } }]);

function feed() {
  const out = [];
  // Round 1: Cloud9 ends 1v5 (a5), a5 kills b1 but loses -> 'kills'
  out.push(startRound(), freeze(), kill('b1', 'a1', '1', 'attacker'), kill('b2', 'a2', '1', 'attacker'), kill('b3', 'a3', '1', 'attacker'), kill('b4', 'a4', '1', 'attacker'),
    kill('a5', 'b1', '2', 'defender'), kill('b2', 'a5', '1', 'attacker'), won('2', 'elimination'));
  // Round 2: Cloud9 ends 1v4 and wins -> 'win'
  out.push(startRound(), freeze(), kill('b1', 'a1', '1', 'attacker'), kill('b2', 'a2', '1', 'attacker'), kill('a3', 'b5', '2', 'defender'), kill('b3', 'a3', '1', 'attacker'), kill('b4', 'a4', '1', 'attacker'), kill('a5', 'b1', '2', 'defender'), kill('a5', 'b2', '2', 'defender'),
    kill('a5', 'b3', '2', 'defender'), kill('a5', 'b4', '2', 'defender'), won('1', 'elimination'));
  // Round 3: only ever a 1v1 (never 1v2+) -> must NOT become a scenario
  out.push(startRound(), freeze(), kill('b1', 'a1', '1', 'attacker'), kill('a2', 'b1', '2', 'defender'), kill('b2', 'a2', '1', 'attacker'), kill('a3', 'b2', '2', 'defender'), kill('b3', 'a3', '1', 'attacker'),
    kill('a4', 'b3', '2', 'defender'), kill('a4', 'b4', '2', 'defender'), kill('b5', 'a4', '1', 'attacker'), kill('a5', 'b5', '2', 'defender'), won('1', 'elimination'));
  // Round 4: Opponents are the ones down to 1v3 and lose without a kill -> only included when no team filter
  out.push(startRound(), freeze(), kill('a1', 'b1', '2', 'defender'), kill('a2', 'b2', '2', 'defender'), kill('a3', 'b3', '2', 'defender'), kill('a4', 'b4', '2', 'defender'), kill('a5', 'b5', '2', 'defender'), won('1', 'elimination'));
  return out;
}
async function* gen(arr) { for (const e of arr) yield e; }

test('extracts clutches with correct outcomes (Cloud9 filter)', async () => {
  const got = await extractClutches(gen(feed()), { team: 'Cloud9', seriesId: 'S1' });
  assert.equal(got.length, 2);
  assert.deepEqual(got.map((s) => s.answer), ['kills', 'win']);
  assert.equal(got[0].enemiesAlive, 5); assert.equal(got[1].enemiesAlive, 4);
  assert.equal(got[0].side, 'attack'); assert.equal(got[0].arena, 'Lotus'); assert.equal(got[0].clutcher, 'P-a5');
  assert.ok(got[0].timeline.length >= 2);
  assert.ok(got[0].es && got[0].es.reveal && got[0].es.timeline.length === got[0].timeline.length);
  assert.deepEqual(validateDoc({ dataset: { mode: 'grid', label: 'x' }, scenarios: got }), []);
});

test('without a team filter the opponents clutch is included (4v... 1v4 with no kill)', async () => {
  const got = await extractClutches(gen(feed()), { team: '', seriesId: 'S1' });
  assert.ok(got.some((s) => s.team === 'Opponents'));
});

test('reads zstd-compressed JSON Lines like the official files', async () => {
  if (typeof zlib.createZstdDecompress !== 'function') return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c9cc-'));
  const file = path.join(dir, 'events_1_grid.jsonl.zst');
  fs.writeFileSync(file, zlib.zstdCompressSync(Buffer.from(feed().map((e) => JSON.stringify(e)).join('\n') + '\n')));
  const got = await extractClutches(readEnvelopes(file), { team: 'Cloud9', seriesId: '1' });
  assert.equal(got.length, 2);
});

test('balance keeps the three outcomes mixed', () => {
  const mk = (a, n) => Array.from({ length: n }, (_, i) => ({ answer: a, id: a + i }));
  const out = balance([...mk('win', 10), ...mk('kills', 2), ...mk('none', 2)], 6);
  assert.equal(out.length, 6);
  assert.equal(out.filter((s) => s.answer === 'kills').length, 2);
});
