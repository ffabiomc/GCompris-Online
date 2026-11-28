// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { absoluteToRelative, next, PathGame, relativeToAbsolute, type PathMap } from "./engine";

const map: PathMap = [
  [".", ".", "S", ".", ".", "."],
  [".", "G", "*", "*", "T", "."],
  ["W", ".", ".", "*", ".", "."],
  ["T", ".", "*", "*", "G", "B"],
  [".", "*", "*", ".", ".", "."],
  [".", "E", ".", ".", "G", "."],
];

describe("path engine", () => {
  it("finds the arrows of the path (absolute)", () => {
    const g = new PathGame(map, "absolute");
    expect(g.start).toEqual([2, 0]);
    expect(g.moves).toEqual(["DOWN", "RIGHT", "DOWN", "DOWN", "LEFT", "DOWN", "LEFT", "DOWN"]);
  });

  it("converts between relative and absolute directions", () => {
    // Facing down, turning to Tux's right goes to the screen's left.
    expect(relativeToAbsolute("RIGHT", "DOWN")).toBe("LEFT");
    expect(relativeToAbsolute("UP", "RIGHT")).toBe("RIGHT");
    for (const facing of ["UP", "RIGHT", "DOWN", "LEFT"] as const) {
      for (const abs of ["UP", "RIGHT", "DOWN", "LEFT"] as const) {
        expect(relativeToAbsolute(absoluteToRelative(abs, facing), facing)).toBe(abs);
      }
    }
  });

  it("walks the path in encode mode and refuses wrong moves", () => {
    const g = new PathGame(map, "absolute");
    expect(g.move("UP")).toBe(false);
    expect(g.errors).toBe(1);
    for (const m of g.moves) expect(g.move(m)).toBe(true);
    expect(g.done).toBe(true);
  });

  it("follows relative arrows from Tux's point of view", () => {
    const g = new PathGame(map, "relative");
    for (const m of g.moves) expect(g.move(m), m).toBe(true);
    expect(g.done).toBe(true);
  });

  it("checks clicked cells in decode mode", () => {
    const g = new PathGame(map, "relative");
    expect(g.clickCell([0, 0])).toBe(false);
    let p = g.start;
    let facing = g.facing;
    for (const m of g.moves) {
      const d = relativeToAbsolute(m, facing);
      p = next(p, d);
      facing = d;
      expect(g.clickCell(p)).toBe(true);
    }
    expect(g.done).toBe(true);
  });

  it("solves every imported level in both movement modes", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "path");
    expect(own).toHaveLength(4);
    for (const a of own) {
      const levels: { path: PathMap }[] = a.levels.flatMap((l: { file: string }) => JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data);
      levels.forEach((lv, i) => {
        const g = new PathGame(lv.path, a.options.movement);
        expect(g.moves.length, `${a.id} ${i}`).toBeGreaterThan(2);
        for (const m of g.moves) g.move(m);
        expect(g.done, `${a.id} level ${i}`).toBe(true);
        expect(g.errors).toBe(0);
      });
    }
  });
});
