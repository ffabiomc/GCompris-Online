// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { makeQuestion, verify, type HatLevel, type HatMode } from "./engine";

describe("magic hat", () => {
  it("makes questions within the limits of every level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
    for (const [id, mode] of [["magic-hat-minus", "minus"], ["magic-hat-plus", "plus"]] as [string, HatMode][]) {
      const files = fs.readdirSync(path.join(dir, id, "levels"));
      expect(files).toHaveLength(9);
      for (const f of files)
        for (const level of JSON.parse(fs.readFileSync(path.join(dir, id, "levels", f), "utf8")).data as HatLevel[])
          for (let k = 0; k < 30; k++) {
            const q = makeQuestion(level, mode);
            expect(q.stars[0]).toBeGreaterThan(0);
            for (let i = 0; i < 3; i++) {
              expect(q.result[i]).toBeGreaterThanOrEqual(0);
              expect(q.result[i]).toBeLessThanOrEqual(10);
              expect(q.stars[i]).toBeLessThanOrEqual(10);
              if (q.stars[i]) expect(q.change[i]).toBeGreaterThan(0);
            }
            if (mode === "minus") expect(q.result[0]).toBeGreaterThan(0);
            // The exact rows are always a right answer, when rows can hold it.
            if (!q.coefficients) expect(verify(q, q.result)).toBe(true);
          }
    }
  });

  it("accepts any combination with the right total when coefficients are used", () => {
    const q = makeQuestion({ useCoefficients: true, multiplier: 1, rowCoefficients: [1, 0, 0] }, "plus", () => 0.5);
    const total = q.result[0];
    // Units only, or 5s and units.
    const fives = Math.floor(total / 5);
    expect(verify(q, [total % 5, fives, 0])).toBe(true);
    expect(verify(q, [total % 5 + 1, fives, 0])).toBe(false);
  });

  it("needs the exact rows with different stars", () => {
    const q = makeQuestion({ useDifferentStars: true, maxResultPerRow: 10, minStars: [2, 1, 0], maxStars: [10, 5, 0] }, "minus");
    expect(verify(q, q.result)).toBe(true);
    expect(verify(q, [q.result[0] + q.result[1], 0, 0])).toBe(q.result[1] === 0);
  });
});
