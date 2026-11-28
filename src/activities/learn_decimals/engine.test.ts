// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { bars, QuestionMaker, subLevelOrder, toSquares, typedMatches, valueOf, type DecimalsLevel, type DecimalsMode } from "./engine";

describe("learn_decimals engine", () => {
  it("regroups squares into full bars", () => {
    expect(bars(23)).toEqual([10, 10, 3]);
    expect(bars(10)).toEqual([10]);
    expect(bars(0)).toEqual([]);
  });

  it("converts between values and squares", () => {
    expect(toSquares(1.3, "decimal")).toBe(13);
    expect(valueOf(13, "decimal")).toBe(1.3);
    expect(toSquares(7, "quantity")).toBe(7);
  });

  it("accepts a comma or a point when typing", () => {
    expect(typedMatches("1,3", 1.3)).toBe(true);
    expect(typedMatches("1.3", 1.3)).toBe(true);
    expect(typedMatches("13", 1.3)).toBe(false);
    expect(typedMatches("", 1.3)).toBe(false);
  });

  it("makes valid questions for every imported level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "learn_decimals");
    expect(own).toHaveLength(4);
    for (const a of own) {
      const mode = a.options.mode as DecimalsMode;
      const levels: DecimalsLevel[] = a.levels.flatMap((l: { file: string }) => JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data);
      for (const level of levels) {
        for (let k = 0; k < 30; k++) {
          const maker = new QuestionMaker(mode);
          for (const sub of subLevelOrder(level)) {
            const q = maker.make(sub);
            const label = `${a.id}: ${q.first} ${q.second} → ${q.answer}`;
            // Subtractions can give 0 (e.g. 0.4 − 0.4), like upstream: every square is crossed out.
            if (mode === "subtraction") expect(q.answer, label).toBeGreaterThanOrEqual(0);
            else expect(q.answer, label).toBeGreaterThan(0);
            // Answers can always be shown with whole squares.
            expect(Math.abs(toSquares(q.answer, mode) - (mode === "quantity" ? q.answer : q.answer * 10)), label).toBeLessThan(1e-6);
            if (mode === "subtraction") expect(q.first).toBeGreaterThanOrEqual(q.second);
            if (sub.inputType === "range" && mode !== "subtraction") expect(q.answer, label).toBeLessThanOrEqual(sub.maxValue! + 1e-9);
          }
        }
      }
    }
  });
});
