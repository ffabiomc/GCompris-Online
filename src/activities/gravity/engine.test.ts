// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { Gravity, LEVELS } from "./engine";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

function run(g: Gravity, pilot: (g: Gravity) => void) {
  for (let i = 0; i < 1e6; i++) {
    pilot(g);
    const e = g.step();
    if (e) return e;
  }
  return null;
}

/** Steers away from the side of the falling planet. */
const autopilot = (g: Gravity) => {
  const p = g.planet;
  g.steer(p ? (p.left ? 1 : -1) : 0);
};

describe("gravity", () => {
  it("reaches the station when steering away from the planets, at every level", () => {
    for (let level = 0; level < LEVELS.length; level++)
      for (const [w, h, r] of [
        [800, 600, 1],
        [390, 760, 0.6],
      ]) {
        const g = new Gravity(level, w, h, r, 60, seeded(level + 1));
        expect(run(g, autopilot)).toBe("win");
        expect(g.planets).toBe(LEVELS[level].planetCount);
      }
  });

  it("pulls the ship toward the planet's side, harder when closer", () => {
    const g = new Gravity(0, 800, 600, 1, 60, () => 0.1); // left planet
    expect(g.planet?.left).toBe(true);
    g.step();
    const far = g.force;
    expect(far).toBeLessThan(0);
    // hold the ship in the middle
    while (g.planet!.y + g.planet!.size / 2 < g.shipY - 100 && !g.over) {
      g.step();
      g.shipX = 400;
      g.move = 0;
    }
    expect(g.over).toBe(false);
    expect(g.force).toBeLessThan(far);
  });

  it("crashes into a big planet when not steering", () => {
    let crashes = 0;
    for (let s = 1; s <= 10; s++) if (run(new Gravity(5, 800, 600, 1, 60, seeded(s)), () => {}) === "crash") crashes++;
    expect(crashes).toBeGreaterThan(5);
  });

  it("keeps the ship on the screen", () => {
    const g = new Gravity(0, 800, 600, 1, 60, () => 0.9);
    g.planet = null;
    g.steer(1);
    for (let i = 0; i < 500; i++) g.step();
    expect(g.shipX).toBe(800 - g.shipW / 2);
  });
});
