import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.js';
import { Leaderboard } from '../lib/leaderboard.js';

async function withServer(fn) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'c9cc-')), 'lb.json');
  const server = createServer({ board: new Leaderboard(file) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try { await fn(base); } finally { await new Promise((r) => server.close(r)); }
}

test('serves the game page, scripts and styles', async () => {
  await withServer(async (base) => {
    for (const p of ['/', '/board.html', '/game.js', '/logic.js', '/style.css', '/i18n.js']) {
      const res = await fetch(base + p);
      assert.equal(res.status, 200, p);
    }
    assert.match(await (await fetch(base + '/')).text(), /C9 <b>CLUTCH CALL/);
  });
});

test('scenarios API returns placeholder data, or a local GRID import when present', async () => {
  await withServer(async (base) => {
    const data = await (await fetch(base + '/api/scenarios')).json();
    if (data.dataset.mode === 'placeholder') {
      assert.equal(data.scenarios.length, 24);
      assert.match(data.dataset.label, /PLACEHOLDER/);
    } else {
      assert.equal(data.dataset.mode, 'grid');
      assert.ok(data.scenarios.length >= 5);
    }
  });
});

test('serves i18n, audio, art and the leaderboard page', async () => {
  await withServer(async (base) => {
    for (const p of ['/i18n.js', '/audio.js', '/art.js', '/board.html']) {
      const res = await fetch(base + p);
      assert.equal(res.status, 200, p);
    }
  });
});

test('score post -> leaderboard roundtrip', async () => {
  await withServer(async (base) => {
    const post = (b) => fetch(base + '/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    const a = await (await post({ initials: 'lui', score: 1500, accuracy: 80, bestStreak: 5 })).json();
    assert.equal(a.rankToday, 1);
    await post({ initials: 'zed', score: 2500, accuracy: 90, bestStreak: 7 });
    const rows = (await (await fetch(base + '/api/leaderboard?scope=today')).json()).rows;
    assert.deepEqual(rows.map((r) => r.initials), ['ZED', 'LUI']);
    assert.equal((await fetch(base + '/api/score', { method: 'POST', body: '{bad' })).status, 400);
    assert.equal((await fetch(base + '/api/leaderboard', { method: 'DELETE' })).status, 200);
    assert.equal((await (await fetch(base + '/api/leaderboard?scope=all')).json()).rows.length, 0);
  });
});

test('blocks path traversal and unknown files', async () => {
  await withServer(async (base) => {
    const res = await fetch(base + '/..%2fserver.js');
    assert.ok([403, 404].includes(res.status));
    assert.equal((await fetch(base + '/nope.html')).status, 404);
  });
});
