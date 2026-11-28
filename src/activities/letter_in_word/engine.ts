// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/letter-in-word/letter-in-word.js: the
// plane brings a letter; select every word containing it.

import { shuffle } from "../../core/core";

/** generateQuestions: the 10 most frequent characters (spaces excluded), shuffled. */
export function letterQuestions(words: string[], rnd: () => number = Math.random): string[] {
  const freq = new Map<string, number>();
  for (const w of words) for (const c of w) if (c !== " ") freq.set(c, (freq.get(c) ?? 0) + 1);
  const sorted = [...freq].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c]) => c);
  return shuffle(sorted, rnd);
}

/** checkAnswer: exactly the words containing the letter are selected. */
export function allCorrect(words: string[], selected: boolean[], letter: string): boolean {
  return words.every((w, i) => w.includes(letter) === selected[i]);
}
