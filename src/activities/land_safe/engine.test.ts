// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { Lander, MAX_LANDING_VELOCITY, type Geometry, type LandLevel } from "./engine";

const datasets = [1, 2].map(
  (n) => JSON.parse(fs.readFileSync(`public/gcompris/activities/land_safe/levels/${n}.json`, "utf8")).data as LandLevel[],
);
const geo: Geometry = { rocketW: 6, rocketH: 10, padX: 40, padW: 14, padH: 4 };

/** Keeps the downward speed between 6 and 9 m/s. */
function descend(l: Lander) {
  for (let i = 0; i < 60 * 600 && !l.over; i++) {
    if (i % 6 === 0) {
      if (l.vy > 8.5) l.thrust(1);
      else if (l.vy < 6) l.thrust(-1);
    }
    l.step();
  }
  return l.over;
}

describe("land_safe", () => {
  it("has the 7 planets of both datasets", () => {
    expect(datasets.map((d) => d.length)).toEqual([7, 7]);
    expect(datasets[0].every((l) => l.mode === "simple")).toBe(true);
    expect(datasets[1].every((l) => l.mode === "rotation")).toBe(true);
  });

  it("lands softly above the pad at every level, within the fuel", () => {
    for (const levels of datasets)
      for (const level of levels) {
        const l = new Lander(level, geo, 47);
        expect(descend(l), String(level.gravity)).toBe("landed");
        expect(Math.abs(l.lastVelocity)).toBeLessThanOrEqual(MAX_LANDING_VELOCITY);
      }
  });

  it("crashes when falling freely on Earth, or beside the pad", () => {
    const earth = datasets[0][6];
    const fall = new Lander(earth, geo, 47);
    while (!fall.step());
    expect(fall.over).toBe("crash");
    expect(fall.lastVelocity).toBeGreaterThan(MAX_LANDING_VELOCITY);
    expect(descend(new Lander(datasets[0][0], geo, 10))).toBe("crash");
  });

  it("needs the ship upright in rotation mode", () => {
    const l = new Lander(datasets[1][0], geo, 47);
    l.side(1);
    expect(l.rotation).toBe(10);
    expect(descend(l)).toBe("crash");
    const m = new Lander(datasets[1][0], geo, 47);
    for (let i = 0; i < 36; i++) m.side(-1);
    expect(descend(m)).toBe("landed");
  });

  it("moves sideways with the side engines, and turns thrust sideways when rotated", () => {
    const l = new Lander(datasets[0][1], geo, 10);
    l.side(1);
    for (let i = 0; i < 60; i++) l.step();
    expect(l.vx).toBeCloseTo(5, 1);
    l.side(1, false);
    expect(l.leftAccel).toBe(0);
    const r = new Lander(datasets[1][1], geo, 10);
    for (let i = 0; i < 9; i++) r.side(1);
    r.thrust(1);
    expect(r.engineAccel().x).toBeGreaterThan(0);
    expect(r.engineAccel().y).toBeCloseTo(0, 6);
  });

  it("runs out of fuel", () => {
    const l = new Lander(datasets[0][3], geo, 47); // Moon: 10 units
    for (let i = 0; i < 4; i++) l.thrust(1);
    for (let i = 0; i < 60 * 40 && !l.over; i++) l.step();
    expect(l.fuel).toBe(0);
    expect(l.accel).toBe(0);
    l.thrust(1);
    expect(l.accel).toBe(0);
  });
});
