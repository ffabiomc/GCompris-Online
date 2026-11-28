// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GraduatedLine, type LineRules } from "./engine";

describe("graduated line", () => {
  it("builds rulers inside the range for every level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities/graduated_line_read/levels");
    for (const f of fs.readdirSync(dir))
      for (const { rules } of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).data as { rules: LineRules }[]) {
        const g = new GraduatedLine(rules, "tick2number");
        expect(g.exercises.length).toBeGreaterThan(0);
        for (let k = 0; k < 20; k++) {
          const r = g.next();
          expect(r.values[0]).toBeGreaterThanOrEqual(rules.range[0]);
          expect(r.values.at(-1)!).toBeLessThanOrEqual(rules.range[1]);
          expect(r.solution).toBeGreaterThan(0);
          expect(r.solution).toBeLessThan(r.values.length - 1);
          expect(g.check(r, { typed: g.format(r.values[r.solution]) })).toBe(true);
          expect(g.check(r, { typed: g.format(r.values[r.solution] + 1) })).toBe(false);
        }
      }
  });

  it("formats decimals and checks the arrow position", () => {
    const g = new GraduatedLine({ nbOfQuestions: 1, fitLimits: true, range: [0, 40], steps: [1], segments: [], denominator: 10 }, "number2tick");
    expect(g.format(25, ",")).toBe("2,5");
    expect(g.format(30)).toBe("3");
    const r = g.next();
    expect(g.check(r, { tick: r.solution })).toBe(true);
    expect(g.check(r, { tick: r.solution + 1 })).toBe(false);
    expect(g.check(r, { typed: "" })).toBe(false);
  });
});
