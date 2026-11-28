// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/learn_digits/learn_digits.js (logic only).
// Shared by learn_digits (digits) and learn_additions/learn_subtractions
// (operationMode: questions are operations such as "2 + 3").

export interface LearnDigitsDataset {
  questionsArray: string[];
  circlesModel: number;
  randomOrder: boolean;
}

/**
 * Value of a question. Upstream evaluates the string with eval(); here only
 * "a", "a + b" and "a - b" are accepted, which covers every upstream dataset.
 */
export function evaluateQuestion(text: string): number {
  const m = text.trim().match(/^(\d+)(?:\s*([+\-−])\s*(\d+))?$/);
  if (!m) throw new Error(`Unsupported question: ${text}`);
  const a = Number(m[1]);
  if (!m[2]) return a;
  const b = Number(m[3]);
  return m[2] === "+" ? a + b : a - b;
}

export class LearnDigitsRound {
  readonly total: number;
  solved = 0;
  private remaining: string[];
  private index = 0;

  constructor(
    readonly dataset: LearnDigitsDataset,
    private rand: () => number = Math.random,
  ) {
    this.remaining = dataset.questionsArray.slice();
    this.total = this.remaining.length;
    this.pick();
  }

  /** Chooses the next question (initQuestion upstream). */
  pick(): void {
    this.index = this.dataset.randomOrder ? Math.round(this.rand() * (this.remaining.length - 1)) : 0;
  }

  get questionText(): string {
    return this.remaining[this.index];
  }

  get question(): number {
    return evaluateQuestion(this.questionText);
  }

  get done(): boolean {
    return this.solved >= this.total;
  }

  /** Checks the number of filled circles. A solved question is removed. */
  submit(answer: number): boolean {
    if (answer !== this.question) return false;
    this.solved++;
    this.remaining.splice(this.index, 1);
    return true;
  }
}
