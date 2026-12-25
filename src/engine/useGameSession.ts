import { useCallback, useState } from 'react';

export type GameStatus = 'ready' | 'playing' | 'over';

export const STARTING_LIVES = 3;

const BONUS_LIFE_EVERY = 10;

/** Every tenth answer in a row wins back a lost life. */
export function earnsBonusLife(streak: number, lives: number): boolean {
  return streak > 0 && streak % BONUS_LIFE_EVERY === 0 && lives < STARTING_LIVES;
}

export interface SessionState {
  status: GameStatus;
  score: number;
  streak: number;
  bestStreak: number;
  lives: number;
  /** Rounds answered, right or wrong. */
  round: number;
  /** Rounds answered correctly - this is what drives difficulty. */
  cleared: number;
}

const initialState: SessionState = {
  status: 'ready',
  score: 0,
  streak: 0,
  bestStreak: 0,
  lives: STARTING_LIVES,
  round: 0,
  cleared: 0,
};

/**
 * Shared session state for every mini-game: score, streak, lives and round
 * count plus the small set of transitions each game drives. Games own their
 * own round content and timing; this hook only tracks the outcome.
 */
export function useGameSession() {
  const [state, setState] = useState<SessionState>(initialState);

  const start = useCallback(() => {
    setState({ ...initialState, status: 'playing' });
  }, []);

  const submit = useCallback((correct: boolean, points = 0) => {
    setState((prev) => {
      if (prev.status !== 'playing') return prev;

      if (correct) {
        const streak = prev.streak + 1;
        return {
          ...prev,
          score: prev.score + points,
          streak,
          bestStreak: Math.max(prev.bestStreak, streak),
          lives: prev.lives + (earnsBonusLife(streak, prev.lives) ? 1 : 0),
          round: prev.round + 1,
          cleared: prev.cleared + 1,
        };
      }

      const lives = prev.lives - 1;
      return {
        ...prev,
        streak: 0,
        lives,
        round: prev.round + 1,
        status: lives <= 0 ? 'over' : 'playing',
      };
    });
  }, []);

  return { state, start, submit };
}
