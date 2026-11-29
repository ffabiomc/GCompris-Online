// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/ballcatch/ballcatch.js: press both sides
// (keys or hands) within the level's delay so the ball goes straight to Tux.

export const LEVELS = [
  { timerInc: 900, background: 1 },
  { timerInc: 800, background: 1 },
  { timerInc: 700, background: 2 },
  { timerInc: 600, background: 2 },
  { timerInc: 500, background: 3 },
  { timerInc: 400, background: 3 },
  { timerInc: 300, background: 4 },
  { timerInc: 200, background: 4 },
  { timerInc: 100, background: 4 },
];

export class Catch {
  left = false;
  right = false;
  finished = false;
  started = false;

  /** A press on a side; returns true when it starts the delay. */
  press(side: "left" | "right"): boolean {
    if (this.finished || this[side]) return false;
    this[side] = true;
    if (this.started) return false;
    this.started = true;
    return true;
  }

  /** endTimer: the delay is over. */
  end(): boolean {
    this.finished = true;
    return this.left && this.right;
  }
}
