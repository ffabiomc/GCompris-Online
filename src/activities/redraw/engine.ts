// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/redraw/redraw.js (redraw and
// redraw_symmetrical): reproduce a grid drawing with up to 7 colours.

export interface RedrawLevel {
  columns: number;
  image: number[];
}

/** Colour names (resource/<name>.svg) and colours (#AARRGGBB upstream). */
export const COLOR_NAMES = ["white", "red", "orange", "green", "blue", "yellow", "black"];
export const COLORS = ["rgba(255,255,255,0.2)", "#cc0000", "#fcae3d", "#73d216", "#3465a4", "#edd400", "#2e3436"];

export class Redraw {
  readonly columns: number;
  readonly rows: number;
  readonly target: number[];
  readonly colorCount: number;
  user: number[];

  constructor(level: RedrawLevel, first: boolean) {
    this.columns = level.columns;
    this.rows = level.image.length / level.columns;
    this.target = level.image;
    this.colorCount = Math.max(...level.image) + 1;
    this.user = level.image.map(() => 0);
    // At the first level, one cell is given to show how the model is read.
    if (first) this.user[0] = this.target[0];
  }

  paint(i: number, color: number): boolean {
    if (this.user[i] === color) return false;
    this.user[i] = color;
    return true;
  }

  get done(): boolean {
    return this.user.every((c, i) => c === this.target[i]);
  }
}

/** Where target cell i is displayed: mirrored left/right for redraw_symmetrical. */
export function displayIndex(i: number, columns: number, symmetry: boolean): number {
  if (!symmetry) return i;
  const x = i % columns;
  return i - x + (columns - 1 - x);
}
