// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/magic-hat-minus/magic-hat.js (no DOM).
// Shared by magic-hat-minus and magic-hat-plus.

export type HatMode = "minus" | "plus";

export interface HatLevel {
  maxResultPerRow?: number;
  minStars?: number[];
  maxStars?: number[];
  useDifferentStars?: boolean;
  useCoefficients?: boolean;
  multiplier?: number;
  rowCoefficients?: number[];
}

export interface HatQuestion {
  /** Stars of each row before the hat (first operand). */
  stars: number[];
  /** Stars taken out (minus) or added (plus) on each row. */
  change: number[];
  /** Stars to count on each row. */
  result: number[];
  useDifferentStars: boolean;
  coefficients: boolean;
  questionCoefficients: number[];
  answerCoefficients: number[];
  /** Answer rows shown. */
  answerRows: boolean[];
}

export function randomInt(min: number, max: number, rand: () => number = Math.random): number {
  return Math.floor(rand() * (max - min + 1) + min);
}

export function makeQuestion(level: HatLevel, mode: HatMode, rand: () => number = Math.random): HatQuestion {
  const firstMin = mode === "minus" ? 2 : 1;
  const modeMax = mode === "minus" ? 10 : 9;
  let maxResultPerRow = 10;
  let minStars: number[];
  let maxStars: number[];
  let useDifferentStars = false;
  const coefficients = Boolean(level.useCoefficients);
  let questionCoefficients = [1, 1, 1];
  let answerCoefficients = [1, 1, 1];

  if (!coefficients) {
    maxResultPerRow = level.maxResultPerRow ?? 10;
    minStars = [...(level.minStars ?? [firstMin, 0, 0])];
    maxStars = [...(level.maxStars ?? [firstMin, 0, 0])];
    useDifferentStars = Boolean(level.useDifferentStars);
    maxStars[0] = Math.max(maxStars[0], firstMin);
    minStars[0] = Math.max(minStars[0], firstMin);
    for (let i = 0; i < maxStars.length; i++) {
      maxStars[i] = Math.min(maxStars[i], modeMax);
      if (mode === "plus" && maxResultPerRow <= maxStars[i]) maxResultPerRow = maxStars[i] + 1;
    }
    for (let i = 0; i < minStars.length; i++) minStars[i] = Math.min(minStars[i], modeMax, maxStars[i]);
    maxResultPerRow = Math.min(maxResultPerRow, 10);
  } else {
    const multiplier = level.multiplier ?? 1;
    const rows = [...(level.rowCoefficients ?? [1, 0, 0])];
    rows[0] = Math.max(rows[0], 1);
    maxStars = [modeMax, modeMax, modeMax];
    minStars = [firstMin, 1, 1];
    for (let i = 1; i < 3; i++)
      if (rows[i] === 0) {
        maxStars[i] = 0;
        minStars[i] = 0;
      }
    questionCoefficients = rows.map((r) => r * multiplier);
    answerCoefficients = [multiplier, multiplier * 5, multiplier * 10];
  }

  const stars = [0, 1, 2].map((i) => (i === 0 || maxStars[i] > 0 ? randomInt(minStars[i], maxStars[i], rand) : 0));
  const change = stars.map((n, i) => {
    if (n === 0) return 0;
    if (mode === "minus") {
      const diff = n - maxResultPerRow;
      // The first row never ends empty.
      return randomInt(Math.max(1, diff), i === 0 ? n - 1 : n, rand);
    }
    return randomInt(1, maxResultPerRow - n, rand);
  });
  const result = stars.map((n, i) => (mode === "minus" ? n - change[i] : n + change[i]));
  return {
    stars,
    change,
    result,
    useDifferentStars,
    coefficients,
    questionCoefficients,
    answerCoefficients,
    answerRows: stars.map((n) => n > 0 || coefficients),
  };
}

/** verifyAnswer upstream: `selected` is the number of stars lit on each answer row. */
export function verify(q: HatQuestion, selected: number[]): boolean {
  if (q.useDifferentStars) return selected.every((n, i) => n === q.result[i]);
  const total = (rows: number[], c: number[]) => rows.reduce((s, n, i) => s + n * c[i], 0);
  return total(selected, q.answerCoefficients) === total(q.result, q.questionCoefficients);
}
