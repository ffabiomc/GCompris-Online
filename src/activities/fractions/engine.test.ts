// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkAnswer, makeQuestion, type FractionsLevel } from "./engine";

describe("fractions", () => {
  it("checks selected parts and equivalent fractions", () => {
    const q = makeQuestion({ chartType: "pie", numerator: 2, denominator: 4 }, "findFraction", null);
    expect(checkAnswer(q, "findFraction", { numerator: 1, denominator: 2 })).toBe(true);
    expect(checkAnswer(q, "findFraction", { numerator: 2, denominator: 0 })).toBe(false);
    expect(checkAnswer(q, "findFraction", { numerator: 3, denominator: 4 })).toBe(false);
    expect(checkAnswer(q, "selectPie", { selected: 2 })).toBe(true);
    expect(checkAnswer(q, "selectPie", { selected: 1 })).toBe(false);
  });

  it("draws random questions, never twice the same in a row", () => {
    let prev = null;
    for (let i = 0; i < 100; i++) {
      const q = makeQuestion({ chartType: "rectangle", random: true, maxFractions: 2, fixedNumerator: true }, "findFraction", prev);
      expect(q.denominator).toBeGreaterThanOrEqual(2);
      expect(q.denominator).toBeLessThanOrEqual(11);
      expect(q.numerator).toBeGreaterThanOrEqual(1);
      expect(q.numerator).toBeLessThan(2 * q.denominator);
      expect(q.editNumerator).toBe(false);
      expect(q.editDenominator).toBe(true);
      if (prev) expect([q.numerator, q.denominator]).not.toEqual([prev.n, prev.d]);
      prev = { n: q.numerator, d: q.denominator };
    }
  });

  it("has the imported levels, with translated instructions", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
    for (const [id, n] of [["fractions_create", 10], ["fractions_find", 6]] as const) {
      const files = fs.readdirSync(path.join(dir, id, "levels"));
      expect(files).toHaveLength(n);
      for (const f of files) {
        const data: FractionsLevel[] = JSON.parse(fs.readFileSync(path.join(dir, id, "levels", f), "utf8")).data;
        for (const s of data.flatMap((l) => l.subLevels)) {
          if (id === "fractions_create") expect(s.instruction?.pt_BR, `${f}`).toBeTruthy();
          expect(s.random || (s.numerator! > 0 && s.denominator! > 0)).toBe(true);
        }
      }
    }
  });
});
