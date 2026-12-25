import type { Achievement } from '../../data/achievements';
import type { RoundGain } from '../../engine/scoring';
import type { GameStatus } from '../../engine/useGameSession';
import type { GameMeta } from '../../types/game';
import type { ReactNode } from 'react';

import GameOver from '../../screens/GameOver/GameOver';
import Button from '../Button/Button';
import GameHud from '../GameHud/GameHud';
import { ArrowLeftIcon, ArrowRightIcon } from '../icons';
import SoundToggle from '../SoundToggle/SoundToggle';
import TimerBar from '../TimerBar/TimerBar';
import './GameFrame.scss';

interface GameFrameProps {
  meta: GameMeta;
  status: GameStatus;
  score: number;
  streak: number;
  lives: number;
  maxLives: number;
  level: number;
  gain: RoundGain | null;
  bestStreak: number;
  highScore: number;
  previousBest: number;
  isNewHighScore: boolean;
  unlocked: Achievement[];
  timerProgress: number;
  onStart: () => void;
  onReplay: () => void;
  onExit: () => void;
  children: ReactNode;
}

/**
 * Shared editorial ceramic chrome for arcade/timed games: top masthead bar,
 * recessed HUD + timer while playing, vintage ticket ready card, and stamped
 * game-over voucher.
 */
export default function GameFrame({
  meta,
  status,
  score,
  streak,
  lives,
  maxLives,
  level,
  gain,
  bestStreak,
  highScore,
  previousBest,
  isNewHighScore,
  unlocked,
  timerProgress,
  onStart,
  onReplay,
  onExit,
  children,
}: GameFrameProps) {
  const Icon = meta.icon;

  return (
    <div className="game-frame" data-game={meta.id}>
      <header className="game-frame__bar container">
        <button className="game-frame__back" onClick={onExit} aria-label="Back to home">
          <ArrowLeftIcon />
        </button>
        <div className="game-frame__title">
          <span className="game-frame__title-badge">
            <Icon className="game-frame__title-icon" />
          </span>
          <span className="game-frame__title-text">{meta.name}</span>
        </div>
        <span className="game-frame__skill">{meta.skill}</span>
        <SoundToggle />
      </header>

      {status === 'playing' && (
        <div className="game-frame__status container">
          <GameHud
            score={score}
            highScore={highScore}
            level={level}
            streak={streak}
            lives={lives}
            maxLives={maxLives}
            gain={gain}
          />
          <TimerBar progress={timerProgress} />
        </div>
      )}

      <main className="game-frame__body container">
        {status === 'ready' && (
          <div className="game-frame__ready">
            <span className="game-frame__ready-stamp">{meta.skill.toUpperCase()}</span>
            <div className="game-frame__ready-icon">
              <Icon />
            </div>
            <h1 className="game-frame__ready-title">{meta.name}</h1>
            <p className="game-frame__ready-desc">{meta.description}</p>

            <ul className="game-frame__howto">
              {meta.howTo.map((line, idx) => (
                <li key={line}>
                  <span className="game-frame__howto-num">{idx + 1}</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <Button variant="primary" size="lg" block onClick={onStart}>
              <span>Start Game</span>
              <ArrowRightIcon />
            </Button>
          </div>
        )}

        {status === 'playing' && <div className="game-frame__round">{children}</div>}

        {status === 'over' && (
          <GameOver
            score={score}
            bestStreak={bestStreak}
            highScore={highScore}
            previousBest={previousBest}
            isNewHighScore={isNewHighScore}
            unlocked={unlocked}
            onReplay={onReplay}
            onExit={onExit}
          />
        )}
      </main>
    </div>
  );
}
