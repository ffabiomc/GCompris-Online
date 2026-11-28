// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/sudoku/sudoku.js: only legal symbols can
// be entered (they may not repeat in a row, a column or, for square sizes
// like 4 or 9, a region), so a full grid is a solved grid.

export interface SudokuSymbol {
  imgName: string;
  text: string;
}

export interface SudokuDataset {
  symbols: SudokuSymbol[];
  data: string[][][];
}

export class Sudoku {
  readonly size: number;
  /** Region side (2 for 4×4, 3 for 9×9), or 1 when the size is no square. */
  readonly region: number;
  readonly initial: boolean[];
  cells: string[];

  constructor(grid: string[][]) {
    this.size = grid.length;
    const r = Math.floor(Math.sqrt(this.size));
    this.region = r * r === this.size ? r : 1;
    this.cells = grid.flat();
    this.initial = this.cells.map((c) => c !== ".");
  }

  /** Cells (other than i) holding `value` in i's row, column or region. */
  conflicts(i: number, value: string): number[] {
    const n = this.size;
    const x = i % n;
    const y = Math.floor(i / n);
    const out = new Set<number>();
    for (let k = 0; k < n; k++) {
      out.add(y * n + k);
      out.add(k * n + x);
    }
    if (this.region > 1) {
      const rx = Math.floor(x / this.region) * this.region;
      const ry = Math.floor(y / this.region) * this.region;
      for (let a = 0; a < this.region; a++) for (let b = 0; b < this.region; b++) out.add((ry + b) * n + rx + a);
    }
    out.delete(i);
    return [...out].filter((j) => this.cells[j] === value);
  }

  /**
   * Clicking a free cell: fills it with `value` when legal ("placed"), or
   * reports the cells in conflict ("illegal"); a filled one is emptied.
   */
  click(i: number, value: string): { result: "placed" | "illegal" | "cleared" | "fixed"; conflicts: number[] } {
    if (this.initial[i]) return { result: "fixed", conflicts: [] };
    if (this.cells[i] !== ".") {
      this.cells[i] = ".";
      return { result: "cleared", conflicts: [] };
    }
    const conflicts = this.conflicts(i, value);
    if (conflicts.length) return { result: "illegal", conflicts };
    this.cells[i] = value;
    return { result: "placed", conflicts: [] };
  }

  get solved(): boolean {
    return !this.cells.includes(".");
  }

  /** Symbols used by the grid, in the dataset order (as initLevel). */
  static usedSymbols(set: SudokuDataset, grid: string[][]): SudokuSymbol[] {
    const flat = grid.flat();
    return set.symbols.filter((s) => flat.includes(s.text));
  }
}
