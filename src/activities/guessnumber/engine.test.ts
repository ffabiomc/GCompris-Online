// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Guess, type GuessLevel } from "./engine";

describe("guessnumber", () => {
  it("answers and finds by bisection", () => {
    for (let k = 0; k < 50; k++) {
      const g = new Guess({ minNumber: 1, maxNumber: 1000 });
      let lo = 1;
      let hi = 1000;
      for (;;) {
        const v = Math.floor((lo + hi) / 2);
        const r = g.answer(v);
        expect(Math.abs(r.diffY)).toBeLessThanOrEqual(1);
        if (r.result === "found") break;
        if (r.result === "high") hi = v - 1;
        else lo = v + 1;
      }
      expect(g.steps.length).toBeLessThanOrEqual(10);
    }
  });

  it("imports the levels", () => {
    const levels: GuessLevel[] = [1, 2, 3, 4, 5].flatMap((n) => JSON.parse(readFileSync(`public/gcompris/activities/guessnumber/levels/${n}.json`, "utf8")).data);
    expect(levels.length).toBeGreaterThan(10);
    expect(levels.at(-1)!.maxNumber).toBe(1000000);
  });
});
