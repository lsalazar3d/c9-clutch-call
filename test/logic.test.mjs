import test from 'node:test';
import assert from 'node:assert/strict';
import { multiplierFor, speedBonus, scoreAnswer, shuffle, newDeck, tierFor, summarize, mmss, GAME_SECONDS } from '../public/logic.js';

test('game is 60 seconds', () => assert.equal(GAME_SECONDS, 60));

test('streak multiplier steps every 3 and caps at x5', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 9, 12, 40].map(multiplierFor), [1, 1, 2, 2, 3, 4, 5, 5]);
});

test('speed bonus decays to zero', () => {
  assert.equal(speedBonus(0), 50);
  assert.equal(speedBonus(2000), 25);
  assert.equal(speedBonus(4000), 0);
  assert.equal(speedBonus(9000), 0);
});

test('correct answers score base x multiplier + bonus and extend the streak', () => {
  const r = scoreAnswer({ correct: true, streak: 3, ms: 0 });
  assert.deepEqual(r, { points: 250, streak: 4, multiplier: 2, bonus: 50 });
});

test('a miss scores zero and resets the streak', () => {
  const r = scoreAnswer({ correct: false, streak: 7, ms: 500 });
  assert.equal(r.points, 0); assert.equal(r.streak, 0);
});

test('shuffle keeps every element and does not mutate input', () => {
  const a = [1, 2, 3, 4, 5, 6];
  const b = shuffle(a);
  assert.deepEqual([...b].sort(), a); assert.deepEqual(a, [1, 2, 3, 4, 5, 6]);
});

test('newDeck avoids repeating the last scenario first', () => {
  const sc = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  for (let i = 0; i < 50; i++) assert.notEqual(newDeck(sc, 'a')[0].id, 'a');
});

test('tiers and summary', () => {
  assert.equal(tierFor(0), 'ROOKIE'); assert.equal(tierFor(3500), 'C9 CLUTCH GOD');
  const rounds = [
    { correct: true, multiplier: 1, ms: 1000, points: 120 }, { correct: true, multiplier: 1, ms: 3000, points: 110 },
    { correct: false, multiplier: 1, ms: 2000, points: 0 }, { correct: true, multiplier: 1, ms: 2000, points: 100 },
  ];
  const s = summarize(rounds);
  assert.equal(s.score, 330); assert.equal(s.accuracy, 75); assert.equal(s.bestStreak, 2); assert.equal(s.avgReadSeconds, 2);
  assert.equal(mmss(65), '1:05');
});
