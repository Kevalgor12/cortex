import { useEffect } from 'react';

import { getUnlockedIds } from '../../lib/achievements';
import { cssVars } from '../../lib/cssVars';
import { globalStats, readStats, type GlobalStats } from '../../lib/stats';
import { readValue } from '../../lib/storage';
import { formatTime } from '../../lib/time';

import { ArrowLeftIcon, LockIcon } from '../../components/icons';
import { ACHIEVEMENTS } from '../../data/achievements';
import { GAMES, PUZZLE_GAME_IDS } from '../../data/games';
import './StatsScreen.scss';

interface StatsScreenProps {
  onExit: () => void;
  showAchievements?: boolean;
}

function progressFor(id: string, g: GlobalStats): { current: number; target: number } | null {
  switch (id) {
    case 'first-steps':
      return { current: Math.min(g.totalPlays, 1), target: 1 };
    case 'getting-warm':
      return { current: Math.min(g.bestStreak, 5), target: 5 };
    case 'on-fire':
      return { current: Math.min(g.bestStreak, 10), target: 10 };
    case 'high-roller':
      return { current: Math.min(g.bestScore, 500), target: 500 };
    case 'sharpshooter':
      return { current: Math.min(g.bestScore, 1000), target: 1000 };
    case 'well-rounded':
      return { current: Math.min(g.gamesTried, 9), target: 9 };
    case 'dedicated':
      return { current: Math.min(g.totalPlays, 25), target: 25 };
    case 'century-club':
      return { current: Math.min(g.totalRounds, 100), target: 100 };
    default:
      return null;
  }
}

export default function StatsScreen({ onExit, showAchievements }: StatsScreenProps) {
  const stats = readStats();
  const globals = globalStats(stats);
  const unlocked = new Set(getUnlockedIds());

  useEffect(() => {
    if (showAchievements) {
      const el = document.getElementById('achievements');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [showAchievements]);

  const summary = [
    { label: 'Games Played', value: globals.totalPlays.toLocaleString(), tone: 'terracotta' },
    { label: 'Total Score', value: globals.totalScore.toLocaleString(), tone: 'ochre' },
    { label: 'Best Streak', value: String(globals.bestStreak), tone: 'sage' },
    { label: 'Achievements', value: `${unlocked.size}/${ACHIEVEMENTS.length}`, tone: 'cobalt' },
  ];

  return (
    <div className="stats">
      <header className="stats__bar">
        <button className="stats__back" onClick={onExit} aria-label="Back to home">
          <ArrowLeftIcon />
        </button>
        <div className="stats__headings">
          <span className="stats__eyebrow">Dashboard • All {GAMES.length} Games</span>
          <h1 className="stats__title">Your Stats</h1>
        </div>
      </header>

      <main>
        <section className="stats__summary" aria-label="Summary figures">
          {summary.map((item) => (
            <div className={`stats__tile stats__tile--${item.tone}`} key={item.label}>
              <span className="stats__tile-value tabular">{item.value}</span>
              <span className="stats__tile-label">{item.label}</span>
            </div>
          ))}
        </section>

        <div className="stats__section-head">
          <h2 className="stats__heading">By Game</h2>
          <span className="stats__section-meta tabular">
            {globals.gamesTried}/{GAMES.length} Played
          </span>
        </div>

        <section className="stats__games" aria-label="Stats by game">
          {GAMES.map((game) => {
            const stat = stats[game.id];
            const Icon = game.icon;
            const isPuzzle = PUZZLE_GAME_IDS.has(game.id);
            const bestTime = isPuzzle ? readValue<number | null>(`${game.id}:best`, null) : null;

            return (
              <div className="stats__game" key={game.id} data-game={game.id}>
                <div className="stats__game-head">
                  <span className="stats__game-icon">
                    <Icon />
                  </span>
                  <div className="stats__game-info">
                    <span className="stats__game-name">{game.name}</span>
                    <span className="stats__game-skill">{game.skill}</span>
                  </div>
                </div>

                <div className="stats__game-figures">
                  {isPuzzle ? (
                    <>
                      <Figure
                        value={bestTime !== null ? formatTime(bestTime) : '-'}
                        label="Best Time"
                      />
                      <Figure value={String(stat?.plays ?? 0)} label="Solved" />
                    </>
                  ) : (
                    <>
                      <Figure value={(stat?.bestScore ?? 0).toLocaleString()} label="Best" />
                      <Figure value={String(stat?.bestStreak ?? 0)} label="Streak" />
                      <Figure value={String(stat?.plays ?? 0)} label="Plays" />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <div className="stats__section-head" id="achievements">
          <h2 className="stats__heading">Achievements</h2>
          <span className="stats__section-meta tabular">
            {unlocked.size} of {ACHIEVEMENTS.length} unlocked
          </span>
        </div>

        <section className="stats__achievements" aria-label="Achievements">
          {ACHIEVEMENTS.map((achievement) => {
            const isUnlocked = unlocked.has(achievement.id);
            const Icon = achievement.icon;
            const prog = progressFor(achievement.id, globals);
            const pct = prog ? Math.round((prog.current / prog.target) * 100) : isUnlocked ? 100 : 0;

            return (
              <div
                className={`stats__achievement${isUnlocked ? ' is-unlocked' : ''}`}
                key={achievement.id}
              >
                <div className="stats__achievement-top">
                  <span className="stats__achievement-icon">
                    {isUnlocked ? <Icon /> : <LockIcon />}
                  </span>
                  <span className="stats__achievement-status">
                    {isUnlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>

                <span className="stats__achievement-name">{achievement.name}</span>
                <span className="stats__achievement-desc">{achievement.description}</span>

                {prog && (
                  <div className="stats__achievement-prog">
                    <div className="stats__achievement-track">
                      <div className="stats__achievement-fill" ref={cssVars({ '--progress': `${pct}%` })} />
                    </div>
                    <span className="stats__achievement-count tabular">
                      {prog.current}/{prog.target}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <span className="stats__figure">
      <span className="stats__figure-value tabular">{value}</span>
      <span className="stats__figure-label">{label}</span>
    </span>
  );
}
