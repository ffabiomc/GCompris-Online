// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { buildLine, Hose, LEVEL_COUNT, MAX_JUMP } from "./engine";

describe("followline line", () => {
  it("crosses the area at every level, landscape and portrait", () => {
    for (let level = 0; level < LEVEL_COUNT; level++) {
      for (const [w, h] of [
        [800, 300],
        [200, 500],
      ]) {
        const parts = buildLine(level, w, h);
        expect(parts.length).toBeGreaterThan(10);
        const last = parts[parts.length - 1];
        expect(last.x).toBeGreaterThan(w - 40);
        for (const p of parts) expect(Math.abs(p.rotation)).toBeLessThanOrEqual(95);
      }
    }
  });

  it("turns more often at higher levels", () => {
    const turns = (l: number) => {
      const r = buildLine(l, 800, 300).map((p) => p.rotation);
      let n = 0;
      for (let i = 2; i < r.length; i++) if (Math.sign(r[i] - r[i - 1]) !== Math.sign(r[i - 1] - r[i - 2])) n++;
      return n;
    };
    expect(turns(7)).toBeGreaterThan(turns(0));
  });
});

describe("followline lock", () => {
  it("needs a grab on the lock, then advances at most 5 parts at once", () => {
    const h = new Hose(20);
    expect(h.enter(3)).toBe(null);
    expect(h.enter(0)).toBe("grab");
    expect(h.enter(MAX_JUMP + 1)).toBe(null);
    expect(h.enter(MAX_JUMP)).toBe("advance");
    expect(h.lock).toBe(MAX_JUMP);
  });

  it("slides back while the pointer is off the hose", () => {
    const h = new Hose(20);
    h.enter(0);
    h.enter(3);
    h.leave();
    expect(h.slideBack()).toBe(true);
    expect(h.lock).toBe(2);
    expect(h.enter(4)).toBe(null);
    expect(h.enter(2)).toBe("grab");
    expect(h.slideBack()).toBe(false);
  });

  it("wins at the last part", () => {
    const h = new Hose(8);
    h.enter(0);
    expect(h.enter(5)).toBe("advance");
    expect(h.enter(8)).toBe("win");
    expect(h.done).toBe(true);
    expect(h.enter(0)).toBe(null);
  });
});
