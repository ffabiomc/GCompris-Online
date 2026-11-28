// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/lightsoff/lightsoff.js: clicking a window
// switches it and its 4 neighbours; switch every light off.

export interface LightsLevel {
  size: number;
  dynamic?: boolean;
  level?: number[];
  solution?: number[];
}

export class Lights {
  readonly size: number;
  table: number[];
  /** Windows to click to solve (kept up to date with the clicks). */
  solution: number[];

  constructor(level: LightsLevel, index: number, rnd: () => number = Math.random) {
    this.size = level.size;
    if (level.dynamic) {
      // As upstream: `index` random clicks from a dark building.
      this.table = Array(this.size * this.size).fill(0);
      this.solution = Array(this.size * this.size).fill(0);
      for (let k = 0; k < index; k++) this.toggle(Math.floor(this.size * this.size * rnd()));
    } else {
      this.table = [...level.level!];
      this.solution = [...level.solution!];
    }
  }

  toggle(i: number): void {
    const n = this.size;
    const flip = (j: number) => (this.table[j] = 1 - this.table[j]);
    flip(i);
    this.solution[i] = 1 - this.solution[i];
    if (i % n !== 0) flip(i - 1);
    if (i % n !== n - 1) flip(i + 1);
    if (i >= n) flip(i - n);
    if (i < n * n - n) flip(i + n);
  }

  get lit(): number {
    return this.table.reduce((a, b) => a + b, 0);
  }
}
