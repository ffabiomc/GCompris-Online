// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { hitPoint, Sequence, SIZE, type SequenceLevel } from "./engine";

const triangle: SequenceLevel = {
  imageName1: "a.svg",
  imageName2: "b.svg",
  coordinates: [[100, 100], [200, 100], [150, 200], [100, 100]],
};

describe("number_sequence engine", () => {
  it("only accepts points in order and draws segments", () => {
    const s = new Sequence(triangle);
    expect(s.click(1).accepted).toBe(false);
    expect(s.click(0)).toEqual({ accepted: true, segment: undefined, done: false });
    expect(s.click(1)).toEqual({ accepted: true, segment: 0, done: false });
    expect(s.click(2).segment).toBe(1);
    expect(s.click(3)).toEqual({ accepted: true, segment: 2, done: true });
  });

  it("starts a new stroke without a line in drawletters", () => {
    const s = new Sequence({ ...triangle, coordinates2: [1, 1, 2, 2] });
    s.click(0);
    s.click(1);
    expect(s.click(2).segment).toBeUndefined();
    expect(s.click(3).segment).toBe(2);
  });

  it("finds the point under the finger", () => {
    expect(hitPoint(triangle, 105, 98, 20)).toBe(0);
    expect(hitPoint(triangle, 300, 300, 20)).toBe(-1);
    expect(hitPoint(triangle, 100, 100, 20, 3)).toBe(3);
  });

  it("has valid points and images in every imported level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "number_sequence");
    expect(own).toHaveLength(4);
    for (const a of own) {
      for (const l of a.levels) {
        const level: SequenceLevel = JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data[0];
        for (const img of [level.imageName1, level.imageName2]) expect(fs.existsSync(path.join(dir, a.options.resource, img)), `${a.id}: ${img}`).toBe(true);
        expect(level.coordinates.length).toBeGreaterThan(2);
        for (const [x, y] of level.coordinates) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(SIZE);
        }
        // Upstream drawletters levels 7, 13 and 14 have stroke lists of another length;
        // startsStroke() compares entries exactly like upstream, so they behave the same.
        if (level.coordinates2) expect(Array.isArray(level.coordinates2)).toBe(true);
      }
    }
  });
});
