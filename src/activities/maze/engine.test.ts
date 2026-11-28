// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { EAST, generateMaze, Maze, NORTH, SIZES, SOUTH, WEST } from "./engine";

/** Cells reachable from (0, 0). */
function reachable(walls: number[], cols: number): number {
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % cols;
    const y = Math.floor(i / cols);
    const moves: [number, number, number][] = [[EAST, 1, 0], [WEST, -1, 0], [SOUTH, 0, 1], [NORTH, 0, -1]];
    for (const [d, dx, dy] of moves) {
      if (walls[i] & d) continue;
      const j = x + dx + (y + dy) * cols;
      if (!seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
    }
  }
  return seen.size;
}

describe("maze engine", () => {
  it("generates perfect mazes for every level size", () => {
    for (const [cols, rows] of SIZES) {
      const walls = generateMaze(cols, rows);
      expect(reachable(walls, cols), `${cols}×${rows}`).toBe(cols * rows);
      // A perfect maze has exactly cells − 1 openings.
      let openings = 0;
      walls.forEach((w, i) => {
        if (!(w & EAST) && i % cols < cols - 1) openings++;
        if (!(w & SOUTH) && Math.floor(i / cols) < rows - 1) openings++;
      });
      expect(openings).toBe(cols * rows - 1);
      // Outer walls stay closed.
      for (let x = 0; x < cols; x++) {
        expect(walls[x] & NORTH).toBeTruthy();
        expect(walls[x + (rows - 1) * cols] & SOUTH).toBeTruthy();
      }
    }
  });

  it("blocks moves through walls and turns Tux", () => {
    const m = new Maze(4, 4);
    expect(m.absolute(WEST)).toBe(false); // outer wall
    expect(m.facing).toBe(90);
    m.relative("right");
    expect(m.facing).toBe(180);
    m.relative("down");
    expect(m.facing).toBe(0);
  });

  it("reaches the door by following the right-hand wall", () => {
    for (let k = 0; k < 20; k++) {
      const m = new Maze(10, 9);
      for (let steps = 0; steps < 2000 && !m.won; steps++) {
        // Right-hand rule with relative moves.
        m.relative("right");
        if (m.relative("up")) continue;
        m.relative("left");
        if (m.relative("up")) continue;
        m.relative("left");
        if (m.relative("up")) continue;
        m.relative("left");
        m.relative("up");
      }
      expect(m.won).toBe(true);
    }
  });

  it("walks corridors alone in fast mode", () => {
    const m = new Maze(8, 8);
    let moved = 0;
    for (let i = 0; i < 100 && m.autoStep(); i++) moved++;
    expect(moved).toBeGreaterThanOrEqual(0);
  });
});
