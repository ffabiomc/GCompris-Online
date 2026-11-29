// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { DURATIONS, Shot } from "./engine";

describe("penalty", () => {
  it("has 9 levels, faster and faster", () => {
    expect(DURATIONS).toHaveLength(9);
    for (let i = 1; i < 9; i++) expect(DURATIONS[i]).toBeLessThan(DURATIONS[i - 1]);
  });

  it("scores when the second click comes before the bar is full", () => {
    const s = new Shot();
    expect(s.click("LEFT", 0)).toBe("start");
    expect(s.click("RIGHT", 0)).toBeNull();
    expect(s.click("LEFT", 0.5)).toBe("score");
    expect(s.state).toBe("LEFT");
    expect(s.click("LEFT", 0.5)).toBeNull();
  });

  it("misses when the bar is full", () => {
    const s = new Shot();
    s.click("TOP", 0);
    expect(s.click("TOP", 1)).toBe("miss");
    const t = new Shot();
    t.click("TOP", 0);
    expect(t.timeout()).toBe(true);
    expect(t.click("TOP", 1)).toBeNull();
  });
});
