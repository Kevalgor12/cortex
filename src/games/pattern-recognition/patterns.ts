// Pattern Recognition round generator.
//
// Each cell has a shape, a colour and a rotation. A round picks which of those
// change: shapes and colours cycle through two or three values, rotation turns
// by a fixed step. The cycles are shorter than the visible sequence, so the
// answer can always be worked out from what is on screen. Difficulty grows by
// changing more properties at once.

type PatternShape = 'triangle' | 'arrow' | 'chevron' | 'circle' | 'square' | 'plus';

export interface Cell {
  shape: PatternShape;
  colorIndex: number;
  rotation: number;
}

export interface PatternChallenge {
  sequence: Cell[]; // the visible cells
  options: Cell[]; // the answer choices
  answerIndex: number; // index of the correct option
}

export const PATTERN_COLORS = ['#4673A8', '#E05A47', '#3D8B68', '#D99B26', '#7E5E9B'];

// Shapes whose rotation is visible vs. those that look the same when rotated.
const DIRECTIONAL: PatternShape[] = ['triangle', 'arrow', 'chevron'];
const SYMMETRIC: PatternShape[] = ['circle', 'square', 'plus'];

const VISIBLE_CELLS = 4;
const OPTION_COUNT = 4;

function randInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function pick<T>(arr: T[]): T {
  return arr[randInt(arr.length)];
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

const isDirectional = (shape: PatternShape) => DIRECTIONAL.includes(shape);

// Two cells look identical when shape and colour match and - for symmetric
// shapes - rotation is irrelevant. Used to keep options visually distinct.
function visualKey(cell: Cell): string {
  const rot = isDirectional(cell.shape) ? mod(cell.rotation, 360) : 0;
  return `${cell.shape}:${cell.colorIndex}:${rot}`;
}

interface Rule {
  /** Repeating values; a single entry means the property never changes. */
  shapes: PatternShape[];
  colors: number[];
  rotationStep: number;
}

const COLOR_INDEXES = PATTERN_COLORS.map((_, i) => i);

function activeCountFor(level: number): number {
  if (level <= 1) return 1;
  if (level === 2) return pick([1, 2]);
  if (level <= 4) return 2;
  return pick([2, 3]);
}

function pickRule(level: number): Rule {
  const active = new Set(shuffle(['rotation', 'color', 'shape']).slice(0, activeCountFor(level)));
  const rotates = active.has('rotation');
  // When rotation is part of the pattern, restrict to shapes where a turn is
  // actually visible; otherwise any shape is fair game.
  const shapePool = shuffle(rotates ? DIRECTIONAL : [...DIRECTIONAL, ...SYMMETRIC]);
  const cycle = () => pick([2, 3]);

  return {
    shapes: shapePool.slice(0, active.has('shape') ? cycle() : 1),
    colors: shuffle(COLOR_INDEXES).slice(0, active.has('color') ? cycle() : 1),
    rotationStep: rotates ? pick([90, -90, 45, -45]) : 0,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createPatternChallenge(level: number): PatternChallenge {
  const rule = pickRule(level);
  const startRotation = rule.rotationStep ? pick([0, 90, 180, 270]) : 0;

  const cellAt = (i: number): Cell => ({
    shape: rule.shapes[i % rule.shapes.length],
    colorIndex: rule.colors[i % rule.colors.length],
    rotation: mod(startRotation + i * rule.rotationStep, 360),
  });

  const sequence = Array.from({ length: VISIBLE_CELLS }, (_, i) => cellAt(i));
  const answer = cellAt(VISIBLE_CELLS);
  const options = buildOptions(answer, rule);
  return { sequence, options, answerIndex: options.indexOf(answer) };
}

// One correct answer plus three distractors. Near misses get a changing
// property wrong using values the player has already seen, so they can't be
// dismissed at a glance; unseen colours and shapes only fill any gap left.
function buildOptions(answer: Cell, rule: Rule): Cell[] {
  const { rotationStep: step } = rule;
  const turns = step ? [0, step, -step, step * 2].map((d) => mod(answer.rotation + d, 360)) : [answer.rotation];

  const near: Cell[] = [];
  for (const shape of rule.shapes) {
    for (const colorIndex of rule.colors) {
      for (const rotation of turns) near.push({ shape, colorIndex, rotation });
    }
  }

  const sameKind = isDirectional(answer.shape) ? DIRECTIONAL : SYMMETRIC;
  const far: Cell[] = [
    ...COLOR_INDEXES.map((colorIndex) => ({ ...answer, colorIndex })),
    ...sameKind.map((shape) => ({ ...answer, shape })),
  ];

  const options = [answer];
  const seen = new Set([visualKey(answer)]);
  for (const cell of [...shuffle(near), ...shuffle(far)]) {
    if (options.length === OPTION_COUNT) break;
    if (seen.has(visualKey(cell))) continue;
    seen.add(visualKey(cell));
    options.push(cell);
  }

  return shuffle(options);
}
