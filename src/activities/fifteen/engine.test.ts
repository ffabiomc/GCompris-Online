// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { LEVELS, Puzzle, type Side } from "./engine";

describe("fifteen", () => {
  it("scrambles enough and is solvable by moving back", () => {
    for (let level = 0; level < LEVELS; level++) {
      const p = new Puzzle("fifteen", level);
      expect(p.badPlaced()).toBeGreaterThanOrEqual(level + 2);
      expect(p.cells.slice().sort((a, b) => a - b)).toEqual([...Array(16).keys()]);
    }
  });

  it("slides tiles next to the hole only", () => {
    const p = new Puzzle("fifteen", 0);
    p.cells = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15];
    expect(p.click(0)).toBe(false);
    expect(p.key("left")).toBe(true); // 15 slides left into the hole
    expect(p.solved).toBe(true);
  });

  it("sixteen: following the hints solves the puzzle", () => {
    for (let level = 0; level < LEVELS; level++) {
      const p = new Puzzle("sixteen", level);
      expect(p.solved).toBe(false);
      // A wrong move adds its undo as the next hint.
      const [side, undo]: [Side, string] = p.hint === "L0" ? ["T", "B1"] : ["L", "R0"];
      p.play(side, side === "T" ? 1 : 0);
      expect(p.hint).toBe(undo);
      for (let guard = 0; p.hint && guard < 100; guard++) p.play(p.hint[0] as Side, Number(p.hint[1]));
      expect(p.solved).toBe(true);
      p.reset();
      expect(p.solved).toBe(false);
    }
  });
});
