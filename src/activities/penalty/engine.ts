// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/penalty/penalty.js: click a side of the
// goal to start its bar, click it again before the bar is full to score.

export type Side = "LEFT" | "RIGHT" | "TOP";
export type BallState = "INITIAL" | Side | "FAIL";

/** Duration (ms) of the bar for each of the 9 levels. */
export const DURATIONS = [1000, 800, 700, 600, 500, 400, 350, 300, 250];

export class Shot {
  /** Side of the first click. */
  side: Side | null = null;
  state: BallState = "INITIAL";
  running = false;

  /** changeBallState: what a click on a side does, given the bar's ratio. */
  click(side: Side, ratio: number): "start" | "score" | "miss" | null {
    if (this.side === null) this.side = side;
    else if (this.state === "FAIL" || this.side !== side || this.state === side) return null;
    if (ratio > 0) {
      this.running = false;
      this.state = ratio < 1 ? side : "FAIL";
      return this.state === "FAIL" ? "miss" : "score";
    }
    this.running = true;
    return "start";
  }

  /** The bar is full (Timer timerFail, 1.5 s later in the view). */
  timeout(): boolean {
    if (this.state !== "INITIAL") return false;
    this.running = false;
    this.state = "FAIL";
    return true;
  }
}
