// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/peg_solitaire/peg_solitaire.js: jump a peg
// over a neighbour into an empty hole, removing it; leave a single peg.

export interface PegBoard {
  divider: number;
  coords: [number, number][];
  defaultHole: number;
  name: string;
}

const rows = (spec: [number, number, number][]) => spec.flatMap(([y, from, to]) => Array.from({ length: to - from + 1 }, (_, k) => [from + k, y] as [number, number]));

export const BOARDS: PegBoard[] = [
  { name: "psEnglish", divider: 7, defaultHole: 16, coords: rows([[0, 2, 4], [1, 2, 4], [2, 0, 6], [3, 0, 6], [4, 0, 6], [5, 2, 4], [6, 2, 4]]) },
  { name: "psFrench", divider: 7, defaultHole: 11, coords: rows([[0, 2, 4], [1, 1, 5], [2, 0, 6], [3, 0, 6], [4, 0, 6], [5, 1, 5], [6, 2, 4]]) },
  { name: "psDiamond", divider: 8, defaultHole: 12, coords: rows([[0, 3, 3], [1, 2, 4], [2, 1, 5], [3, 0, 6], [4, 0, 6], [5, 1, 5], [6, 2, 4], [7, 3, 3]]) },
  { name: "psAsym", divider: 8, defaultHole: 20, coords: rows([[0, 2, 4], [1, 2, 4], [2, 2, 4], [3, 0, 7], [4, 0, 7], [5, 0, 7], [6, 2, 4], [7, 2, 4]]) },
];

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export interface PegMove {
  from: number;
  over: number;
  to: number;
}

export class Solitaire {
  pegs: boolean[];
  /** The first hole is chosen (or the default one) before playing. */
  started = false;
  undoList: PegMove[] = [];
  redoList: PegMove[] = [];
  private index = new Map<string, number>();

  constructor(readonly board: PegBoard) {
    board.coords.forEach(([x, y], i) => this.index.set(`${x},${y}`, i));
    this.pegs = board.coords.map(() => true);
  }

  at(x: number, y: number): number {
    return this.index.get(`${x},${y}`) ?? -1;
  }

  removeFirst(i: number): void {
    this.pegs[i] = false;
    this.started = true;
  }

  /** Destinations of the peg at i. */
  targets(i: number): PegMove[] {
    if (!this.started || !this.pegs[i]) return [];
    const [x, y] = this.board.coords[i];
    const out: PegMove[] = [];
    for (const [dx, dy] of DIRS) {
      const over = this.at(x + dx, y + dy);
      const to = this.at(x + 2 * dx, y + 2 * dy);
      if (over >= 0 && to >= 0 && this.pegs[over] && !this.pegs[to]) out.push({ from: i, over, to });
    }
    return out;
  }

  canMove(i: number): boolean {
    return this.targets(i).length > 0;
  }

  get movable(): number {
    return this.pegs.filter((_, i) => this.canMove(i)).length;
  }

  get remaining(): number {
    return this.pegs.filter(Boolean).length;
  }

  play(m: PegMove, keepRedo = false): void {
    this.pegs[m.from] = false;
    this.pegs[m.over] = false;
    this.pegs[m.to] = true;
    this.undoList.push(m);
    if (!keepRedo) this.redoList = [];
  }

  undo(): void {
    const m = this.undoList.pop();
    if (!m) return;
    this.pegs[m.from] = true;
    this.pegs[m.over] = true;
    this.pegs[m.to] = false;
    this.redoList.push(m);
  }

  redo(): void {
    const m = this.redoList.pop();
    if (m) this.play(m, true);
  }

  /** "won" (one peg), "lost" (stuck) or "playing". */
  get state(): "won" | "lost" | "playing" {
    if (!this.started || this.movable > 0) return "playing";
    return this.remaining === 1 ? "won" : "lost";
  }
}
