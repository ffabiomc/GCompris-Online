// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { apply, pickSolution, solutionSteps, type Problem } from "./engine";

const problems: Problem[] = JSON.parse(readFileSync("public/gcompris/activities/guess24/resource/guess24.json", "utf8"));

describe("guess24", () => {
  it("refuses negative and fractional results", () => {
    expect(apply(3, "-", 5)).toBeNull();
    expect(apply(3, "÷", 2)).toBeNull();
    expect(apply(8, "÷", 0)).toBeNull();
    expect(apply(6, "×", 4)).toBe(24);
  });

  it("every solution reaches 24 in 3 steps", () => {
    for (const p of problems)
      for (const s of p.solutions) {
        const steps = solutionSteps(s.replace(/\*/g, "×").replace(/\//g, "÷"));
        expect(steps).toHaveLength(3);
        expect(steps[2].endsWith("= 24")).toBe(true);
      }
    expect(solutionSteps("(8÷(3-(8÷3)))")).toHaveLength(3);
  });

  it("picks solutions with the level operators", () => {
    const p = problems.find((x) => x.complexity === 1 && x.solutions.length > 1)!;
    expect(pickSolution(p, [1])).not.toMatch(/[×÷]/);
  });
});
