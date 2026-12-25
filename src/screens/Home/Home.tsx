import { useState } from 'react';

import type { GameId, GameMeta } from '../../types/game';

import { getUnlockedIds } from '../../lib/achievements';
import { isDoneToday, readDaily, readDailyProgress } from '../../lib/daily';
import { globalStats, readStats } from '../../lib/stats';
import { readValue } from '../../lib/storage';
import { formatTime } from '../../lib/time';

import EditorialModal from '../../components/EditorialModal/EditorialModal';
import {
  ArrowRightIcon,
  BrainIcon,
  CheckIcon,
  FlameIcon,
  StarIcon,
  TrophyIcon,
  UserIcon,
} from '../../components/icons';
import { MiniBoard } from '../../components/MiniBoards/MiniBoards';
import { ACHIEVEMENTS } from '../../data/achievements';
import { PUZZLE_GAME_IDS } from '../../data/games';
import './Home.scss';

interface HomeProps {
  games: GameMeta[];
  onSelect: (id: GameId) => void;
  onOpenStats: () => void;
  onOpenAchievements: () => void;
  onOpenDaily: () => void;
}

const DAILY_CHIPS = [
  { id: 'pattern-recognition' as GameId, label: 'Pattern', badge: 'A→B', tone: 'plum' },
  { id: 'quick-math' as GameId, label: 'Quick Math', badge: '7−1', tone: 'cobalt' },
  { id: 'logic' as GameId, label: 'Logic', badge: '6,11', tone: 'rose' },
  { id: 'odd-one-out' as GameId, label: 'Odd One', badge: '3×3', tone: 'rose' },
];

