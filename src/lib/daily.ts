import { readValue, writeValue } from './storage';

// Persistent state for the once-a-day challenge and its day streak.
export interface DailyState {
  /** 'YYYY-MM-DD' of the last completed day, or null. */
  lastCompleted: string | null;
  /** Consecutive days completed. Reads as 0 once a day has been missed. */
  streak: number;
  /** Best daily score ever. */
  best: number;
  lastScore: number;
  lastCorrect: number;
  lastTotal: number;
  /** Right/wrong per round of the last completed set, for the share card. */
  lastMarks?: boolean[];
}

const KEY = 'daily';
const PROGRESS_KEY = 'daily:progress';
const POINTS_PER_CORRECT = 100;
const EMPTY: DailyState = {
  lastCompleted: null,
  streak: 0,
  best: 0,
  lastScore: 0,
  lastCorrect: 0,
  lastTotal: 0,
};

export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Shift a 'YYYY-MM-DD' key by whole days using local-date arithmetic.
function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + delta));
}

// Stable seed for a date so everyone gets the same puzzle (FNV-1a).
export function dateSeed(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function readDaily(day = todayKey()): DailyState {
  const state = readValue<DailyState>(KEY, EMPTY);
  // Date keys sort as text. A streak survives only if today or yesterday is done.
  const alive = state.lastCompleted !== null && state.lastCompleted >= shiftDay(day, -1);
  return alive ? state : { ...state, streak: 0 };
}

export function isDoneToday(state: DailyState = readDaily(), key = todayKey()): boolean {
  return state.lastCompleted === key;
}

/** Answers given so far for `day`, so leaving part-way can't earn a second try. */
export function readDailyProgress(day = todayKey()): boolean[] {
  const saved = readValue<{ day: string; marks: boolean[] } | null>(PROGRESS_KEY, null);
  return saved?.day === day ? saved.marks : [];
}

export function saveDailyProgress(day: string, marks: boolean[]): void {
  writeValue(PROGRESS_KEY, { day, marks });
}

/** Record a finished set against the day it was started on. */
export function completeDaily(day: string, marks: boolean[]): DailyState {
  const prev = readDaily(day);
  if (prev.lastCompleted === day) return prev; // already recorded

  const correct = marks.filter(Boolean).length;
  const score = correct * POINTS_PER_CORRECT;
  const next: DailyState = {
    lastCompleted: day,
    streak: prev.streak + 1,
    best: Math.max(prev.best, score),
    lastScore: score,
    lastCorrect: correct,
    lastTotal: marks.length,
    lastMarks: marks,
  };

  writeValue(KEY, next);
  return next;
}

/** Plain-text result card for sharing. Spoiler-free: squares only. */
export function dailyShareText(state: DailyState): string {
  const squares = (state.lastMarks ?? []).map((ok) => (ok ? '🟩' : '🟥')).join('');
  const streak = state.streak > 1 ? ` - ${state.streak}-day streak` : '';
  return `Cortex Daily ${state.lastCompleted ?? ''}\n${squares} ${state.lastCorrect}/${state.lastTotal}${streak}`;
}

/** Time until the next set unlocks at local midnight, e.g. "5h 12m". */
export function untilNextDaily(now = new Date()): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
