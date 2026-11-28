// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/align4_2players/align4.js (no DOM): connect
// four on a 7 × 6 board, against Tux (6 levels) or between two players.

export const COLUMNS = 7;
export const ROWS = 6;
export type Cell = 0 | 1 | 2;

/** Tux's evaluation weights per level (own line of 3, 2, 1 / the child's). */
const WEIGHT = [
  [100, 50, 20, 100, 50, 20],
  [100, 50, 20, 100, 50, 20],
  [110, 55, 20, 100, 50, 20],
  [100, 50, 20, 110, 55, 20],
  [100, 50, 20, 110, 55, 20],
  [100, 50, 20, 110, 55, 20],
];

export class Align4 {
  /** board[row][col], row 0 at the top. */
  board: Cell[][] = Array.from({ length: ROWS }, () => Array<Cell>(COLUMNS).fill(0));
  winner: Cell = 0;
  /** The four winning cells, as [row, col]. */
  line: [number, number][] = [];

  constructor(public toPlay: 1 | 2 = 1) {}

  freeRow(col: number, board = this.board): number {
    for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === 0) return r;
    return -1;
  }

  get full(): boolean {
    return this.board[0].every((c) => c !== 0);
  }

  get over(): boolean {
    return this.winner !== 0 || this.full;
  }

  /** Drops a piece of the player to play. Returns the row, or -1. */
  play(col: number): number {
    if (this.over) return -1;
    const r = this.freeRow(col);
    if (r < 0) return -1;
    this.board[r][col] = this.toPlay;
    if (this.checkWon(r, col)) this.winner = this.toPlay;
    this.toPlay = this.toPlay === 1 ? 2 : 1;
    return r;
  }

  private checkWon(r: number, c: number): boolean {
    const p = this.board[r][c];
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells: [number, number][] = [[r, c]];
      for (const s of [1, -1]) {
        let rr = r + dr * s;
        let cc = c + dc * s;
        while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLUMNS && this.board[rr][cc] === p) {
          cells.push([rr, cc]);
          rr += dr * s;
          cc += dc * s;
        }
      }
      if (cells.length >= 4) {
        this.line = cells.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 4);
        return true;
      }
    }
    return false;
  }
}

/** Tux (player 2): alpha-beta search as upstream, with its level handicaps. */
export function tuxMove(game: Align4, level: number, rand: () => number = Math.random): number {
  const depthMax = level < 2 ? 2 : 4;
  // Probability to look at a line at all (upstream: 1, 0.5, 1).
  const randomMiss = level < 2 ? 1 : level < 4 ? 0.5 : 1;
  const w = WEIGHT[level] ?? WEIGHT[0];
  const board = game.board.map((r) => [...r]);
  let nextColumn = 3;

  function checkLine(p1: Cell, p2: Cell, cells: Cell[]): number {
    if (rand() > randomMiss) return 0;
    if (!cells.some((c) => c !== 0)) return 0;
    let score = 0;
    for (let i = 0; i + 4 <= cells.length; i++) {
      let c1 = 0;
      let c2 = 0;
      for (let j = 0; j < 4; j++) {
        if (cells[i + j] === p1) c1++;
        else if (cells[i + j] === p2) c2++;
      }
      if (c1 > 0 && c2 === 0) {
        if (c1 === 4) return 10000;
        score += (c1 / 3) * w[0] + (c1 / 2) * w[1] + c1 * w[2];
      } else if (c1 === 0 && c2 > 0) {
        if (c2 === 4) return -10000;
        score -= (c2 / 3) * w[3] + (c2 / 2) * w[4] + c2 * w[5];
      }
    }
    return score;
  }

  function evaluate(p1: Cell, p2: Cell): number {
    let score = 0;
    for (let r = 0; r < ROWS; r++) score += checkLine(p1, p2, board[r]);
    for (let c = 0; c < COLUMNS; c++) score += checkLine(p1, p2, board.map((row) => row[c]));
    // Diagonals of at least 4 cells, both directions.
    for (let start = -(ROWS - 4); start <= COLUMNS - 4; start++) {
      const down: Cell[] = [];
      const up: Cell[] = [];
      for (let r = 0; r < ROWS; r++) {
        const c = start + r;
        if (c >= 0 && c < COLUMNS) {
          down.push(board[r][c]);
          up.push(board[ROWS - 1 - r][c]);
        }
      }
      score += checkLine(p1, p2, down) + checkLine(p1, p2, up);
    }
    return score;
  }

  function freeRow(col: number): number {
    for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === 0) return r;
    return -1;
  }

  function alphabeta(depth: number, alpha: number, beta: number, player: 1 | 2): number {
    const value = evaluate(player, player === 1 ? 2 : 1);
    if (depth === 0 || value === 100000 || value < -100000) return value;
    if (player === 2) {
      const scores: number[] = [];
      for (let c = 0; c < COLUMNS; c++) {
        const r = freeRow(c);
        if (r === -1) continue;
        board[r][c] = 2;
        alpha = Math.max(alpha, alphabeta(depth - 1, alpha, beta, 1));
        board[r][c] = 0;
        scores[c] = alpha;
        if (beta <= alpha) break;
      }
      if (depth === depthMax) {
        let max = -10000;
        scores.forEach((s, i) => {
          if (s > max) {
            max = s;
            nextColumn = i;
          }
        });
      }
      return alpha;
    }
    for (let c = 0; c < COLUMNS; c++) {
      const r = freeRow(c);
      if (r === -1) continue;
      board[r][c] = 1;
      beta = Math.min(beta, alphabeta(depth - 1, alpha, beta, 2));
      board[r][c] = 0;
      if (beta <= alpha) break;
    }
    return beta;
  }

  alphabeta(depthMax, -10000, 10000, 2);
  // Never pick a full column (possible when every score is ≤ -10000).
  if (game.freeRow(nextColumn) < 0) nextColumn = [...Array(COLUMNS).keys()].find((c) => game.freeRow(c) >= 0) ?? 0;
  return nextColumn;
}

export const LEVELS = WEIGHT.length;
