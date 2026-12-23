// "Build" for a static + zero-dependency Node project = verify everything the booth needs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadScenarios, validateDoc } from '../lib/scenarios.js';

let failed = false;
const fail = (m) => { failed = true; console.error('FAIL ' + m); };
const ok = (m) => console.log('ok   ' + m);

// Keep the static-hosting copy of the placeholder data in sync with the canonical file.
fs.copyFileSync(path.join(ROOT, 'data/scenarios.sample.json'), path.join(ROOT, 'public/scenarios.sample.json'));

const need = ['public/index.html', 'public/board.html', 'public/style.css', 'public/game.js', 'public/board.js', 'public/logic.js', 'public/store.js',
  'public/i18n.js', 'public/audio.js', 'public/art.js', 'public/scenarios.sample.json',
  'data/scenarios.sample.json', 'server.js', 'LICENSE', 'README.md', 'DEVPOST.md'];
for (const f of need) (fs.existsSync(path.join(ROOT, f)) ? ok(f) : fail('missing ' + f));

const sample = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/scenarios.sample.json'), 'utf8'));
const errs = validateDoc(sample);
errs.length ? fail('sample data: ' + errs.join('; ')) : ok('sample data valid (' + sample.scenarios.length + ' scenarios, mode=' + sample.dataset.mode + ')');
if (sample.dataset.mode !== 'placeholder') fail('sample dataset must stay labelled placeholder');

for (const f of ['server.js', 'lib/scenarios.js', 'lib/leaderboard.js', 'tools/grid-import.mjs', 'public/game.js', 'public/board.js', 'public/logic.js', 'public/store.js', 'public/i18n.js', 'public/audio.js', 'public/art.js']) {
  const r = spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { encoding: 'utf8' });
  r.status === 0 ? ok('syntax ' + f) : fail('syntax ' + f + '\n' + r.stderr);
}

const tracked = spawnSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' });
if (tracked.status === 0) {
  const bad = tracked.stdout.split('\n').filter((l) => /\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|data\/generated/.test(l));
  bad.length ? fail('licensed data files are tracked by git: ' + bad.join(', ')) : ok('no GRID data tracked by git');
}
const loaded = loadScenarios(ROOT);
ok('game will load ' + loaded.scenarios.length + ' scenarios in ' + loaded.dataset.mode + ' mode');
process.exit(failed ? 1 : 0);
