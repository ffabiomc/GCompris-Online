import { describe, expect, it } from "vitest";
import { Cycle } from "./engine";

describe("watercycle", () => {
  it("runs the whole cycle in order", () => {
    const c = new Cycle();
    c.startBoat();
    expect(c.clickCloud()).toBe(false);
    expect(c.clickSun()).toBe(true);
    expect(c.info).toBe("sun");
    c.advance(6000);
    expect(c.info).toBe("sun");
    c.advance(5000);
    expect(c.info).toBe("cloud");
    expect(c.clickSun()).toBe(false);
    expect(c.clickPump()).toBe(false);
    expect(c.clickCloud()).toBe(true);
    c.advance(5000);
    expect(c.river).toBeGreaterThan(0.2);
    expect(c.clickSewage()).toBe(false);
    expect(c.clickPump()).toBe(true);
    expect(c.clickSewage()).toBe(true);
    c.advance(3000);
    expect(c.tower).toBeGreaterThan(0.5);
    expect(c.clickShower()).toBe("done");
    expect(c.info).toBe("done");
    expect(c.clickShower()).toBe("off");
    c.advance(10000);
    expect(c.rain).toBe(false);
    expect(c.cloudUp).toBe(false);
    expect(c.boatParked).toBe(true);
    // the sun can run again
    expect(c.clickSun()).toBe(true);
  });
});
