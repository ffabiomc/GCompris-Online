// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/solar_system/solar_system.js: questions
// about the Sun and the planets; learning mode follows the closeness meter,
// assessment mode scores 20 to 24 random questions.

import { shuffle } from "../../core/core";

export interface Question<T = unknown> {
  question: T;
  options: T[];
  closeness: number[];
  hintProvided: boolean;
}

export interface Body<T = unknown> {
  realImg: string;
  bodyName: T;
  bodySize: number;
  temperatureHint?: T;
  lengthOfYearHint?: T;
  levels: Question<T>[];
}

export interface Option<T> {
  value: T;
  closeness: number;
}

/** The 4 options of a question, shuffled. */
export const options = <T>(q: Question<T>, rnd: () => number = Math.random): Option<T>[] =>
  shuffle(
    q.options.map((value, i) => ({ value, closeness: q.closeness[i] })),
    rnd,
  );

/** startAssessmentMode / appendAndAddQuestion / nextSubLevel(true). */
export class Assessment<T> {
  all: Question<T>[];
  queue: Question<T>[];
  total = 20;
  asked = 0;
  correct = 0;

  constructor(bodies: Body<T>[], rnd: () => number = Math.random) {
    this.all = shuffle(
      bodies.flatMap((b) => b.levels),
      rnd,
    );
    this.queue = this.all.slice(0, 20);
  }

  /** The next question, or null at the end (restartAssessmentMessage). */
  next(): Question<T> | null {
    if (this.asked >= this.total) return null;
    this.asked++;
    return this.queue[0];
  }

  answer(right: boolean): void {
    if (right) {
      this.queue.shift();
      this.correct++;
      return;
    }
    this.queue.push(this.queue.shift()!);
    if (this.total < 24) {
      this.queue.push(this.all[this.total]);
      this.total += 2;
    } else if (this.correct) this.correct--;
  }

  /** The progress bar: the percentage of right answers, to one decimal. */
  get percentage(): number {
    return Math.round((this.correct / this.total) * 1000) / 10;
  }
}
