// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { cellOf, Checkers, squareOf } from "./engine";

describe("checkers", () => {
  it("maps squares to board cells", () => {
    for (let s = 1; s <= 50; s++) {
      const [r, c] = cellOf(s);
      expect(squareOf(r, c)).toBe(s);
      expect((r + c) % 2).toBe(1);
    }
    expect(cellOf(1)).toEqual([0, 1]);
    expect(cellOf(6)).toEqual([1, 0]);
  });

  it("plays, undoes and redoes against Tux", () => {
    const g = new Checkers();
    expect(g.pieces().filter((p) => p === "w")).toHaveLength(20);
    expect(g.movesFrom(31).map((m) => m.to).sort()).toEqual([26, 27]);
    expect(g.move(31, 22)).toBeNull();
    expect(g.move(31, 27)).not.toBeNull();
    expect(g.blackToPlay).toBe(true);
    g.computerMove({ difficultyByLevel: true, level: 4 });
    expect(g.blackToPlay).toBe(false);
    g.undo();
    expect(g.pieces()[31]).toBe("w");
    expect(g.blackToPlay).toBe(false);
    g.redo();
    expect(g.pieces()[27]).toBe("w");
  });

  it("finishes whole games", () => {
    const g = new Checkers(true);
    for (let i = 0; i < 400 && !g.over; i++) g.computerMove({ difficultyByLevel: false, level: 0 });
    expect(g.over).toBe(true);
  });
});
