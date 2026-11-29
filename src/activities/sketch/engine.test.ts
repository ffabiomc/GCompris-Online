import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BACKGROUND_IMAGES,
  boxFromCentre,
  defaultValues,
  hexToHsl,
  History,
  hortoEnd,
  hslToHex,
  lazyPoint,
  PATTERN_COUNT,
  patternTile,
  sprayParticles,
  STAMPS,
  TOOLS,
} from "./engine";

const exists = (f: string) => existsSync(`public/gcompris/${f}`);

describe("sketch", () => {
  it("has every icon, stamp and background image", () => {
    for (const t of TOOLS) {
      expect(exists(`activities/sketch/resource/${t.icon}`), t.icon).toBe(true);
      for (const m of t.modes) expect(exists(`activities/sketch/resource/${m.icon}`), m.icon).toBe(true);
    }
    for (const f of [...STAMPS, ...BACKGROUND_IMAGES]) expect(exists(f), f).toBe(true);
  });

  it("gives the eraser its own defaults", () => {
    const round = TOOLS[0].modes[0];
    expect(defaultValues(round)).toMatchObject({ opacity: 0.5, size: 5, smoothing: 1 });
    expect(defaultValues(round, true)).toMatchObject({ opacity: 1, size: 10, pattern: 0 });
  });

  it("builds the patterns", () => {
    const share = (i: number) => patternTile(i).flat().filter(Boolean).length / 64;
    expect(share(0)).toBe(1);
    for (let i = 8; i < PATTERN_COUNT; i++) expect(share(i)).toBeGreaterThan(share(i - 1));
    expect(sprayParticles(150, 10)).toBeCloseTo(225);
  });

  it("smooths, and draws shapes from the centre", () => {
    expect(lazyPoint({ x: 3, y: 0 }, { x: 0, y: 0 }, 5)).toBeNull();
    const p = lazyPoint({ x: 20, y: 0 }, { x: 0, y: 0 }, 5)!;
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(15);
    expect(p.y).toBeCloseTo(0);
    expect(boxFromCentre({ x: 10, y: 10 }, { x: 14, y: 20 }, true)).toEqual({ x: 6, y: 6, w: 8, h: 8 });
    expect(hortoEnd({ x: 0, y: 0 }, { x: 5, y: 9 })).toEqual({ x: 0, y: 9 });
  });

  it("converts colours", () => {
    for (const c of ["#e87836", "#1c8cd1", "#000000", "#ffffff", "#75d11c"]) expect(hslToHex(...hexToHsl(c))).toBe(c);
  });

  it("undoes and redoes, keeping at most max undos", () => {
    const h = new History<number>(3);
    for (let i = 0; i < 6; i++) h.push(i);
    expect(h.undo()).toBe(4);
    expect(h.undo()).toBe(3);
    expect(h.undo()).toBe(2);
    expect(h.undo()).toBeNull();
    expect(h.redo()).toBe(3);
    h.push(9);
    expect(h.canRedo).toBe(false);
  });
});
