import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { levelFeatures, LEVELS, Submarine, Tank } from "./engine";

/** Runs until an outcome, calling `pilot` before each 16 ms step. */
function run(sub: Submarine, pilot: (s: Submarine) => void, maxMs = 120000) {
  for (let t = 0; t < maxMs; t += 16) {
    pilot(sub);
    const r = sub.step(16);
    if (r) return r;
  }
  return null;
}

describe("submarine", () => {
  it("has its pictures", () => {
    for (const f of ["submarine.svg", "submarine-broken.svg", "boat.svg", "boat-hit.svg", "whale.svg", "whale-hit.svg", "crown.svg", "rocks.svg", "board.svg", "vanne.svg", "rudder.svg", "up.svg", "down.svg"])
      expect(existsSync(`public/gcompris/activities/submarine/resource/${f}`), f).toBe(true);
    for (const f of ["stone1.svg", "stone2.svg", "sparkle.svg"]) expect(existsSync(`public/gcompris/activities/mining/resource/${f}`), f).toBe(true);
  });

  it("fills and flushes a ballast tank by 100 every half second", () => {
    const t = new Tank();
    t.filling = true;
    t.step(1200);
    expect(t.level).toBe(200);
    t.step(5000);
    expect(t.level).toBe(500);
    t.flushing = true; // both open: nothing moves
    t.step(1000);
    expect(t.level).toBe(500);
    t.filling = false;
    t.step(1000);
    expect(t.level).toBe(300);
  });

  it("crosses the first level on the surface", () => {
    const s = new Submarine(0, 1280, 800);
    expect(run(s, (x) => x.finalVelocity < 5 && x.speedUp())).toBe("win");
  });

  it("dives through the gate", () => {
    const s = new Submarine(1, 1280, 800);
    expect(s.gateOpen).toBe(true);
    s.central.filling = true;
    expect(run(s, (x) => x.finalVelocity < 2 && x.speedUp())).toBe("win");
    // on the surface it hits the gate
    const t = new Submarine(1, 1280, 800);
    expect(run(t, (x) => x.finalVelocity < 2 && x.speedUp())).toBe("lose");
  });

  it("grabs the crown with the diving planes to open the gate", () => {
    const s = new Submarine(2, 1280, 800);
    expect(s.gateOpen).toBe(false);
    s.central.filling = true;
    const r = run(s, (x) => {
      if (x.finalVelocity < 2) x.speedUp();
      if (!x.crownCaptured && x.wings < 2) x.wingsUp();
      if (x.crownCaptured) x.wings = 0;
    });
    expect(s.crownCaptured).toBe(true);
    expect(r).toBe("win");
  });

  it("is sunk by the ship on the surface and by the sea bottom", () => {
    const s = new Submarine(3, 1280, 800);
    expect(run(s, (x) => x.finalVelocity < 1 && x.speedUp())).toBe("lose");
    expect(s.shipHit).toBe(true);
    const d = new Submarine(0, 1280, 800);
    d.y = 0.65 * 800 - d.subH + 1;
    expect(d.step(16)).toBe("lose");
  });

  it("tilts with two tanks", () => {
    const s = new Submarine(6, 1280, 800);
    s.right.filling = true;
    run(s, () => {}, 4000);
    expect(s.angle).toBeCloseTo(15);
    expect(levelFeatures(9)).toMatchObject({ whale: true, rock1: true, randomSpace: true });
    expect(LEVELS).toBe(10);
  });
});
