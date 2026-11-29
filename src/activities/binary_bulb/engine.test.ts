// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bulbValues, levelNumbers, total, type BulbLevel } from "./engine";

const levels: BulbLevel[] = Array.from({ length: 8 }, (_, i) => JSON.parse(readFileSync(`public/gcompris/activities/binary_bulb/levels/${i + 1}.json`, "utf8")).data).flat();

describe("binary bulb", () => {
  it("every number fits in the bulbs", () => {
    expect(levels).toHaveLength(8);
    for (const l of levels) for (const n of levelNumbers(l)) expect(n).toBeLessThan(2 ** l.bulbCount);
  });

  it("adds the values of the bulbs that are on", () => {
    expect(bulbValues(4)).toEqual([8, 4, 2, 1]);
    expect(total([false, true, false, true], 4)).toBe(5);
  });
});
