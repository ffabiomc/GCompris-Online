// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/analog_electricity: the parts'
// terminals and their models in the netlist (components/*.qml addToNetlist:
// bulbs and resistors between two ammeters, the LED as a diode, a 19 Ω
// resistor and a 1.84 V source, the rheostat as two resistors…), the DC
// analysis with cktsim.js (MIT's simulator, as upstream), the values shown
// and the answer keys of the tutorial levels (checkComponentAnswer).

import type { TerminalDef } from "../../core/circuit";
import type { Translated } from "../../core/types";
import { cktsim } from "./cktsim.js";

export interface PartSpec {
  terminalSize: number;
  terminals: [number, number][];
}

export const SPECS: Record<string, PartSpec> = {
  "Battery.qml": { terminalSize: 0.2, terminals: [[0.5, 0.1], [0.5, 0.9]] },
  "Bulb.qml": { terminalSize: 0.2, terminals: [[0.1, 0.9], [0.9, 0.9]] },
  "Switch1.qml": { terminalSize: 0.2, terminals: [[0.1, 0.75], [0.9, 0.75]] },
  "Switch2.qml": { terminalSize: 0.2, terminals: [[0.1, 0.5], [0.9, 0.165], [0.9, 0.835]] },
  "Connection.qml": { terminalSize: 0.2, terminals: [[0.5, 0.5]] },
  "Rheostat.qml": { terminalSize: 0.2, terminals: [[0.335, 0.1], [0.83, 0.5], [0.335, 0.9]] },
  "Resistor.qml": { terminalSize: 0.2, terminals: [[0.1, 0.5], [0.9, 0.5]] },
  "RedLed.qml": { terminalSize: 0.2, terminals: [[0.1, 0.85], [0.9, 0.85]] },
};

export function terminals(source: string): TerminalDef[] {
  return SPECS[source].terminals.map(([x, y]) => ({ x, y, type: "Any" as const }));
}

export interface APart {
  id: number;
  source: string;
  /** on (switches), broken (bulb, LED), wiper (rheostat, 0 … 1) */
  state: { on?: boolean; broken?: boolean; wiper?: number };
}
export interface AWire {
  a: { id: number; t: number };
  b: { id: number; t: number };
}

export interface PartResult {
  voltage: number;
  current: number;
  /** bulb: light 0 … 1; LED: lit */
  light: number;
  dead?: boolean;
  /** number of connected terminals */
  connected: number;
}

export interface Simulation {
  warning: string;
  results: Map<number, PartResult>;
}

const BULB_MAX_POWER = 0.11;
const LED_THRESHOLD = 0.01;
const LED_MAX = 0.08;
const round = (x: number, d: number) => Number(Math.abs(x).toFixed(d));

/**
 * createNetlist + dcAnalysis. Parts that break (bulbs, LEDs) are marked
 * broken in their state, and the circuit is solved again without them.
 */
export function simulate(parts: APart[], wires: AWire[], translate: (s: string) => string = (s) => s): Simulation {
  for (let pass = 0; pass < parts.length + 2; pass++) {
    const sim = solveOnce(parts, wires);
    let broke = false;
    for (const p of parts) {
      const r = sim.results.get(p.id)!;
      if (p.source === "Bulb.qml" && !p.state.broken && r.voltage * r.current >= BULB_MAX_POWER) {
        p.state.broken = true;
        broke = true;
      }
      if (p.source === "RedLed.qml" && !p.state.broken && (r as PartResult & { ledPower?: number }).ledPower! >= LED_MAX) {
        p.state.broken = true;
        broke = true;
      }
    }
    if (!broke) return { ...sim, warning: sim.warning.split("\n\n").map(translate).join("\n\n") };
  }
  return solveOnce(parts, wires);
}

