// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/reversecount/reversecount.js: Tux walks
// around 16 ice blocks; set the domino to the number of blocks to the fish.

export const RING: [number, number][] = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0],
  [4, 1], [4, 2], [4, 3], [4, 4], [3, 4],
  [2, 4], [1, 4], [0, 4], [0, 3], [0, 2],
  [0, 1],
];

export interface ReverseLevel {
  maxNumber: number;
  values: number[];
  numberOfFish: number;
}

export const LIVES = 4;

export class ReverseCount {
  tux = 0;
  fish = 0;
  lives = LIVES;
  fishLeft: number;
  private previous = 0;

  constructor(readonly level: ReverseLevel, private rnd: () => number = Math.random) {
    this.fishLeft = level.numberOfFish;
    this.placeFish();
  }

  /** calculateNextPlaceFishToReach: a distance from the level values. */
  placeFish(): void {
    const v = this.level.values;
    let d: number;
    do d = v[Math.floor(this.rnd() * v.length)];
    while (v.length > 2 && (d === this.previous || d >= RING.length));
    this.previous = d;
    this.fish = (this.tux + d) % RING.length;
  }

  get distance(): number {
    return (this.fish - this.tux + RING.length) % RING.length;
  }

  /**
   * The domino says `n` blocks: "good" (Tux walks to the fish), "bad" (a
   * petal lost) or "lost" (no petal left); 0 does nothing.
   */
  answer(n: number): "none" | "good" | "bad" | "lost" {
    if (n === 0) return "none";
    if ((this.tux + n) % RING.length === this.fish) return "good";
    this.lives--;
    return this.lives === 0 ? "lost" : "bad";
  }

  /** After Tux walked to the fish: true when it was the last fish. */
  eat(): boolean {
    this.tux = this.fish;
    this.fishLeft--;
    if (this.fishLeft === 0) return true;
    this.placeFish();
    return false;
  }
}

/** Tux's heading on block i (rotation of the top view, as moveTuxToNextIceBlock). */
export function heading(i: number): number {
  if (i >= 1 && i <= 4) return -90;
  if (i >= 5 && i <= 8) return 0;
  if (i >= 9 && i <= 12) return 90;
  if (i >= 13) return 180;
  return -90;
}
