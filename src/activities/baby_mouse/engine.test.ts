// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { arrowScales, clamp, LARGE_SCALE, MEDIUM_SCALE } from "./engine";

describe("baby mouse", () => {
  it("keeps the duck inside its area", () => {
    expect(clamp(-3, 100)).toBe(0);
    expect(clamp(130, 100)).toBe(100);
    expect(clamp(40, 100)).toBe(40);
  });

  it("grows the arrows of the movement", () => {
    expect(arrowScales(0, -4).up).toBe(LARGE_SCALE);
    expect(arrowScales(5, 0).right).toBe(LARGE_SCALE);
    const s = arrowScales(-10, 3);
    expect([s.left, s.down, s.up, s.right]).toEqual([LARGE_SCALE, MEDIUM_SCALE, 1, 1]);
    const d = arrowScales(2, 2);
    expect([d.right, d.down]).toEqual([MEDIUM_SCALE, MEDIUM_SCALE]);
  });
});