function solveOnce(parts: APart[], wires: AWire[]): Simulation {
  // nodes: connected terminals share a number
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    const p = parent.get(k) ?? k;
    if (p === k) return k;
    const r = find(p);
    parent.set(k, r);
    return r;
  };
  for (const w of wires) parent.set(find(`${w.a.id}:${w.a.t}`), find(`${w.b.id}:${w.b.t}`));
  const numbers = new Map<string, number>();
  let next = 0;
  const node = (id: number, t: number) => {
    const r = find(`${id}:${t}`);
    if (!numbers.has(r)) numbers.set(r, ++next);
    return numbers.get(r)!;
  };
  const internal = () => ++next + 100000;
  const connectedCount = (id: number) => SPECS[parts.find((p) => p.id === id)!.source].terminals.filter((_, t) => wires.some((w) => (w.a.id === id && w.a.t === t) || (w.b.id === id && w.b.t === t))).length;

  const netlist: unknown[] = [];
  /** voltage sources in netlist order, with who gets the current */
  const sources: ((i: number) => void)[] = [];
  const readers: (() => void)[] = [];
  const results = new Map<number, PartResult & { ledPower?: number }>();
  let voltages: Record<string, number> = {};
  const v = (n: number) => voltages[n] ?? 0;
  const item = (type: string, name: string, props: Record<string, string>, a: number, b: number) => netlist.push([type, [], { name, ...props }, [a, b]]);

  for (const p of parts) {
    const res: PartResult & { ledPower?: number } = { voltage: 0, current: 0, light: 0, connected: connectedCount(p.id) };
    results.set(p.id, res);
    const e = (t: number) => node(p.id, t);
    const name = `${p.source.replace(".qml", "")}${p.id}`;
    switch (p.source) {
      case "Battery.qml": {
        const a = e(0);
        const b = e(1);
        item("v", name, { value: "dc(10)" }, a, b);
        sources.push((i) => (res.current = i));
        readers.push(() => {
          res.voltage = round(v(b) - v(a), 2);
          res.dead = Math.abs(res.current) > 1;
          res.current = round(res.current, 3);
        });
        break;
      }
      case "Bulb.qml":
      case "Resistor.qml": {
        if (p.state.broken) break;
        const [x0, x1] = [e(0), e(1)];
        const [i0, i1] = [internal(), internal()];
        let meter = 0;
        item("a", `aMeter1-${name}`, {}, x0, i0);
        sources.push((i) => (meter = i));
        item("r", name, { r: "1000" }, i0, i1);
        item("a", `aMeter2-${name}`, {}, i1, x1);
        sources.push(() => undefined);
        readers.push(() => {
          res.current = round(meter, 3);
          res.voltage = round(v(i1) - v(i0), 2);
          const power = res.voltage * res.current;
          if (p.source === "Bulb.qml") res.light = power < BULB_MAX_POWER ? Math.min(1, power * 10) : 0;
        });
        break;
      }
      case "Switch1.qml": {
        if (!p.state.on) break;
        item("r", name, { r: "0" }, e(0), e(1));
        sources.push((i) => (res.current = i));
        break;
      }
      case "Switch2.qml": {
        const top = p.state.on ? "0" : "100000000";
        const bottom = p.state.on ? "100000000" : "0";
        item("r", `${name}-top`, { r: top }, e(0), e(1));
        if (top === "0") sources.push(() => undefined);
        item("r", `${name}-bottom`, { r: bottom }, e(0), e(2));
        if (bottom === "0") sources.push(() => undefined);
        break;
      }
      case "Rheostat.qml": {
        const wiper = p.state.wiper ?? 0;
        const topR = 1000 * wiper;
        const topTxt = String(topR);
        const bottomTxt = String(1000 - topR);
        const [x0, x1, x2] = [e(0), e(1), e(2)];
        const [i0, i1, i2] = [internal(), internal(), internal()];
        const m = [0, 0, 0];
        item("a", `aMeter1-${name}`, {}, x0, i0);
        sources.push((i) => (m[0] = i));
        item("r", name, { r: topTxt }, i0, i1);
        if (topTxt === "0") sources.push(() => undefined);
        item("r", `${name}-bottom`, { r: bottomTxt }, i1, i2);
        if (bottomTxt === "0") sources.push(() => undefined);
        item("a", `aMeter2-${name}`, {}, i1, x1);
        sources.push((i) => (m[1] = i));
        item("a", `aMeter3-${name}`, {}, i2, x2);
        sources.push((i) => (m[2] = i));
        const wired = (t: number) => wires.some((w) => (w.a.id === p.id && w.a.t === t) || (w.b.id === p.id && w.b.t === t));
        readers.push(() => {
          if (wired(0) && wired(2)) {
            res.voltage = round(v(i2) - v(i0), 2);
            res.current = round(m[0], 3);
          } else if (wired(0) && wired(1)) {
            res.voltage = round(v(i1) - v(i0), 2);
            res.current = round(m[1], 3);
          } else {
            res.voltage = round(v(i2) - v(i1), 2);
            res.current = round(m[2], 3);
          }
        });
        break;
      }
      case "RedLed.qml": {
        if (p.state.broken) break;
        const [x0, x1] = [e(0), e(1)];
        const [i0, i1] = [internal(), internal()];
        let source = 0;
        item("d", name, { area: "1" }, x0, i0);
        item("r", `resistor-${name}`, { r: "19" }, i0, i1);
        item("v", `vSource-${name}`, { value: "dc(1.84)" }, i1, x1);
        sources.push((i) => (source = i));
        readers.push(() => {
          res.ledPower = 1.84 * source;
          res.light = res.ledPower >= LED_THRESHOLD && res.ledPower < LED_MAX ? 1 : 0;
        });
        break;
      }
      default:
        node(p.id, 0);
    }
  }

  const ckt = new cktsim.Circuit();
  ckt.load_netlist(netlist);
  const solved = ckt.dc();
  if (ckt.GCWarning) return { warning: ckt.GCWarning, results };
  voltages = (solved ?? {}) as Record<string, number>;
  ckt.GCCurrentResults.forEach((i, k) => sources[k]?.(i));
  for (const r of readers) r();
  return { warning: "", results };
}

