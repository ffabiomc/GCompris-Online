// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/digital_electricity: the parts'
// terminals (components/*.qml), what each part outputs, the propagation
// along the wires, and the answer checks of the tutorial levels
// (digital_electricity.js checkAnswer).

import type { TerminalDef } from "../../core/circuit";
import type { Translated } from "../../core/types";

export interface PartSpec {
  terminalSize: number;
  inputs: [number, number][];
  outputs: [number, number][];
}

const ys = (x: number, list: number[]): [number, number][] => list.map((y) => [x, y]);
const GATE: PartSpec = { terminalSize: 0.5, inputs: ys(0.04, [0.2, 0.8]), outputs: [[0.96, 0.5]] };
const SEVEN = [0.066, 0.211, 0.355, 0.5, 0.645, 0.789, 0.934];
const FOUR = [0.125, 0.375, 0.625, 0.875];

export const SPECS: Record<string, PartSpec> = {
  "Zero.qml": { terminalSize: 0.25, inputs: [], outputs: [[0.9, 0.5]] },
  "One.qml": { terminalSize: 0.25, inputs: [], outputs: [[0.9, 0.5]] },
  "DigitalLight.qml": { terminalSize: 0.25, inputs: [[0.1, 0.5]], outputs: [] },
  "AndGate.qml": GATE,
  "OrGate.qml": GATE,
  "NandGate.qml": GATE,
  "NorGate.qml": GATE,
  "XorGate.qml": GATE,
  "NotGate.qml": { terminalSize: 0.5, inputs: [[0.04, 0.5]], outputs: [[0.96, 0.5]] },
  "Switch.qml": { terminalSize: 0.5, inputs: [[0.04, 0.5]], outputs: [[0.96, 0.5]] },
  "Comparator.qml": { terminalSize: 0.25, inputs: ys(0.05, [0.25, 0.75]), outputs: ys(0.95, [0.13, 0.5, 0.87]) },
  "BCDToSevenSegment.qml": { terminalSize: 0.125, inputs: ys(0.05, FOUR), outputs: ys(0.95, SEVEN) },
  "SevenSegment.qml": { terminalSize: 0.125, inputs: ys(0.06, SEVEN), outputs: [] },
  "SignalGenerator.qml": { terminalSize: 0.25, inputs: [], outputs: [[0.94, 0.5]] },
  "BcdCounter.qml": { terminalSize: 0.125, inputs: [[0.07, 0.5]], outputs: ys(0.93, FOUR) },
};

/** Terminals in the editor's order: inputs, then outputs. */
export function terminals(source: string): TerminalDef[] {
  const s = SPECS[source];
  return [...s.inputs.map(([x, y]) => ({ x, y, type: "In" as const })), ...s.outputs.map(([x, y]) => ({ x, y, type: "Out" as const }))];
}

// BCDToSevenSegment's truth table: DCBA → abcdefg
export const BCD_TABLE: number[][] = [
  [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0],
  [0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0],
  [0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 1],
  [0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 1],
  [0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1],
  [0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1],
  [0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
  [1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1],
];

export interface DPart {
  id: number;
  source: string;
  /** Switch: on; SignalGenerator: value, periodIndex; BcdCounter: count, previous */
  state: { on?: boolean; value?: number; periodIndex?: number; count?: number; previous?: number };
}
export interface DWire {
  /** an output terminal (index among the part's terminals) */
  from: { id: number; t: number };
  /** an input terminal */
  to: { id: number; t: number };
}

/** Values of every terminal (inputs then outputs), by part id. */
export type Values = Map<number, number[]>;

const nIn = (p: DPart) => SPECS[p.source].inputs.length;

/** Outputs of one part from its inputs (updateOutput of each component). */
function outputs(p: DPart, ins: number[], connected: boolean[]): number[] {
  const [a = 0, b = 0] = ins;
  const both = connected[0] && connected[1];
  switch (p.source) {
    case "Zero.qml":
      return [0];
    case "One.qml":
      return [1];
    case "AndGate.qml":
      return [both ? a & b : 0];
    case "OrGate.qml":
      return [both ? a | b : 0];
    case "NandGate.qml":
      return [both ? Number(!(a & b)) : 0];
    case "NorGate.qml":
      return [both ? Number(!(a | b)) : 0];
    case "XorGate.qml":
      return [a ^ b];
    case "NotGate.qml":
      return [connected[0] ? Number(!a) : 0];
    case "Switch.qml":
      return [p.state.on ? a : 0];
    case "Comparator.qml":
      return [Number(a < b), Number(a === b), Number(a > b)];
    case "BCDToSevenSegment.qml": {
      const row = BCD_TABLE.find((r) => r.slice(0, 4).every((v, i) => v === ins[i]));
      return row ? row.slice(4) : [0, 0, 0, 0, 0, 0, 0];
    }
    case "SignalGenerator.qml":
      return [p.state.value ?? 0];
    case "BcdCounter.qml": {
      const c = p.state.count ?? 0;
      return [(c >> 3) & 1, (c >> 2) & 1, (c >> 1) & 1, c & 1];
    }
    default:
      return [];
  }
}

/**
 * Propagates the values along the wires until nothing changes. A BCD
 * counter counts once each time its input changes.
 */
export function evaluate(parts: DPart[], wires: DWire[]): Values {
  const values: Values = new Map(parts.map((p) => [p.id, new Array(SPECS[p.source].inputs.length + SPECS[p.source].outputs.length).fill(0)]));
  const connected = new Map(parts.map((p) => [p.id, new Array(nIn(p)).fill(false)]));
  for (const w of wires) connected.get(w.to.id)![w.to.t] = true;
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < 64; i++) {
      let changed = false;
      for (const p of parts) {
        const v = values.get(p.id)!;
        const n = nIn(p);
        const out = outputs(p, v.slice(0, n), connected.get(p.id)!);
        out.forEach((x, j) => {
          if (v[n + j] !== x) {
            v[n + j] = x;
            changed = true;
          }
        });
      }
      for (const w of wires) {
        const x = values.get(w.from.id)![w.from.t];
        const to = values.get(w.to.id)!;
        if (to[w.to.t] !== x) {
          to[w.to.t] = x;
          changed = true;
        }
      }
      if (!changed) break;
    }
    let counted = false;
    for (const p of parts)
      if (p.source === "BcdCounter.qml") {
        const input = values.get(p.id)![0];
        if ((p.state.previous ?? 0) !== input) {
          p.state.previous = input;
          p.state.count = ((p.state.count ?? 0) + 1) % 10;
          counted = true;
        }
      }
    if (!counted) break;
  }
  return values;
}

