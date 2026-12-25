import { useCallback, useEffect, useRef, useState } from 'react';

import type { Achievement } from '../data/achievements';
import type { GameId } from '../types/game';

import { syncAchievements } from '../lib/achievements';
import { sfx } from '../lib/feedback';
import { getGameStat, recordRun } from '../lib/stats';
import { readValue, writeValue } from '../lib/storage';

import { scorePuzzle } from '../engine/scoring';

export interface PuzzleRun {
  solved: boolean;
  elapsedMs: number;
  /** The record before this solve, for "beat it by" messaging. */
  previousBestMs: number | null;
  isBest: boolean;
  hintUsed: boolean;
  points: number;
  /** Lifetime solves of this puzzle, including the current one. */
  solves: number;
  unlocked: Achievement[];
}

/**
 * The run lifecycle shared by the solve-based puzzles: a stopwatch that pauses
 * while the tab is hidden, hint tracking, and - on solve - the best time,
 * stats and achievements. Each puzzle only owns its own board.
 */
export function usePuzzleRun(gameId: GameId) {
  const bestKey = `${gameId}:best`;
  const [run, setRun] = useState<PuzzleRun>(() => ({
    solved: false,
    elapsedMs: 0,
    previousBestMs: null,
    isBest: false,
    hintUsed: false,
    points: 0,
    solves: getGameStat(gameId).plays,
    unlocked: [],
  }));

  const bankedRef = useRef(0);
  const runningSinceRef = useRef<number | null>(performance.now());
  const solvedRef = useRef(false);
  const hintUsedRef = useRef(false);

  const readClock = useCallback(() => {
    const since = runningSinceRef.current;
    return bankedRef.current + (since === null ? 0 : performance.now() - since);
  }, []);

  useEffect(() => {
    const sync = () => {
      if (solvedRef.current) return;
      if (document.hidden) {
        bankedRef.current = readClock();
        runningSinceRef.current = null;
      } else {
        runningSinceRef.current ??= performance.now();
      }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [readClock]);

  useEffect(() => {
    if (run.solved) return;
    const id = window.setInterval(
      () => setRun((r) => (r.solved ? r : { ...r, elapsedMs: readClock() })),
      250,
    );
    return () => window.clearInterval(id);
  }, [run.solved, readClock]);

  /** Start the clock over for a brand-new puzzle. */
  const restart = useCallback(() => {
    bankedRef.current = 0;
    runningSinceRef.current = document.hidden ? null : performance.now();
    solvedRef.current = false;
    hintUsedRef.current = false;
    setRun((r) => ({
      ...r,
      solved: false,
      elapsedMs: 0,
      isBest: false,
      hintUsed: false,
      points: 0,
      unlocked: [],
    }));
  }, []);

  const markHint = useCallback(() => {
    hintUsedRef.current = true;
    setRun((r) => ({ ...r, hintUsed: true }));
  }, []);

  const finish = useCallback(() => {
    if (solvedRef.current) return;
    const elapsedMs = readClock();
    solvedRef.current = true;
    runningSinceRef.current = null;

    const hintUsed = hintUsedRef.current;
    const previousBestMs = readValue<number | null>(bestKey, null);
    const isBest = !hintUsed && (previousBestMs === null || elapsedMs < previousBestMs);
    if (isBest) writeValue(bestKey, elapsedMs);

    const points = scorePuzzle(elapsedMs, hintUsed);
    const stats = recordRun(gameId, { score: points, bestStreak: 0, rounds: 1 });
    const unlocked = syncAchievements(stats);
    sfx.win();

    setRun({
      solved: true,
      elapsedMs,
      previousBestMs,
      isBest,
      hintUsed,
      points,
      solves: stats[gameId]?.plays ?? 1,
      unlocked,
    });
  }, [bestKey, gameId, readClock]);

  return { run, restart, markHint, finish };
}
