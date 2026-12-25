import { useCallback, useRef, useState } from 'react';

import type { GameProps } from '../../types/game';
import type { PointerEvent as ReactPointerEvent } from 'react';

import { sfx } from '../../lib/feedback';

import { canStep, createZipPuzzle, isSolved, zipHint, type ZipPuzzle } from './zip';
import Button from '../../components/Button/Button';
import HintBanner from '../../components/HintBanner/HintBanner';
import HintButton from '../../components/HintButton/HintButton';
import { RefreshIcon } from '../../components/icons';
import PuzzleBar from '../../components/PuzzleBar/PuzzleBar';
import PuzzleResult from '../../components/PuzzleResult/PuzzleResult';
import { useHintCooldown } from '../../hooks/useHintCooldown';
import { usePuzzleRun } from '../../hooks/usePuzzleRun';
import './ZipGame.scss';

const SIZE = 6;
const MAX_DRAG_BACK = 3;

// Cells from just after `from` up to `to`, when they share a row or column.
function straightRun(from: number, to: number, size: number): number[] {
  const sameRow = Math.floor(from / size) === Math.floor(to / size);
  const sameColumn = from % size === to % size;
  if (!sameRow && !sameColumn) return [];
  const step = Math.sign(to - from) * (sameRow ? 1 : size);
  return Array.from({ length: Math.abs((to - from) / step) }, (_, i) => from + step * (i + 1));
}

