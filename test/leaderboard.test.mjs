import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Leaderboard, cleanInitials, localDay } from '../lib/leaderboard.js';

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'c9cc-')), 'lb.json');

test('initials are sanitised', () => {
  assert.equal(cleanInitials('ab!c9'), 'ABC'); assert.equal(cleanInitials(''), 'AAA'); assert.equal(cleanInitials(null), 'AAA');
});

test('scores are sorted, clamped, persisted and survive a restart', () => {
  const file = tmpFile();
  const lb = new Leaderboard(file);
  lb.add({ initials: 'low', score: 100 }); lb.add({ initials: 'top', score: 999999 }); lb.add({ initials: 'mid', score: 500 });
  const rows = lb.list('today');
  assert.deepEqual(rows.map((r) => r.initials), ['TOP', 'MID', 'LOW']);
  assert.equal(rows[0].score, 25000);
  assert.deepEqual(new Leaderboard(file).list('today').map((r) => r.initials), ['TOP', 'MID', 'LOW']);
});

test('today scope only lists today, all scope lists everything, rank is returned', () => {
  const lb = new Leaderboard(tmpFile());
  const yesterday = new Date(Date.now() - 36 * 3600 * 1000);
  lb.add({ initials: 'old', score: 9000 }, yesterday);
  const out = lb.add({ initials: 'new', score: 100 });
  assert.equal(out.rankToday, 1); assert.equal(out.rankAll, 2);
  assert.deepEqual(lb.list('today').map((r) => r.initials), ['NEW']);
  assert.equal(lb.list('all').length, 2);
  assert.equal(lb.list('today')[0].day, localDay());
});

test('a corrupt file does not crash the booth', () => {
  const file = tmpFile(); fs.writeFileSync(file, '{{{');
  assert.deepEqual(new Leaderboard(file).list('all'), []);
});
