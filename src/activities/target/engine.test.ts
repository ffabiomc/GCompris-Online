// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { circleColors, scoreAt, type TargetLevel } from "./engine";

const levels: TargetLevel[] = [1, 2, 3, 4, 5].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/target/levels/${i}.json`, "utf8")).data);

describe("target", () => {
  it("colors every circle", () => {
    for (const l of levels) {
      const c = circleColors(l.circleValues.length);
      expect(c).toHaveLength(l.circleValues.length);
      expect(c.every(Boolean)).toBe(true);
    }
  });

  it("scores the circle hit", () => {
    const v = [5, 4, 3, 2, 1];
    expect(scoreAt(0, v)).toBe(5);
    expect(scoreAt(24, v)).toBe(5);
    expect(scoreAt(26, v)).toBe(4);
    expect(scoreAt(124, v)).toBe(1);
    expect(scoreAt(126, v)).toBe(0);
  });
});
