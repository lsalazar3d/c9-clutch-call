import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, t, callsFor, localizeScenario, localizeWeapon, tierLabel } from '../public/i18n.js';

test('English and Spanish tables share the same keys', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.es).sort());
});

test('Spanish copy covers the three calls and interpolates', () => {
  assert.equal(t('es', 'callWin'), 'LO GANA');
  assert.equal(t('es', 'plusPoints', { n: 150 }), '+150');
  assert.equal(callsFor('es').map((c) => c.id).join(','), 'win,kills,none');
  assert.equal(tierLabel('es', 0), 'NOVATO');
  assert.equal(localizeWeapon('es', 'Marksman rifle'), 'Rifle de precisión');
});

test('localizeScenario prefers Spanish fields and falls back to English', () => {
  const s = {
    arena: 'Aurora Yard', weapon: 'SMG', brief: 'Hold.', reveal: 'Wins.',
    timeline: [{ t: 1, text: 'Pick' }],
    es: { arena: 'Patio Aurora', brief: 'Hold ES.', reveal: 'Gana.', timeline: [{ t: 1, text: 'Baja' }] },
  };
  const es = localizeScenario(s, 'es');
  assert.equal(es.arena, 'Patio Aurora');
  assert.equal(es.reveal, 'Gana.');
  assert.equal(es.timeline[0].text, 'Baja');
  const en = localizeScenario(s, 'en');
  assert.equal(en.arena, 'Aurora Yard');
  const missing = localizeScenario({ arena: 'X', reveal: 'Y', timeline: [] }, 'es');
  assert.equal(missing.reveal, 'Y');
});
