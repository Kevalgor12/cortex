import type { RoundGain } from '../../engine/scoring';

import { FlameIcon } from '../icons';
import './GameHud.scss';

interface GameHudProps {
  score: number;
  highScore: number;
  level: number;
  streak: number;
  lives: number;
  maxLives: number;
  gain: RoundGain | null;
}

export default function GameHud({ score, highScore, level, streak, lives, maxLives, gain }: GameHudProps) {
  const beatingBest = highScore > 0 && score > highScore;

  return (
    <div className="hud">
      <div className="hud__block hud__block--score">
        <span className={`hud__label${beatingBest ? ' is-record' : ''}`}>
          {beatingBest ? 'New best!' : highScore > 0 ? `Best ${highScore.toLocaleString()}` : 'Score'}
        </span>
        {/* keying on the value replays the pop animation on every change */}
        <span key={score} className="hud__score">
          {score.toLocaleString()}
        </span>
        {gain && (
          <span className="hud__gain" aria-hidden="true">
            +{gain.points}
            {gain.label && <span className="hud__gain-label">{gain.label}</span>}
          </span>
        )}
      </div>

      <div className="hud__block hud__block--center">
        <span className="hud__label">Level</span>
        <span key={level} className="hud__level">
          {level}
        </span>
      </div>

      <div className="hud__block hud__block--center">
        <span className="hud__label">Streak</span>
        <span
          key={streak}
          className={`hud__streak${streak >= 3 ? ' is-hot' : ''}${
            streak > 0 && streak % 5 === 0 ? ' is-milestone' : ''
          }`}
        >
          <FlameIcon className="hud__flame" />
          {streak}
        </span>
      </div>

      <div className="hud__block hud__block--right">
        <span className={`hud__label${gain?.bonusLife ? ' is-record' : ''}`}>
          {gain?.bonusLife ? '+1 life!' : 'Lives'}
        </span>
        <span className="hud__lives" role="img" aria-label={`${lives} of ${maxLives} lives left`}>
          {Array.from({ length: maxLives }, (_, i) => (
            <span key={i} className={`hud__life${i < lives ? '' : ' is-lost'}`} />
          ))}
        </span>
      </div>
    </div>
  );
}
