// Zip puzzle generator. A puzzle is a grid with numbered checkpoints; the
// player draws one continuous path that covers every cell exactly once and
// hits the numbers 1, 2, 3 ... in order.
//
// We generate the solution first (a random Hamiltonian path over the whole
// grid) and drop the numbers onto it, so every puzzle is guaranteed solvable.
// Walls are then added across the shortcuts other solutions rely on, until the
// intended path is the only one left.

export interface ZipPuzzle {
  size: number;
  /** Per-cell label, 0 = blank. Cell index = row * size + col. */
  numbers: number[];
  /** Highest number (also the number of checkpoints). */
  count: number;
  /** Blocked edges between neighbouring cells, as [lower, higher] indices. */
  walls: Array<[number, number]>;
  /** The only full solution path (cell indices in order). */
  solution: number[];
}

function neighbors(cell: number, size: number): number[] {
  const r = Math.floor(cell / size);
  const c = cell % size;
  const out: number[] = [];
  if (r > 0) out.push(cell - size);
  if (r < size - 1) out.push(cell + size);
  if (c > 0) out.push(cell - 1);
  if (c < size - 1) out.push(cell + 1);
  return out;
}

type Layout = Omit<ZipPuzzle, 'solution'>;

function hasWall(walls: Layout['walls'], a: number, b: number): boolean {
  const [lo, hi] = a < b ? [a, b] : [b, a];
  return walls.some(([x, y]) => x === lo && y === hi);
}

/** Are the cells neighbours with no wall between them? */
export function canStep(a: number, b: number, puzzle: Layout): boolean {
  return neighbors(a, puzzle.size).includes(b) && !hasWall(puzzle.walls, a, b);
}

// A boustrophedon (snake) path - a simple guaranteed Hamiltonian path.
function snakePath(size: number): number[] {
  const path: number[] = [];
  for (let r = 0; r < size; r++) {
    if (r % 2 === 0) for (let c = 0; c < size; c++) path.push(r * size + c);
    else for (let c = size - 1; c >= 0; c--) path.push(r * size + c);
  }
  return path;
}

// Randomise a Hamiltonian path with the "backbite" shuffle: repeatedly grab a
// neighbour of an endpoint and reverse the tail. Always stays a valid path, so
// it never fails the way naive backtracking can.
function randomHamiltonian(size: number): number[] {
  const total = size * size;
  const path = snakePath(size);
  const pos = new Array<number>(total);
  path.forEach((cell, i) => (pos[cell] = i));

  for (let it = 0; it < total * 20; it++) {
    if (Math.random() < 0.5) {
      path.reverse();
      for (let i = 0; i < total; i++) pos[path[i]] = i;
    }
    const tail = path[total - 1];
    const options = neighbors(tail, size).filter((v) => v !== path[total - 2]);
    if (options.length === 0) continue;
    const pivot = pos[options[Math.floor(Math.random() * options.length)]];

    let lo = pivot + 1;
    let hi = total - 1;
    while (lo < hi) {
      const a = path[lo];
      const b = path[hi];
      path[lo] = b;
      path[hi] = a;
      pos[b] = lo;
      pos[a] = hi;
      lo++;
      hi--;
    }
  }
  return path;
}

// Search budget per solve. Boards that blow through it are discarded.
const MAX_NODES = 20000;

// Collect up to `limit` solutions, or null if the search ran out of budget.
// Branches are cut as soon as a free cell is cut off or becomes a dead end.
function findSolutions(layout: Layout, limit: number): number[][] | null {
  const { size, numbers, count } = layout;
  const total = size * size;
  const links = Array.from({ length: total }, (_, i) =>
    neighbors(i, size).filter((n) => !hasWall(layout.walls, i, n)),
  );
  const end = numbers.indexOf(count);
  const used = new Array<boolean>(total).fill(false);
  const path = [numbers.indexOf(1)];
  used[path[0]] = true;
  const found: number[][] = [];
  let nodes = 0;

  const viable = (head: number): boolean => {
    for (let i = 0; i < total; i++) {
      if (used[i]) continue;
      let exits = 0;
      for (const n of links[i]) if (!used[n] || n === head) exits++;
      if (exits < (i === end ? 1 : 2)) return false;
    }
    const reached = new Set([head]);
    const stack = [head];
    while (stack.length) {
      for (const n of links[stack.pop()!]) {
        if (used[n] || reached.has(n)) continue;
        reached.add(n);
        stack.push(n);
      }
    }
    return reached.size - 1 === total - path.length;
  };

  const walk = (next: number) => {
    if (found.length >= limit || ++nodes > MAX_NODES) return;
    if (path.length === total) {
      found.push(path.slice());
      return;
    }
    const head = path[path.length - 1];
    if (!viable(head)) return;
    for (const cell of links[head]) {
      if (used[cell]) continue;
      const value = numbers[cell];
      if (value !== 0 && value !== next) continue;
      if (cell === end && path.length !== total - 1) continue;
      used[cell] = true;
      path.push(cell);
      walk(value ? next + 1 : next);
      path.pop();
      used[cell] = false;
    }
  };

  walk(2);
  return nodes > MAX_NODES ? null : found;
}

