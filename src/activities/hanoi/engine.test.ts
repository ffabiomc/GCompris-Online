// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { Hanoi } from "./engine";

function rng(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

/** Classic recursive solution. */
function solve(h: Hanoi, n: number, a: number, b: number, c: number) {
  if (n === 0) return;
  solve(h, n - 1, a, c, b);
  expect(h.move(a, c)).toBe(true);
  solve(h, n - 1, b, a, c);
}

describe("hanoi", () => {
  it("follows the real rules and is solvable", () => {
    for (let level = 0; level < 3; level++) {
      const h = new Hanoi("real", level);
      expect(h.move(0, 1)).toBe(true);
      expect(h.move(0, 1)).toBe(false); // bigger on smaller
      h.move(1, 0);
      solve(h, level + 3, 0, 1, 2);
      expect(h.solved).toBe(true);
    }
  });

  it("builds simplified levels whose model can be copied", () => {
    for (let level = 0; level < 6; level++)
      for (let seed = 1; seed <= 40; seed++) {
        const h = new Hanoi("simplified", level, rng(seed * 7 + level));
        expect(h.movable(h.model)).toBe(false);
        expect(h.towers[h.target]).toHaveLength(0);
        expect(h.towers[h.model]).toHaveLength(h.maxPerTower);
        // Every symbol of the model exists often enough in the other towers.
        const count = (ids: number[]) => {
          const m: Record<string, number> = {};
          for (const d of ids) m[h.discs[d].text] = (m[h.discs[d].text] ?? 0) + 1;
          return m;
        };
        const have = count(h.towers.slice(0, h.target).flat());
        for (const [k, n] of Object.entries(count(h.towers[h.model]))) expect(have[k]).toBeGreaterThanOrEqual(n);
        expect(h.solved).toBe(false);
      }
  });

  it("checks the copy symbol by symbol", () => {
    const h = new Hanoi("simplified", 0, rng(3));
    // Cheat: rebuild the target from the model's texts.
    h.towers[h.target] = h.towers[h.model].map((d) => {
      const twin = h.discs.findIndex((x) => x.text === h.discs[d].text && x.id < h.discs.length - h.maxPerTower);
      return twin;
    });
    expect(h.solved).toBe(true);
    h.towers[h.target].pop();
    expect(h.solved).toBe(false);
    expect(h.move(0, h.model)).toBe(false);
  });
});
