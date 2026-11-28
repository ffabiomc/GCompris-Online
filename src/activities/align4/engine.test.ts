// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { Align4, tuxMove } from "./engine";

describe("align4", () => {
  it("detects lines in every direction", () => {
    const g = new Align4();
    for (const c of [0, 6, 1, 6, 2, 6]) g.play(c);
    expect(g.winner).toBe(0);
    g.play(3);
    expect(g.winner).toBe(1);
    expect(g.line).toEqual([[5, 0], [5, 1], [5, 2], [5, 3]]);
    expect(g.play(4)).toBe(-1);

    const v = new Align4();
    for (const c of [2, 3, 2, 3, 2, 3]) v.play(c);
    v.play(2);
    expect(v.winner).toBe(1);

    const d = new Align4();
    // 1 builds the diagonal (5,0) (4,1) (3,2) (2,3).
    for (const c of [0, 1, 1, 2, 2, 3, 2, 3, 3, 6]) d.play(c);
    expect(d.winner).toBe(0);
    d.play(3);
    expect(d.winner).toBe(1);
  });

  it("Tux blocks an obvious line and takes a win", () => {
    for (let level = 2; level < 6; level++) {
      const g = new Align4();
      g.play(0);
      g.play(6);
      g.play(1);
      g.play(6);
      g.play(2); // 1 threatens column 3
      expect(tuxMove(g, level, () => 0)).toBe(3);
    }
    const w = new Align4(2);
    for (const c of [4, 0, 4, 0, 4, 1]) w.play(c);
    // 2 has three in column 4 and plays.
    expect(tuxMove(w, 5, () => 0)).toBe(4);
  });

  it("plays whole games without errors", () => {
    for (let level = 0; level < 6; level++) {
      const g = new Align4();
      while (!g.over) g.play(g.toPlay === 2 ? tuxMove(g, level) : [3, 2, 4, 1, 5, 0, 6].find((c) => g.freeRow(c) >= 0)!);
      expect(g.winner !== 0 || g.full).toBe(true);
    }
  });
});
