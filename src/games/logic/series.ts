// Logic Challenge round generator. Each round is a number series that follows
// one hidden rule; the player infers the rule and picks the next term. Rule
// families unlock with difficulty, and distractors are deliberately tempting
// (a step too far, the wrong operation, a near miss).

export interface LogicChallenge {
  /** The visible terms of the series. */
  sequence: number[];
  answer: number;
  options: number[];
  answerIndex: number;
}

const VISIBLE = 4;
const TOTAL = VISIBLE + 1;

function rand(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type Series = (level: number) => number[];

// Constant difference: 5, 8, 11, 14, ...
const arithmetic: Series = (level) => {
  const start = rand(1, 9);
  const diff = rand(2, 4 + level);
  return Array.from({ length: TOTAL }, (_, i) => start + i * diff);
};

// Difference grows each step: 1, 2, 4, 7, 11, ...
const growingDiff: Series = (level) => {
  const terms = [rand(1, 6)];
  let diff = rand(1, 3);
  const step = rand(1, 2 + Math.floor(level / 2));
  for (let i = 1; i < TOTAL; i++) {
    terms.push(terms[i - 1] + diff);
    diff += step;
  }
  return terms;
};

// Constant ratio: 3, 9, 27, 81, ...
const geometric: Series = (level) => {
  const start = rand(2, 5);
  const ratio = level >= 5 ? pick([2, 3]) : 2;
  return Array.from({ length: TOTAL }, (_, i) => start * ratio ** i);
};

// Each term is the sum of the previous two: 2, 3, 5, 8, 13, ...
const fibonacci: Series = () => {
  const a = rand(1, 4);
  const terms = [a, rand(a + 1, a + 5)];
  for (let i = 2; i < TOTAL; i++) terms.push(terms[i - 1] + terms[i - 2]);
  return terms;
};

// Difference alternates between two values: +3, +5, +3, +5, ...
const alternatingAdd: Series = () => {
  const terms = [rand(1, 7)];
  const d1 = rand(2, 5);
  let d2 = rand(2, 5);
  if (d2 === d1) d2 = d1 + 1;
  for (let i = 1; i < TOTAL; i++) terms.push(terms[i - 1] + (i % 2 === 1 ? d1 : d2));
  return terms;
};

// Constant difference going down: 30, 26, 22, 18, ...
const countdown: Series = (level) => {
  const diff = rand(2, 4 + level);
  const start = diff * (TOTAL - 1) + rand(1, 12);
  return Array.from({ length: TOTAL }, (_, i) => start - i * diff);
};

// Double, then nudge by a constant: 3, 7, 15, 31, ...
const doublePlus: Series = () => {
  const nudge = pick([-1, 1, 2]);
  const terms = [rand(2, 5)];
  for (let i = 1; i < TOTAL; i++) terms.push(terms[i - 1] * 2 + nudge);
  return terms;
};

// Two operations taking turns: x2, +3, x2, +3, ...
const doubleThenAdd: Series = () => {
  const add = rand(1, 5);
  const terms = [rand(2, 6)];
  for (let i = 1; i < TOTAL; i++) terms.push(i % 2 === 1 ? terms[i - 1] * 2 : terms[i - 1] + add);
  return terms;
};

function seriesForLevel(level: number): Series[] {
  if (level <= 1) return [arithmetic];
  if (level === 2) return [arithmetic, countdown, growingDiff];
  if (level === 3) return [countdown, growingDiff, geometric];
  if (level === 4) return [growingDiff, geometric, fibonacci];
  if (level === 5) return [geometric, fibonacci, alternatingAdd, doublePlus];
  return [fibonacci, alternatingAdd, growingDiff, doublePlus, doubleThenAdd];
}

/**
 * The next term under every rule family that fits the visible terms. Some short
 * series fit two rules (2, 3, 5, 8 could go on to 12 or 13), which would make a
 * well-reasoned answer count as wrong, so those are never served.
 */
function plausibleNext([a, b, c, d]: number[]): Set<number> {
  const [d1, d2, d3] = [b - a, c - b, d - c];
  const next = new Set<number>();
  if (d2 - d1 === d3 - d2) next.add(d + d3 + (d3 - d2)); // steady or growing step
  if (d1 === d3) next.add(d + d2); // alternating steps
  if (c === a + b && d === b + c) next.add(c + d); // sum of the previous two
  if (d1 !== 0 && d2 * d2 === d1 * d3) next.add(d + (d3 * d3) / d2); // multiply, plus a constant
  if (b === a * 2 && d === c * 2) next.add(d + d2); // double, then add
  return next;
}

// Tempting wrong answers: near misses plus common "wrong rule" extrapolations.
function buildOptions(sequence: number[], answer: number): number[] {
  const last = sequence[sequence.length - 1];
  const lastDiff = answer - last;
  const candidates = [
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + 3,
    answer + lastDiff,
    last + lastDiff * 2,
    answer + Math.max(2, Math.round(lastDiff / 2)),
  ];

  const options = [answer];
  const accept = (v: number) =>
    v >= 0 && !options.includes(v) && !sequence.includes(v);

  for (const v of shuffle(candidates)) {
    if (options.length >= 4) break;
    if (accept(v)) options.push(v);
  }

  let extra = 4;
  while (options.length < 4) {
    if (accept(answer + extra)) options.push(answer + extra);
    extra++;
  }

  return shuffle(options);
}

export function createLogicChallenge(level: number): LogicChallenge {
  // Keep numbers tidy and the answer unambiguous. A plain arithmetic series is
  // always both, so it backs up the (vanishingly rare) run of rejects.
  let terms = pick(seriesForLevel(level))(level);
  for (let i = 0; i < 40 && !isFair(terms); i++) terms = pick(seriesForLevel(level))(level);
  if (!isFair(terms)) terms = arithmetic(level);

  const sequence = terms.slice(0, VISIBLE);
  const answer = terms[VISIBLE];
  const options = buildOptions(sequence, answer);

  return { sequence, answer, options, answerIndex: options.indexOf(answer) };
}

function isFair(terms: number[]): boolean {
  return (
    terms.every((n) => Number.isInteger(n) && n >= 0) &&
    new Set(terms).size === terms.length &&
    plausibleNext(terms).size === 1
  );
}
