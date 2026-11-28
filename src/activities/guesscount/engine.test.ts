// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLevels, calculate, solvable } from "./engine";

const files = [1, 2, 3, 4].flatMap((n) => JSON.parse(readFileSync(`public/gcompris/activities/guesscount/levels/${n}.json`, "utf8")).data);

describe("guesscount", () => {
  it("calculates positive integers only", () => {
    expect(calculate(6, "/", 4)).toEqual({ error: "fraction" });
    expect(calculate(2, "-", 4)).toEqual({ error: "negative" });
    expect(calculate(8, "/", 2)).toEqual({ value: 4 });
  });

  it("builds 17 levels whose questions can mostly be solved", () => {
    const levels = buildLevels(files);
    expect(levels).toHaveLength(17);
    let total = 0;
    let ok = 0;
    for (const l of levels) {
      expect(l.questions.length).toBeGreaterThanOrEqual(l.count);
      for (const q of l.questions) {
        total++;
        if (solvable(q, l.operators, l.operators.length)) ok++;
      }
    }
    // Some upstream questions cannot be solved; they are skipped by the view.
    expect(ok / total).toBeGreaterThan(0.8);
  });
});
