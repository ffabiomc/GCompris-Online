// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { closestSpot, Placement, splitBoard, tooltipText, type Board } from "./engine";

const board: Board = {
  levels: [
    { pixmapfile: "a.svg", x: 0.2, y: 0.4, type: "SHAPE_BACKGROUND" },
    { pixmapfile: "a.svg", x: 0.2, y: 0.8 },
    { pixmapfile: "b.svg", x: 0.5, y: 0.8 },
    { pixmapfile: "b.svg", x: 0.8, y: 0.8 },
    { text: { en: "lamp" }, x: 0.2, y: 0.4, type: "DisplayText" },
  ],
};

describe("babymatch engine", () => {
  it("splits a board into pieces, backgrounds and texts", () => {
    const s = splitBoard(board);
    expect(s.pieces).toHaveLength(3);
    expect(s.backgrounds).toHaveLength(1);
    expect(s.texts).toHaveLength(1);
  });

  it("finds the closest spot within reach", () => {
    const spots = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(closestSpot({ x: 70, y: 5 }, spots, 50)).toBe(1);
    expect(closestSpot({ x: 50, y: 200 }, spots, 50)).toBe(-1);
  });

  it("swaps pieces out of an occupied spot and checks answers", () => {
    const p = new Placement(splitBoard(board).pieces);
    expect(p.place(0, 1)).toBe(-1);
    expect(p.place(1, 1)).toBe(0); // piece 0 goes back to the list
    expect(p.onSpot).toEqual([null, 1, null]);
    p.place(0, 0);
    p.place(2, 2);
    expect(p.allPlaced).toBe(true);
    expect(p.wrongPieces()).toEqual([]);
    // Identical images are interchangeable.
    p.place(2, 1);
    p.place(1, 2);
    expect(p.wrongPieces()).toEqual([]);
    p.place(0, 1);
    expect(p.wrongPieces().sort()).toEqual([0, 2]);
  });

  it("strips translation disambiguation from tooltips", () => {
    expect(tooltipText("country|Georgia")).toBe("Georgia");
    expect(tooltipText("Europe")).toBe("Europe");
  });

  it("references only existing images in every imported board", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    for (const a of activities.filter((x: { engine: string }) => x.engine === "babymatch")) {
      expect(a.boards.length, a.id).toBeGreaterThan(0);
      for (const level of a.boards) {
        const first: Board = JSON.parse(fs.readFileSync(path.join(dir, level[0]), "utf8"));
        expect(level.length, `${a.id} ${level[0]}`).toBe((first.numberOfSubLevel ?? 0) + 1);
        for (const file of level) {
          const b: Board = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
          const s = splitBoard(b);
          expect(s.pieces.length, file).toBeGreaterThan(0);
          for (const item of b.levels) {
            if (item.pixmapfile) expect(fs.existsSync(path.join(dir, a.options.imagesBase, item.pixmapfile)), `${file}: ${item.pixmapfile}`).toBe(true);
          }
        }
      }
    }
  });
});
