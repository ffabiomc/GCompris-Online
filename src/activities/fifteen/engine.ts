// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/fifteen/fifteen.js (no DOM). fifteen: the
// classic sliding puzzle; sixteen: slide whole rows and columns around.

import { shuffle } from "../../core/core";

export const LEVELS = 14;
export type Side = "L" | "R" | "T" | "B";

export class Puzzle {
  /** cells[x + y * 4]: tile 1-15 (16 in sixteen mode); 0 = the hole. */
  cells: number[];
  /** sixteen: the moves that undo the scramble, last one first. */
  hints: string[] = [];
  readonly initial: number[];
  private readonly initialHints: string[];

  constructor(
    readonly mode: "fifteen" | "sixteen",
    readonly level: number,
    rand: () => number = Math.random,
  ) {
    this.cells = [...Array(15).keys()].map((i) => i + 1);
    if (mode === "fifteen") {
      this.cells.push(0);
      // Random moves of the hole until enough tiles are misplaced.
      let empty: [number, number] = [3, 3];
      do {
        const moves: [number, number][] = [];
        if (empty[0] > 0) moves.push([empty[0] - 1, empty[1]]);
        if (empty[0] < 3) moves.push([empty[0] + 1, empty[1]]);
        if (empty[1] > 0) moves.push([empty[0], empty[1] - 1]);
        if (empty[1] < 3) moves.push([empty[0], empty[1] + 1]);
        const next = shuffle(moves, rand)[0];
        this.swap(empty, next);
        empty = next;
      } while (this.badPlaced() < level + 2);
    } else {
      this.cells.push(16);
      let count = 0;
      do {
        const side = (["L", "R", "T", "B"] as Side[])[Math.floor(rand() * 4)];
        const index = Math.floor(rand() * 4);
        this.slide(side, index);
        // The hint is the opposite move.
        this.hints.push(`${{ L: "R", R: "L", T: "B", B: "T" }[side]}${index}`);
      } while (++count < level + 2 || this.solved);
    }
    this.initial = [...this.cells];
    this.initialHints = [...this.hints];
  }

  reset(): void {
    this.cells = [...this.initial];
    this.hints = [...this.initialHints];
  }

  private swap(a: [number, number], b: [number, number]) {
    const i = a[0] + a[1] * 4;
    const j = b[0] + b[1] * 4;
    [this.cells[i], this.cells[j]] = [this.cells[j], this.cells[i]];
  }

  badPlaced(): number {
    let n = 0;
    for (let i = 0; i < 15; i++) if (this.cells[i] !== i + 1) n++;
    return n;
  }

  get solved(): boolean {
    return this.badPlaced() === 0;
  }

  get hole(): number {
    return this.cells.indexOf(0);
  }

  /** fifteen: a tile next to the hole slides into it. */
  click(index: number): boolean {
    const h = this.hole;
    const near = (Math.abs(h - index) === 1 && Math.floor(h / 4) === Math.floor(index / 4)) || Math.abs(h - index) === 4;
    if (!near) return false;
    [this.cells[h], this.cells[index]] = [this.cells[index], this.cells[h]];
    return true;
  }

  /** fifteen: arrow keys move the tile that is on the other side of the hole. */
  key(dir: "left" | "right" | "up" | "down"): boolean {
    const h = this.hole;
    const x = h % 4;
    const y = Math.floor(h / 4);
    const from = { right: x > 0 ? h - 1 : -1, left: x < 3 ? h + 1 : -1, up: y < 3 ? h + 4 : -1, down: y > 0 ? h - 4 : -1 }[dir];
    return from >= 0 && this.click(from);
  }

  /** sixteen: L/R move row `index`, T/B move column `index`, wrapping around. */
  slide(side: Side, index: number): void {
    const idx = side === "L" || side === "R" ? [0, 1, 2, 3].map((i) => i + index * 4) : [0, 1, 2, 3].map((i) => i * 4 + index);
    const values = idx.map((i) => this.cells[i]);
    const shift = side === "L" || side === "T" ? 1 : 3;
    idx.forEach((cell, i) => (this.cells[cell] = values[(i + shift) % 4]));
  }

  /** sixteen: a move by the child, keeping the hints up to date (updateHints). */
  play(side: Side, index: number): void {
    this.slide(side, index);
    const pressed = `${side}${index}`;
    if (this.hints.at(-1) === pressed) this.hints.pop();
    else this.hints.push(`${{ L: "R", R: "L", T: "B", B: "T" }[side]}${index}`);
  }

  get hint(): string {
    return this.hints.at(-1) ?? "";
  }
}
