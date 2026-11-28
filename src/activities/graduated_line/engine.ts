// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/graduated_line_read/graduated_line_read.js
// (no DOM). tick2number (graduated_line_read): write the number of the
// marked tick; number2tick (graduated_line_use): move the arrow to the tick.

import { shuffle } from "../../core/core";

export type LineMode = "tick2number" | "number2tick";

export interface LineRules {
  nbOfQuestions: number;
  fitLimits: boolean;
  range: [number, number];
  steps: number[];
  segments: number[];
  denominator?: number;
}

export interface Exercise {
  solution: number;
  step: number;
  nbSeg: number;
  start: number;
}

export interface Ruler {
  /** Tick values (integers; divide by the denominator to show them). */
  values: number[];
  /** 1, 2 or 3: thin, every tenth, ends. */
  thickness: number[];
  solution: number;
  /** number2tick: where the arrow starts. */
  cursor: number;
}

const randInt = (max: number, rand: () => number) => Math.floor(rand() * max);

function createExercise(i: number, rules: LineRules, s: number, rand: () => number): Exercise {
  const step = rules.steps[s];
  let nbSeg: number;
  let maxOffset = 0;
  if (rules.fitLimits) nbSeg = Math.floor((rules.range[1] - rules.range[0]) / step) + 1;
  else {
    nbSeg = 1 + rules.segments[0] + randInt(1 + rules.segments[1] - rules.segments[0], rand);
    while (rules.range[1] - nbSeg * step < 0) nbSeg--;
    maxOffset = rules.range[1] - (nbSeg - 1) * step;
  }
  const solution = rules.fitLimits ? 1 + (i % (nbSeg - 2)) : randInt(nbSeg - 2, rand) + 1;
  return { solution, step, nbSeg, start: rules.range[0] + randInt(maxOffset, rand) };
}

export class GraduatedLine {
  exercises: Exercise[] = [];
  private count = 0;

  constructor(
    readonly rules: LineRules,
    readonly mode: LineMode,
    private rand: () => number = Math.random,
  ) {
    rules.steps.forEach((step, s) => {
      const ticks = Math.floor((rules.range[1] - rules.range[0]) / step) - 1;
      for (let i = 0; i < ticks; i++) this.exercises.push(createExercise(i, rules, s, rand));
    });
  }

  get denominator(): number {
    return this.rules.denominator || 1;
  }

  /** buildRuler upstream: the next exercise, reshuffled after each round. */
  next(): Ruler {
    if (this.count % this.exercises.length === 0) this.exercises = shuffle(this.exercises, this.rand);
    const exo = this.exercises[this.count % this.exercises.length];
    this.count++;
    const thickStep = Math.max(10, Math.floor(this.rules.range[1] / 10));
    const values: number[] = [];
    const thickness: number[] = [];
    for (let i = 0, v = exo.start; i < exo.nbSeg; i++, v += exo.step) {
      values.push(v);
      thickness.push(i === 0 || i === exo.nbSeg - 1 ? 3 : v % thickStep === 0 ? 2 : 1);
    }
    return {
      values,
      thickness,
      solution: exo.solution,
      cursor: this.mode === "number2tick" ? randInt(exo.nbSeg - 2, this.rand) + 1 : exo.solution,
    };
  }

  /** Text of a value, with the locale's decimal separator. */
  format(value: number, decimal = "."): string {
    const v = value / this.denominator;
    return String(Number(v.toFixed(5))).replace(".", decimal);
  }

  /** Longest answer the child may type (maxSolutionSize upstream). */
  maxLength(ruler: Ruler): number {
    return this.format(ruler.values[ruler.solution]).length;
  }

  check(ruler: Ruler, answer: { typed?: string; tick?: number }): boolean {
    const want = ruler.values[ruler.solution];
    if (this.mode === "number2tick") return ruler.values[answer.tick ?? -1] === want;
    const typed = Number((answer.typed ?? "").replace(",", "."));
    return answer.typed !== "" && Math.round(typed * this.denominator * 1e5) === Math.round(want * 1e5);
  }
}
