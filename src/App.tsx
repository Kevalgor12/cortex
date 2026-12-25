import { useLayoutEffect, useState } from 'react';

import type { GameId } from './types/game';

import { GAMES } from './data/games';
import DailyChallenge from './screens/Daily/DailyChallenge';
import Home from './screens/Home/Home';
import StatsScreen from './screens/Stats/StatsScreen';

type View = 'home' | 'stats' | 'achievements' | 'daily' | GameId;

export default function App() {
  const [view, setView] = useState<View>('home');
  const goHome = () => setView('home');

  // Views share one page, so a scrolled-down Home would open games half-way down.
  // (Braces matter: scrollTo returns a promise in newer browsers.)
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  if (view === 'stats' || view === 'achievements') {
    return (
      <div className="app">
        <StatsScreen showAchievements={view === 'achievements'} onExit={goHome} />
      </div>
    );
  }

  if (view === 'daily') {
    return (
      <div className="app">
        <DailyChallenge onExit={goHome} />
      </div>
    );
  }

  const game = view === 'home' ? undefined : GAMES.find((g) => g.id === view);

  return (
    <div className="app">
      {game ? (
        <game.component meta={game} onExit={goHome} />
      ) : (
        <Home
          games={GAMES}
          onSelect={setView}
          onOpenStats={() => setView('stats')}
          onOpenAchievements={() => setView('achievements')}
          onOpenDaily={() => setView('daily')}
        />
      )}
    </div>
  );
}
