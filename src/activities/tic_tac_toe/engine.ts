// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/tic_tac_toe/tic_tac_toe.js (no DOM).
// Player 1 (cross) is the child; player 2 (circle) is Tux or the friend.

export const LEVELS = 5;
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export class TicTacToe {
  cells: (0 | 1 | 2)[] = Array(9).fill(0);
  winner: 0 | 1 | 2 = 0;
  line: number[] = [];
  /** Moves played, in order (track upstream). */
  track: number[] = [];

  constructor(public toPlay: 1 | 2 = 1) {}

  get full(): boolean {
    return this.cells.every((c) => c !== 0);
  }

  get over(): boolean {
    return this.winner !== 0 || this.full;
  }

  play(i: number): boolean {
    if (this.over || this.cells[i] !== 0) return false;
    this.cells[i] = this.toPlay;
    this.track.push(i);
    for (const l of LINES)
      if (l.every((k) => this.cells[k] === this.toPlay)) {
        this.winner = this.toPlay;
        this.line = l;
      }
    this.toPlay = this.toPlay === 1 ? 2 : 1;
    return true;
  }

  /** evaluateBoard upstream: the cell completing a line of `player`, or -1. */
  completing(player: 1 | 2): number {
    for (const l of LINES) {
      const mine = l.filter((k) => this.cells[k] === player).length;
      const empty = l.filter((k) => this.cells[k] === 0);
      if (mine === 2 && empty.length === 1) return empty[0];
    }
    return -1;
  }
}

/** setMove upstream: from level 2 Tux completes his lines, from level 3 he
 * blocks the child's, at level 5 he also takes the centre or a corner. */
export function tuxMove(g: TicTacToe, level: number, rand: () => number = Math.random): number {
  const tux = g.toPlay;
  const child = tux === 1 ? 2 : 1;
  if (level > 0) {
    const v = g.completing(tux);
    if (v !== -1) return v;
  }
  if (level > 1) {
    const v = g.completing(child);
    if (v !== -1) return v;
  }
  if (level > 3) {
    if (g.cells[4] === 0) return 4;
    // Against a centre opening, corners avoid the classic double trap.
    const corners = [0, 2, 6, 8].filter((k) => g.cells[k] === 0);
    if (g.track[0] === 4 && corners.length) return corners[Math.floor(rand() * corners.length)];
    // Otherwise a free cell next to the last move (giveNearest upstream).
    const last = g.track.at(-1) ?? 4;
    const r = Math.floor(last / 3);
    const c = last % 3;
    const near = [
      [r + 1, c],
      [r - 1, c],
      [r, c + 1],
      [r, c - 1],
    ]
      .filter(([y, x]) => y >= 0 && y < 3 && x >= 0 && x < 3)
      .map(([y, x]) => y * 3 + x)
      .filter((k) => g.cells[k] === 0);
    if (near.length) return near[Math.floor(rand() * near.length)];
  }
  const free = g.cells.flatMap((c, k) => (c === 0 ? [k] : []));
  return free[Math.floor(rand() * free.length)];
}
