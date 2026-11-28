// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { isPair, meIndex, questionIndex, type FamilyTree } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
const trees: FamilyTree[] = fs
  .readdirSync(path.join(dir, "family/levels"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, "family/levels", f), "utf8")).data[0]);

describe("family", () => {
  it("has consistent trees", () => {
    expect(trees).toHaveLength(18);
    for (const t of trees) {
      const n = t.nodePositions.length;
      for (const k of ["nodeValue", "nodeWeights", "currentState"] as const) expect(t[k]).toHaveLength(n);
      expect(t.edgeState).toHaveLength(t.edgeList.length);
      expect(meIndex(t)).toBeGreaterThanOrEqual(0);
      expect(questionIndex(t)).toBeGreaterThanOrEqual(0);
      expect(t.options.map((o) => o.en)).toContain(t.answer[0].en);
      for (const v of t.nodeValue) expect(fs.existsSync(path.join(dir, "family/resource", v)), v).toBe(true);
      for (const [x, y] of t.nodePositions) expect(x >= 1 && x <= 8 && y >= 1 && y <= 5).toBe(true);
      // Exactly one pair to find, in find_relative.
      const a = t.nodeWeights.indexOf(-1);
      const b = t.nodeWeights.indexOf(1);
      expect(isPair(t, a, b)).toBe(true);
      expect(isPair(t, a, a)).toBe(false);
    }
  });
});
