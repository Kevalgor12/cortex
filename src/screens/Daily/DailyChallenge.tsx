import { useEffect, useMemo, useRef, useState } from 'react';

import { cssVars } from '../../lib/cssVars';
import {
  completeDaily,
  dailyShareText,
  dateSeed,
  isDoneToday,
  readDaily,
  readDailyProgress,
  saveDailyProgress,
  todayKey,
  untilNextDaily,
  type DailyState,
} from '../../lib/daily';
import { sfx } from '../../lib/feedback';
import { withSeededRandom } from '../../lib/rng';

import Button from '../../components/Button/Button';
import Confetti from '../../components/Confetti/Confetti';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  FlameIcon,
  HomeIcon,
  ShareIcon,
} from '../../components/icons';
import SoundToggle from '../../components/SoundToggle/SoundToggle';
import { createLogicChallenge, type LogicChallenge } from '../../games/logic/series';
import { createOddChallenge, type OddChallenge } from '../../games/odd-one-out/odd';
import PatternCell from '../../games/pattern-recognition/PatternCell';
import { createPatternChallenge, type PatternChallenge } from '../../games/pattern-recognition/patterns';
import { createMathChallenge, type MathChallenge } from '../../games/quick-math/math';
import { useCountUp } from '../../hooks/useCountUp';
import { useOptionKeys } from '../../hooks/useOptionKeys';
import './DailyChallenge.scss';

const REVEAL_MS = 850;
const LEVEL = 3;

type DailyRound =
  | { kind: 'pattern'; challenge: PatternChallenge }
  | { kind: 'math'; challenge: MathChallenge }
  | { kind: 'logic'; challenge: LogicChallenge }
  | { kind: 'odd'; challenge: OddChallenge };

// Build the four rounds deterministically from the date seed, so the day's
// challenge is the same for everyone.
function buildRounds(seed: number): DailyRound[] {
  return [
    { kind: 'pattern', challenge: withSeededRandom(seed + 1, () => createPatternChallenge(LEVEL)) },
    { kind: 'math', challenge: withSeededRandom(seed + 2, () => createMathChallenge(LEVEL)) },
    { kind: 'logic', challenge: withSeededRandom(seed + 3, () => createLogicChallenge(LEVEL)) },
    { kind: 'odd', challenge: withSeededRandom(seed + 4, () => createOddChallenge(LEVEL)) },
  ];
}

const ROUND_LABEL: Record<DailyRound['kind'], string> = {
  pattern: 'Pattern Recognition',
  math: 'Quick Math',
  logic: 'Logic Challenge',
  odd: 'Odd One Out',
};

const ROUND_GAME_ID: Record<DailyRound['kind'], string> = {
  pattern: 'pattern-recognition',
  math: 'quick-math',
  logic: 'logic',
  odd: 'odd-one-out',
};

function correctIndexOf(round: DailyRound): number {
  return round.kind === 'odd' ? round.challenge.oddIndex : round.challenge.answerIndex;
}

interface DailyChallengeProps {
  onExit: () => void;
}

type Phase = 'intro' | 'playing' | 'done';

