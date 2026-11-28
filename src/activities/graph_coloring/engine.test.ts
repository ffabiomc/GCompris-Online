// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { GRAPHS, LEVELS } from "./data";
import { errors, solved } from "./engine";

/** Backtracking colouring with k colours. */
function colourable(g: (typeof GRAPHS)[number], k: number): boolean {
  const n = g.nodePositions.length;
  const c = Array(n).fill(-1);
  const go = (i: number): boolean => {
    if (i === n) return solved(g, c);
    for (let v = 0; v < k; v++) {
      c[i] = v;
      if (errors(g, c).edges.size === 0 && go(i + 1)) return true;
    }
    c[i] = -1;
    return false;
  };
  return go(0);
}

describe("graph coloring", () => {
  it("every graph can be coloured with its minimum colours", () => {
    expect(LEVELS).toHaveLength(14);
    // (Upstream's minColor is not always the chromatic number: a few
    // graphs could do with fewer colours.)
    for (const g of GRAPHS) expect(colourable(g, g.minColor)).toBe(true);
  });
});
