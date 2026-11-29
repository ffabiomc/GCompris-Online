import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DATA, EXIT_ROW, LEVELS, parsePuzzle, puzzle, SIZE, slideRange, snap, solve, SUBLEVELS } from "./engine";

describe("traffic", () => {
  it("has 13 levels of 5 puzzles, each laid out on the grid without overlaps", () => {
    expect(DATA.length).toBe(LEVELS * SUBLEVELS);
    for (const s of DATA) {
      const cars = parsePuzzle(s);
      const cells = new Set<string>();
      for (const c of cars) {
        expect(existsSync(`public/gcompris/activities/traffic/resource/${c.image}`), c.image).toBe(true);
        expect(c.color, s).toBeTruthy();
        for (let i = 0; i < c.size; i++) {
          const col = c.horizontal ? c.x + i : c.x;
          const row = c.horizontal ? c.y : c.y + i;
          expect(col < SIZE && row < SIZE && col >= 0 && row >= 0, `${s} ${c.id}`).toBe(true);
          expect(cells.has(`${col},${row}`), `${s} ${c.id}`).toBe(false);
          cells.add(`${col},${row}`);
        }
      }
      const red = cars.find((c) => c.goal)!;
      expect(red.horizontal && red.y === EXIT_ROW).toBe(true);
    }
  });

  it("parses horizontal and vertical cars", () => {
    const [x, a, o] = parsePuzzle("XD3,A2E,OA1");
    expect(x).toMatchObject({ x: 3, y: 2, size: 2, horizontal: true, goal: true, image: "car1.svg" });
    expect(a).toMatchObject({ x: 4, y: 1, size: 2, horizontal: false, image: "car2.svg" });
    expect(o).toMatchObject({ x: 0, y: 0, size: 3, image: "truck1.svg" });
  });

  it("slides cars between the others, the red one past the edge", () => {
    const cars = parsePuzzle("XB3,A2D,OD1");
    expect(slideRange(cars, cars[0])).toEqual([0, 1]);
    expect(slideRange(cars, cars[1])).toEqual([1, 4]);
    expect(slideRange(cars, cars[2])).toEqual([0, 3]);
    const free = parsePuzzle("XB3");
    expect(slideRange(free, free[0])).toEqual([0, 5]);
    free[0].x = 2.6;
    snap(free[0]);
    expect(free[0].x).toBe(3);
  });

  it("can solve every puzzle", () => {
    for (let l = 0; l < LEVELS; l++)
      for (let s = 0; s < SUBLEVELS; s++) expect(solve(puzzle(l, s)), DATA[l * SUBLEVELS + s]).toBeGreaterThan(0);
  }, 60000);
});
