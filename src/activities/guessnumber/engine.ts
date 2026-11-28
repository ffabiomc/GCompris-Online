// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/guessnumber/guessnumber.js: guess the
// number; the helicopter gets closer to the cave exit the closer the guess.

export interface GuessLevel {
  minNumber: number;
  maxNumber: number;
}

export class Guess {
  readonly target: number;
  steps: number[] = [];

  constructor(readonly level: GuessLevel, rnd: () => number = Math.random) {
    this.target = Math.floor(rnd() * (level.maxNumber - level.minNumber + 1) + level.minNumber);
  }

  /** "high", "low" or "found"; plus the helicopter offsets (diffX, diffY). */
  answer(value: number): { result: "high" | "low" | "found"; diffX: number; diffY: number } {
    this.steps.push(value);
    if (value === this.target) return { result: "found", diffX: 0, diffY: 0 };
    const diff = Math.min(1, Math.max(-1, (this.target - value) / this.target));
    return { result: value > this.target ? "high" : "low", diffX: Math.abs(diff), diffY: diff };
  }
}
