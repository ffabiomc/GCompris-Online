// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { LEVELS, Shape } from "./engine";

const shape = (pts: [number, number][]) => {
  const s = new Shape();
  for (const [x, y] of pts) s.add(x, y);
  s.close();
  return s;
};

const byImage = (name: string) => LEVELS.find((l) => l.image === name)!;

describe("polygons", () => {
  it("has the 9 levels of the tutorial", () => expect(LEVELS).toHaveLength(9));

  it("accepts the right shapes", () => {
    const square = shape([[1, 1], [5, 1], [5, 5], [1, 5]]);
    const rect = shape([[1, 1], [7, 1], [7, 4], [1, 4]]);
    const para = shape([[1, 1], [5, 1], [7, 4], [3, 4]]);
    const rhombus = shape([[4, 0], [7, 4], [4, 8], [1, 4]]);
    const right = shape([[1, 1], [1, 6], [5, 6]]);
    const iso = shape([[1, 6], [7, 6], [4, 1]]);
    expect(byImage("square").validate(square)).toBe(true);
    expect(byImage("rectangle").validate(square)).toBe(true);
    expect(byImage("rectangle").validate(rect)).toBe(true);
    expect(byImage("square").validate(rect)).toBe(false);
    expect(byImage("parallelogram").validate(para)).toBe(true);
    expect(byImage("parallelogram").validate(rect)).toBe(false);
    expect(byImage("rhombus").validate(rhombus)).toBe(true);
    expect(byImage("rhombus").validate(square)).toBe(false);
    expect(byImage("triangle-right").validate(right)).toBe(true);
    expect(byImage("triangle-isosceles").validate(iso)).toBe(true);
    expect(byImage("triangle-isosceles").validate(right)).toBe(false);
    expect(byImage("triangle").validate(iso)).toBe(true);
    expect(byImage("quadrilateral").validate(para)).toBe(true);
    expect(byImage("polygon").validate(shape([[1, 1], [3, 1], [5, 1]]))).toBe(false);
  });

  it("removes and moves points like upstream", () => {
    const s = shape([[1, 1], [5, 1], [5, 5], [1, 5]]);
    s.move(0, 2, 2);
    expect(s.points.at(-1)).toEqual({ x: 2, y: 2 });
    s.remove(1);
    expect(s.closed).toBe(false);
    expect(s.points).toEqual([{ x: 5, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 2 }]);
  });
});
