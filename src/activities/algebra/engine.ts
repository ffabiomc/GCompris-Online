// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/algebra_by/algebra.js (game logic only, no UI).
// Shared by algebra_plus, algebra_minus, algebra_by and algebra_div.

import { shuffle } from "../../core/core";

export const Operator = {
  PLUS: "+",
  MINUS: "−",
  TIMES: "×",
  DIVIDE: "∕",
} as const;
export type Operator = (typeof Operator)[keyof typeof Operator];

/** One dataset entry of a level (see the comment at the top of upstream algebra.js). */
export interface AlgebraDataset {
  randomOperands?: boolean;
  numberSubLevels?: number;
  min?: number;
  max?: number;
  limit?: number;
  shuffle?: boolean;
  operands?: { first: number; second: number }[];
}

export type Question = [number, number];
type Rand = () => number;

export function randomInRange(min: number, max: number, rand: Rand = Math.random): number {
  return Math.floor(min + rand() * (max - min + 1));
}

export function getAnswer(op: Operator, a: number, b: number): number {
  switch (op) {
    case Operator.PLUS:
      return a + b;
    case Operator.MINUS:
      return a - b;
    case Operator.TIMES:
      return a * b;
    case Operator.DIVIDE:
      return a / b;
  }
}

/** Random operands for the operator: subtraction never goes negative, division is always exact. */
export function getOperands(op: Operator, min: number, max: number, rand: Rand = Math.random): Question {
  switch (op) {
    case Operator.MINUS: {
      const left = randomInRange(min, max, rand);
      return [left, randomInRange(min, left, rand)];
    }
    case Operator.DIVIDE: {
      // Upstream datasets use min >= 1; guard against a zero divisor anyway.
      const right = randomInRange(Math.max(1, min), Math.max(1, max), rand);
      return [right * randomInRange(min, max, rand), right];
    }
    default:
      return [randomInRange(min, max, rand), randomInRange(min, max, rand)];
  }
}

/** Builds the questions of one level, like initLevel() upstream. */
export function buildQuestions(dataset: AlgebraDataset, op: Operator, rand: Rand = Math.random): Question[] {
  let questions: Question[];
  const fixed = !dataset.randomOperands && Array.isArray(dataset.operands);
  if (fixed) {
    questions = dataset.operands!.map((o) => [o.first, o.second]);
  } else {
    const min = dataset.min ?? 0;
    const max = dataset.max ?? 10;
    const limit = dataset.limit ?? 0;
    const count = dataset.numberSubLevels || 10;
    questions = [];
    for (let i = 0; i < count; i++) {
      let q: Question;
      let tries = 0;
      do {
        q = getOperands(op, min, max, rand);
      } while (limit !== 0 && getAnswer(op, q[0], q[1]) > limit && ++tries < 1000);
      questions.push(q);
    }
  }
  return !fixed || dataset.shuffle ? shuffle(questions, rand) : questions;
}

/**
 * State of one level. A wrong answer sends the question to the back of the
 * queue (circularShiftElements upstream); the level is won once every
 * question has been answered correctly.
 */
export class AlgebraRound {
  readonly total: number;
  solved = 0;
  private queue: Question[];

  constructor(
    readonly op: Operator,
    questions: Question[],
  ) {
    this.queue = questions.slice();
    this.total = questions.length;
  }

  get current(): Question {
    return this.queue[0];
  }

  get result(): number {
    return getAnswer(this.op, ...this.current);
  }

  get done(): boolean {
    return this.solved >= this.total;
  }

  /** Checks the answer and moves on to the next question. Returns whether it was right. */
  submit(answer: number): boolean {
    const correct = answer === this.result;
    const q = this.queue.shift()!;
    if (correct) this.solved++;
    else this.queue.push(q);
    return correct;
  }
}
