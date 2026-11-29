import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createLevel, MAX_SCALE, toScreen, zoomStep, type View } from "./engine";

describe("mining", () => {
  it("hides one sparkle among stones", () => {
    for (let l = 0; l < 3; l++)
      for (let k = 0; k < 50; k++) {
        const m = createLevel(l);
        expect(m.length).toBe(16);
        const t = m.filter((i) => i.isTarget);
        expect(t.length).toBe(1);
        if (l === 0) expect([5, 6, 9, 10]).toContain(m.indexOf(t[0]));
        else expect(m.indexOf(t[0])).toBeLessThan(12);
        for (const i of m) if (i.source) expect(existsSync(`public/gcompris/activities/mining/resource/${i.source}.svg`)).toBe(true);
      }
  });

  it("zooms around the pointer, up to 3", () => {
    let v: View = { scale: 1, ox: 0, oy: 0 };
    const target = { x: 100, y: -50 };
    for (let i = 0; i < 25; i++) v = zoomStep(v, 1, target.x, target.y, false, () => true).view;
    expect(v.scale).toBe(MAX_SCALE);
    const p = toScreen(v, 100, -50);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(-50);
    const r = zoomStep(v, 1, 0, 0, false, () => true);
    expect(r.tuto).toBe("NuggetSeen");
  });

  it("renews the mine when unzooming after the catch", () => {
    let v: View = { scale: 1.2, ox: 5, oy: 5 };
    let r = zoomStep(v, -1, 0, 0, true, () => true);
    expect(r.tuto).toBe("Unzoom");
    v = r.view;
    r = zoomStep(v, -1, 0, 0, true, () => true);
    expect(r.view).toEqual({ scale: 1, ox: 0, oy: 0 });
    r = zoomStep(r.view, -1, 0, 0, true, () => true);
    expect(r.renew).toBe(true);
  });
});