export default function Home({
  games,
  onSelect,
  onOpenStats,
  onOpenAchievements,
  onOpenDaily,
}: HomeProps) {
  const daily = readDaily();
  const dailyDone = isDoneToday(daily);
  const stats = readStats();
  const globals = globalStats(stats);
  const unlockedCount = getUnlockedIds().length;
  const [profileOpen, setProfileOpen] = useState(false);

  const completedCount = dailyDone ? DAILY_CHIPS.length : readDailyProgress().length;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progressRatio = games.length > 0 ? globals.gamesTried / games.length : 0;
  const dashOffset = ringCircumference * (1 - progressRatio);

  return (
    <div className="bento-home">
      {/* A. Top Navigation Bar */}
      <header className="bento-nav">
        <button
          type="button"
          className="bento-brand"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Cortex home"
        >
          <span className="bento-brand__icon">
            <BrainIcon />
          </span>
          <span className="bento-brand__text">CORTEX</span>
        </button>

        <nav className="bento-switcher" aria-label="Primary navigation">
          <button type="button" className="bento-switcher__item is-active" aria-current="page">
            All Games
          </button>
          <button type="button" className="bento-switcher__item" onClick={onOpenDaily}>
            Daily Challenge
          </button>
          <button type="button" className="bento-switcher__item" onClick={onOpenStats}>
            Stats
          </button>
          <button type="button" className="bento-switcher__item" onClick={onOpenAchievements}>
            Achievements
          </button>
        </nav>

        <div className="bento-status">
          <button
            type="button"
            className="status-clay status-clay--terracotta"
            onClick={onOpenDaily}
            aria-label={`${daily.streak} day streak. Open Daily Challenge.`}
          >
            <FlameIcon />
            <span className="tabular">{daily.streak}-DAY STREAK</span>
          </button>

          <button
            type="button"
            className="status-clay status-clay--ochre"
            onClick={onOpenStats}
            aria-label={`${globals.totalScore.toLocaleString()} total points. Open Stats.`}
          >
            <StarIcon />
            <span className="tabular">{globals.totalScore.toLocaleString()} PTS</span>
          </button>

          <button
            type="button"
            className="profile-clay"
            onClick={() => setProfileOpen(true)}
            aria-label="Open player summary"
            title="Player profile"
          >
            <UserIcon />
          </button>
        </div>
      </header>

      <main>
        {/* B. Hero Bento Row - 2/3 Daily Challenge + 1/3 Brain Score */}
        <section className="hero-bento" aria-label="Daily highlight and progress">
          <div className={`hero-daily${dailyDone ? ' is-done' : ''}`}>
            <div className="hero-daily__left">
              <div className="hero-daily__eyebrow-row">
                <span className="hero-daily__tag">
                  {dailyDone ? 'Completed Today' : "Today's Challenge"}
                </span>
                <span className="hero-daily__est tabular">Est. 5 mins</span>
              </div>

              <h1 className="hero-daily__title">
                {dailyDone
                  ? 'Daily streak locked in!'
                  : daily.streak > 0
                    ? `Keep your ${daily.streak}-day streak alive`
                    : 'Four puzzles. One shot.'}
              </h1>
              <p className="hero-daily__sub">
                Four quick puzzles from the collection •{' '}
                <strong className="tabular">{completedCount}/4 Completed</strong>
                {daily.streak > 0 ? ` • ${daily.streak}-day streak` : ''}
              </p>

              <div className="hero-daily__chips" aria-label="Selected puzzles for today">
                {DAILY_CHIPS.map((chip, i) => (
                  <button
                    key={chip.id}
                    type="button"
                    className={`daily-chip daily-chip--${chip.tone}${i < completedCount ? ' is-done' : ''}`}
                    onClick={onOpenDaily}
                  >
                    <span className="daily-chip__badge tabular">{chip.badge}</span>
                    <span>{chip.label}</span>
                    {i < completedCount && (
                      <span className="daily-chip__check" aria-hidden="true">
                        <CheckIcon />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="hero-daily__right">
              <button
                type="button"
                className={`hero-cta${dailyDone ? ' is-done' : ''}`}
                onClick={onOpenDaily}
              >
                <span>{dailyDone ? 'View Result' : completedCount > 0 ? 'Continue Challenge' : 'Start Challenge'}</span>
                <ArrowRightIcon />
              </button>
              <span className="hero-daily__note">Same seed for everyone today</span>
            </div>
          </div>

          <div className="hero-score">
            <div className="hero-score__head">
              <span className="hero-score__label">Your Brain Score</span>
              <span className="hero-score__pill tabular">
                {unlockedCount}/{ACHIEVEMENTS.length} badges
              </span>
            </div>

            <div className="hero-score__ring-wrap">
              <svg className="hero-score__ring" viewBox="0 0 100 100" aria-hidden="true">
                <circle className="hero-score__track" cx="50" cy="50" r={ringRadius} />
                <circle
                  className="hero-score__progress"
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="hero-score__badge">
                <span className="hero-score__num tabular">
                  {globals.totalScore > 0 ? globals.totalScore.toLocaleString() : globals.gamesTried}
                </span>
                <span className="hero-score__unit">
                  {globals.totalScore > 0 ? 'points' : `of ${games.length} tried`}
                </span>
              </div>
            </div>

            <div className="hero-score__meta">
              <span className="tabular">{globals.totalPlays} plays</span>
              <span aria-hidden="true">•</span>
              <span className="tabular">{globals.gamesTried}/{games.length} games</span>
            </div>

            <button type="button" className="hero-score__btn" onClick={onOpenStats}>
              <span>View Stats</span>
              <ArrowRightIcon />
            </button>
          </div>
        </section>

        {/* C. The 9-Game Bento Grid */}
        <div className="collection-head">
          <h2 className="collection-head__title">All 9 Games</h2>
          <span className="collection-head__meta">Pick a tile to jump right in</span>
        </div>

        <section className="game-bento-grid" aria-label="Nine Brain Training Games">
          {games.map((game) => {
            const isPuzzle = PUZZLE_GAME_IDS.has(game.id);
            const stat = stats[game.id];
            const bestTime = isPuzzle ? readValue<number | null>(`${game.id}:best`, null) : null;
            const metaText = isPuzzle
              ? bestTime !== null
                ? `Best ${formatTime(bestTime)}`
                : stat
                  ? `Solved ${stat.plays} with hints`
                  : 'Not solved yet'
              : `Best ${(stat?.bestScore ?? 0).toLocaleString()} • Streak ${stat?.bestStreak ?? 0}`;

            return (
              <article
                key={game.id}
                className="bento-card"
                data-game={game.id}
                onClick={() => onSelect(game.id)}
              >
                <div className="bento-card__top">
                  <div className="bento-card__text">
                    <h3 className="bento-card__title">{game.name}</h3>
                    <p className="bento-card__desc">{game.tagline}</p>
                  </div>
                  <span className="bento-card__pill">{game.skill}</span>
                </div>

                <MiniBoard gameId={game.id} />

                <div className="bento-card__foot">
                  <span className="bento-card__stat tabular">{metaText}</span>
                  <button
                    type="button"
                    className="bento-card__play"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(game.id);
                    }}
                    aria-label={`Play ${game.name}`}
                  >
                    <span>Play</span>
                    <ArrowRightIcon />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      <footer className="bento-footer">
        <span>CORTEX • 9-Game Brain Training Collection</span>
        <span>Progress &amp; streaks saved locally on this device</span>
      </footer>

      {profileOpen && (
        <EditorialModal
          eyebrow="PLAYER SUMMARY"
          title="Your Cortex Desk"
          onClose={() => setProfileOpen(false)}
        >
          <div className="bento-profile">
            <div className="bento-profile__grid">
              <div className="bento-profile__stat">
                <span className="bento-profile__val tabular">{daily.streak}</span>
                <span className="bento-profile__lbl">Day Streak</span>
              </div>
              <div className="bento-profile__stat">
                <span className="bento-profile__val tabular">{globals.totalScore.toLocaleString()}</span>
                <span className="bento-profile__lbl">Total Points</span>
              </div>
              <div className="bento-profile__stat">
                <span className="bento-profile__val tabular">
                  {globals.gamesTried}/{games.length}
                </span>
                <span className="bento-profile__lbl">Games Tried</span>
              </div>
              <div className="bento-profile__stat">
                <span className="bento-profile__val tabular">
                  {unlockedCount}/{ACHIEVEMENTS.length}
                </span>
                <span className="bento-profile__lbl">Achievements</span>
              </div>
            </div>
            <p className="bento-profile__note">
              <TrophyIcon />
              <span>Keep playing daily to unlock all {ACHIEVEMENTS.length} badges across all 9 games.</span>
            </p>
            <button
              type="button"
              className="bento-profile__cta"
              onClick={() => {
                setProfileOpen(false);
                onOpenStats();
              }}
            >
              <span>Open Stats Dashboard</span>
              <ArrowRightIcon />
            </button>
          </div>
        </EditorialModal>
      )}
    </div>
  );
}
