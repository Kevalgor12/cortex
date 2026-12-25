import { useCallback, useEffect, useRef, useState } from 'react';

import type { GameId } from '../types/game';

import { sfx } from '../lib/feedback';

import { levelForCleared, timeForLevel, type DifficultyConfig } from './difficulty';
import { gainFor, type RoundGain } from './scoring';
import { STARTING_LIVES, useGameSession } from './useGameSession';
import { useCountdown } from '../hooks/useCountdown';
import { useRunRecorder } from '../hooks/useRunRecorder';

type ChallengePhase = 'answer' | 'reveal';

interface ChallengeGameOptions<C> {
  gameId: GameId;
  difficulty: DifficultyConfig;
  /** Build the next round's challenge for a given difficulty level. */
  generate: (level: number) => C;
}

/** How long the correct/wrong reveal lingers before the next round. */
const REVEAL_MS = { correct: 650, wrong: 950 };

/**
 * The round lifecycle shared by every "read a challenge, pick an option"
 * game: generate a round, run the clock, score the answer (speed + streak),
 * reveal the result, then advance or end. Games supply a `generate` function
 * and render their own round; `<S>` is the type of a player's selection.
 */
export function useChallengeGame<C, S>({
  gameId,
  difficulty,
  generate,
}: ChallengeGameOptions<C>) {
  const { state, start: startSession, submit } = useGameSession();
  const { highScore, previousBest, isNewHighScore, unlocked } = useRunRecorder(gameId, state);

  const [challenge, setChallenge] = useState<C | null>(null);
  const [selection, setSelection] = useState<S | null>(null);
  const [phase, setPhase] = useState<ChallengePhase>('answer');
  const [gain, setGain] = useState<RoundGain | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const answeredRef = useRef(false);
  const advanceRef = useRef<number>();

  const timer = useCountdown(() => resolve(null, false));
  const { start: startTimer, stop: stopTimer, getProgress } = timer;

  const startRound = useCallback(
    (cleared: number) => {
      answeredRef.current = false;
      const level = levelForCleared(cleared, difficulty);
      setChallenge(generate(level));
      setSelection(null);
      setGain(null);
      setPhase('answer');
      startTimer(timeForLevel(level, difficulty));
    },
    [difficulty, generate, startTimer],
  );

  // Resolve a round from the player's choice (or null on timeout).
  const resolve = useCallback(
    (choice: S | null, correct: boolean) => {
      if (answeredRef.current) return;
      answeredRef.current = true;
      stopTimer();

      const snapshot = stateRef.current;
      const earned = correct
        ? gainFor(snapshot, getProgress(), levelForCleared(snapshot.cleared, difficulty))
        : null;

      setSelection(choice);
      setGain(earned);
      setPhase('reveal');

      if (correct) sfx.correct(snapshot.streak);
      else sfx.wrong();
      if (earned?.bonusLife) sfx.bonusLife();

      // Score right away so the HUD reacts to the tap. Only a run-ending miss
      // waits, so the correct answer is still shown before the results.
      const willEnd = !correct && snapshot.lives <= 1;
      if (!willEnd) submit(correct, earned?.points);
      advanceRef.current = window.setTimeout(
        () => {
          if (willEnd) submit(false);
          else startRound(snapshot.cleared + (correct ? 1 : 0));
        },
        correct ? REVEAL_MS.correct : REVEAL_MS.wrong,
      );
    },
    [difficulty, getProgress, startRound, stopTimer, submit],
  );

  const answer = useCallback((choice: S, correct: boolean) => resolve(choice, correct), [resolve]);

  const begin = useCallback(() => {
    window.clearTimeout(advanceRef.current);
    startSession();
    startRound(0);
  }, [startSession, startRound]);

  // Drop any pending advance when leaving the game.
  useEffect(
    () => () => {
      window.clearTimeout(advanceRef.current);
      stopTimer();
    },
    [stopTimer],
  );

  return {
    status: state.status,
    score: state.score,
    streak: state.streak,
    lives: state.lives,
    bestStreak: state.bestStreak,
    maxLives: STARTING_LIVES,
    level: levelForCleared(state.cleared, difficulty),
    gain,
    challenge,
    selection,
    phase,
    timerProgress: timer.progress,
    highScore,
    previousBest,
    isNewHighScore,
    unlocked,
    begin,
    answer,
  };
}
