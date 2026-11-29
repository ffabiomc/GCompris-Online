// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { Catch, LEVELS } from "./engine";

describe("ballcatch", () => {
  it("has 9 levels with shorter delays", () => {
    expect(LEVELS).toHaveLength(9);
    for (let i = 1; i < 9; i++) expect(LEVELS[i].timerInc).toBeLessThan(LEVELS[i - 1].timerInc);
  });

  it("wins when both sides are pressed before the end of the delay", () => {
    const c = new Catch();
    expect(c.press("left")).toBe(true);
    expect(c.press("left")).toBe(false);
    expect(c.press("right")).toBe(false);
    expect(c.end()).toBe(true);
    expect(c.press("right")).toBe(false);
  });

  it("loses with one side only", () => {
    const c = new Catch();
    c.press("right");
    expect(c.end()).toBe(false);
  });
});
