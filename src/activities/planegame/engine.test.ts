// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { CloudPicker, cloudSpeed, planeLevels, touches } from "./engine";

describe("planegame engine", () => {
  it("builds the four levels of each activity", () => {
    expect(planeLevels("numbers")[1].data[0]).toBe("10");
    expect(planeLevels("oddeven")[1].data).toContain("19");
    const alpha = planeLevels("alphabet", "а/б/в");
    expect(alpha[1].data).toEqual(["А", "Б", "В"]);
    expect(alpha.map((l) => l.showNext)).toEqual([true, true, false, false]);
  });

  it("shows the target at least on one cloud in three", () => {
    const level = planeLevels("numbers")[0];
    const picker = new CloudPicker();
    for (let next = 0; next < level.data.length; next++) {
      const clouds = Array.from({ length: 3 }, () => picker.pick(level, next));
      expect(clouds).toContain(level.data[next]);
    }
  });

  it("speeds clouds up with the level", () => {
    expect(cloudSpeed(0, 4)).toBe(15000);
    expect(cloudSpeed(3, 4)).toBe(10000);
  });

  it("detects a cloud touching the plane", () => {
    const plane = { x: 0, y: 0, w: 100, h: 50 };
    expect(touches({ x: 90, y: 40, w: 50, h: 30 }, plane)).toBe(true);
    expect(touches({ x: 200, y: 0, w: 50, h: 30 }, plane)).toBe(false);
  });
});
