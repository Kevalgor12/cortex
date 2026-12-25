// Queens puzzle generator. Place N queens on an N×N grid so there's exactly
// one per row, one per column, one per coloured region, and no two queens
// touch (not even diagonally). Puzzles are generated to have a UNIQUE solution.
//
// Strategy: build a valid placement first, grow connected colour regions from
// each queen, repair them until the placement is the only answer, then keep the
// board only if it can be solved by deduction - no guessing required. Hints use
// the same deductions, so every hint comes with a reason.

export interface QueensPuzzle {
  size: number;
  /** Region id (0..size-1) per cell. Cell index = row * size + col. */
  regions: number[];
  /** The unique solution as a column per row. */
  solution: number[];
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function neighbors4(cell: number, size: number): number[] {
  const r = Math.floor(cell / size);
  const c = cell % size;
  const out: number[] = [];
  if (r > 0) out.push(cell - size);
  if (r < size - 1) out.push(cell + size);
  if (c > 0) out.push(cell - 1);
  if (c < size - 1) out.push(cell + 1);
  return out;
}

// A placement: one column per row, all distinct, and consecutive rows at least
// two columns apart (which is exactly the "no touching" rule, since only
// adjacent rows can ever touch).
function randomPlacement(size: number): number[] | null {
  const cols = new Array<number>(size);
  const usedCol = new Array<boolean>(size).fill(false);

  const place = (row: number): boolean => {
    if (row === size) return true;
    for (const c of shuffle(range(size))) {
      if (usedCol[c]) continue;
      if (row > 0 && Math.abs(c - cols[row - 1]) < 2) continue;
      usedCol[c] = true;
      cols[row] = c;
      if (place(row + 1)) return true;
      usedCol[c] = false;
    }
    return false;
  };

  return place(0) ? cols.slice() : null;
}

// Flood connected regions outward from each queen, so every region is connected
// and holds exactly one queen (its seed). Growth is round-robin - every region
// claims one cell per pass - which keeps regions balanced and compact, and (in
// practice) far more likely to yield a uniquely-solvable puzzle.
function growRegions(size: number, cols: number[]): number[] {
  const total = size * size;
  const region = new Array<number>(total).fill(-1);
  const frontiers: number[][] = cols.map((c, r) => {
    region[r * size + c] = r;
    return [r * size + c];
  });

  let remaining = total - size;
  while (remaining > 0) {
    let progressed = false;
    for (let rg = 0; rg < size && remaining > 0; rg++) {
      const front = frontiers[rg];
      const candidates: number[] = [];
      for (const cell of front) {
        for (const nb of neighbors4(cell, size)) {
          if (region[nb] === -1) candidates.push(nb);
        }
      }
      if (!candidates.length) continue;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      region[pick] = rg;
      front.push(pick);
      remaining--;
      progressed = true;
    }
    if (!progressed) break;
  }
  return region;
}

// Find one solution that differs from `target`, or null if `target` is the
// only solution. Region-only clues rarely give uniqueness on their own, so
// this drives the repair loop below.
function findOtherSolution(size: number, regions: number[], target: number[]): number[] | null {
  const usedCol = new Array<boolean>(size).fill(false);
  const usedRegion = new Array<boolean>(size).fill(false);
  const cur = new Array<number>(size);
  let result: number[] | null = null;

  const rec = (row: number, prevCol: number) => {
    if (result) return;
    if (row === size) {
      for (let r = 0; r < size; r++) {
        if (cur[r] !== target[r]) {
          result = cur.slice();
          return;
        }
      }
      return; // identical to target - ignore
    }
    for (let c = 0; c < size; c++) {
      if (usedCol[c]) continue;
      if (row > 0 && Math.abs(c - prevCol) < 2) continue;
      const reg = regions[row * size + c];
      if (usedRegion[reg]) continue;
      usedCol[c] = true;
      usedRegion[reg] = true;
      cur[row] = c;
      rec(row + 1, c);
      usedCol[c] = false;
      usedRegion[reg] = false;
      if (result) return;
    }
  };

  rec(0, -99);
  return result;
}

// Would region `id` stay connected if cell `exclude` were removed from it?
function connectedWithout(size: number, regions: number[], id: number, exclude: number): boolean {
  const cells: number[] = [];
  for (let i = 0; i < size * size; i++) if (regions[i] === id && i !== exclude) cells.push(i);
  if (cells.length <= 1) return true;

  const set = new Set(cells);
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const c = stack.pop()!;
    for (const n of neighbors4(c, size)) {
      if (set.has(n) && !seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen.size === cells.length;
}

// Reshape regions to invalidate the alternate solution `other` while keeping
// the intended solution `cols` valid: move one of `other`'s queen cells (which
// is never a `cols` queen cell) into an adjacent region, forcing that region to
// hold two of `other`'s queens. Returns false if no safe reshape was found.
function breakSolution(size: number, regions: number[], cols: number[], other: number[]): boolean {
  const rows = shuffle(range(size).filter((r) => cols[r] !== other[r]));
  for (const r of rows) {
    const q = r * size + other[r];
    const region = regions[q];
    const neighbourRegions = neighbors4(q, size)
      .map((n) => regions[n])
      .filter((rg) => rg !== region);
    if (!neighbourRegions.length) continue;
    if (!connectedWithout(size, regions, region, q)) continue;

    regions[q] = neighbourRegions[Math.floor(Math.random() * neighbourRegions.length)];
    return true;
  }
  return false;
}

function touches(a: number, b: number, size: number): boolean {
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return dr <= 1 && dc <= 1;
}

/** Would a crown on `a` rule out a crown on `b`? */
function excludes(a: number, b: number, size: number, regions: number[]): boolean {
  if (a === b) return false;
  return (
    Math.floor(a / size) === Math.floor(b / size) ||
    a % size === b % size ||
    regions[a] === regions[b] ||
    touches(a, b, size)
  );
}

/** Every square ruled out by the crowns already on the board. */
export function eliminatedBy(crowns: number[], puzzle: QueensPuzzle): Set<number> {
  const out = new Set<number>();
  puzzle.regions.forEach((_, i) => {
    if (crowns.some((crown) => excludes(crown, i, puzzle.size, puzzle.regions))) out.add(i);
  });
  return out;
}

type UnitKind = 'region' | 'row' | 'column';

interface Unit {
  kind: UnitKind;
  /** Region id, or the row / column number counting from 0. */
  id: number;
  cells: number[];
}

function unitIdOf(kind: UnitKind, cell: number, size: number, regions: number[]): number {
  if (kind === 'region') return regions[cell];
  return kind === 'row' ? Math.floor(cell / size) : cell % size;
}

// Regions first: they are the easiest to scan by eye, so hints prefer them.
function unitsOf(size: number, regions: number[]): Unit[] {
  const cells = range(size * size);
  return (['region', 'row', 'column'] as const).flatMap((kind) =>
    range(size).map((id) => ({ kind, id, cells: cells.filter((i) => unitIdOf(kind, i, size, regions) === id) })),
  );
}

/** Units that still need a crown; `cells` holds only their open squares. */
function pendingUnits(units: Unit[], open: Set<number>, crowns: Set<number>): Unit[] {
  return units
    .filter((u) => !u.cells.some((i) => crowns.has(i)))
    .map((u) => ({ ...u, cells: u.cells.filter((i) => open.has(i)) }));
}

interface Step {
  type: 'place' | 'cross';
  cell: number;
  reason: string;
}

function placeStep(cell: number, { kind }: Unit): Step {
  const name = kind === 'region' ? 'colour region' : kind;
  return { type: 'place', cell, reason: `This is the only square still open in its ${name}, so the crown goes here.` };
}

function blockStep(cell: number, { kind, id }: Unit): Step {
  const where = kind === 'region' ? 'a neighbouring colour region' : `${kind} ${id + 1}`;
  return { type: 'cross', cell, reason: `A crown here would block every open square in ${where}, so mark this one off.` };
}

function groupStep(cell: number, group: Unit[], lines: number[], into: UnitKind): Step {
  const list = (ids: number[]) =>
    [...ids].sort((a, b) => a - b).map((id) => id + 1).join(', ').replace(/, (\d+)$/, ' and $1');
  const count = group.length === 2 ? 'two' : 'three';
  const reason =
    into === 'region'
      ? `The open squares in ${group[0].kind}s ${list(group.map((u) => u.id))} all sit in the same ${count} colour regions, so those regions get their crowns there. Mark this one off.`
      : `There are ${count} colour regions that only fit in ${into}s ${list(lines)}, so their crowns use up those ${into}s. Mark this one off.`;
  return { type: 'cross', cell, reason };
}

function combinations<T>(items: T[], count: number): T[][] {
  if (count === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), count - 1).map((rest) => [item, ...rest]));
}

const GROUP_DIRECTIONS: [UnitKind, UnitKind][] = [
  ['region', 'row'],
  ['region', 'column'],
  ['row', 'region'],
  ['column', 'region'],
];

// Two regions that only fit in the same two rows fill both of those rows, so no
// other region can use them. The same goes for groups of three, for columns, and
// the other way round.
function findGroupStep(pending: Unit[], open: Set<number>, size: number, regions: number[]): Step | null {
  for (const count of [2, 3]) {
    for (const [from, into] of GROUP_DIRECTIONS) {
      for (const group of combinations(pending.filter((u) => u.kind === from), count)) {
        const own = new Set(group.flatMap((u) => u.cells));
        const lines = new Set([...own].map((i) => unitIdOf(into, i, size, regions)));
        if (lines.size !== count) continue;
        const cell = [...open].find((i) => !own.has(i) && lines.has(unitIdOf(into, i, size, regions)));
        if (cell !== undefined) return groupStep(cell, group, [...lines], into);
      }
    }
  }
  return null;
}

// The next deduction a player could make from the open squares, easiest first.
function nextStep(units: Unit[], open: Set<number>, crowns: Set<number>, size: number, regions: number[]): Step | null {
  const pending = pendingUnits(units, open, crowns);

  const single = pending.find((u) => u.cells.length === 1);
  if (single) return placeStep(single.cells[0], single);

  // Tightest units first - those give the easiest deductions to follow.
  for (const unit of [...pending].sort((a, b) => a.cells.length - b.cells.length)) {
    for (const cell of open) {
      if (!unit.cells.includes(cell) && unit.cells.every((i) => excludes(cell, i, size, regions))) {
        return blockStep(cell, unit);
      }
    }
  }
  return findGroupStep(pending, open, size, regions);
}

/** Can the board be finished by deduction alone? If so its answer is unique. */
function solvableByLogic(size: number, regions: number[]): boolean {
  const units = unitsOf(size, regions);
  const open = new Set(range(size * size));
  const crowns = new Set<number>();
  while (crowns.size < size) {
    const step = nextStep(units, open, crowns, size, regions);
    if (!step) return false;
    open.delete(step.cell);
    if (step.type === 'place') {
      crowns.add(step.cell);
      for (const i of [...open]) if (excludes(step.cell, i, size, regions)) open.delete(i);
    }
  }
  return true;
}

// Grow regions from the placement, then repair until the placement is the only
// solution. Boards that would need a guess are thrown away and tried again.
export function createQueensPuzzle(size = 8): QueensPuzzle {
  for (;;) {
    const cols = randomPlacement(size);
    if (!cols) continue;
    const regions = growRegions(size, cols);

    for (let step = 0; step < 200; step++) {
      const other = findOtherSolution(size, regions, cols);
      if (!other) {
        if (solvableByLogic(size, regions)) return { size, regions, solution: cols };
        break;
      }
      if (!breakSolution(size, regions, cols, other)) break;
    }
  }
}

interface QueensEval {
  solved: boolean;
  conflicts: Set<number>;
}

// Evaluate the player's queens: flag every queen involved in a clash, and
// report solved when all N are placed with no clashes at all.
export function evaluateQueens(queenCells: number[], puzzle: QueensPuzzle): QueensEval {
  const { size, regions } = puzzle;
  const conflicts = new Set<number>();

  for (let a = 0; a < queenCells.length; a++) {
    for (let b = a + 1; b < queenCells.length; b++) {
      const ca = queenCells[a];
      const cb = queenCells[b];
      if (excludes(ca, cb, size, regions)) {
        conflicts.add(ca);
        conflicts.add(cb);
      }
    }
  }

  return { solved: queenCells.length === size && conflicts.size === 0, conflicts };
}

interface QueensHint {
  cell: number;
  /** The mark the cell should end up with: 0 = empty, 1 = X, 2 = crown. */
  mark: number;
  reason: string;
}

// Suggest the next move with a reason. Mistakes come first, because any
// deduction built on a wrong mark would be wrong too.
export function queensHint(marks: number[], puzzle: QueensPuzzle): QueensHint | null {
  const { size, regions, solution } = puzzle;
  const answer = new Set(solution.map((c, r) => r * size + c));

  const wrongCrown = marks.findIndex((m, i) => m === 2 && !answer.has(i));
  if (wrongCrown >= 0)
    return { cell: wrongCrown, mark: 0, reason: "This crown can't stay here - with it in place the rest of the board can't be finished. Tap to remove it." };
  const wrongCross = marks.findIndex((m, i) => m === 1 && answer.has(i));
  if (wrongCross >= 0)
    return { cell: wrongCross, mark: 2, reason: 'This square was ruled out too early - it does hold a crown.' };

  const crowns = new Set<number>();
  marks.forEach((m, i) => m === 2 && crowns.add(i));
  const ruledOut = eliminatedBy([...crowns], puzzle);
  const open = new Set(range(size * size).filter((i) => marks[i] === 0 && !ruledOut.has(i)));

  const step = nextStep(unitsOf(size, regions), open, crowns, size, regions);
  return step && { cell: step.cell, mark: step.type === 'place' ? 2 : 1, reason: step.reason };
}