// The step most of the unwanted solutions share, so one wall removes many.
function busiestShortcut(others: number[][], solution: number[], total: number): [number, number] {
  const key = (a: number, b: number) => Math.min(a, b) * total + Math.max(a, b);
  const keep = new Set(solution.slice(1).map((cell, i) => key(solution[i], cell)));
  const tally = new Map<number, number>();
  for (const path of others) {
    for (let i = 1; i < path.length; i++) {
      const k = key(path[i - 1], path[i]);
      if (!keep.has(k)) tally.set(k, (tally.get(k) ?? 0) + 1);
    }
  }
  const [best] = [...tally].reduce((a, b) => (b[1] > a[1] ? b : a));
  return [Math.floor(best / total), best % total];
}

const MAX_WALLS = 8;

export function createZipPuzzle(size = 6): ZipPuzzle {
  const total = size * size;
  const count = size + 2;

  for (;;) {
    const solution = randomHamiltonian(size);
    const numbers = new Array<number>(total).fill(0);
    for (let k = 0; k < count; k++) {
      numbers[solution[Math.round((k * (total - 1)) / (count - 1))]] = k + 1;
    }

    const layout: Layout = { size, numbers, count, walls: [] };
    while (layout.walls.length <= MAX_WALLS) {
      const others = findSolutions(layout, 24)?.filter((p) => p.some((cell, i) => cell !== solution[i]));
      if (!others) break; // too tangled to check quickly - start over
      if (!others.length) return { ...layout, solution };
      layout.walls = [...layout.walls, busiestShortcut(others, solution, total)];
    }
  }
}

// A completed path covers every cell, starts at 1, ends at the highest number,
// stays connected, and meets the numbers in order.
export function isSolved(path: number[], puzzle: ZipPuzzle): boolean {
  const { numbers, count, size } = puzzle;
  if (path.length !== size * size) return false;
  if (new Set(path).size !== path.length) return false;
  if (numbers[path[0]] !== 1) return false;
  if (numbers[path[path.length - 1]] !== count) return false;

  let expected = 1;
  for (let i = 0; i < path.length; i++) {
    if (i > 0 && !canStep(path[i], path[i - 1], puzzle)) return false;
    const value = numbers[path[i]];
    if (value !== 0) {
      if (value !== expected) return false;
      expected++;
    }
  }
  return expected === count + 1;
}

interface ZipHint {
  cell: number;
  /** True when the line must be wound back to `cell`, not extended to it. */
  back: boolean;
  reason: string;
}

// Suggest the next cell to draw, with a reason. If the drawn line has left the
// solution, point back to the last cell that was still right.
export function zipHint(path: number[], puzzle: ZipPuzzle): ZipHint | null {
  const { solution, numbers, size } = puzzle;

  let k = 0;
  while (k < path.length && path[k] === solution[k]) k++;

  if (k < path.length) {
    return { cell: solution[k - 1], back: true, reason: 'From here on the line leaves cells it can never reach - go back to the glowing cell.' };
  }
  if (k >= solution.length) return null;

  const target = solution[k];
  const head = path[path.length - 1];
  const exits = neighbors(head, size).filter((n) => !path.includes(n) && canStep(head, n, puzzle));

  if (exits.length === 1) {
    return { cell: target, back: false, reason: 'Every other way out is blocked, so this is the only move.' };
  }
  if (numbers[target] > 0) {
    return { cell: target, back: false, reason: `Everything before ${numbers[target]} is covered, so step onto it now.` };
  }
  return { cell: target, back: false, reason: 'Go this way - any other turn strands a cell you could not come back for.' };
}
