// Pure game rules (no DOM) so they can be unit-tested and reused by the booth leaderboard.
export const GAME_SECONDS = 60;
export const BASE_POINTS = 100;
export const MAX_MULTIPLIER = 5;
export const SPEED_BONUS_MAX = 50;
export const SPEED_BONUS_WINDOW_MS = 4000;

export const CALLS = [
  { id: 'win', key: '1', label: 'CLUTCH IT', sub: 'Wins the round' },
  { id: 'kills', key: '2', label: 'TRADE & FALL', sub: 'Gets a kill, loses' },
  { id: 'none', key: '3', label: 'NO LUCK', sub: 'Loses with no kill' },
];

/** x1 to start, +1 every 3 correct calls in a row, capped at x5. */
export function multiplierFor(streak) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / 3));
}

export function speedBonus(ms) {
  return Math.round(SPEED_BONUS_MAX * Math.max(0, 1 - ms / SPEED_BONUS_WINDOW_MS));
}

/** Scores one answer. The multiplier used is the one earned BEFORE this answer. */
export function scoreAnswer({ correct, streak, ms }) {
  if (!correct) return { points: 0, streak: 0, multiplier: multiplierFor(0), bonus: 0 };
  const multiplier = multiplierFor(streak);
  const bonus = speedBonus(ms);
  return { points: BASE_POINTS * multiplier + bonus, streak: streak + 1, multiplier, bonus };
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A fresh shuffled deck; never starts with the scenario that just ended the previous deck. */
export function newDeck(scenarios, lastId = null, rng = Math.random) {
  let deck = shuffle(scenarios, rng);
  if (lastId && deck.length > 1 && deck[0].id === lastId) deck.push(deck.shift());
  return deck;
}

export function tierFor(score) {
  if (score >= 3000) return 'C9 CLUTCH GOD';
  if (score >= 2000) return 'IGL MATERIAL';
  if (score >= 1200) return 'ENTRY FRAGGER';
  if (score >= 600) return 'RISING STAR';
  return 'ROOKIE';
}

export function summarize(rounds) {
  const answered = rounds.length;
  const correct = rounds.filter((r) => r.correct).length;
  let best = 0; let run = 0; let maxMult = 1; let totalMs = 0;
  for (const r of rounds) {
    run = r.correct ? run + 1 : 0;
    best = Math.max(best, run);
    maxMult = Math.max(maxMult, r.multiplier);
    totalMs += r.ms;
  }
  return {
    answered, correct,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    bestStreak: best, maxMultiplier: maxMult,
    avgReadSeconds: answered ? Math.round((totalMs / answered) / 100) / 10 : 0,
    score: rounds.reduce((s, r) => s + r.points, 0),
  };
}

export function mmss(sec) {
  const s = Math.max(0, Math.round(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
