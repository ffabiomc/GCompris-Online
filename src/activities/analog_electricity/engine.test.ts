import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { check, simulate, SPECS, type AnalogLevel, type APart, type AWire } from "./engine";

const data = JSON.parse(readFileSync("public/gcompris/activities/analog_electricity/tutorial.json", "utf8"));
const levels: AnalogLevel[] = data.tutorialLevels;

let id = 0;
const part = (source: string, state: APart["state"] = {}): APart => ({ id: ++id, source, state });
const w = (a: APart, ta: number, b: APart, tb: number): AWire => ({ a: { id: a.id, t: ta }, b: { id: b.id, t: tb } });

describe("analog_electricity", () => {
  it("has 13 tutorial levels with known parts", () => {
    expect(levels.length).toBe(13);
    for (const l of levels) for (const s of [...l.inputComponentList, ...l.playAreaComponentList]) expect(SPECS[s], s).toBeTruthy();
  });

  it("lights a bulb with a battery", () => {
    const bulb = part("Bulb.qml");
    const bat = part("Battery.qml");
    const sim = simulate([bulb, bat], [w(bulb, 1, bat, 0), w(bulb, 0, bat, 1)]);
    expect(sim.warning).toBe("");
    const r = sim.results.get(bulb.id)!;
    expect(r.voltage).toBe(10);
    expect(r.current).toBe(0.01);
    expect(r.light).toBeCloseTo(1);
    expect(check(levels[0], 0, [bulb, bat], [w(bulb, 1, bat, 0), w(bulb, 0, bat, 1)])).toBe(true);
    expect(check(levels[0], 0, [bulb, bat], [w(bulb, 1, bat, 0)])).toBe(false);
  });

  it("warns about a shorted battery", () => {
    const bat = part("Battery.qml");
    const other = part("Battery.qml");
    const sim = simulate([bat, other], [w(bat, 0, bat, 1)]);
    expect(sim.warning).toMatch(/voltage source loop/);
    expect(check(levels[1], 1, [bat, other], [w(bat, 0, bat, 1)])).toBe(true);
  });

  it("breaks a bulb with two batteries", () => {
    const bulb = part("Bulb.qml");
    const b1 = part("Battery.qml");
    const b2 = part("Battery.qml");
    const wires = [w(b1, 1, b2, 0), w(b1, 0, bulb, 0), w(b2, 1, bulb, 1)];
    expect(check(levels[2], 2, [bulb, b1, b2], wires)).toBe(true);
    expect(bulb.state.broken).toBe(true);
  });

  it("halves the voltage with a resistor, and lights an LED through one", () => {
    const bulb = part("Bulb.qml");
    const res = part("Resistor.qml");
    const bat = part("Battery.qml");
    const wires = [w(bat, 0, bulb, 0), w(bulb, 1, res, 0), w(res, 1, bat, 1)];
    const r = simulate([bulb, res, bat], wires).results.get(bulb.id)!;
    expect(r.voltage).toBe(5);
    expect(check(levels[6], 6, [bulb, res, bat], wires)).toBe(true);

    const led = part("RedLed.qml");
    const r2 = part("Resistor.qml");
    const b2 = part("Battery.qml");
    const ledWires = [w(b2, 0, led, 0), w(led, 1, r2, 0), w(r2, 1, b2, 1)];
    expect(check(levels[11], 11, [led, r2, b2], ledWires)).toBe(true);
    // without the resistor it breaks
    const led2 = part("RedLed.qml");
    const b3 = part("Battery.qml");
    expect(check(levels[10], 10, [led2, b3], [w(b3, 0, led2, 0), w(led2, 1, b3, 1)])).toBe(true);
    expect(led2.state.broken).toBe(true);
  });
});
