// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createFrieze, patterns, type FriezeLevel } from "./engine";

const levels: FriezeLevel[] = Array.from({ length: 14 }, (_, i) => JSON.parse(readFileSync(`public/gcompris/activities/frieze/levels/${i + 1}.json`, "utf8")).data).flat();

describe("frieze", () => {
  it("builds patterns as upstream", () => {
    expect(patterns(2, true)).toEqual(["AB"]);
    expect(patterns(3, true)).toEqual(["AAB", "ABA", "ABB", "ABC"]);
    expect(patterns(3, false)).toEqual(["ABC"]);
    expect(patterns(4, false)).toContain("ABAB");
  });

  it("makes friezes from every sub-level", () => {
    expect(levels).toHaveLength(14);
    for (const l of levels)
      for (const s of l.subLevels) {
        const f = createFrieze(l, s);
        expect(f.solution).toHaveLength(s.count);
        expect(f.tokens).toHaveLength(s.tokens.length);
        for (const t of f.solution) expect(f.tokens).toContain(t);
        expect(patterns(s.patLength, Boolean(l.duplicate)).length).toBeGreaterThan(0);
      }
  });
});
