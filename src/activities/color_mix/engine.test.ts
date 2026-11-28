// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { colorOf, hints, maxStepsOf, randomTarget } from "./engine";

describe("color mix", () => {
  it("mixes lights and paints", () => {
    expect(colorOf([1, 1, 1], 1, true)).toBe("rgb(255, 255, 255)");
    expect(colorOf([1, 0, 0], 1, true)).toBe("rgb(255, 0, 0)");
    // Paints: no paint is white, magenta + yellow is red.
    expect(colorOf([0, 0, 0], 2, false)).toBe("rgb(255, 255, 255)");
    expect(colorOf([2, 2, 0], 2, false)).toBe("rgb(255, 0, 0)");
  });

  it("says what is missing", () => {
    expect(hints([0, 2, 1], [1, 1, 1], true)).toEqual(["cmNotEnoughRed", "cmTooMuchGreen"]);
    expect(hints([1, 1, 1], [1, 1, 1], false)).toEqual([]);
  });

  it("never asks the same color twice in a row", () => {
    let last = randomTarget(maxStepsOf(0), null);
    for (let i = 0; i < 50; i++) {
      const t = randomTarget(maxStepsOf(0), last);
      expect(t).not.toEqual(last);
      expect(t.every((v) => v >= 0 && v <= 1)).toBe(true);
      last = t;
    }
  });
});
