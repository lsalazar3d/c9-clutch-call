import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ANSWERS = ['win', 'kills', 'none'];
export const SIDES = ['attack', 'defense'];

/** Returns a list of human-readable problems (empty list = valid). */
export function validateScenario(s, i = 0) {
  const errs = [];
  const at = 'scenario[' + i + ']';
  const need = (cond, msg) => { if (!cond) errs.push(at + ': ' + msg); };
  need(s && typeof s === 'object', 'must be an object');
  if (!s || typeof s !== 'object') return errs;
  need(typeof s.id === 'string' && s.id.length > 0, 'id must be a non-empty string');
  need(typeof s.arena === 'string' && s.arena.length > 0, 'arena must be a string');
  need(SIDES.includes(s.side), 'side must be attack or defense');
  need(typeof s.clutcher === 'string' && s.clutcher.length > 0, 'clutcher must be a string');
  need(typeof s.team === 'string', 'team must be a string');
  need(Number.isInteger(s.enemiesAlive) && s.enemiesAlive >= 2 && s.enemiesAlive <= 5, 'enemiesAlive must be an integer 2-5');
  need(Number.isInteger(s.secondsIntoRound) && s.secondsIntoRound >= 0 && s.secondsIntoRound < 300, 'secondsIntoRound must be an integer 0-299');
  need(typeof s.spikePlanted === 'boolean', 'spikePlanted must be boolean');
  need(s.weapon === undefined || typeof s.weapon === 'string', 'weapon must be a string when present');
  need(s.health === undefined || (Number.isInteger(s.health) && s.health > 0 && s.health <= 150), 'health must be 1-150 when present');
  need(ANSWERS.includes(s.answer), 'answer must be one of ' + ANSWERS.join(', '));
  need(typeof s.reveal === 'string' && s.reveal.length > 0, 'reveal must be a string');
  need(s.brief === undefined || typeof s.brief === 'string', 'brief must be a string when present');
  need(Array.isArray(s.timeline), 'timeline must be an array');
  if (Array.isArray(s.timeline)) {
    s.timeline.forEach((e, j) => need(e && Number.isFinite(e.t) && typeof e.text === 'string', 'timeline[' + j + '] needs t (number) and text (string)'));
  }
  if (s.es !== undefined) {
    need(s.es && typeof s.es === 'object', 'es must be an object when present');
    if (s.es && typeof s.es === 'object') {
      need(s.es.reveal === undefined || typeof s.es.reveal === 'string', 'es.reveal must be a string when present');
      need(s.es.brief === undefined || typeof s.es.brief === 'string', 'es.brief must be a string when present');
      need(s.es.arena === undefined || typeof s.es.arena === 'string', 'es.arena must be a string when present');
      if (s.es.timeline !== undefined) {
        need(Array.isArray(s.es.timeline), 'es.timeline must be an array when present');
        if (Array.isArray(s.es.timeline)) {
          s.es.timeline.forEach((e, j) => need(e && Number.isFinite(e.t) && typeof e.text === 'string', 'es.timeline[' + j + '] needs t (number) and text (string)'));
        }
      }
    }
  }
  return errs;
}

export function validateDoc(doc) {
  const errs = [];
  if (!doc || typeof doc !== 'object') return ['document must be an object'];
  if (!doc.dataset || !['placeholder', 'grid'].includes(doc.dataset.mode)) errs.push('dataset.mode must be placeholder or grid');
  if (!doc.dataset || typeof doc.dataset.label !== 'string') errs.push('dataset.label must be a string');
  if (!Array.isArray(doc.scenarios) || doc.scenarios.length === 0) errs.push('scenarios must be a non-empty array');
  else {
    const ids = new Set();
    doc.scenarios.forEach((s, i) => {
      errs.push(...validateScenario(s, i));
      if (s && ids.has(s.id)) errs.push('scenario[' + i + ']: duplicate id ' + s.id);
      if (s) ids.add(s.id);
    });
  }
  return errs;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Loads scenarios for the game. A GRID-derived file in data/generated/ (git-ignored,
 * produced by tools/grid-import.mjs) wins over the placeholder sample data.
 */
export function loadScenarios(root = ROOT) {
  const generated = path.join(root, 'data', 'generated', 'grid-scenarios.json');
  const sample = path.join(root, 'data', 'scenarios.sample.json');
  if (fs.existsSync(generated)) {
    try {
      const doc = readJson(generated);
      const errs = validateDoc(doc);
      if (errs.length === 0 && doc.scenarios.length >= 5) return { ...doc, source: generated };
      console.warn('[scenarios] ignoring invalid ' + generated + ': ' + (errs[0] || 'needs at least 5 scenarios'));
    } catch (e) {
      console.warn('[scenarios] could not read ' + generated + ': ' + e.message);
    }
  }
  const doc = readJson(sample);
  const errs = validateDoc(doc);
  if (errs.length) throw new Error('Sample scenarios are invalid: ' + errs.join('; '));
  return { ...doc, source: sample };
}
