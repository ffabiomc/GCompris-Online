// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { Bargame, LEVELS, MODES, winPlaces } from "./engine";

describe("bargame", () => {
  it("the player who fills the last hole loses", () => {
    const g = new Bargame(MODES[0], 0);
    for (let i = 0; i < 3; i++) {
      g.play(4); // 1
      g.play(1); // 2
    }
    expect(g.filled).toBe(15);
    expect(g.loser).toBe(2);
  });

  it("Tux knows more winning places with the level", () => {
    for (const m of MODES) {
      expect(winPlaces(m, 0)).toEqual([]);
      for (let l = 1; l < LEVELS; l++) expect(winPlaces(m, l).length).toBeGreaterThan(0);
    }
    // At the last level Tux wins against a random child most of the time.
    let tux = 0;
    for (let k = 0; k < 200; k++) {
      const g = new Bargame(MODES[0], LEVELS - 1);
      while (!g.over) g.play(g.toPlay === 2 ? g.tuxChoice() : 1 + Math.floor(Math.random() * 4));
      if (g.loser === 1) tux++;
    }
    expect(tux).toBeGreaterThan(120);
  });

  it("Tux plays within the limits", () => {
    for (const m of MODES)
      for (let l = 0; l < LEVELS; l++) {
        const g = new Bargame(m, l, 2);
        while (!g.over) {
          const n = g.toPlay === 2 ? g.tuxChoice() : m.min;
          expect(n).toBeGreaterThanOrEqual(m.min);
          expect(n).toBeLessThanOrEqual(m.max);
          g.play(n);
        }
      }
  });
});
