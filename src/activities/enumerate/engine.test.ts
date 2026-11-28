// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRound, type EnumerateLevel } from "./engine";

const levels: EnumerateLevel[] = [1, 2, 3, 4].flatMap((n) => JSON.parse(readFileSync(`public/gcompris/activities/enumerate/levels/${n}.json`, "utf8")).data);

describe("enumerate", () => {
  it("makes rounds within the level limits", () => {
    expect(levels).toHaveLength(14);
    for (const l of levels)
      for (let k = 0; k < 30; k++) {
        const r = makeRound(l);
        expect(Object.keys(r.answers)).toHaveLength(l.numberOfItemType);
        for (const [kind, n] of Object.entries(r.answers)) {
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(l.numberOfItemMax);
          expect(r.items.filter((x) => x === kind)).toHaveLength(n);
          expect(readFileSync(`public/gcompris/activities/enumerate/resource/${kind}.svg`).length).toBeGreaterThan(0);
        }
      }
  });
});
