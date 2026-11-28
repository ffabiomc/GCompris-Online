// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createFish, FISHES, LEVELS, stepFish, type Bounds } from "./engine";

const bounds: Bounds = { width: 1000, minY: 80, bottom: 700 };

describe("clickgame engine", () => {
  it("spawns fishes inside the swimming area", () => {
    for (let level = 0; level < LEVELS.length; level++) {
      for (let i = 0; i < 50; i++) {
        const f = createFish(level, bounds, 1);
        expect(f.y).toBeGreaterThanOrEqual(bounds.minY);
        expect(f.y + f.height).toBeLessThanOrEqual(bounds.bottom + 1);
        expect(f.x).toBeGreaterThanOrEqual(0);
        expect(f.xSpeed).toBeGreaterThan(0);
      }
    }
  });

  it("crosses the screen in about minDuration × 10 ms and turns around", () => {
    const f = createFish(0, bounds, 1, () => 0);
    f.x = 0;
    let t = 0;
    while (!f.flipped && t < 60000) {
      stepFish(f, 16, bounds, false);
      t += 16;
    }
    // level 1: minDuration 2000 → ~20 s for width + fish width.
    expect(t).toBeGreaterThan(15000);
    expect(t).toBeLessThan(25000);
    expect(f.xSpeed).toBeLessThan(0);
  });

  it("stays between the score and the bar when moving vertically", () => {
    const f = createFish(3, bounds, 1);
    for (let i = 0; i < 5000; i++) {
      stepFish(f, 16, bounds, true);
      expect(f.y).toBeGreaterThanOrEqual(bounds.minY - Math.abs(f.ySpeed) * 1.6);
      expect(f.y).toBeLessThanOrEqual(bounds.bottom - f.height + Math.abs(f.ySpeed) * 1.6);
    }
  });

  it("has an image for every fish and background", () => {
    const res = path.resolve(import.meta.dirname, "../../../public/gcompris/activities/clickgame/resource");
    for (const f of FISHES) expect(fs.existsSync(path.join(res, f.imgName)), f.imgName).toBe(true);
    for (let i = 1; i <= LEVELS.length; i++) expect(fs.existsSync(path.join(res, `sea${i}.webp`))).toBe(true);
  });
});
