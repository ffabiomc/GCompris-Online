// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/hanoi_real/hanoi_real.js (no DOM). Shared by
// hanoi_real (the real Tower of Hanoi) and hanoi (copy a tower of symbols).

import { shuffle } from "../../core/core";

export type HanoiMode = "real" | "simplified";

export const SYMBOLS = ["!", "/", "<", ">", "&", "~", "#", "{", "%", "|", "?", "}", "=", "+", "*"];
export const COLORS = [
  "#e41c1c", "#79e41c", "#1c8fe4", "#e4bb1c", "#e41c92", "#1dc0e3", "#e3711d", "#a91de3",
  "#e44b1c", "#1ce463", "#1c4ce4", "#e4e01c", "#f20ee5", "#1de3da", "#e4921c",
];

export interface Disc {
  /** Real mode: 0 is the largest disc. */
  id: number;
  text: string;
  color: string;
}

export class Hanoi {
  readonly discs: Disc[] = [];
  /** towers[t] lists disc ids from the bottom up. */
  readonly towers: number[][];
  readonly maxPerTower: number;

  constructor(
    readonly mode: HanoiMode,
    readonly level: number,
    rand: () => number = Math.random,
  ) {
    if (mode === "real") {
      const n = level + 3;
      this.maxPerTower = n;
      for (let i = 0; i < n; i++) this.discs.push({ id: i, text: "", color: COLORS[i] });
      this.towers = [[...Array(n).keys()], [], []];
      return;
    }
    // [towers holding the symbols, discs per tower] for the 6 levels.
    const [nb, max] = ([[3, 5], [4, 5], [5, 6], [6, 7], [6, 8], [5, 9]] as const)[level];
    this.maxPerTower = max;
    const free = nb * (max - 1);
    this.towers = Array.from({ length: nb + 2 }, () => [] as number[]);
    for (let i = 0; i < free; i++) {
      const k = Math.floor(rand() * SYMBOLS.length);
      this.discs.push({ id: i, text: SYMBOLS[k], color: COLORS[k] });
      this.towers[i % nb].push(i);
    }
    // The model tower (on the right) copies `max` different discs.
    const picked = shuffle([...Array(free).keys()], rand).slice(0, max);
    picked.forEach((src, j) => {
      const id = free + j;
      this.discs.push({ id, text: this.discs[src].text, color: this.discs[src].color });
      this.towers[nb + 1].push(id);
    });
  }

  /** The tower the child must fill (green): last one in real mode. */
  get target(): number {
    return this.mode === "real" ? this.towers.length - 1 : this.towers.length - 2;
  }

  /** The red model tower of the simplified mode. */
  get model(): number {
    return this.mode === "real" ? -1 : this.towers.length - 1;
  }

  top(t: number): number | undefined {
    return this.towers[t].at(-1);
  }

  /** Can the top disc of `from` be picked up? */
  movable(from: number): boolean {
    return from !== this.model && this.towers[from].length > 0;
  }

  canMove(from: number, to: number): boolean {
    if (from === to || !this.movable(from) || to === this.model) return false;
    if (this.towers[to].length >= this.maxPerTower) return false;
    if (this.mode === "real") {
      const t = this.top(to);
      return t === undefined || t < this.top(from)!;
    }
    return true;
  }

  move(from: number, to: number): boolean {
    if (!this.canMove(from, to)) return false;
    this.towers[to].push(this.towers[from].pop()!);
    return true;
  }

  get solved(): boolean {
    if (this.mode === "real") return this.towers[this.target].length === this.discs.length;
    const text = (t: number) => this.towers[t].map((d) => this.discs[d].text).join("\u0000");
    return this.towers[this.target].length === this.towers[this.model].length && text(this.target) === text(this.model);
  }
}
