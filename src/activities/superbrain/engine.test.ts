// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { LEVELS, Status, evaluate, makeSolution } from "./engine";

describe("superbrain", () => {
  it("generates solutions as the level says", () => {
    for (const l of LEVELS)
      for (let k = 0; k < 50; k++) {
        const s = makeSolution(l);
        expect(s).toHaveLength(l.numberOfPieces);
        expect(s.every((c) => c >= 0 && c < l.numberOfColors)).toBe(true);
        if (l.uniqueColors) expect(new Set(s).size).toBe(s.length);
      }
  });

  it("counts well placed and misplaced pieces once", () => {
    expect(evaluate([0, 1, 2], [0, 1, 2]).correct).toBe(3);
    const r = evaluate([0, 1, 2, 3], [1, 0, 2, 4]);
    expect([r.correct, r.misplaced]).toEqual([1, 2]);
    expect(r.statuses).toEqual([Status.MISPLACED, Status.MISPLACED, Status.CORRECT, Status.UNKNOWN]);
    const d = evaluate([0, 0, 1, 2, 3], [0, 4, 0, 0, 0]);
    expect([d.correct, d.misplaced]).toEqual([1, 1]);
  });
});
