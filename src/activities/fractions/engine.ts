// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/fractions_create/fractions_create.js and
// ChartDisplay.checkAnswer (no DOM). Shared by fractions_create (select the
// parts) and fractions_find (write the represented fraction).

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export type FractionsMode = "selectPie" | "findFraction";

export interface SubLevel {
  chartType: "pie" | "rectangle";
  numerator?: number;
  denominator?: number;
  instruction?: Translated;
  fixedNumerator?: boolean;
  fixedDenominator?: boolean;
  random?: boolean;
  maxFractions?: number;
}

export interface FractionsLevel {
  shuffle?: boolean;
  subLevels: SubLevel[];
}

export interface Question {
  chartType: "pie" | "rectangle";
  numerator: number;
  denominator: number;
  instruction?: Translated;
  /** Find mode: the child sets these (the other one is given). */
  editNumerator: boolean;
  editDenominator: boolean;
  /** Number of pies or squares drawn. */
  charts: number;
}

export function subLevelsOf(level: FractionsLevel, rand: () => number = Math.random): SubLevel[] {
  return level.shuffle ? shuffle([...level.subLevels], rand) : level.subLevels;
}

export function makeQuestion(s: SubLevel, mode: FractionsMode, previous: { n: number; d: number } | null, rand: () => number = Math.random): Question {
  let numerator = s.numerator ?? 1;
  let denominator = s.denominator ?? 2;
  if (s.random) {
    const max = s.maxFractions ?? 1;
    do {
      denominator = Math.floor(rand() * (12 - 2) + 2);
      numerator = Math.floor(rand() * (max * denominator - 1) + 1);
    } while (previous && previous.n === numerator && previous.d === denominator);
  }
  return {
    chartType: s.chartType,
    numerator,
    denominator,
    instruction: s.instruction,
    editNumerator: mode === "findFraction" && !s.fixedNumerator,
    editDenominator: mode === "findFraction" && !s.fixedDenominator,
    charts: Math.max(1, Math.ceil(numerator / denominator)),
  };
}

/** Select mode: count of selected parts; find mode: any equivalent fraction. */
export function checkAnswer(q: Question, mode: FractionsMode, answer: { selected?: number; numerator?: number; denominator?: number }): boolean {
  if (mode === "selectPie") return answer.selected === q.numerator;
  const n = answer.numerator ?? 0;
  const d = answer.denominator ?? 0;
  return d !== 0 && n * q.denominator === q.numerator * d;
}
