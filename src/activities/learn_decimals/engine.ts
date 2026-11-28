// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/learn_decimals/learn_decimals.js (no DOM).
// Shared by learn_decimals, learn_decimals_additions,
// learn_decimals_subtractions and learn_quantities.

import { shuffle } from "../../core/core";

export type DecimalsMode = "decimal" | "addition" | "subtraction" | "quantity";

export interface SubLevel {
  inputType: "range" | "fixed";
  minValue?: number;
  maxValue?: number;
  fixedValue?: number;
  firstNumber?: number;
  secondNumber?: number;
}

export interface DecimalsLevel {
  shuffle?: boolean;
  subLevels: SubLevel[];
}

/** Squares in a full bar: one bar is one unit, one square one tenth (or one orange). */
export const SQUARES = 10;

type Rand = () => number;

export function roundTenth(n: number): number {
  return Math.round((n + Number.EPSILON) * SQUARES) / SQUARES;
}

/** generateDecimalNumbers upstream. */
export function randomValue(min: number, max: number, mode: DecimalsMode, rand: Rand = Math.random): number {
  const v = rand() * (max - min) + min;
  return mode === "quantity" ? Math.round(v) : roundTenth(v);
}

export interface Question {
  first: number;
  second: number;
  /** What must be represented with bars (and typed, for additions and subtractions). */
  answer: number;
}

/**
 * displayDecimalNumberQuestion upstream: avoids repeating a first number
 * already asked in the level until every possibility was used.
 */
export class QuestionMaker {
  private asked: number[] = [];

  constructor(readonly mode: DecimalsMode) {}

  make(sub: SubLevel, rand: Rand = Math.random): Question {
    let first: number;
    let second = 0;
    if (sub.inputType === "fixed") {
      first = this.mode === "addition" || this.mode === "subtraction" ? sub.firstNumber! : sub.fixedValue!;
      second = sub.secondNumber ?? 0;
    } else {
      const min = sub.minValue!;
      let max = sub.maxValue!;
      // Additions: room is left for the second number.
      if (this.mode === "addition") max -= min;
      const step = this.mode === "quantity" ? 1 : 0.1;
      const possible = Math.max(1, Math.round((max - min) / step) + 1);
      if (this.asked.length >= possible) this.asked = [];
      let tries = 0;
      do first = randomValue(min, max, this.mode, rand);
      while (this.asked.includes(first) && ++tries < 50);
      if (this.mode === "addition") second = randomValue(min, sub.maxValue! - first, this.mode, rand);
      else if (this.mode === "subtraction") second = randomValue(min, sub.maxValue!, this.mode, rand);
    }
    if (this.mode === "subtraction" && first < second) [first, second] = [second, first];
    this.asked.push(first);
    const answer =
      this.mode === "addition"
        ? (first * SQUARES + second * SQUARES) / SQUARES
        : this.mode === "subtraction"
          ? (first * SQUARES - second * SQUARES) / SQUARES
          : first;
    return { first, second, answer: this.mode === "quantity" ? answer : roundTenth(answer) };
  }
}

export function subLevelOrder(level: DecimalsLevel, rand: Rand = Math.random): SubLevel[] {
  return level.shuffle ? shuffle(level.subLevels, rand) : level.subLevels.slice();
}

/** organizeDroppedBars upstream: squares regrouped into full bars of 10. */
export function bars(totalSquares: number): number[] {
  const out: number[] = [];
  for (let left = totalSquares; left > 0; left -= SQUARES) out.push(Math.min(SQUARES, left));
  return out;
}

/** Value shown by a number of squares. */
export function valueOf(squares: number, mode: DecimalsMode): number {
  return mode === "quantity" ? squares : squares / SQUARES;
}

export function toSquares(value: number, mode: DecimalsMode): number {
  return mode === "quantity" ? Math.round(value) : Math.round(value * SQUARES);
}

/** verifyNumberTyping upstream: "1,3" and "1.3" are both accepted. */
export function typedMatches(typed: string, answer: number): boolean {
  const v = parseFloat(typed.replace(",", "."));
  return !Number.isNaN(v) && Math.abs(v - answer) < 1e-9;
}