export default function ZipGame({ meta, onExit }: GameProps) {
  const [puzzle, setPuzzle] = useState<ZipPuzzle>(() => createZipPuzzle(SIZE));
  const [path, setPath] = useState<number[]>(() => [puzzle.numbers.indexOf(1)]);
  const [history, setHistory] = useState<number[][]>([]);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [hintBack, setHintBack] = useState(false);
  const [hintMsg, setHintMsg] = useState('');
  const hint = useHintCooldown();
  const { run, restart, markHint, finish } = usePuzzleRun(meta.id);
  const { solved } = run;

  const pathRef = useRef(path);
  pathRef.current = path;
  const solvedRef = useRef(false);
  solvedRef.current = solved;
  // The path as it was when the current drag began, or null when not drawing.
  const dragStartRef = useRef<number[] | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const dismissHint = useCallback(() => {
    setHintCell(null);
    setHintMsg('');
  }, []);

  // Reveal the next correct cell, and explain why. The hint stays until the path
  // gets to that cell (see showPath) or the player dismisses it.
  const useHint = useCallback(() => {
    if (!hint.ready || solvedRef.current) return;
    const suggestion = zipHint(pathRef.current, puzzle);
    if (!suggestion) return;

    setHintCell(suggestion.cell);
    setHintBack(suggestion.back);
    setHintMsg(suggestion.reason);
    markHint();
    hint.use();
  }, [hint, markHint, puzzle]);

  // Every path change goes through here, so hints never go stale.
  const showPath = useCallback(
    (next: number[]) => {
      pathRef.current = next;
      setPath(next);
      if (hintCell === null) return;
      const reached = hintBack ? next[next.length - 1] === hintCell : next.includes(hintCell);
      if (reached) dismissHint();
    },
    [dismissHint, hintBack, hintCell],
  );

  const newGame = useCallback(() => {
    const next = createZipPuzzle(SIZE);
    setPuzzle(next);
    setPath([next.numbers.indexOf(1)]);
    setHistory([]);
    dismissHint();
    hint.reset();
    restart();
  }, [dismissHint, hint, restart]);

  const clearPath = useCallback(() => {
    const prev = pathRef.current;
    if (solvedRef.current || prev.length <= 1) return;
    setHistory((h) => [...h, prev]);
    showPath(prev.slice(0, 1));
  }, [showPath]);

  const undo = useCallback(() => {
    if (!history.length) return;
    showPath(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  }, [history, showPath]);

  // Move the head of the line to `cell`. Going back onto the line erases it up
  // to there; going forward fills every cell on the straight run between, so a
  // fast swipe (or a tap further along a row) doesn't leave the line behind.
  const moveTo = useCallback(
    (cell: number, dragging: boolean) => {
      const prev = pathRef.current;
      const head = prev[prev.length - 1];
      if (solvedRef.current || cell === head) return;

      const visitedAt = prev.indexOf(cell);
      if (visitedAt >= 0) {
        // Mid-drag, only a short step back counts: brushing across an older
        // part of the line shouldn't wipe out everything after it.
        if (!dragging || prev.length - 1 - visitedAt <= MAX_DRAG_BACK) showPath(prev.slice(0, visitedAt + 1));
        return;
      }

      const next = [...prev];
      let reached = puzzle.numbers.filter((n, i) => n > 0 && prev.includes(i)).length;
      for (const step of straightRun(head, cell, puzzle.size)) {
        const value = puzzle.numbers[step];
        const blocked = next.includes(step) || !canStep(next[next.length - 1], step, puzzle);
        if (blocked || (value !== 0 && value !== reached + 1)) break; // numbers go in order
        if (value !== 0) reached++;
        next.push(step);
      }
      if (next.length === prev.length) return;
      showPath(next);
      sfx.tap();

      if (isSolved(next, puzzle)) {
        dragStartRef.current = null;
        finish();
      }
    },
    [finish, puzzle, showPath],
  );

  const cellFromPoint = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const target = el?.closest<HTMLElement>('[data-cell]');
    return target ? Number(target.dataset.cell) : null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell === null) return;
    dragStartRef.current = pathRef.current;
    moveTo(cell, false);
    // Once the finger is on the head of the line, keep drawing from there.
    if (cell === pathRef.current[pathRef.current.length - 1]) {
      gridRef.current?.setPointerCapture(e.pointerId);
    } else {
      endDrawing();
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell !== null) moveTo(cell, true);
  };

  // One undo step per drag, not one per cell.
  const endDrawing = () => {
    const before = dragStartRef.current;
    dragStartRef.current = null;
    if (before && before !== pathRef.current) setHistory((h) => [...h, before]);
  };

  // Pointer taps are handled above; this is for Enter and Space on a cell.
  const onKeyActivate = (cell: number) => {
    dragStartRef.current = pathRef.current;
    moveTo(cell, false);
    endDrawing();
  };

  const { size, numbers, walls } = puzzle;
  const points = path.map((i) => `${(i % size) + 0.5},${Math.floor(i / size) + 0.5}`).join(' ');
  const headCell = path[path.length - 1];
  const filled = path.length;

  return (
    <div className="zip" data-game={meta.id}>
      <PuzzleBar title={meta.name} rules={meta.howTo} elapsedMs={run.elapsedMs} onExit={onExit} />

      <main className="zip__body container">
        {solved ? (
          <PuzzleResult run={run} onNew={newGame} onExit={onExit} />
        ) : (
          <>
            <p className="zip__hint">
              Fill every cell - connect {puzzle.count} numbers in order.
              <span className="zip__progress">
                {filled}/{size * size}
              </span>
            </p>

            <div className="zip__tray">
              <div
                className="zip__grid"
                ref={gridRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrawing}
                onPointerCancel={endDrawing}
              >
                <svg className="zip__lines" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
                  {path.length > 1 && (
                    <>
                      <polyline
                        points={points}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="0.38"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.32"
                      />
                      <polyline
                        points={points}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="0.16"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="0.18 0.22"
                      />
                    </>
                  )}
                  <circle
                    cx={(headCell % size) + 0.5}
                    cy={Math.floor(headCell / size) + 0.5}
                    r="0.21"
                    fill="var(--accent)"
                    stroke="#FFFFFF"
                    strokeWidth="0.06"
                  />
                  {walls.map(([a, b]) => {
                    const x = b % size;
                    const y = Math.floor(b / size);
                    // The wall sits on the edge `b` shares with `a`: its left or its top.
                    return b === a + 1 ? (
                      <line key={`${a}-${b}`} className="zip__wall" x1={x} y1={y} x2={x} y2={y + 1} />
                    ) : (
                      <line key={`${a}-${b}`} className="zip__wall" x1={x} y1={y} x2={x + 1} y2={y} />
                    );
                  })}
                </svg>

                {numbers.map((value, i) => {
                  const visited = path.includes(i);
                  return (
                    <button
                      key={i}
                      className={`zip__cell${visited ? ' is-filled' : ''}${hintCell === i ? ' is-hint' : ''}`}
                      data-cell={i}
                      onClick={(e) => e.detail === 0 && onKeyActivate(i)}
                      aria-label={value ? `Cell ${i + 1}, number ${value}` : `Cell ${i + 1}`}
                    >
                      {value > 0 && <span className={`zip__num${value === 1 ? ' is-start' : ''}`}>{value}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <HintBanner message={hintMsg} onDismiss={dismissHint} />

            <div className="zip__controls">
              <HintButton
                ready={hint.ready}
                remainingSec={hint.remainingSec}
                progress={hint.progress}
                onUse={useHint}
              />
              <Button variant="subtle" onClick={undo} disabled={history.length === 0}>
                Undo
              </Button>
              <Button variant="subtle" onClick={clearPath}>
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
