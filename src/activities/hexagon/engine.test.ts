// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { color, makeGrid } from "./engine";

describe("hexagon", () => {
  it("hides the strawberry on a cell of the grid", () => {
    for (let level = 0; level < 12; level++)
      for (const aspect of [0.5, 0.8, 2]) {
        const g = makeGrid(level, aspect);
        expect(g.nbx).toBe(10 + level);
        expect(g.cells.some((c) => c.ix === g.strawberry.ix && c.iy === g.strawberry.iy)).toBe(true);
      }
  });

  it("goes from red to blue", () => {
    expect(color(0, 10, 10)).toBe("rgb(255, 0, 0)");
    expect(color(5, 10, 10)).toBe("rgb(255, 255, 0)");
    expect(color(10, 10, 10)).toBe("rgb(0, 255, 0)");
    expect(color(15, 10, 10)).toBe("rgb(0, 0, 255)");
  });
});
