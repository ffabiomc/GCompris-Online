import { describe, expect, it } from "vitest";
import { Ball, kick, tuxHeight, tuxY } from "./engine";

const noTux = { x: 1e6, y: 1e6, w: 0, h: 0 };

describe("football", () => {
  it("kicks opposite to the drag, capped in power", () => {
    const [vx, vy] = kick(-100, 0);
    expect(vx).toBeCloseTo(2);
    expect(vy).toBeCloseTo(0);
    expect(kick(-10, 0)[0]).toBeCloseTo(0.1);
  });

  it("scores when the ball crosses the right edge", () => {
    const b = new Ball(100, 100, 30);
    b.kick(-300, 0);
    let r = null;
    for (let i = 0; i < 2000 && r !== "goal"; i++) r = b.step(800, 400, noTux);
    expect(r).toBe("goal");
  });

  it("bounces off the walls and stops by friction", () => {
    const b = new Ball(100, 100, 30);
    b.kick(0, 30);
    let r = null;
    for (let i = 0; i < 5000 && r !== "stop"; i++) r = b.step(800, 400, noTux);
    expect(r).toBe("stop");
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.moving).toBe(false);
  });

  it("bounces off Tux", () => {
    const b = new Ball(100, 185, 30);
    b.kick(-300, 0);
    const tux = { x: 700, y: 150, w: 60, h: 100 };
    let r = null;
    for (let i = 0; i < 2000 && r !== "bounce"; i++) r = b.step(800, 400, tux);
    expect(r).toBe("bounce");
    expect(b.vx).toBeLessThan(0);
  });

  it("grows and moves Tux", () => {
    expect(tuxHeight(30, 400, 7)).toBeCloseTo(400 - 60);
    expect(tuxY(0, 400, 100)).toBe(150);
    expect(tuxY(1000, 400, 100)).toBeCloseTo(0);
    expect(tuxY(2000, 400, 100)).toBeCloseTo(300);
    expect(tuxY(3000, 400, 100)).toBeCloseTo(0);
  });
});
