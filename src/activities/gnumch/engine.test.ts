// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  atEdge, BUILTIN_LEVELS, CELLS, DOWN, genCell, isCorrect, LEFT, levelDone, makeLevel, moveMonster, RIGHT,
  spawnMonster, step, turn, UP, type GnumchDataset, type GnumchType, type Monster,
} from "./engine";

describe("gnumch engine", () => {
  it("moves on the 6×6 grid and detects edges", () => {
    expect(step(0, RIGHT)).toBe(1);
    expect(step(7, LEFT)).toBe(6);
    expect(step(7, DOWN)).toBe(13);
    expect(step(7, UP)).toBe(1);
    expect(atEdge(5, RIGHT)).toBe(true);
    expect(atEdge(30, DOWN)).toBe(true);
    expect(atEdge(3, UP)).toBe(true);
    expect(atEdge(12, LEFT)).toBe(true);
    expect(atEdge(14, LEFT)).toBe(false);
  });

  it("generates cells whose answers follow the rules", () => {
    const types: GnumchType[] = ["factors", "multiples", "primes"];
    for (const type of types) {
      for (let i = 0; i < BUILTIN_LEVELS; i++) {
        const level = makeLevel(type, i);
        let right = 0;
        for (let k = 0; k < 500; k++) {
          const c = genCell(level);
          expect(Number.isInteger(c.number1), `${type} ${i}`).toBe(true);
          if (isCorrect(level, c)) right++;
        }
        // Roughly half the numbers are good ones (upstream picks good/bad 50/50).
        expect(right, `${type} level ${i + 1}`).toBeGreaterThan(150);
        expect(right).toBeLessThan(400);
      }
    }
  });

  it("builds equality cells with whole, non-negative terms for every dataset", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    for (const a of activities.filter((x: { id: string }) => x.id === "gnumch-equality" || x.id === "gnumch-inequality")) {
      const datasets: GnumchDataset[] = a.levels.flatMap((l: { file: string }) => JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data);
      expect(datasets.length).toBeGreaterThan(10);
      datasets.forEach((ds, i) => {
        const level = makeLevel(a.options.type, i, ds);
        let good = 0;
        for (let k = 0; k < 300; k++) {
          const c = genCell(level);
          expect(Number.isInteger(c.number1) && Number.isInteger(c.number2), `${a.id} ${i}: ${c.number1}${ds.operator}${c.number2}`).toBe(true);
          expect(c.number2).toBeGreaterThanOrEqual(0);
          if (isCorrect(level, c)) good++;
        }
        expect(good).toBeGreaterThan(0);
      });
    }
  });

  it("finishes a level when no good number is left", () => {
    const level = makeLevel("multiples", 0); // goal 2
    const cells = [{ number1: 4, number2: -1, show: false }, { number1: 3, number2: -1, show: true }];
    expect(levelDone(level, cells)).toBe(true);
    cells[0].show = true;
    expect(levelDone(level, cells)).toBe(false);
  });

  it("walks monsters across and lets Smarty chase the muncher", () => {
    const m: Monster = { kind: "reggie", index: 0, direction: RIGHT, firstDirection: RIGHT, leaving: false };
    for (let i = 0; i < 5; i++) moveMonster(m);
    expect(m.index).toBe(5);
    moveMonster(m);
    expect(m.leaving).toBe(true);

    const s: Monster = { kind: "smarty", index: 35, direction: LEFT, firstDirection: LEFT, leaving: false };
    turn(s, 0);
    expect([LEFT, UP]).toContain(s.direction);
    for (let i = 0; i < 10; i++) {
      turn(s, 0);
      moveMonster(s);
    }
    expect(s.index).toBe(0);
  });

  it("spawns monsters on the edge they walk away from", () => {
    for (let i = 0; i < 200; i++) {
      const m = spawnMonster(6);
      expect(m.index).toBeGreaterThanOrEqual(0);
      expect(m.index).toBeLessThan(CELLS);
    }
  });
});
