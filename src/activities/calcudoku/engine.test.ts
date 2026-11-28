// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIVIDE, MINUS, PLUS, TIMES, computeResult, conflicts, generate, solved, type CalcudokuLevel } from "./engine";

const levels: CalcudokuLevel[] = [1, 2, 3, 4, 5].flatMap((n) => JSON.parse(readFileSync(`public/gcompris/activities/calcudoku/levels/${n}.json`, "utf8")).data);

describe("calcudoku", () => {
  it("computes cage results as upstream", () => {
    expect(computeResult([2, 6], [0, 1], DIVIDE)).toBe(3);
    expect(computeResult([2, 6], [0, 1], MINUS)).toBe(4);
    expect(computeResult([2, 6, 3], [0, 1, 2], TIMES)).toBe(36);
    expect(computeResult([5], [0], "")).toBe(5);
  });

  it("generates solvable grids with the level operators", () => {
    expect(levels).toHaveLength(5);
    for (const l of levels)
      for (let k = 0; k < 30; k++) {
        const { values, cages } = generate(l.size, l.operators);
        expect(new Set(cages.flatMap((c) => c.indexes)).size).toBe(l.size * l.size);
        values.forEach((v, i) => expect(conflicts(values, l.size, i, v)).toEqual([]));
        expect(solved(values, cages)).toBe(true);
        const allowed = l.operators.map((o) => ({ "+": PLUS, "-": MINUS, "*": TIMES, ":": DIVIDE })[o]);
        for (const c of cages) if (c.indexes.length > 1) expect(allowed).toContain(c.operator);
      }
  });
});
