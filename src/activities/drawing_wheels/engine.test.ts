// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { fromSvg, gearAt, maxRounds, radius, spikes, toSvg, toothLength } from "./engine";

describe("drawing wheels", () => {
  it("closes the curve after lcm / wheel turns", () => {
    expect(maxRounds(96, 30)).toBe(5);
    expect(spikes(96, 30)).toBe(16);
    expect(maxRounds(96, 80)).toBe(5);
  });

  it("rolls the gear inside the wheel and comes back to the start", () => {
    const tooth = toothLength(600);
    const rig = { wheelTeeth: 96, gearTeeth: 30, tooth, penOffset: 20, toothOffset: 0 };
    const a = gearAt(rig, 0);
    const b = gearAt(rig, 360 * maxRounds(96, 30));
    expect(b.px).toBeCloseTo(a.px, 6);
    expect(b.py).toBeCloseTo(a.py, 6);
    // The gear touches the wheel from inside.
    const c = gearAt(rig, 123);
    expect(Math.hypot(c.cx, c.cy) + radius(30, tooth)).toBeCloseTo(radius(96, tooth), 6);
    // The whole drawing fits in the canvas.
    expect(radius(96 + 10, tooth) * 2).toBeCloseTo(600, 6);
  });

  it("opens again the SVG it saves", () => {
    const svg = toSvg(300, "#ffeecc", [{ points: [[1, 2], [30.5, 40]], color: "#ff0000", width: 4, opacity: 0.5 }]);
    const back = fromSvg(svg, 600)!;
    expect(back.background).toBe("#ffeecc");
    expect(back.strokes[0].points).toEqual([[2, 4], [61, 80]]);
    expect(back.strokes[0].width).toBe(8);
    expect(back.strokes[0].opacity).toBe(0.5);
  });
});