export default function DailyChallenge({ onExit }: DailyChallengeProps) {
  // Fixed on entry, so a set started just before midnight counts for its own day.
  const [day] = useState(() => todayKey());
  const rounds = useMemo(() => buildRounds(dateSeed(day)), [day]);
  const [alreadyDone] = useState(() => isDoneToday());

  const [phase, setPhase] = useState<Phase>(alreadyDone ? 'done' : 'intro');
  // Answers so far. Saved as they happen: one shot a day, even after leaving.
  const [marks, setMarks] = useState<boolean[]>(() => readDailyProgress(day));
  const [roundIndex, setRoundIndex] = useState(marks.length % rounds.length);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [result, setResult] = useState<DailyState>(() => readDaily());
  const advanceRef = useRef<number>();

  const round = rounds[roundIndex];

  useEffect(() => () => window.clearTimeout(advanceRef.current), []);

  const pick = (index: number) => {
    if (revealing) return;
    const correct = index === correctIndexOf(round);
    const nextMarks = [...marks, correct];
    const finished = nextMarks.length === rounds.length;
    setSelected(index);
    setRevealing(true);
    setMarks(nextMarks);
    saveDailyProgress(day, nextMarks);
    if (finished) setResult(completeDaily(day, nextMarks));

    if (correct) sfx.correct(nextMarks.length * 2);
    else sfx.wrong();

    advanceRef.current = window.setTimeout(() => {
      if (finished) {
        sfx.win();
        setPhase('done');
      } else {
        setRoundIndex(nextMarks.length);
        setSelected(null);
        setRevealing(false);
      }
    }, REVEAL_MS);
  };

  useOptionKeys(4, phase === 'playing' && !revealing && round.kind !== 'odd', pick);

  return (
    <div className="daily container" data-game={phase === 'playing' ? ROUND_GAME_ID[round.kind] : undefined}>
      <header className="daily__bar">
        <button className="daily__back" onClick={onExit} aria-label="Back to home">
          <ArrowLeftIcon />
        </button>
        <div className="daily__title">
          <CalendarIcon className="daily__title-icon" />
          <span>Daily Challenge</span>
        </div>
        {phase === 'playing' && (
          <span className="daily__progress">
            {roundIndex + 1}/{rounds.length}
          </span>
        )}
        <SoundToggle />
      </header>

      <main className="daily__body">
        {phase === 'intro' && <Intro streak={result.streak} answered={marks.length} onStart={() => setPhase('playing')} />}

        {phase === 'playing' && (
          <div className="daily__round">
            <div className="daily__round-head">
              <span className="daily__round-tag">{ROUND_LABEL[round.kind]}</span>
              <span className="daily__round-dots" aria-hidden="true">
                {rounds.map((_, idx) => (
                  <span
                    key={idx}
                    className={`daily__dot${idx < roundIndex ? ' is-done' : ''}${idx === roundIndex ? ' is-now' : ''}`}
                  />
                ))}
              </span>
            </div>
            <RoundView round={round} selected={selected} revealing={revealing} onPick={pick} />
          </div>
        )}

        {phase === 'done' && (
          <Result state={result} justPlayed={!alreadyDone} onExit={onExit} />
        )}
      </main>
    </div>
  );
}

function Intro({ streak, answered, onStart }: { streak: number; answered: number; onStart: () => void }) {
  return (
    <div className="daily__ticket">
      <span className="daily__stamp-pill">00 / DAILY EDITION</span>
      <div className="daily__intro-icon">
        <CalendarIcon />
      </div>
      <h1 className="daily__intro-title">Today&apos;s Challenge</h1>
      <p className="daily__intro-desc">
        Four quick puzzles from the collection. Everyone gets the exact same seed today - come back
        daily to keep your streak alive.
      </p>
      <div className="daily__lineup">
        <span>01 Pattern</span>
        <span>02 Quick Math</span>
        <span>03 Logic</span>
        <span>04 Odd One Out</span>
      </div>
      {streak > 0 && (
        <p className="daily__intro-streak">
          <FlameIcon /> {streak}-day streak active
        </p>
      )}
      <Button variant="primary" size="lg" block onClick={onStart}>
        <span>{answered > 0 ? `Continue at puzzle ${answered + 1}` : 'Start Challenge'}</span>
        <ArrowRightIcon />
      </Button>
    </div>
  );
}