export interface AnalogLevel {
  inputComponentList: string[];
  playAreaComponentList: string[];
  determiningComponentsIndex: number[];
  answerKey: string[];
  wires: [number, number, number, number][];
  playAreaComponentPositionX: number[];
  playAreaComponentPositionY: number[];
  introMessage: (Translated | string)[];
}

/** checkComponentAnswer of one part. */
export function componentAnswer(p: APart, r: PartResult, levelIndex: number, retry: () => PartResult): string {
  switch (p.source) {
    case "Battery.qml":
      return r.connected >= 2 ? "batteryIn" : "";
    case "Bulb.qml":
      if (levelIndex === 7 && r.voltage > 0 && !p.state.broken) return "bulbIn";
      if (r.voltage === 10) return "bulbGlows";
      if (r.connected >= 2 && r.voltage < 10 && r.current > 0) return "bulbGlowsLess";
      if (r.connected >= 2 && p.state.broken) return "bulbBroken";
      return "";
    case "Resistor.qml":
      return r.current > 0 && r.connected >= 2 ? "resistorIn" : "";
    case "Rheostat.qml":
      if (r.connected >= 2 && r.current === 0.005 && r.voltage >= 0 && isEnds(p, r)) return "rheostatConst";
      return r.connected >= 2 && r.current > 0 ? "rheostatIn" : "";
    case "RedLed.qml":
      if (r.light === 1) return "redLedGlows";
      if (r.connected >= 2 && p.state.broken) return "redLedBroken";
      return r.connected >= 2 ? "redLedIn" : "";
    case "Switch1.qml": {
      // upstream turns an open switch on to test it
      if (!p.state.on && r.connected >= 2) {
        p.state.on = true;
        return retry().current !== 0 ? "switch1In" : "";
      }
      return p.state.on && r.connected >= 2 && r.current !== 0 ? "switch1In" : "";
    }
    default:
      return "";
  }
}

/** "rheostatConst" needs both extremities wired (set by the caller in `ends`). */
const isEnds = (_p: APart, r: PartResult & { ends?: boolean }) => r.ends !== false;

/** checkAnswer: every determining part gives the level's answer key. */
export function check(level: AnalogLevel, levelIndex: number, parts: APart[], wires: AWire[]): boolean {
  let sim = simulate(parts, wires);
  if (sim.warning) return levelIndex === 1;
  const det = level.determiningComponentsIndex.map((i) => parts[i]);
  const keys = det.map((p) => {
    const ends = p.source === "Rheostat.qml" && [0, 2].every((t) => wires.some((w) => (w.a.id === p.id && w.a.t === t) || (w.b.id === p.id && w.b.t === t)));
    const r = { ...sim.results.get(p.id)!, ends };
    return componentAnswer(p, r, levelIndex, () => {
      sim = simulate(parts, wires);
      return sim.results.get(p.id)!;
    });
  });
  if (!keys.length) return false;
  return keys.every((k, i) => k === level.answerKey[i]);
}
