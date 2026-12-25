import { earnsBonusLife, type SessionState } from './useGameSession';

const BASE_POINTS = 100;

const MAX_SPEED_BONUS = 60;
const MAX_STREAK_STEPS = 10;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Points for a correct answer reward three things: getting it right (base),
 * answering quickly (speed bonus scaled by the fraction of time left), and
 * momentum (a streak multiplier that caps out so it never runs away).
 */
function scoreRound(timeLeftRatio: number, streak: number, level: number): number {
  const speedBonus = Math.round(clamp(timeLeftRatio, 0, 1) * MAX_SPEED_BONUS);
  const levelBonus = (level - 1) * 20;
  const base = BASE_POINTS + speedBonus + levelBonus;
  const multiplier = 1 + Math.min(streak, MAX_STREAK_STEPS) * 0.1;
  return Math.round(base * multiplier);
}

/** What a correct answer just earned, shown as a pop-up on the HUD. */
export interface RoundGain {
  points: number;
  label: string | null;
  bonusLife: boolean;
}

export function gainFor(before: SessionState, timeLeftRatio: number, level: number): RoundGain {
  return {
    points: scoreRound(timeLeftRatio, before.streak, level),
    label: timeLeftRatio >= 0.75 ? 'Lightning!' : timeLeftRatio >= 0.5 ? 'Quick!' : null,
    bonusLife: earnsBonusLife(before.streak + 1, before.lives),
  };
}

/**
 * Points for solving an untimed puzzle: a flat reward plus a bonus that fades
 * over the first five minutes. Using a hint halves it.
 */
export function scorePuzzle(elapsedMs: number, hintUsed: boolean): number {
  const speedBonus = Math.max(0, 150 - Math.floor(elapsedMs / 2000));
  const points = 250 + speedBonus;
  return hintUsed ? Math.round(points / 2) : points;
}
