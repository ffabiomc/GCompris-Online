// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/checkers/checkers.js (no DOM), on top of
// the same draughts engine (international draughts, 10 × 10).

import { shuffle } from "../../core/core";
import { Draughts, type DraughtsMove } from "./draughts.js";

export const START = "W:W31-50:B1-20";
export const LEVELS = 5;

/** Board cell (row 0 at the top, black's side) of an engine square 1-50. */
export function cellOf(square: number): [number, number] {
  const row = Math.floor((square - 1) / 5);
  const col = 2 * ((square - 1) % 5) + (row % 2 === 0 ? 1 : 0);
  return [row, col];
}

export function squareOf(row: number, col: number): number {
  if ((row + col) % 2 === 0) return 0; // light squares are not used
  return row * 5 + Math.floor(col / 2) + 1;
}

export class Checkers {
  state = new Draughts(START);
  redoStack: { from: number; to: number }[] = [];

  constructor(readonly twoPlayers = false) {}

  get blackToPlay(): boolean {
    return this.state.getTurn() === "b";
  }

  get over(): boolean {
    return this.state.gameOver();
  }

  /** Winner once over: the player who just moved. */
  get whiteWins(): boolean {
    return this.blackToPlay;
  }

  /** Piece letter on each square (index 1-50): b B w W or "". */
  pieces(): string[] {
    return [...this.state.position()].map((c) => (c === "0" || c === "?" ? "" : c));
  }

  /** Legal moves from a square (captures are compulsory, as in the rules). */
  movesFrom(square: number): DraughtsMove[] {
    return this.state.moves().filter((m) => m.from === square);
  }

  move(from: number, to: number): DraughtsMove | null {
    const m = this.state.move({ from, to });
    if (!m) return null;
    this.redoStack = [];
    return m;
  }

  get canUndo(): boolean {
    return this.state.history().length > 0;
  }

  undo(): void {
    const m = this.state.undo();
    if (!m) return;
    this.redoStack.push({ from: m.from, to: m.to });
    if (!this.twoPlayers && this.blackToPlay) {
      const n = this.state.undo();
      if (n) this.redoStack.push({ from: n.from, to: n.to });
    }
  }

  redo(): void {
    const m = this.redoStack.pop();
    if (!m) return;
    this.state.move(m);
    if (!this.twoPlayers && this.blackToPlay) {
      const n = this.redoStack.pop();
      if (n) this.state.move(n);
    }
  }

  /** Pawn 1, king 4: [white, black]. */
  score(board: Draughts = this.state): [number, number] {
    let white = 0;
    let black = 0;
    for (const c of board.position()) {
      if (c === "w") white++;
      else if (c === "W") white += 4;
      else if (c === "b") black++;
      else if (c === "B") black += 4;
    }
    return [white, black];
  }

  private best(board: Draughts, depth: number, sign: number): [number, number] {
    if (depth <= 0) return this.score(board);
    const moves = board.moves();
    if (moves.length === 0) return [100, 0];
    let bestScore = -1000;
    let bestScores: [number, number] = [0, 0];
    for (const m of moves) {
      board.move(m);
      const s = this.best(board, depth - 1, -sign);
      board.undo();
      const score = sign * (s[0] - s[1]);
      if (score > bestScore) {
        bestScore = score;
        bestScores = s;
      }
    }
    return bestScores;
  }

  /** Tux (black): random at level 1, better with the level (randomMove upstream). */
  computerMove(opts: { difficultyByLevel: boolean; level: number }, rand: () => number = Math.random): DraughtsMove | null {
    const moves = this.state.moves();
    if (!moves.length) return null;
    let chosen: DraughtsMove;
    const [white, black] = this.score();
    const smart = !opts.difficultyByLevel || white / black < 0.7 || rand() < opts.level / (LEVELS - 1);
    if (smart) {
      // Upstream: depth 2 only at a level 6 that does not exist, so always 1.
      const board = new Draughts(this.state.fen());
      let bestScore = -1000;
      let best: DraughtsMove[] = [];
      for (const m of moves) {
        board.move(m);
        const s = this.best(board, 1, 1);
        board.undo();
        const score = s[1] - s[0];
        if (!best.length || score > bestScore) {
          bestScore = score;
          best = [m];
        } else if (score === bestScore) best.push(m);
      }
      chosen = shuffle(best, rand)[0];
    } else chosen = shuffle(moves, rand)[0];
    const done = this.state.move({ from: chosen.from, to: chosen.to });
    return done || null;
  }
}
