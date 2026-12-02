import { describe, expect, it } from "vitest";
import { Grid } from "./engine";

/** Sun, cloud and rain, then the dam's line up to the step-down transformer. */
function hydro(g: Grid) {
  g.start();
  g.advance(15000);
  expect(g.tuxHome).toBe(true);
  expect(g.clickSun()).toBe(true);
  expect(g.clickCloud()).toBe(false); // still growing
  g.advance(12000);
  expect(g.clickCloud()).toBe(true);
  g.advance(3000);
  expect(g.clickDam()).toBe(true);
  g.toggle("stepUp");
  g.toggle("stepDown");
}

describe("renewable_energy", () => {
  it("lights Tux's house with the dam", () => {
    const g = new Grid();
    expect(g.clickSwitch("tux")).toBe(false);
    hydro(g);
    expect(g.powerIn).toBe(1000);
    expect(g.clickSwitch("tux")).toBe(true);
    expect(g.powerOut).toBe(100);
    // the step-down transformer off cuts every consumer
    g.toggle("stepDown");
    g.advance(100);
    expect(g.on.tux).toBe(false);
  });

  it("needs the wind for the town, and refuses too much", () => {
    const g = new Grid();
    g.level = 1;
    hydro(g);
    g.clickSwitch("tux");
    expect(g.clickSwitch("small")).toBe(false); // 900 W left < 1000 W
    expect(g.on.small).toBe(false);
    g.clickWind();
    g.toggle("windTransformer");
    expect(g.powerIn).toBe(2500);
    expect(g.clickSwitch("small")).toBe(true);
    // when the wind stops, the town goes dark
    g.advance(31000);
    expect(g.windPower).toBe(0);
    expect(g.on.small).toBe(false);
    expect(g.overload).toBe(true);
  });

  it("uses the sun on the last level", () => {
    const g = new Grid();
    g.level = 2;
    hydro(g);
    g.clickWind();
    g.toggle("windTransformer");
    g.toggle("solarPanel");
    g.toggle("solarTransformer");
    expect(g.solarPower).toBe(0); // the sun has set with the rain
    expect(g.clickSun()).toBe(false); // the cloud is still up
    g.advance(8000);
    expect(g.clickSun()).toBe(true);
    expect(g.powerIn).toBe(3500);
    g.clickSwitch("tux");
    g.clickSwitch("small");
    expect(g.clickSwitch("big")).toBe(true);
  });
});