export interface TutorialLevel {
  inputComponentList: string[];
  playAreaComponentList: string[];
  determiningComponentsIndex: number[];
  wires: [number, number, number, number][];
  playAreaComponentPositionX: number[];
  playAreaComponentPositionY: number[];
  type: number;
  result?: number[];
  introMessage: (Translated | string)[];
}

export const PROBLEM = { lightTheBulb: 1, equation1Variable: 2, equation2Variables: 3, equation3Variables: 4, others: 5 };

/**
 * checkAnswer: the parts of the level are the first ones, in the order of
 * playAreaComponentList (part ids 1, 2, …). Switch states are restored.
 */
export function check(level: TutorialLevel, levelIndex: number, parts: DPart[], wires: DWire[]): boolean {
  const det = level.determiningComponentsIndex.map((i) => parts[i]);
  const lightOn = (light: DPart, v: Values) => v.get(light.id)![0] === 1;
  const trySwitches = (switches: DPart[], light: DPart, expected: (bits: number[]) => number) => {
    const saved = switches.map((s) => s.state.on);
    try {
      for (let i = 0; i < 1 << switches.length; i++) {
        const bits = switches.map((_, k) => (i >> (switches.length - 1 - k)) & 1);
        switches.forEach((s, k) => (s.state.on = bits[k] === 1));
        if (Number(lightOn(light, evaluate(parts, wires))) !== expected(bits)) return false;
      }
      return true;
    } finally {
      switches.forEach((s, k) => (s.state.on = saved[k]));
    }
  };
  switch (level.type) {
    case PROBLEM.lightTheBulb:
      return lightOn(det[0], evaluate(parts, wires));
    case PROBLEM.equation1Variable:
      return trySwitches([det[0]], det[1], ([a]) => Number(!a));
    case PROBLEM.equation2Variables:
    case PROBLEM.equation3Variables: {
      const n = level.type === PROBLEM.equation2Variables ? 2 : 3;
      return trySwitches(det.slice(0, n), det[det.length - 1], (bits) => level.result![bits.reduce((acc, b) => acc * 2 + b, 0)]);
    }
    default: {
      if (levelIndex === 10) return trySwitches([det[0]], det[1], ([a]) => a);
      const v = evaluate(parts, wires);
      const bcdIn = (p: DPart) => v.get(p.id)!.slice(0, 4).reduce((acc, b) => acc * 2 + b, 0);
      if (levelIndex === 25) return bcdIn(det[0]) === 6;
      if (levelIndex === 26) {
        const counter = det[0];
        const allWired = [0, 1, 2, 3, 4].every((t) => wires.some((w) => (t === 0 ? w.to.id === counter.id && w.to.t === 0 : w.from.id === counter.id && w.from.t === t)));
        if (!allWired) return false;
        return v.get(counter.id)!.slice(1, 5).reduce((acc, b) => acc * 2 + b, 0) === bcdIn(det[1]);
      }
      return false;
    }
  }
}

/** Signal generator periods: 1/4, 1/2, 1 and 2 seconds. */
export const PERIODS = [0.25, 0.5, 1, 2];
export const PERIOD_LABELS = ["1/4", "1/2", "1", "2"];
