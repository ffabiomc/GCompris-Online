// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/maze/maze.js (no DOM).
// Shared by maze, mazeinvisible and mazerelative.

export const NORTH = 1;
export const WEST = 2;
export const SOUTH = 4;
export const EAST = 8;

/** Maze sizes [columns, rows] of the 25 levels. Upstream does not set the rows of level 18; 17 is used here. */
export const SIZES: [number, number][] = [
  [4, 4], [5, 4], [5, 5], [6, 5], [6, 6], [6, 7], [7, 7], [8, 7], [8, 8], [9, 8], [9, 9], [10, 9], [10, 10],
  [8, 16], [14, 14], [16, 15], [17, 16], [18, 17], [19, 18], [19, 19], [20, 19], [20, 20], [19, 21], [23, 21], [23, 23],
];

/** From level 14 on, Tux walks alone along corridors (fast mode) by default. */
export const FAST_MODE_FROM = 13;

type Rand = () => number;

/** Rotation of Tux like upstream: 0 = south, 90 = west, 180 = north, 270 = east. */
export type Facing = 0 | 90 | 180 | 270;
const STEP: Record<number, { wall: number; dx: number; dy: number; facing: Facing }> = {
  [EAST]: { wall: EAST, dx: 1, dy: 0, facing: 270 },
  [WEST]: { wall: WEST, dx: -1, dy: 0, facing: 90 },
  [SOUTH]: { wall: SOUTH, dx: 0, dy: 1, facing: 0 },
  [NORTH]: { wall: NORTH, dx: 0, dy: -1, facing: 180 },
};
const OPPOSITE: Record<number, number> = { [EAST]: WEST, [WEST]: EAST, [NORTH]: SOUTH, [SOUTH]: NORTH };
const BY_FACING: Record<Facing, number> = { 270: EAST, 90: WEST, 0: SOUTH, 180: NORTH };

/**
 * generateMaze upstream: depth-first carving of a perfect maze. Each cell
 * keeps the walls it still has (bits NORTH, WEST, SOUTH, EAST).
 */
export function generateMaze(cols: number, rows: number, rand: Rand = Math.random): number[] {
  const walls = Array(cols * rows).fill(NORTH | WEST | SOUTH | EAST);
  const seen = new Set<number>();
  const id = (x: number, y: number) => x + y * cols;
  const start: [number, number] = [Math.floor(rand() * cols), Math.floor(rand() * rows)];
  const stack: [number, number][] = [start];
  seen.add(id(...start));
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [EAST, SOUTH, WEST, NORTH].filter((d) => {
      const nx = x + STEP[d].dx;
      const ny = y + STEP[d].dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen.has(id(nx, ny));
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rand() * options.length)];
    const nx = x + STEP[d].dx;
    const ny = y + STEP[d].dy;
    walls[id(x, y)] ^= d;
    walls[id(nx, ny)] ^= OPPOSITE[d];
    seen.add(id(nx, ny));
    stack.push([nx, ny]);
  }
  return walls;
}

export class Maze {
  readonly walls: number[];
  x = 0;
  y: number;
  facing: Facing = 0;
  readonly doorY: number;

  constructor(
    readonly cols: number,
    readonly rows: number,
    rand: Rand = Math.random,
  ) {
    this.walls = generateMaze(cols, rows, rand);
    this.y = Math.floor(rand() * rows);
    this.doorY = Math.floor(rand() * rows);
  }

  wallsAt(x = this.x, y = this.y): number {
    return this.walls[x + y * this.cols];
  }

  get won(): boolean {
    return this.x === this.cols - 1 && this.y === this.doorY;
  }

  /** Moves one cell towards `dir`; false when a wall is in the way (brick sound). */
  go(dir: number): boolean {
    if (this.won) return false;
    if (this.wallsAt() & dir) return false;
    this.x += STEP[dir].dx;
    this.y += STEP[dir].dy;
    return true;
  }

  /** Absolute arrows: Tux turns to the arrow and walks. */
  absolute(dir: number): boolean {
    if (this.won) return false;
    this.facing = STEP[dir].facing;
    return this.go(dir);
  }

  /** Relative arrows: left/right turn Tux, down turns around, up walks forward. */
  relative(key: "left" | "right" | "up" | "down"): boolean {
    if (this.won) return false;
    if (key === "right") this.facing = ((this.facing + 90) % 360) as Facing;
    else if (key === "left") this.facing = ((this.facing + 270) % 360) as Facing;
    else if (key === "down") this.facing = ((this.facing + 180) % 360) as Facing;
    else return this.go(BY_FACING[this.facing]);
    return true;
  }

  /**
   * autoMove upstream (fast mode): when exactly one way is open, not counting
   * the way back, Tux takes it by himself. Returns whether he moved.
   */
  autoStep(): boolean {
    if (this.won) return false;
    const back = OPPOSITE[BY_FACING[this.facing]];
    const open = [EAST, WEST, SOUTH, NORTH].filter((d) => d !== back && !(this.wallsAt() & d));
    if (open.length !== 1) return false;
    this.facing = STEP[open[0]].facing;
    return this.go(open[0]);
  }
}
