import type { PuzzleRun } from '../../hooks/usePuzzleRun';

import { formatTime } from '../../lib/time';

import Button from '../Button/Button';
import Confetti from '../Confetti/Confetti';
import { HomeIcon, RefreshIcon, SparkleIcon } from '../icons';
import UnlockList from '../UnlockList/UnlockList';
import './PuzzleResult.scss';

interface PuzzleResultProps {
  run: PuzzleRun;
  onNew: () => void;
  onExit: () => void;
}

// One line on how this time compares, so there is always a next target.
function verdict({ elapsedMs, previousBestMs, isBest, hintUsed }: PuzzleRun): string {
  if (isBest && previousBestMs === null) return 'First record on the board!';
  if (isBest) return `You beat your best by ${formatGap(previousBestMs! - elapsedMs)}!`;
  if (hintUsed) return 'Solve one without hints to set a best time.';
  return `Only ${formatGap(elapsedMs - previousBestMs!)} off your best of ${formatTime(previousBestMs!)}.`;
}

function formatGap(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds < 60 ? `${seconds}s` : formatTime(seconds * 1000);
}

// Completion card shared by the solve-based puzzles.
export default function PuzzleResult({ run, onNew, onExit }: PuzzleResultProps) {
  const { elapsedMs, isBest, points, solves, unlocked } = run;

  return (
    <div className="puzzle-result">
      <Confetti />
      <span className={`puzzle-result__stamp${isBest ? ' is-best' : ''}`}>
        {isBest ? 'NEW BEST TIME' : 'PUZZLE SOLVED'}
      </span>
      <p className="puzzle-result__eyebrow">Your time</p>
      <div className="puzzle-result__time">{formatTime(elapsedMs)}</div>

      <p className={isBest ? 'puzzle-result__best' : 'puzzle-result__detail'}>
        {isBest && <SparkleIcon />}
        {verdict(run)}
      </p>

      <div className="puzzle-result__stats">
        <span>+{points} pts</span>
        <span>{solves} solved</span>
      </div>

      <UnlockList unlocked={unlocked} />

      <div className="puzzle-result__actions">
        <Button variant="primary" size="lg" block onClick={onNew} autoFocus>
          <RefreshIcon />
          <span>New Puzzle</span>
        </Button>
        <Button variant="ghost" size="lg" block onClick={onExit}>
          <HomeIcon />
          <span>Back to Home</span>
        </Button>
      </div>
    </div>
  );
}
