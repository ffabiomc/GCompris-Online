// SPDX-License-Identifier: GPL-3.0-or-later
// Types for the parts of draughts.js used by the checkers activities.

export interface DraughtsMove {
  from: number;
  to: number;
  jumps: number[];
  takes: number[];
  piece?: string;
  flags?: string;
}

export class Draughts {
  constructor(fen?: string);
  moves(): DraughtsMove[];
  move(m: { from: number; to: number }): DraughtsMove | false | null;
  undo(): DraughtsMove | null;
  getTurn(): "w" | "b";
  gameOver(): boolean;
  /** '?' then 50 squares: b B w W 0. */
  position(): string;
  fen(): string;
  history(): unknown[];
}
