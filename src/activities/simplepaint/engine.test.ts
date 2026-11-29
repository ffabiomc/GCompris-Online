// SPDX-License-Identifier: GPL-3.0-or-later
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BACKGROUNDS, COLORS_ADVANCED, COLORS_SIMPLE, colorsFor, gridFor } from "./engine";

describe("simplepaint", () => {
  it("has a background for each of the 31 levels", () => {
    expect(BACKGROUNDS).toHaveLength(31);
    for (const b of BACKGROUNDS) expect(existsSync(`public/gcompris/${b}`), b).toBe(true);
  });

  it("uses the simple colors before level 10, the eraser first", () => {
    expect(colorsFor(0)).toBe(COLORS_SIMPLE);
    expect(colorsFor(9)).toBe(COLORS_ADVANCED);
    expect(COLORS_SIMPLE[0]).toBe("#FFFFFF00");
    expect(COLORS_ADVANCED).toHaveLength(49);
  });

  it("fits more and smaller squares at each level", () => {
    const a = gridFor(0, 800, 500);
    const b = gridFor(30, 800, 500);
    expect(a.nbY).toBe(20);
    expect(b.nbY).toBe(50);
    expect(b.size).toBeLessThan(a.size);
    expect(a.nbX * a.size).toBeLessThanOrEqual(800);
  });
});
