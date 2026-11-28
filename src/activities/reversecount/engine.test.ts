// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ReverseCount, type ReverseLevel } from "./engine";

const levels: ReverseLevel[] = Array.from({ length: 12 }, (_, i) =>
  JSON.parse(readFileSync(`public/gcompris/activities/reversecount/levels/${i + 1}.json`, "utf8")).data[0],
);

describe("reversecount", () => {
  it("every fish can be reached with the domino", () => {
    for (const l of levels) {
      const g = new ReverseCount(l);
      for (let k = 0; k < l.numberOfFish; k++) {
        expect(g.distance).toBeGreaterThan(0);
        expect(g.distance).toBeLessThanOrEqual(2 * l.maxNumber);
        expect(g.answer(g.distance)).toBe("good");
        expect(g.eat()).toBe(k === l.numberOfFish - 1);
      }
    }
  });

  it("loses after 4 wrong answers", () => {
    const g = new ReverseCount(levels[3]);
    const wrong = g.distance === 1 ? 2 : 1;
    expect(g.answer(0)).toBe("none");
    expect([g.answer(wrong), g.answer(wrong), g.answer(wrong), g.answer(wrong)]).toEqual(["bad", "bad", "bad", "lost"]);
  });
});
