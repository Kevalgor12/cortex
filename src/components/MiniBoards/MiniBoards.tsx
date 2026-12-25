import type { GameId } from '../../types/game';

import { cssVars } from '../../lib/cssVars';
import './MiniBoards.scss';

/**
 * Recessed soft-neumorphic mini board trays showing tactile clay previews
 * of all 9 games inside the Warm Bento Grid.
 */
export function MiniBoard({ gameId }: { gameId: GameId }) {
  return (
    <div className={`mini-tray mini-tray--${gameId}`} aria-hidden="true">
      {renderBoard(gameId)}
    </div>
  );
}

function renderBoard(id: GameId) {
  switch (id) {
    case 'queens':
      return <QueensMini />;
    case 'tango':
      return <TangoMini />;
    case 'zip':
      return <ZipMini />;
    case 'quick-math':
      return <QuickMathMini />;
    case 'visual-memory':
      return <VisualMemoryMini />;
    case 'solo-chess':
      return <SoloChessMini />;
    case 'pattern-recognition':
      return <PatternMini />;
    case 'logic':
      return <LogicMini />;
    case 'odd-one-out':
      return <OddOneOutMini />;
  }
}

// A real mid-game board: the crowns shown never touch or share a row, column
// or region, and the dots are squares they rule out.
const Q_REGIONS = [
  2, 2, 2, 0, 0, 0,
  2, 0, 0, 0, 1, 1,
  2, 2, 2, 3, 3, 1,
  4, 2, 2, 2, 3, 3,
  4, 4, 4, 2, 5, 3,
  4, 4, 5, 5, 5, 3,
];
const Q_PALETTE = ['#E3D6EE', '#C7E2D4', '#F6DFBC', '#CBE0F0', '#F3C7C1', '#ECE6B9'];
const Q_CROWNS = new Set([3, 13, 22, 32]);
const Q_DOTS = new Set([0, 2, 5, 7, 9, 12, 15, 17, 19, 21]);

function QueensMini() {
  return (
    <div className="mb-queens">
      {Q_REGIONS.map((region, i) => (
        <div
          key={i}
          className="mb-queens__cell"
          ref={cssVars({ '--region': Q_PALETTE[region] })}
        >
          {Q_CROWNS.has(i) && (
            <svg viewBox="0 0 24 24" className="mb-queens__crown">
              <path
                d="M3.5 8.5 7.2 12.2 12 5.5l4.8 6.7 3.7-3.7-1.6 10.2H5.1z"
                fill="#FFFFFF"
                stroke="rgba(28,25,23,0.45)"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {Q_DOTS.has(i) && <span className="mb-queens__dot" />}
        </div>
      ))}
    </div>
  );
}

const T_CELLS = [
  1, 0, 2, 0, 1, 0,
  0, 2, 0, 1, 0, 2,
  2, 0, 1, 0, 2, 0,
  0, 1, 2, 0, 0, 1,
  1, 0, 0, 2, 1, 0,
  0, 2, 1, 0, 0, 2,
];

function TangoMini() {
  return (
    <div className="mb-tango">
      {T_CELLS.map((val, i) => (
        <div key={i} className="mb-tango__cell">
          {val === 1 && (
            <svg viewBox="0 0 24 24" className="mb-tango__sun">
              <circle cx="12" cy="12" r="5" fill="#D99B26" />
              <path
                d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5"
                stroke="#B07B16"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )}
          {val === 2 && (
            <svg viewBox="0 0 24 24" className="mb-tango__moon">
              <path
                d="M19.2 13.8A7.6 7.6 0 0 1 10.2 4.8a6.8 6.8 0 1 0 9 9Z"
                fill="#4673A8"
              />
            </svg>
          )}
        </div>
      ))}
      <span className="mb-tango__clue mb-tango__clue--a">=</span>
      <span className="mb-tango__clue mb-tango__clue--b">×</span>
      <span className="mb-tango__clue mb-tango__clue--c">=</span>
    </div>
  );
}

const ZIP_NODES: Record<number, number> = {
  0: 1,
  3: 2,
  10: 3,
  17: 4,
  21: 5,
  26: 6,
  32: 7,
  35: 8,
};
const ZIP_PATH = [0, 1, 2, 3, 9, 10, 11, 17, 16, 15, 21, 20, 26, 25, 31, 32, 33, 34, 35];

function ZipMini() {
  const polyline = ZIP_PATH.map((idx) => `${(idx % 6) + 0.5},${Math.floor(idx / 6) + 0.5}`).join(' ');
  const visited = new Set(ZIP_PATH);
  return (
    <div className="mb-zip">
      <svg className="mb-zip__svg" viewBox="0 0 6 6">
        <polyline
          points={polyline}
          fill="none"
          stroke="#E05A47"
          strokeWidth="0.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.28"
        />
        <polyline
          points={polyline}
          fill="none"
          stroke="#E05A47"
          strokeWidth="0.16"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="0.2 0.22"
        />
      </svg>
      {Array.from({ length: 36 }, (_, i) => {
        const num = ZIP_NODES[i];
        return (
          <div key={i} className={`mb-zip__cell${visited.has(i) ? ' is-on' : ''}`}>
            {num && <span className={`mb-zip__disc${num === 1 ? ' is-start' : ''}`}>{num}</span>}
          </div>
        );
      })}
    </div>
  );
}

function QuickMathMini() {
  return (
    <div className="mb-math">
      <div className="mb-math__eq">
        <span>7</span>
        <span className="mb-math__op">−</span>
        <span>1</span>
        <span className="mb-math__op">=</span>
        <span className="mb-math__q">?</span>
      </div>
      <div className="mb-math__opts">
        <span className="mb-math__btn is-hi">6</span>
        <span className="mb-math__btn">10</span>
        <span className="mb-math__btn">4</span>
        <span className="mb-math__btn">8</span>
      </div>
    </div>
  );
}

const MEM_LIT = new Set([1, 3, 5, 7]);

function VisualMemoryMini() {
  return (
    <div className="mb-memory">
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className={`mb-memory__tile${MEM_LIT.has(i) ? ' is-lit' : ''}`} />
      ))}
    </div>
  );
}

