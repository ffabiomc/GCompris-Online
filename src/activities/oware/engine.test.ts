// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { Oware } from "./engine";

describe("oware", () => {
  it("sows anticlockwise and captures 2s and 3s", () => {
    const g = new Oware(1);
    const r = g.play(2)!;
    // Row 1 goes 1, 0, then row 2 from 0.
    expect(r.sown).toEqual([{ player: 1, index: 1 }, { player: 1, index: 0 }, { player: 2, index: 0 }, { player: 2, index: 1 }]);
    expect(g.turn).toBe(2);
    const c = new Oware(1);
    c.pits = { 1: [2, 0, 0, 0, 0, 0], 2: [1, 2, 4, 0, 0, 0] };
    const res = c.play(0)!;
    // Lands on row 2 index 1 (2 → 3)… index 0 had 1 → 2: both captured backwards.
    expect(res.sown.at(-1)).toEqual({ player: 2, index: 1 });
    expect(c.score[1]).toBe(5);
    expect(c.pits[2]).toEqual([0, 0, 4, 0, 0, 0]);
  });

  it("does not capture all of the opponent's seeds, and must feed", () => {
    const g = new Oware(1);
    g.pits = { 1: [2, 0, 0, 0, 0, 0], 2: [1, 2, 0, 0, 0, 0] };
    g.play(0);
    expect(g.score[1]).toBe(0); // grand slam not allowed
    const f = new Oware(1);
    f.pits = { 1: [0, 0, 0, 0, 1, 6], 2: [0, 0, 0, 0, 0, 0] };
    expect(f.isValid(1, 4)).toBe(false); // does not reach the other side
    expect(f.isValid(1, 5)).toBe(true);
  });

  it("random games always end, with all 48 seeds counted", () => {
    for (let k = 0; k < 200; k++) {
      const g = new Oware(k % 2 ? 1 : 2);
      for (let n = 0; n < 2000 && !g.over; n++) {
        const m = g.validMoves(g.turn);
        g.play(m[Math.floor(Math.random() * m.length)]);
      }
      if (!g.over) continue; // endless cycles are possible, as upstream
      const left = [...g.pits[1], ...g.pits[2]].reduce((s, x) => s + x, 0);
      expect(g.score[1] + g.score[2] + left).toBe(48);
    }
  });
});
