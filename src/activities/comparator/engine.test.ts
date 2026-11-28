// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { correctSign, decimals, isCorrect, makeLines, type ComparatorLevel } from "./engine";

const levels: ComparatorLevel[] = Array.from({ length: 10 }, (_, i) =>
  JSON.parse(readFileSync(`public/gcompris/activities/comparator/levels/${i + 1}.json`, "utf8")).data,
).flat();

describe("comparator", () => {
  it("makes lines within the level range and precision", () => {
    expect(levels.length).toBeGreaterThan(15);
    for (const l of levels)
      for (let k = 0; k < 20; k++) {
        const lines = makeLines(l);
        expect(lines.length).toBe(l.numberOfEquations ?? l.subLevels?.length);
        for (const line of lines)
          for (const v of [line.left, line.right]) {
            expect(v).toBeGreaterThanOrEqual(l.minValue! - 1e-9);
            expect(v).toBeLessThanOrEqual(l.maxValue! + 1e-9);
            expect(Number(v.toFixed(decimals(l)))).toBe(v);
          }
      }
  });

  it("checks the signs", () => {
    expect(correctSign({ left: 1.5, right: 1.25, sign: "" })).toBe(">");
    expect(isCorrect({ left: 2, right: 2, sign: "=" })).toBe(true);
    expect(isCorrect({ left: 2, right: 3, sign: ">" })).toBe(false);
    const fixed = makeLines({ subLevels: [{ leftNumber: "4", rightNumber: "1.1" }] });
    expect(fixed).toEqual([{ left: 4, right: 1.1, sign: "" }]);
  });
});