const CHESS_PIECES: Record<number, string> = {
  2: '♝',
  8: '♜',
  12: '♛',
  18: '♞',
  22: '♜',
};

function SoloChessMini() {
  return (
    <div className="mb-chess">
      {Array.from({ length: 25 }, (_, i) => {
        const r = Math.floor(i / 5);
        const c = i % 5;
        const dark = (r + c) % 2 === 1;
        const piece = CHESS_PIECES[i];
        return (
          <div key={i} className={`mb-chess__sq${dark ? ' is-dark' : ''}`}>
            {piece && <span className="mb-chess__piece">{piece}</span>}
          </div>
        );
      })}
    </div>
  );
}

function PatternMini() {
  return (
    <div className="mb-pattern">
      <span className="mb-pattern__tile">
        <svg viewBox="0 0 40 40">
          <path d="M8 15h14v-6l11 11-11 11v-6H8z" fill="#7E5E9B" />
        </svg>
      </span>
      <span className="mb-pattern__tile">
        <svg viewBox="0 0 40 40" className="mb-turn-90">
          <path d="M8 15h14v-6l11 11-11 11v-6H8z" fill="#E05A47" />
        </svg>
      </span>
      <span className="mb-pattern__tile">
        <svg viewBox="0 0 40 40" className="mb-turn-180">
          <path d="M8 15h14v-6l11 11-11 11v-6H8z" fill="#3D8B68" />
        </svg>
      </span>
      <span className="mb-pattern__tile is-q">?</span>
    </div>
  );
}

function LogicMini() {
  return (
    <div className="mb-logic">
      <div className="mb-logic__seq">
        <span className="mb-logic__card">6</span>
        <span className="mb-logic__card">11</span>
        <span className="mb-logic__card">16</span>
        <span className="mb-logic__card">21</span>
        <span className="mb-logic__card is-q">?</span>
      </div>
      <div className="mb-logic__opts">
        <span className="mb-logic__opt">24</span>
        <span className="mb-logic__opt is-hi">26</span>
        <span className="mb-logic__opt">27</span>
        <span className="mb-logic__opt">29</span>
      </div>
    </div>
  );
}

function OddOneOutMini() {
  return (
    <div className="mb-odd">
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className={`mb-odd__tile${i === 5 ? ' is-odd' : ''}`} />
      ))}
    </div>
  );
}
