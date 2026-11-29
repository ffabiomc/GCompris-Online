// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { angleDelta, distance, fromSvg, hinge, penTo, rotateAround, snap, stepArc, toSvg, type CompassLevel } from "./engine";

const levels: CompassLevel[] = Array.from({ length: 19 }, (_, i) => JSON.parse(readFileSync(`public/gcompris/activities/compass/levels/${i + 1}.json`, "utf8")).data[0]);

describe("compass", () => {
  it("has 19 templates the compass can draw", () => {
    expect(levels).toHaveLength(19);
    for (const l of levels)
      for (const s of l.steps) {
        expect(Math.abs(s.centerX)).toBeLessThanOrEqual(l.size / 2);
        // The compass can open that wide (two legs of a third of the canvas).
        expect(s.radius).toBeLessThanOrEqual((2 * l.size) / 3);
      }
  });

  it("keeps the legs at the same length", () => {
    const tip = { x: 0, y: 0 };
    const pen = { x: -100, y: 0 };
    const h = hinge(tip, pen, 200);
    expect(distance(h, tip)).toBeCloseTo(200, 6);
    expect(distance(h, pen)).toBeCloseTo(200, 6);
    expect(distance(penTo(tip, { x: 900, y: 0 }, 200), tip)).toBeCloseTo(400, 6);
  });

  it("turns the pen around the tip", () => {
    const tip = { x: 10, y: 10 };
    const p = rotateAround(tip, { x: 110, y: 10 }, Math.PI / 2);
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.y).toBeCloseTo(110, 6);
    expect(angleDelta(tip, { x: 110, y: 10 }, p)).toBeCloseTo(Math.PI / 2, 6);
    expect(snap({ x: 23, y: -26 }, 10)).toEqual({ x: 20, y: -30 });
  });

  it("reads the template angles from 12 o'clock, clockwise", () => {
    const a = stepArc({ centerX: 0, centerY: 0, radius: 10, start: 270, end: 90 });
    expect(a.full).toBe(false);
    expect(a.a1 - a.a0).toBeCloseTo(Math.PI, 6);
    expect(stepArc({ centerX: 0, centerY: 0, radius: 10, start: 0, end: 360 }).full).toBe(true);
  });

  it("opens again the SVG it saves", () => {
    const arcs = [{ cx: 5, cy: -5, r: 50, a0: 0, a1: 1.5, color: "#ff0000", width: 4, opacity: 0.5 }, { cx: 0, cy: 0, r: 100, a0: -1, a1: -1 + 2 * Math.PI, color: "#000000", width: 2, opacity: 1 }];
    const back = fromSvg(toSvg(800, "#ffeecc", arcs))!;
    expect(back.size).toBe(800);
    expect(back.background).toBe("#ffeecc");
    expect(back.arcs).toHaveLength(2);
    expect(back.arcs[0]).toEqual(arcs[0]);
    expect(back.arcs[1].a1).toBeCloseTo(arcs[1].a1, 3);
  });
});
