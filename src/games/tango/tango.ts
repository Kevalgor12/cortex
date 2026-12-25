// Tango puzzle generator. Fill a 6×6 grid with two symbols (0 = sun, 1 = moon)
// so that every row and column has three of each, no three of a symbol are
// consecutive, and every =/× edge clue is respected. Puzzles have a unique
// solution.
//
// We generate a full valid solution, start from a random mix of givens and edge
// clues, and trim it while the board can still be finished one deduction at a
// time. That guarantees a single answer that never needs a guess.

interface TangoConstraint {
  a: number;
  b: number;
  /** true = the two cells must match, false = they must differ. */
  eq: boolean;
}

export interface TangoPuzzle {
  size: number;
  /** -1 = blank (player fills), 0/1 = locked given. */
  given: number[];
  constraints: TangoConstraint[];
  solution: number[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Rows then columns, as lists of cell indices.
function linesOf(size: number): number[][] {
  const idx = Array.from({ length: size }, (_, i) => i);
  return [
    ...idx.map((r) => idx.map((c) => r * size + c)),
    ...idx.map((c) => idx.map((r) => r * size + c)),
  ];
}

// Every legal way to fill one line: balanced, and never three in a row.
function linePatterns(size: number): number[][] {
  const out: number[][] = [];
  for (let bits = 0; bits < 1 << size; bits++) {
    const line = Array.from({ length: size }, (_, i) => (bits >> i) & 1);
    const balanced = line.reduce((sum, v) => sum + v, 0) === size / 2;
    const tripled = line.some((v, i) => i >= 2 && v === line[i - 1] && v === line[i - 2]);
    if (balanced && !tripled) out.push(line);
  }
  return out;
}

// Edge clues join neighbours, so each one lies wholly inside a single line.
// That means every rule of the game can be checked line by line.
function fillsFor(line: number[], patterns: number[][], values: number[], constraints: TangoConstraint[]): number[][] {
  const clues = constraints
    .map(({ a, b, eq }) => ({ i: line.indexOf(a), j: line.indexOf(b), eq }))
    .filter(({ i, j }) => i >= 0 && j >= 0);
  return patterns.filter(
    (p) =>
      line.every((cell, k) => values[cell] < 0 || values[cell] === p[k]) &&
      clues.every(({ i, j, eq }) => (p[i] === p[j]) === eq),
  );
}

// The first empty cell that takes the same symbol in every legal fill of a line.
function findForced(size: number, values: number[], constraints: TangoConstraint[]) {
  const patterns = linePatterns(size);
  for (const [n, line] of linesOf(size).entries()) {
    const fills = fillsFor(line, patterns, values, constraints);
    if (!fills.length) continue;
    for (const [k, cell] of line.entries()) {
      if (values[cell] < 0 && fills.every((f) => f[k] === fills[0][k])) {
        return { cell, value: fills[0][k], kind: n < size ? 'row' : 'column' };
      }
    }
  }
  return null;
}

/** Can the board be finished one forced cell at a time? If so it has one answer. */
function solvableByLogic(size: number, given: number[], constraints: TangoConstraint[]): boolean {
  const values = given.slice();
  const patterns = linePatterns(size);
  const lines = linesOf(size);
  for (let changed = true; changed; ) {
    changed = false;
    for (const line of lines) {
      const fills = fillsFor(line, patterns, values, constraints);
      line.forEach((cell, k) => {
        if (values[cell] < 0 && fills.every((f) => f[k] === fills[0][k])) {
          values[cell] = fills[0][k];
          changed = true;
        }
      });
    }
  }
  return values.every((v) => v >= 0);
}

function generateSolution(size: number): number[] {
  const total = size * size;
  const half = size / 2;
  const grid = new Array<number>(total).fill(-1);
  const rowCount = Array.from({ length: size }, () => [0, 0]);
  const colCount = Array.from({ length: size }, () => [0, 0]);

  const rec = (pos: number): boolean => {
    if (pos === total) return true;
    const r = Math.floor(pos / size);
    const c = pos % size;
    for (const v of Math.random() < 0.5 ? [0, 1] : [1, 0]) {
      if (rowCount[r][v] >= half || colCount[c][v] >= half) continue;
      if (c >= 2 && grid[pos - 1] === v && grid[pos - 2] === v) continue;
      if (r >= 2 && grid[pos - size] === v && grid[pos - 2 * size] === v) continue;

      grid[pos] = v;
      rowCount[r][v]++;
      colCount[c][v]++;
      if (rec(pos + 1)) return true;
      grid[pos] = -1;
      rowCount[r][v]--;
      colCount[c][v]--;
    }
    return false;
  };

  rec(0);
  return grid;
}

const START_GIVENS = 10;
const START_CLUES = 14;
const MIN_CLUES = 14;

export function createTangoPuzzle(size = 6): TangoPuzzle {
  const solution = generateSolution(size);

  // Every adjacent pair as a candidate =/× clue.
  const allConstraints: TangoConstraint[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const i = r * size + c;
      if (c < size - 1) allConstraints.push({ a: i, b: i + 1, eq: solution[i] === solution[i + 1] });
      if (r < size - 1) allConstraints.push({ a: i, b: i + size, eq: solution[i] === solution[i + size] });
    }
  }

  // Start from a random mix, topping up with givens until it can be solved.
  const given = new Array<number>(size * size).fill(-1);
  const cells = shuffle(solution.map((_, i) => i));
  let constraints = shuffle(allConstraints).slice(0, START_CLUES);
  let used = START_GIVENS;
  cells.slice(0, used).forEach((i) => (given[i] = solution[i]));
  while (!solvableByLogic(size, given, constraints)) {
    const cell = cells[used++];
    given[cell] = solution[cell];
  }

  // Trim whatever isn't needed, in random order, but stop before the board gets
  // so bare that there is no obvious place to start.
  let total = constraints.length + used;
  const trims = shuffle<number | TangoConstraint>([...cells.slice(0, used), ...constraints]);
  for (const item of trims) {
    if (total <= MIN_CLUES) break;
    if (typeof item === 'number') {
      given[item] = -1;
      if (solvableByLogic(size, given, constraints)) total--;
      else given[item] = solution[item];
    } else {
      const fewer = constraints.filter((x) => x !== item);
      if (!solvableByLogic(size, given, fewer)) continue;
      constraints = fewer;
      total--;
    }
  }

  return { size, given, constraints, solution };
}

interface TangoEval {
  solved: boolean;
  violations: Set<number>;
}

// Flag every cell in a broken rule; solved when full with no violations.
export function evaluateTango(values: number[], puzzle: TangoPuzzle): TangoEval {
  const { size, constraints } = puzzle;
  const half = size / 2;
  const violations = new Set<number>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const i = r * size + c;
      const v = values[i];
      if (v < 0) continue;
      if (c <= size - 3 && values[i + 1] === v && values[i + 2] === v) {
        violations.add(i).add(i + 1).add(i + 2);
      }
      if (r <= size - 3 && values[i + size] === v && values[i + 2 * size] === v) {
        violations.add(i).add(i + size).add(i + 2 * size);
      }
    }
  }

  const flagLine = (cells: number[]) => {
    const counts = [0, 0];
    for (const i of cells) if (values[i] >= 0) counts[values[i]]++;
    for (const s of [0, 1] as const) {
      if (counts[s] > half) for (const i of cells) if (values[i] === s) violations.add(i);
    }
  };
  for (let r = 0; r < size; r++) flagLine(Array.from({ length: size }, (_, c) => r * size + c));
  for (let c = 0; c < size; c++) flagLine(Array.from({ length: size }, (_, r) => r * size + c));

  for (const { a, b, eq } of constraints) {
    if (values[a] >= 0 && values[b] >= 0 && eq !== (values[a] === values[b])) {
      violations.add(a).add(b);
    }
  }

  const filled = values.every((v) => v >= 0);
  return { solved: filled && violations.size === 0, violations };
}