function Result({
  state,
  justPlayed,
  onExit,
}: {
  state: DailyState;
  justPlayed: boolean;
  onExit: () => void;
}) {
  const shownScore = useCountUp(state.lastScore);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const text = dailyShareText(state);
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // Closing the share sheet, or a blocked clipboard, needs no error.
    }
  };
  const perfect = justPlayed && state.lastTotal > 0 && state.lastCorrect === state.lastTotal;

  return (
    <div className="daily__ticket daily__result">
      {perfect && <Confetti />}
      <span className="daily__result-stamp">{perfect ? 'PERFECT SET' : 'DONE TODAY'}</span>
      <div className="daily__result-check">
        <CheckIcon />
      </div>
      <p className="daily__result-eyebrow">
        {justPlayed ? 'Daily Challenge Finished' : 'Already Completed Today'}
      </p>
      <div className="daily__result-score">{shownScore}</div>
      <p className="daily__result-detail">
        {state.lastCorrect}/{state.lastTotal} puzzles solved
      </p>

      {state.lastMarks && (
        <div className="daily__marks" role="img" aria-label="Result per puzzle">
          {state.lastMarks.map((ok, i) => (
            <span key={i} className={`daily__mark${ok ? ' is-right' : ''}`} />
          ))}
        </div>
      )}

      <div className="daily__result-stats">
        <div className="daily__result-stat">
          <span className="daily__result-stat-value">
            <FlameIcon /> {state.streak}
          </span>
          <span className="daily__result-stat-label">Day streak</span>
        </div>
        <div className="daily__result-stat">
          <span className="daily__result-stat-value">{state.best}</span>
          <span className="daily__result-stat-label">Best daily</span>
        </div>
      </div>

      <p className="daily__result-note">Next set in {untilNextDaily()}</p>
      <div className="daily__result-actions">
        {state.lastMarks && (
          <Button variant="primary" size="lg" block onClick={share}>
            <ShareIcon />
            <span>{copied ? 'Copied!' : 'Share Result'}</span>
          </Button>
        )}
        <Button variant="ghost" size="lg" block onClick={onExit}>
          <HomeIcon />
          <span>Back to Home</span>
        </Button>
      </div>
    </div>
  );
}

function RoundView({
  round,
  selected,
  revealing,
  onPick,
}: {
  round: DailyRound;
  selected: number | null;
  revealing: boolean;
  onPick: (index: number) => void;
}) {
  const correct = correctIndexOf(round);
  const optionClass = (i: number) =>
    revealing
      ? i === correct
        ? 'is-correct'
        : i === selected
          ? 'is-wrong'
          : 'is-dim'
      : '';

  if (round.kind === 'odd') {
    const { size, baseColor, oddColor, oddIndex } = round.challenge;
    return (
      <>
        <p className="daily__prompt">Tap the tile with the subtle shade shift</p>
        <div className="daily__tray">
          <div className="daily__odd-grid" ref={cssVars({ '--cols': size })}>
            {Array.from({ length: size * size }, (_, i) => (
              <button
                key={i}
                className={`daily__odd-tile ${optionClass(i)}`.trim()}
                ref={cssVars({ '--tile': i === oddIndex ? oddColor : baseColor })}
                onClick={() => onPick(i)}
                disabled={revealing}
                aria-label={`Tile ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </>
    );
  }

  if (round.kind === 'pattern') {
    const { sequence, options } = round.challenge;
    return (
      <>
        <p className="daily__prompt">Which ceramic tile continues the sequence?</p>
        <div className="daily__tray">
          <div className="daily__sequence">
            {sequence.map((cell, i) => (
              <div className="daily__cell" key={i}>
                <PatternCell cell={cell} />
              </div>
            ))}
            <div className="daily__cell daily__cell--q">?</div>
          </div>
        </div>
        <div className="daily__options daily__options--tiles">
          {options.map((cell, i) => (
            <button
              key={i}
              className={`daily__option ${optionClass(i)}`.trim()}
              onClick={() => onPick(i)}
              disabled={revealing}
              aria-label={`Option ${i + 1}`}
            >
              <PatternCell cell={cell} />
            </button>
          ))}
        </div>
      </>
    );
  }

  const prompt =
    round.kind === 'math'
      ? `${round.challenge.left} ${round.challenge.symbol} ${round.challenge.right} = ?`
      : `${round.challenge.sequence.join('  •  ')}  •  ?`;

  return (
    <>
      <p className="daily__prompt">
        {round.kind === 'math' ? 'Solve the equation' : 'Find the next number in the series'}
      </p>
      <div className="daily__equation-card">
        <p className="daily__equation">{prompt}</p>
      </div>
      <div className="daily__options">
        {round.challenge.options.map((value, i) => (
          <button
            key={i}
            className={`daily__option daily__option--num ${optionClass(i)}`.trim()}
            onClick={() => onPick(i)}
            disabled={revealing}
          >
            {value}
          </button>
        ))}
      </div>
    </>
  );
}
