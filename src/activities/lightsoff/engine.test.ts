// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Lights, type LightsLevel } from "./engine";

const levels: LightsLevel[] = Array.from({ length: 9 }, (_, i) =>
  JSON.parse(readFileSync(`public/gcompris/activities/lightsoff/levels/${i + 1}.json`, "utf8")).data,
).flat();

describe("lightsoff", () => {
  it("following the solution switches every light off", () => {
    expect(levels.length).toBe(99);
    levels.forEach((l, index) => {
      const g = new Lights(l, index);
      expect(g.table.length).toBe(l.size * l.size);
      for (const [i, s] of [...g.solution.entries()]) if (s) g.toggle(i);
      expect(g.lit).toBe(0);
      expect(g.solution.every((s) => s === 0)).toBe(true);
    });
  });
});
