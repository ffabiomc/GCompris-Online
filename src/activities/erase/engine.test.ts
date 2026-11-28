// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { BLOCKS, EraseBoard, gridSize, PHOTOS } from "./engine";

describe("erase engine", () => {
  it("alternates 5 × 5 and 8 × 8 grids, smaller on small screens", () => {
    expect(gridSize(0, 1200, 700)).toEqual({ nx: 5, ny: 5 });
    expect(gridSize(1, 1200, 700)).toEqual({ nx: 8, ny: 8 });
    expect(gridSize(1, 200, 700)).toEqual({ nx: 5, ny: 8 });
  });

  it("counts each block once", () => {
    const b = new EraseBoard(2);
    expect(b.erase(0)).toBe(true);
    expect(b.erase(0)).toBe(false);
    expect(b.done).toBe(false);
    b.erase(1);
    expect(b.done).toBe(true);
  });

  it("has every photo and block image", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities/erase/resource");
    for (const [f] of PHOTOS) expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
    for (const f of BLOCKS) expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
  });
});
