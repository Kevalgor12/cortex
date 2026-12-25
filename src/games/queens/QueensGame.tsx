import { useCallback, useMemo, useRef, useState } from 'react';

import type { GameProps } from '../../types/game';

import { cssVars } from '../../lib/cssVars';
import { sfx } from '../../lib/feedback';

import { createQueensPuzzle, eliminatedBy, evaluateQueens, queensHint, type QueensPuzzle } from './queens';
import Button from '../../components/Button/Button';
import HintBanner from '../../components/HintBanner/HintBanner';
import HintButton from '../../components/HintButton/HintButton';
import { CrownIcon, RefreshIcon } from '../../components/icons';
import PuzzleBar from '../../components/PuzzleBar/PuzzleBar';
import PuzzleResult from '../../components/PuzzleResult/PuzzleResult';
import { useHintCooldown } from '../../hooks/useHintCooldown';
import { usePuzzleRun } from '../../hooks/usePuzzleRun';
import './QueensGame.scss';

const SIZE = 8;

// One soft pastel per colour region.
const REGION_COLORS = [
  '#D8CFE6', // muted lavender
  '#C4DBC2', // sage pastel
  '#F2D2A9', // warm apricot
  '#C3D7E8', // slate sky
  '#EEBEB2', // soft terracotta rose
  '#E6E1A8', // ochre lime
  '#D7C8B6', // warm taupe
  '#ECC7D6', // dusty rose
  '#C9D0D9', // stone blue
];

// Marks: 0 = empty, 1 = X note, 2 = queen.
const crownsIn = (marks: number[]) => marks.flatMap((m, i) => (m === 2 ? [i] : []));

export default function QueensGame({ meta, onExit }: GameProps) {
  const [puzzle, setPuzzle] = useState<QueensPuzzle>(() => createQueensPuzzle(SIZE));
  const [marks, setMarks] = useState<number[]>(() => new Array(puzzle.size * puzzle.size).fill(0));
  const [history, setHistory] = useState<number[][]>([]);
  const [conflicts, setConflicts] = useState<Set<number>>(new Set());
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [hintMark, setHintMark] = useState(2);
  const [hintMsg, setHintMsg] = useState('');
  const hint = useHintCooldown();
  const { run, restart, markHint, finish } = usePuzzleRun(meta.id);
  const { solved } = run;

  // Cells auto-eliminated by the crowns already placed: their row, column,
  // colour region and touching cells. Derived from the crowns, so removing a
  // crown clears its dots automatically.
  const autoX = useMemo(() => {
    const crowns = crownsIn(marks);
    const out = eliminatedBy(crowns, puzzle);
    crowns.forEach((i) => out.delete(i));
    return out;
  }, [marks, puzzle]);

  const marksRef = useRef(marks);
  marksRef.current = marks;
  const autoXRef = useRef(autoX);
  autoXRef.current = autoX;
  const solvedRef = useRef(false);
  solvedRef.current = solved;

  const dismissHint = useCallback(() => {
    setHintCell(null);
    setHintMsg('');
  }, []);

  // Point out the next deducible mark and explain it. The hint stays put until
  // the player makes that mark (see showMarks) or dismisses it.
  const useHint = useCallback(() => {
    if (!hint.ready || solvedRef.current) return;
    const suggestion = queensHint(marksRef.current, puzzle);
    if (!suggestion) return;

    setHintCell(suggestion.cell);
    setHintMark(suggestion.mark);
    setHintMsg(suggestion.reason);
    markHint();
    hint.use();
  }, [hint, markHint, puzzle]);

  // Every board change goes through here, so clashes and hints never go stale.
  const showMarks = useCallback(
    (next: number[]) => {
      marksRef.current = next;
      setMarks(next);
      const result = evaluateQueens(crownsIn(next), puzzle);
      setConflicts(result.conflicts);
      if (hintCell !== null && next[hintCell] === hintMark) dismissHint();
      return result;
    },
    [dismissHint, hintCell, hintMark, puzzle],
  );

  const newGame = useCallback(() => {
    const next = createQueensPuzzle(SIZE);
    setPuzzle(next);
    setMarks(new Array(next.size * next.size).fill(0));
    setHistory([]);
    setConflicts(new Set());
    dismissHint();
    hint.reset();
    restart();
  }, [dismissHint, hint, restart]);

  const clearBoard = useCallback(() => {
    const prev = marksRef.current;
    if (solvedRef.current || prev.every((m) => m === 0)) return;
    setHistory((h) => [...h, prev]);
    showMarks(prev.map(() => 0));
  }, [showMarks]);

  const undo = useCallback(() => {
    if (!history.length) return;
    showMarks(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  }, [history, showMarks]);

  const tap = useCallback(
    (cell: number) => {
      if (solvedRef.current) return;
      const prev = marksRef.current;
      const next = [...prev];
      const cur = next[cell];
      // empty -> X -> crown -> empty. An already auto-X'd empty cell jumps
      // straight to a crown (it's visually a dot already).
      next[cell] = cur === 2 ? 0 : cur === 1 ? 2 : autoXRef.current.has(cell) ? 2 : 1;
      setHistory((h) => [...h, prev]);
      if (showMarks(next).solved) finish();
      else sfx.tap();
    },
    [finish, showMarks],
  );

  const { size, regions } = puzzle;
  const queenCount = crownsIn(marks).length;

  // Thick line where a cell meets a different colour region, thin within one.
  // Only top/left are drawn per cell (each shared edge once); the outer frame
  // is the grid's own border.
  const regionBorder = (i: number) => {
    const r = Math.floor(i / size);
    const c = i % size;
    const edge = (different: boolean) =>
      different ? '2px solid var(--q-line-strong)' : '1px solid var(--q-line-soft)';
    return {
      ['--bt' as string]: r === 0 ? 'none' : edge(regions[i - size] !== regions[i]),
      ['--bl' as string]: c === 0 ? 'none' : edge(regions[i - 1] !== regions[i]),
    };
  };

  return (
    <div className="queens" data-game={meta.id}>
      <PuzzleBar title={meta.name} rules={meta.howTo} elapsedMs={run.elapsedMs} onExit={onExit} />

      <main className="queens__body container">
        {solved ? (
          <PuzzleResult run={run} onNew={newGame} onExit={onExit} />
        ) : (
          <>
            <p className="queens__hint">
              <span>
                One <CrownIcon className="queens__hint-icon" /> per row, column & colour - none
                touching.
              </span>
              <span className="queens__progress">
                {queenCount}/{size}
              </span>
            </p>

            <div className="queens__tray">
              <div className="queens__grid">
                {regions.map((region, i) => {
                  const mark = marks[i];
                  const conflict = mark === 2 && conflicts.has(i);
                  const auto = mark === 0 && autoX.has(i);
                  return (
                    <button
                      key={i}
                      className={`queens__cell${conflict ? ' is-conflict' : ''}${hintCell === i ? ' is-hint' : ''}`}
                      ref={cssVars({ '--cell': REGION_COLORS[region % REGION_COLORS.length], ...regionBorder(i) })}
                      onClick={() => tap(i)}
                      aria-label={`Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}${mark === 2 ? ', crown' : mark === 1 || auto ? ', ruled out' : ''}`}
                    >
                      {mark === 2 && <CrownIcon className="queens__queen" />}
                      {(mark === 1 || auto) && <span className={`queens__x${auto ? ' is-auto' : ''}`} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <HintBanner message={hintMsg} onDismiss={dismissHint} />

            <div className="queens__controls">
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
