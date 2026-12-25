import { useCallback, useEffect, useRef, useState } from 'react';

import type { GameProps } from '../../types/game';

import { cssVars } from '../../lib/cssVars';
import { sfx } from '../../lib/feedback';

import { createTangoPuzzle, evaluateTango, tangoHint, type TangoPuzzle } from './tango';
import Button from '../../components/Button/Button';
import HintBanner from '../../components/HintBanner/HintBanner';
import HintButton from '../../components/HintButton/HintButton';
import { MoonIcon, RefreshIcon, SunIcon } from '../../components/icons';
import PuzzleBar from '../../components/PuzzleBar/PuzzleBar';
import PuzzleResult from '../../components/PuzzleResult/PuzzleResult';
import { useHintCooldown } from '../../hooks/useHintCooldown';
import { usePuzzleRun } from '../../hooks/usePuzzleRun';
import './TangoGame.scss';

const SIZE = 6;
// Hold off flagging a bad move for a beat, so a symbol isn't marked wrong the
// instant it's placed - the player gets a moment to see their own move first.
const VIOLATION_DELAY_MS = 2500;
// A full grid that isn't solved has a mistake somewhere, so say so sooner.
const FULL_GRID_DELAY_MS = 500;

export default function TangoGame({ meta, onExit }: GameProps) {
  const [puzzle, setPuzzle] = useState<TangoPuzzle>(() => createTangoPuzzle(SIZE));
  const [values, setValues] = useState<number[]>(() => puzzle.given.slice());
  const [history, setHistory] = useState<number[][]>([]);
  const [violations, setViolations] = useState<Set<number>>(new Set());
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [hintMsg, setHintMsg] = useState('');
  const hint = useHintCooldown();
  const { run, restart, markHint, finish } = usePuzzleRun(meta.id);
  const { solved } = run;

  const valuesRef = useRef(values);
  valuesRef.current = values;
  const solvedRef = useRef(false);
  solvedRef.current = solved;
  const violationTimerRef = useRef<number>();

  useEffect(() => () => window.clearTimeout(violationTimerRef.current), []);

  const dismissHint = useCallback(() => {
    setHintCell(null);
    setHintMsg('');
  }, []);

  // Reveal one deducible cell, and explain why it must be that symbol. The hint
  // stays until the player fills that cell correctly (see showValues) or dismisses it.
  const useHint = useCallback(() => {
    if (!hint.ready || solvedRef.current) return;
    const suggestion = tangoHint(valuesRef.current, puzzle);
    if (!suggestion) return;

    setHintCell(suggestion.cell);
    setHintMsg(suggestion.reason);
    markHint();
    hint.use();
  }, [hint, markHint, puzzle]);

  // Every board change goes through here, so flags and hints never go stale.
  const showValues = useCallback(
    (next: number[]) => {
      valuesRef.current = next;
      setValues(next);
      if (hintCell !== null && next[hintCell] === puzzle.solution[hintCell]) dismissHint();

      // Hide any current flag while thinking, then reveal a wrong move after a beat.
      const result = evaluateTango(next, puzzle);
      window.clearTimeout(violationTimerRef.current);
      setViolations(new Set());
      if (result.violations.size > 0) {
        violationTimerRef.current = window.setTimeout(
          () => setViolations(result.violations),
          next.includes(-1) ? VIOLATION_DELAY_MS : FULL_GRID_DELAY_MS,
        );
      }
      return result;
    },
    [dismissHint, hintCell, puzzle],
  );

  const newGame = useCallback(() => {
    const next = createTangoPuzzle(SIZE);
    setPuzzle(next);
    setValues(next.given.slice());
    setHistory([]);
    window.clearTimeout(violationTimerRef.current);
    setViolations(new Set());
    dismissHint();
    hint.reset();
    restart();
  }, [dismissHint, hint, restart]);

  const clearBoard = useCallback(() => {
    const prev = valuesRef.current;
    if (solvedRef.current || prev.every((v, i) => v === puzzle.given[i])) return;
    setHistory((h) => [...h, prev]);
    showValues(puzzle.given.slice());
  }, [puzzle, showValues]);

  const undo = useCallback(() => {
    if (!history.length) return;
    showValues(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  }, [history, showValues]);

  const tap = useCallback(
    (cell: number) => {
      if (solvedRef.current || puzzle.given[cell] >= 0) return;
      const prev = valuesRef.current;
      const next = [...prev];
      next[cell] = next[cell] === -1 ? 0 : next[cell] === 0 ? 1 : -1;
      setHistory((h) => [...h, prev]);
      if (showValues(next).solved) finish();
      else sfx.tap();
    },
    [finish, puzzle, showValues],
  );

  const { size, given, constraints } = puzzle;
  const placed = values.filter((v) => v >= 0).length;

  const symbol = (v: number) =>
    v === 0 ? <SunIcon className="tango__sun" /> : v === 1 ? <MoonIcon className="tango__moon" /> : null;

  return (
    <div className="tango" data-game={meta.id}>
      <PuzzleBar title={meta.name} rules={meta.howTo} elapsedMs={run.elapsedMs} onExit={onExit} />

      <main className="tango__body container">
        {solved ? (
          <PuzzleResult run={run} onNew={newGame} onExit={onExit} />
        ) : (
          <>
            <p className="tango__hint">
              <span>
                Fill each row & column with three{' '}
                <SunIcon className="tango__hint-icon tango__sun" /> and three{' '}
                <MoonIcon className="tango__hint-icon tango__moon" />
              </span>
              <span className="tango__progress">
                {placed}/{size * size}
              </span>
            </p>

            <div className="tango__tray">
              <div className="tango__grid">
                {values.map((v, i) => {
                  const locked = given[i] >= 0;
                  return (
                    <button
                      key={i}
                      className={`tango__cell${locked ? ' is-locked' : ''}${violations.has(i) ? ' is-bad' : ''}${hintCell === i ? ' is-hint' : ''}`}
                      onClick={() => tap(i)}
                      aria-label={`Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}, ${v === 0 ? 'sun' : v === 1 ? 'moon' : 'empty'}${locked ? ', fixed' : ''}`}
                    >
                      {symbol(v)}
                      {hintCell === i && v === -1 && (
                        <span className="tango__ghost">{symbol(puzzle.solution[i])}</span>
                      )}
                    </button>
                  );
                })}

                <div className="tango__clues" aria-hidden="true">
                  {constraints.map(({ a, b, eq }, k) => {
                    const ra = Math.floor(a / size);
                    const ca = a % size;
                    const horizontal = b === a + 1;
                    const left = horizontal ? ((ca + 1) / size) * 100 : ((ca + 0.5) / size) * 100;
                    const top = horizontal ? ((ra + 0.5) / size) * 100 : ((ra + 1) / size) * 100;
                    return (
                      <span
                        key={k}
                        className="tango__clue"
                        ref={cssVars({ '--x': `${left}%`, '--y': `${top}%` })}
                      >
                        {eq ? '=' : '×'}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <HintBanner message={hintMsg} onDismiss={dismissHint} />

            <div className="tango__controls">
              <HintButton
                ready={hint.ready}
                remainingSec={hint.remainingSec}
                progress={hint.progress}
                onUse={useHint}
              />
              <Button variant="subtle" onClick={undo} disabled={history.length === 0}>
                Undo
              </Button>
              <Button variant="subtle" onClick={clearBoard}>
                <RefreshIcon />
                Clear
              </Button>
              <Button variant="ghost" onClick={newGame}>
                New puzzle
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
