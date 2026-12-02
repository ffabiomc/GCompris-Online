import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { check, evaluate, SPECS, type DPart, type DWire, type TutorialLevel } from "./engine";

const data = JSON.parse(readFileSync("public/gcompris/activities/digital_electricity/tutorial.json", "utf8"));
const levels: TutorialLevel[] = data.tutorialLevels;

let id = 0;
const part = (source: string, state: DPart["state"] = {}): DPart => ({ id: ++id, source, state });
const wire = (a: DPart, ta: number, b: DPart, tb: number): DWire => ({ from: { id: a.id, t: ta }, to: { id: b.id, t: tb } });

/** Builds a level's own parts and wires (terminal numbers as upstream: output n, input n). */
function setup(l: TutorialLevel) {
  const parts = l.playAreaComponentList.map((s) => part(s));
  const nIn = (p: DPart) => SPECS[p.source].inputs.length;
  const wires = l.wires.map(([a, ta, b, tb]) => wire(parts[a], nIn(parts[a]) + ta, parts[b], tb));
  return { parts, wires, nIn };
}

describe("digital_electricity", () => {
  it("has 28 tutorial levels with known parts", () => {
    expect(levels.length).toBe(28);
    for (const l of levels) for (const s of [...l.inputComponentList, ...l.playAreaComponentList]) expect(SPECS[s], s).toBeTruthy();
    for (const s of data.componentList) expect(SPECS[s]).toBeTruthy();
  });

  it("propagates through gates", () => {
    const one = part("One.qml");
    const zero = part("Zero.qml");
    const and = part("AndGate.qml");
    const not = part("NotGate.qml");
    const light = part("DigitalLight.qml");
    const parts = [one, zero, and, not, light];
    const wires = [wire(one, 0, and, 0), wire(zero, 0, not, 0), wire(not, 1, and, 1), wire(and, 2, light, 0)];
    expect(evaluate(parts, wires).get(light.id)![0]).toBe(1);
    // an AND gate with one input left open gives 0
    expect(evaluate(parts, wires.slice(0, 1).concat(wires.slice(3))).get(light.id)![0]).toBe(0);
  });

  it("solves the first level, and checks the AND level by trying the switches", () => {
    const l0 = setup(levels[0]);
    const one = part("One.qml");
    expect(check(levels[0], 0, l0.parts, l0.wires)).toBe(false);
    expect(check(levels[0], 0, [...l0.parts, one], [wire(one, 0, l0.parts[0], 0)])).toBe(true);

    // level 7: one → two switches; the bulb must follow A AND B
    const l6 = setup(levels[6]);
    const [, s1, s2, light] = l6.parts;
    const and = part("AndGate.qml");
    const or = part("OrGate.qml");
    const wiresAnd = [...l6.wires, wire(s1, 1, and, 0), wire(s2, 1, and, 1), wire(and, 2, light, 0)];
    const wiresOr = [...l6.wires, wire(s1, 1, or, 0), wire(s2, 1, or, 1), wire(or, 2, light, 0)];
    expect(check(levels[6], 6, [...l6.parts, and], wiresAnd)).toBe(true);
    expect(check(levels[6], 6, [...l6.parts, or], wiresOr)).toBe(false);
    expect(check(levels[7], 7, [...l6.parts, or], wiresOr)).toBe(true);
  });

  it("counts with the BCD counter and shows it on the decoder", () => {
    const counter = part("BcdCounter.qml");
    const gen = part("SignalGenerator.qml", { value: 0 });
    const dec = part("BCDToSevenSegment.qml");
    const parts = [gen, counter, dec];
    const wires = [wire(gen, 0, counter, 0), ...[1, 2, 3, 4].map((t) => wire(counter, t, dec, t - 1))];
    for (let tick = 1; tick <= 3; tick++) {
      gen.state.value = tick % 2;
      evaluate(parts, wires);
    }
    expect(counter.state.count).toBe(3);
    const v = evaluate(parts, wires);
    expect(v.get(dec.id)!.slice(0, 4)).toEqual([0, 0, 1, 1]);
    expect(v.get(dec.id)!.slice(4)).toEqual([1, 1, 1, 1, 0, 0, 1]);
  });
});
