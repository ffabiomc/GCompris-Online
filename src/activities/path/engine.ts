// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/path_encoding/path.js (no DOM).
// Shared by path_encoding, path_encoding_relative, path_decoding and
// path_decoding_relative.

export type Dir = "UP" | "RIGHT" | "DOWN" | "LEFT";
export type Movement = "absolute" | "relative";
/** [x, y] */
export type Pos = [number, number];

/**
 * Map symbols: * path, . empty, S start, E end, I invisible, R rock,
 * T tree, B bush, G grass, W water.
 */
export type PathMap = string[][];

/** Tux's rotation order upstream: DOWN = 0°, LEFT = 90°, UP = 180°, RIGHT = 270°. */
const ROTATION: Dir[] = ["DOWN", "LEFT", "UP", "RIGHT"];
/** Arrow keys in relative mode: forward, turn right, back, turn left. */
const KEYS: Dir[] = ["UP", "RIGHT", "DOWN", "LEFT"];

export function rotationOf(d: Dir): number {
  return ROTATION.indexOf(d) * 90;
}

export function next([x, y]: Pos, d: Dir): Pos {
  switch (d) {
    case "DOWN":
      return [x, y + 1];
    case "UP":
      return [x, y - 1];
    case "RIGHT":
      return [x + 1, y];
    case "LEFT":
      return [x - 1, y];
  }
}

/** findNextDirectionRelative upstream: an arrow relative to where Tux faces. */
export function relativeToAbsolute(key: Dir, facing: Dir): Dir {
  const angle = (rotationOf(facing) + KEYS.indexOf(key) * 90) % 360;
  return ROTATION[angle / 90];
}

/** absoluteDirectionToRelative upstream. */
export function absoluteToRelative(absolute: Dir, facing: Dir): Dir {
  const diff = ROTATION.indexOf(absolute) - ROTATION.indexOf(facing);
  if (diff === -1 || diff === 3) return "LEFT";
  if (diff === 1 || diff === -3) return "RIGHT";
  if (diff === 0) return "UP";
  return "DOWN";
}

export class PathGame {
  pos: Pos;
  prev: Pos = [-1, -1];
  facing: Dir;
  readonly start: Pos;
  /** Decode mode: the moves to follow. */
  readonly moves: Dir[];
  decodeIndex = 0;
  errors = 0;

  constructor(
    readonly map: PathMap,
    readonly movement: Movement,
  ) {
    this.start = this.find("S");
    this.pos = this.start;
    this.facing = this.correctDirection(this.start, [-1, -1]) ?? "DOWN";
    this.moves = this.solution();
  }

  get rows(): number {
    return this.map.length;
  }

  get cols(): number {
    return this.map[0].length;
  }

  cell([x, y]: Pos): string {
    return this.map[y]?.[x]?.toUpperCase() ?? "";
  }

  private find(symbol: string): Pos {
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.cell([x, y]) === symbol) return [x, y];
    return [-1, -1];
  }

  /** isValidPos upstream: on the path and not going back. */
  valid(p: Pos, prev = this.prev): boolean {
    if (p[0] === prev[0] && p[1] === prev[1]) return false;
    if (p[1] < 0 || p[1] >= this.rows || p[0] < 0 || p[0] >= this.cols) return false;
    return ["*", "S", "E"].includes(this.cell(p));
  }

  /** findCorrectDirectionAbsolute upstream. */
  correctDirection(from: Pos, prev: Pos): Dir | null {
    for (const d of ["DOWN", "RIGHT", "LEFT", "UP"] as Dir[]) if (this.valid(next(from, d), prev)) return d;
    return null;
  }

  /** loadMoves upstream: the arrows of the whole path. */
  private solution(): Dir[] {
    const out: Dir[] = [];
    let pos = this.start;
    let prev: Pos = [-1, -1];
    let facing = this.facing;
    for (let guard = 0; this.cell(pos) !== "E" && guard < this.rows * this.cols; guard++) {
      const d = this.correctDirection(pos, prev);
      if (!d) break;
      out.push(this.movement === "absolute" ? d : absoluteToRelative(d, facing));
      prev = pos;
      pos = next(pos, d);
      facing = d;
    }
    return out;
  }

  get done(): boolean {
    return this.cell(this.pos) === "E";
  }

  /** Where an arrow leads from the current position. */
  target(arrow: Dir): { pos: Pos; dir: Dir } {
    const dir = this.movement === "absolute" ? arrow : relativeToAbsolute(arrow, this.facing);
    return { pos: next(this.pos, dir), dir };
  }

  /** moveTowards upstream. Returns false (and counts an error) when blocked. */
  move(arrow: Dir): boolean {
    const t = this.target(arrow);
    if (!this.valid(t.pos)) {
      this.errors++;
      return false;
    }
    this.prev = this.pos;
    this.pos = t.pos;
    this.facing = t.dir;
    return true;
  }

  /** processBlockClick upstream (decode): the clicked cell must be the next step. */
  clickCell(p: Pos): boolean {
    if (this.decodeIndex >= this.moves.length) return false;
    const t = this.target(this.moves[this.decodeIndex]);
    if (t.pos[0] !== p[0] || t.pos[1] !== p[1]) {
      this.errors++;
      return false;
    }
    this.move(this.moves[this.decodeIndex]);
    this.decodeIndex++;
    return true;
  }
}
