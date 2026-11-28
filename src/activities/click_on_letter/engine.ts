// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/click_on_letter/click_on_letter.js (no DOM):
// a letter is said (or shown), the child clicks the carriage that has it.
// click_on_letter: lowercase; click_on_letter_up: uppercase.

import { shuffle } from "../../core/core";

export interface LetterLevel {
  level: number;
  questions: string;
  answers: string;
}

export const MAX_PER_LINE = 6;

/** Levels files are per locale; English is the default (as upstream). */
export function levelFiles(locale: string): string[] {
  const base = locale.split("@")[0];
  return [...new Set([`levels-${locale}.json`, `levels-${base}.json`, `levels-${base.split("_")[0]}.json`, "levels-en.json"])];
}

export function prepare(levels: LetterLevel[], upper: boolean, locale: string): LetterLevel[] {
  const tag = locale.split("@")[0].replace("_", "-");
  const change = (s: string) => (upper ? s.toLocaleUpperCase(tag) : s.toLocaleLowerCase(tag));
  return levels.filter((l) => l.questions && l.answers).map((l) => ({ ...l, questions: change(l.questions), answers: change(l.answers) }));
}

export class LetterRound {
  readonly questions: string[];
  readonly carriages: string[];
  index = 0;

  constructor(level: LetterLevel, rand: () => number = Math.random) {
    this.questions = shuffle(level.questions.split("|"), rand);
    this.carriages = shuffle(level.answers.split("|"), rand);
  }

  get current(): string {
    return this.questions[this.index];
  }

  answer(carriage: number): boolean {
    if (this.carriages[carriage] !== this.current) return false;
    this.index++;
    return true;
  }

  get done(): boolean {
    return this.index >= this.questions.length;
  }
}