interface TangoHint {
  cell: number;
  value: number;
  reason: string;
}

const symbolName = (v: number) => (v === 0 ? 'sun' : 'moon');

// Find an empty cell whose value can be deduced from a visible rule, and
// explain that deduction. Rules are checked strongest-first: no-three-in-a-row,
// then =/× clues, then a full row/column, then every legal fill of a line.
// Mistakes come first, since deductions built on them would be wrong.
export function tangoHint(values: number[], puzzle: TangoPuzzle): TangoHint | null {
  const { size, given, solution, constraints } = puzzle;
  const half = size / 2;

  const wrong = values.findIndex((v, i) => v !== -1 && v !== solution[i]);
  if (wrong >= 0)
    return { cell: wrong, value: solution[wrong], reason: `This ${symbolName(values[wrong])} doesn't fit - with it here the grid can't be finished. It should be a ${symbolName(solution[wrong])}.` };

  for (let i = 0; i < values.length; i++) {
    if (values[i] !== -1 || given[i] >= 0) continue;

    const v = solution[i];
    const r = Math.floor(i / size);
    const c = i % size;
    const sun = (x: number) => `${symbolName(x)}s`;

    // No three in a row (horizontal / vertical, and the "sandwiched" case).
    if (c >= 2 && values[i - 1] !== -1 && values[i - 1] === values[i - 2])
      return { cell: i, value: v, reason: `Two ${sun(values[i - 1])} already sit to the left, so this must be a ${symbolName(v)} - no three in a row.` };
    if (c <= size - 3 && values[i + 1] !== -1 && values[i + 1] === values[i + 2])
      return { cell: i, value: v, reason: `Two ${sun(values[i + 1])} sit to the right, so this must be a ${symbolName(v)}.` };
    if (c >= 1 && c <= size - 2 && values[i - 1] !== -1 && values[i - 1] === values[i + 1])
      return { cell: i, value: v, reason: `It sits between two ${sun(values[i - 1])}, so it must be a ${symbolName(v)}.` };
    if (r >= 2 && values[i - size] !== -1 && values[i - size] === values[i - 2 * size])
      return { cell: i, value: v, reason: `Two ${sun(values[i - size])} sit above, so this must be a ${symbolName(v)}.` };
    if (r <= size - 3 && values[i + size] !== -1 && values[i + size] === values[i + 2 * size])
      return { cell: i, value: v, reason: `Two ${sun(values[i + size])} sit below, so this must be a ${symbolName(v)}.` };
    if (r >= 1 && r <= size - 2 && values[i - size] !== -1 && values[i - size] === values[i + size])
      return { cell: i, value: v, reason: `It sits between two ${sun(values[i - size])}, so it must be a ${symbolName(v)}.` };

    // A =/× clue whose other end is filled.
    for (const { a, b, eq } of constraints) {
      if (a !== i && b !== i) continue;
      const other = a === i ? b : a;
      if (values[other] === -1) continue;
      const forced = eq ? values[other] : 1 - values[other];
      if (forced !== v) continue;
      return {
        cell: i,
        value: v,
        reason: eq
          ? `The = clue makes it match the ${symbolName(values[other])} beside it.`
          : `The × clue makes it the opposite of the ${symbolName(values[other])} beside it - a ${symbolName(v)}.`,
      };
    }

    // A row or column already full of one symbol.
    let rowOther = 0;
    for (let cc = 0; cc < size; cc++) if (values[r * size + cc] === 1 - v) rowOther++;
    if (rowOther === half)
      return { cell: i, value: v, reason: `This row already has its three ${sun(1 - v)}, so this cell is a ${symbolName(v)}.` };
    let colOther = 0;
    for (let rr = 0; rr < size; rr++) if (values[rr * size + c] === 1 - v) colOther++;
    if (colOther === half)
      return { cell: i, value: v, reason: `This column already has its three ${sun(1 - v)}, so this cell is a ${symbolName(v)}.` };
  }

  const forced = findForced(size, values, constraints);
  if (!forced) return null;
  return {
    cell: forced.cell,
    value: forced.value,
    reason: `Try every way to finish this ${forced.kind}: this cell comes out as a ${symbolName(forced.value)} each time.`,
  };
}
