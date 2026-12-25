import { useCallback, useRef, useState } from 'react';

import type { GameProps } from '../../types/game';

import { sfx } from '../../lib/feedback';

import {
  applyCapture,
  captureTargets,
  countPieces,
  createSoloChessPuzzle,
  hasAnyMove,
  soloHint,
  type Board,
  type PieceType,
} from './soloChess';
import Button from '../../components/Button/Button';
import HintBanner from '../../components/HintBanner/HintBanner';
import HintButton from '../../components/HintButton/HintButton';
import { RefreshIcon } from '../../components/icons';
import PuzzleBar from '../../components/PuzzleBar/PuzzleBar';
import PuzzleResult from '../../components/PuzzleResult/PuzzleResult';
import { useHintCooldown } from '../../hooks/useHintCooldown';
import { usePuzzleRun } from '../../hooks/usePuzzleRun';
import './SoloChessGame.scss';

const SIZE = 6;
const PIECES = 7;

const GLYPH: Record<PieceType, string> = {
  queen: '♛',
  rook: '♜',
  bishop: '♝',
  knight: '♞',
};

export default function SoloChessGame({ meta, onExit }: GameProps) {
  const [initial, setInitial] = useState<Board>(() => createSoloChessPuzzle(SIZE, PIECES).board);
  const [board, setBoard] = useState<Board>(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [history, setHistory] = useState<Board[]>([]);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [hintMsg, setHintMsg] = useState('');
  const hint = useHintCooldown();
  const { run, restart, markHint, finish } = usePuzzleRun(meta.id);
  const { solved } = run;

  const solvedRef = useRef(false);
  solvedRef.current = solved;

  const dismissHint = useCallback(() => {
    setHintMove(null);
    setHintMsg('');
  }, []);

  // Boards are never mutated, so history can hold them directly. Any change of
  // position makes the current hint out of date.
  const showBoard = useCallback(
    (next: Board) => {
      setBoard(next);
      setSelected(null);
      dismissHint();
    },
    [dismissHint],
  );

  // Suggest a solvable capture and explain why it's the move to make now. The
  // hint stays until the board changes or it is dismissed.
  const useHint = useCallback(() => {
    if (!hint.ready || solvedRef.current) return;
    const suggestion = soloHint(board, SIZE);
    if (suggestion) {
      setHintMove({ from: suggestion.from, to: suggestion.to });
      setHintMsg(suggestion.reason);
      setSelected(suggestion.from);
    } else {
      setHintMsg("This position can't be cleared any more. Undo a capture and try another order.");
    }
    markHint();
    hint.use();
  }, [board, hint, markHint]);

  const newGame = useCallback(() => {
    const next = createSoloChessPuzzle(SIZE, PIECES).board;
    setInitial(next);
    setHistory([]);
    showBoard(next);
    hint.reset();
    restart();
  }, [hint, restart, showBoard]);

  // Same puzzle, so the clock and any hint used still count.
  const replay = useCallback(() => {
    if (solvedRef.current) return;
    setHistory([]);
    showBoard(initial);
  }, [initial, showBoard]);

  const undo = useCallback(() => {
    if (!history.length) return;
    showBoard(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  }, [history, showBoard]);

  const targets = selected !== null ? captureTargets(board, selected, SIZE) : [];

  const clickSquare = useCallback(
    (cell: number) => {
      if (solvedRef.current) return;
      const piece = board[cell];

      // Selecting / reselecting a piece.
      if (selected === null || cell === selected || (piece && !targets.includes(cell))) {
        if (cell === selected) {
          setSelected(null);
        } else if (piece && piece.moves < 2) {
          setSelected(cell);
        } else {
          setSelected(null);
        }
        return;
      }

      // Capturing.
      if (targets.includes(cell)) {
        const next = applyCapture(board, selected, cell);
        setHistory((h) => [...h, board]);
        showBoard(next);

        if (countPieces(next) === 1) finish();
        else sfx.tap();
      }
    },
    [board, finish, selected, showBoard, targets],
  );

  const remaining = countPieces(board);
  const stuck = !solved && remaining > 1 && !hasAnyMove(board, SIZE);

  return (
    <div className="chess" data-game={meta.id}>
      <PuzzleBar title={meta.name} rules={meta.howTo} elapsedMs={run.elapsedMs} onExit={onExit} />

      <main className="chess__body container">
        {solved ? (
          <PuzzleResult run={run} onNew={newGame} onExit={onExit} />
        ) : (
          <>
            <p className="chess__hint">
              {stuck ? 'No moves left - undo or restart.' : 'Capture until one piece remains.'}
              <span className="chess__progress">{remaining} left</span>
            </p>

            <div className="chess__tray">
              <div className="chess__board">
                {board.map((piece, i) => {
                  const dark = (Math.floor(i / SIZE) + (i % SIZE)) % 2 === 1;
                  const isSel = selected === i;
                  const isTarget = targets.includes(i);
                  const classes = [
                    'chess__sq',
                    dark ? 'is-dark' : 'is-light',
                    isSel ? 'is-selected' : '',
                    isTarget ? 'is-target' : '',
                    hintMove?.from === i ? 'is-hint-from' : '',
                    hintMove?.to === i ? 'is-hint-to' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <button key={i} className={classes} onClick={() => clickSquare(i)} aria-label={`${'abcdef'[i % SIZE]}${SIZE - Math.floor(i / SIZE)}, ${piece ? `${piece.type}, ${2 - piece.moves} moves left` : 'empty'}`}>
                      {piece && (
                        <span className={`chess__piece${piece.moves >= 2 ? ' is-spent' : ''}`}>
                          {GLYPH[piece.type]}
                          {piece.moves > 0 && (
                            <span className="chess__moves">
                              {Array.from({ length: piece.moves }, (_, m) => (
                                <span key={m} className="chess__pip" />
                              ))}
                            </span>
                          )}
                        </span>
                      )}
                      {isTarget && <span className="chess__ring" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <HintBanner message={hintMsg} onDismiss={dismissHint} />

            <div className="chess__controls">
              <HintButton
                ready={hint.ready}
                remainingSec={hint.remainingSec}
                progress={hint.progress}
                onUse={useHint}
              />
              <Button variant="subtle" onClick={undo} disabled={history.length === 0}>
                Undo
              </Button>
              <Button variant="subtle" onClick={replay} disabled={history.length === 0}>
                <RefreshIcon />
                Restart
              </Button>
              <Button variant="ghost" onClick={newGame}>
                New
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
