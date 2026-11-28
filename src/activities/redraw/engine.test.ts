// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLORS, COLOR_NAMES, Redraw, displayIndex, type RedrawLevel } from "./engine";

describe("redraw", () => {
  it("is solved by copying the model", () => {
    const r = new Redraw({ columns: 2, image: [1, 0, 0, 2] }, true);
    expect(r.user).toEqual([1, 0, 0, 0]);
    expect(r.colorCount).toBe(3);
    expect(r.done).toBe(false);
    r.paint(3, 2);
    expect(r.done).toBe(true);
    expect(displayIndex(0, 3, true)).toBe(2);
    expect(displayIndex(4, 3, true)).toBe(4);
    expect(displayIndex(5, 3, false)).toBe(5);
  });

  it("has valid imported drawings", () => {
    expect(COLORS).toHaveLength(COLOR_NAMES.length);
    for (const act of ["redraw", "redraw_symmetrical"])
      for (const n of [1, 2, 3]) {
        const levels: RedrawLevel[] = JSON.parse(readFileSync(`public/gcompris/activities/${act}/levels/${n}.json`, "utf8")).data;
        for (const l of levels) {
          expect(l.image.length % l.columns).toBe(0);
          expect(l.image.every((c) => Number.isInteger(c) && c >= 0 && c < COLORS.length)).toBe(true);
          expect(new Redraw(l, false).done).toBe(l.image.every((c) => c === 0));
        }
      }
  });
});
