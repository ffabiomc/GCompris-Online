// SPDX-License-Identifier: GPL-3.0-or-later
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Mosaic, type MosaicLevel } from "./engine";

const levels: MosaicLevel[] = [1, 2, 3, 4].flatMap((n) => JSON.parse(readFileSync(`public/gcompris/activities/mosaic/levels/${n}.json`, "utf8")).data);

describe("mosaic", () => {
  it("has consistent levels with existing images", () => {
    expect(levels).toHaveLength(22);
    for (const l of levels) {
      expect(l.images).toHaveLength(l.nbOfCells);
      expect(l.layout[0][0] * l.layout[0][1]).toBe(l.nbOfCells);
      for (const img of l.images) expect(existsSync(`public/gcompris/activities/mosaic/resource/${img}`)).toBe(true);
    }
  });

  it("is solved by copying the model", () => {
    const g = new Mosaic(levels[0]);
    expect(g.done).toBe(levels[0].images.every((i) => i === "dice_0.svg"));
    g.question.forEach((q, i) => g.set(i, q));
    expect(g.done).toBe(true);
  });
});
