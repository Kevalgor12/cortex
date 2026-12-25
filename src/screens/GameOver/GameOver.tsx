import type { Achievement } from '../../data/achievements';

import Button from '../../components/Button/Button';
import Confetti from '../../components/Confetti/Confetti';
import { HomeIcon, RefreshIcon, SparkleIcon, TrophyIcon } from '../../components/icons';
import UnlockList from '../../components/UnlockList/UnlockList';
import { useCountUp } from '../../hooks/useCountUp';
import './GameOver.scss';

interface GameOverProps {
  score: number;
  bestStreak: number;
  highScore: number;
  previousBest: number;
  isNewHighScore: boolean;
  unlocked: Achievement[];
  onReplay: () => void;
  onExit: () => void;
}

// How the run compares with the record, so there is always a next target.
function verdict(score: number, previousBest: number): string | null {
  if (score === 0) return null;
  if (previousBest === 0) return 'First score on the board. Now beat it!';
  const gap = previousBest - score;
  if (gap < 0) return `You beat your old best by ${(-gap).toLocaleString()}!`;
  if (gap === 0) return 'Dead level with your best. One more?';
  if (score >= previousBest * 0.75) return `So close! Just ${gap.toLocaleString()} short of your best.`;
  return `${gap.toLocaleString()} points to your best.`;
}

export default function GameOver({
  score,
  bestStreak,
  highScore,
  previousBest,
  isNewHighScore,
  unlocked,
  onReplay,
  onExit,
}: GameOverProps) {
  const shownScore = useCountUp(score);
  const message = verdict(score, previousBest);

  return (
    <div className="gameover">
      {isNewHighScore && <Confetti />}

      <span className={`gameover__stamp${isNewHighScore ? ' is-record' : ''}`}>
        {isNewHighScore ? 'NEW PERSONAL BEST' : 'RUN COMPLETE'}
      </span>

      <div className={`gameover__medal${isNewHighScore ? ' is-record' : ''}`}>
        <TrophyIcon className="gameover__trophy" />
        {isNewHighScore && <span className="gameover__ring" />}
      </div>

      {isNewHighScore && (
        <div className="gameover__record">
          <SparkleIcon />
          Record stamped!
        </div>
      )}

      <div className="gameover__score">{shownScore}</div>
      <p className="gameover__score-label">TOTAL POINTS</p>
      {message && <p className="gameover__verdict">{message}</p>}

      <div className="gameover__stats">
        <div className="gameover__stat">
          <span className="gameover__stat-value">{bestStreak}</span>
          <span className="gameover__stat-label">Best streak</span>
        </div>
        <div className="gameover__stat">
          <span className="gameover__stat-value">{highScore}</span>
          <span className="gameover__stat-label">All-time best</span>
        </div>
      </div>

      <UnlockList unlocked={unlocked} />

      <div className="gameover__actions">
        <Button variant="primary" size="lg" block onClick={onReplay} autoFocus>
          <RefreshIcon />
          <span>Play Again</span>
        </Button>
        <Button variant="ghost" size="lg" block onClick={onExit}>
          <HomeIcon />
          <span>Back to Home</span>
        </Button>
      </div>
    </div>
  );
}
