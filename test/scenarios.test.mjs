import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, validateDoc, validateScenario, loadScenarios } from '../lib/scenarios.js';

const sample = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/scenarios.sample.json'), 'utf8'));

test('sample data: 24 valid scenarios, clearly labelled placeholder', () => {
  assert.equal(sample.scenarios.length, 24);
  assert.deepEqual(validateDoc(sample), []);
  assert.equal(sample.dataset.mode, 'placeholder');
  assert.match(sample.dataset.label, /PLACEHOLDER/);
  assert.ok(sample.scenarios.every((s) => s.id.startsWith('placeholder-')));
  assert.ok(sample.scenarios.every((s) => s.es && s.es.reveal && Array.isArray(s.es.timeline)));
  assert.ok(sample.scenarios.every((s) => /Placeholder Team/.test(s.team)));
});

test('sample data covers all three outcomes', () => {
  const kinds = new Set(sample.scenarios.map((s) => s.answer));
  assert.deepEqual([...kinds].sort(), ['kills', 'none', 'win']);
});

test('validator rejects bad scenarios', () => {
  assert.ok(validateScenario({}).length > 5);
  const bad = { ...sample.scenarios[0], answer: 'maybe', enemiesAlive: 9 };
  assert.equal(validateScenario(bad).length, 2);
  const dup = { dataset: sample.dataset, scenarios: [sample.scenarios[0], sample.scenarios[0]] };
  assert.ok(validateDoc(dup).some((e) => /duplicate/.test(e)));
});

test('loader falls back to placeholder data when no GRID file exists', () => {
  const tmp = fs.mkdtempSync(path.join(ROOT, '.tmp-'));
  try {
    fs.mkdirSync(path.join(tmp, 'data'));
    fs.copyFileSync(path.join(ROOT, 'data/scenarios.sample.json'), path.join(tmp, 'data/scenarios.sample.json'));
    assert.equal(loadScenarios(tmp).dataset.mode, 'placeholder');
    fs.mkdirSync(path.join(tmp, 'data/generated'));
    fs.writeFileSync(path.join(tmp, 'data/generated/grid-scenarios.json'), JSON.stringify({ ...sample, dataset: { mode: 'grid', label: 'GRID' } }));
    assert.equal(loadScenarios(tmp).dataset.mode, 'grid');
    fs.writeFileSync(path.join(tmp, 'data/generated/grid-scenarios.json'), '{not json');
    assert.equal(loadScenarios(tmp).dataset.mode, 'placeholder');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('static-hosting copy of the sample data is in sync', () => {
  assert.equal(fs.readFileSync(path.join(ROOT, 'public/scenarios.sample.json'), 'utf8'), fs.readFileSync(path.join(ROOT, 'data/scenarios.sample.json'), 'utf8'));
});
