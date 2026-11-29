// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { choices, type PositionsLevel } from "./engine";

const levels: PositionsLevel[] = [1, 2].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/positions/levels/${i}.json`, "utf8")).data);

describe("positions", () => {
  it("has 4 levels of distinct positions", () => {
    expect(levels).toHaveLength(4);
    for (const l of levels) expect(new Set(l.questions.map((q) => q.id)).size).toBe(l.questions.length);
  });

  it("offers the right answer among different ones", () => {
    for (const l of levels)
      for (let i = 0; i < l.questions.length; i++) {
        const c = choices(l.questions, i);
        expect(c).toContain(l.questions[i]);
        expect(c).toHaveLength(Math.ceil(l.questions.length / 2));
        expect(new Set(c).size).toBe(c.length);
      }
  });
});
