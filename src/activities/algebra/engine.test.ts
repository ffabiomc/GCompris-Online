// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { AlgebraRound, buildQuestions, getAnswer, getOperands, Operator, type AlgebraDataset } from "./engine";
import { getNextLevel, getPreviousLevel } from "../../core/core";

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

describe("algebra engine", () => {
  it("computes answers for each operator", () => {
    expect(getAnswer(Operator.PLUS, 3, 4)).toBe(7);
    expect(getAnswer(Operator.MINUS, 9, 4)).toBe(5);
    expect(getAnswer(Operator.TIMES, 3, 4)).toBe(12);
    expect(getAnswer(Operator.DIVIDE, 12, 4)).toBe(3);
  });

  it("never produces negative subtractions or inexact divisions", () => {
    const rand = seeded(42);
    for (let i = 0; i < 2000; i++) {
      const [a, b] = getOperands(Operator.MINUS, 0, 20, rand);
      expect(a - b).toBeGreaterThanOrEqual(0);
      const [c, d] = getOperands(Operator.DIVIDE, 1, 10, rand);
      expect(Number.isInteger(c / d)).toBe(true);
      const [e, f] = getOperands(Operator.DIVIDE, 0, 10, rand);
      expect(f).toBeGreaterThan(0);
      expect(Number.isInteger(e / f)).toBe(true);
    }
  });

  it("respects the result limit", () => {
    const qs = buildQuestions({ randomOperands: true, min: 0, max: 100, limit: 100 }, Operator.PLUS, seeded(1));
    expect(qs).toHaveLength(10);
    for (const [a, b] of qs) expect(a + b).toBeLessThanOrEqual(100);
  });

  it("keeps fixed operands in order unless shuffle is set", () => {
    const ds: AlgebraDataset = { operands: [1, 2, 3].map((n) => ({ first: 1, second: n })) };
    expect(buildQuestions(ds, Operator.PLUS)).toEqual([[1, 1], [1, 2], [1, 3]]);
    const shuffled = buildQuestions({ ...ds, shuffle: true }, Operator.PLUS, seeded(7));
    expect(shuffled.slice().sort()).toEqual([[1, 1], [1, 2], [1, 3]]);
  });

  it("sends wrong answers to the back of the queue", () => {
    const round = new AlgebraRound(Operator.PLUS, [[1, 1], [2, 2]]);
    expect(round.submit(3)).toBe(false);
    expect(round.current).toEqual([2, 2]);
    expect(round.submit(4)).toBe(true);
    expect(round.current).toEqual([1, 1]);
    expect(round.done).toBe(false);
    expect(round.submit(2)).toBe(true);
    expect(round.done).toBe(true);
  });

  it("wraps levels around like core.js", () => {
    expect(getNextLevel(12, 13)).toBe(0);
    expect(getPreviousLevel(0, 13)).toBe(12);
  });

  it("generates valid questions for every imported level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities.json");
    const activities = JSON.parse(fs.readFileSync(dir, "utf8"));
    for (const a of activities.filter((x: { engine: string }) => x.engine === "algebra")) {
      for (const l of a.levels) {
        const file = JSON.parse(fs.readFileSync(path.resolve(dir, "..", l.file), "utf8"));
        for (const ds of file.data as AlgebraDataset[]) {
          const qs = buildQuestions(ds, a.options.operator);
          expect(qs.length, `${a.id}/${l.id}`).toBeGreaterThan(0);
          for (const [x, y] of qs) {
            const r = getAnswer(a.options.operator, x, y);
            expect(Number.isInteger(r) && r >= 0, `${a.id}/${l.id}: ${x} ${a.options.operator} ${y}`).toBe(true);
          }
        }
      }
    }
  });
});
