// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/algorithm/algorithm.js: the answer row
// follows the same pattern as the model row, with other fruits; find the
// next ones.

import { shuffle } from "../../core/core";

export const IMAGES = ["apple", "banana", "cherries", "lemon", "orange", "pear", "pineapple", "plum"];
export const VISIBLE = 4;
export const SUBLEVELS = 3;

export const SAMPLES: number[][][] = [
  [[0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 1, 0, 0, 1, 1, 0], [1, 1, 0, 0, 0, 0, 1, 1], [1, 0, 0, 1, 0, 1, 1, 0]],
  [[0, 1, 2, 0, 1, 2, 0, 1], [0, 1, 2, 3, 0, 1, 2, 3], [0, 1, 2, 3, 3, 2, 1, 0], [0, 1, 2, 1, 0, 1, 2, 0]],
  [[0, 1, 2, 3, 1, 0, 0, 1], [0, 1, 2, 3, 0, 1, 0, 1], [0, 1, 2, 3, 1, 2, 1, 2], [0, 1, 2, 3, 2, 3, 2, 3]],
  [[0, 1, 2, 3, 0, 1, 2, 0], [0, 1, 2, 3, 1, 2, 3, 1], [0, 1, 2, 3, 2, 1, 3, 1], [0, 1, 2, 3, 3, 1, 2, 1]],
  [[0, 1, 2, 3, 1, 2, 3, 0], [0, 1, 2, 3, 2, 3, 0, 1], [0, 1, 2, 3, 3, 0, 1, 2], [0, 1, 2, 3, 3, 0, 1, 2]],
  [[0, 1, 2, 3, 3, 1, 2, 0], [0, 1, 2, 3, 0, 2, 1, 3], [0, 1, 2, 3, 2, 3, 1, 0], [0, 1, 2, 3, 2, 1, 3, 0]],
  [[0, 1, 2, 3, 3, 0, 1, 1], [0, 1, 2, 3, 2, 2, 3, 2], [0, 1, 2, 3, 1, 1, 0, 3], [0, 1, 2, 3, 1, 2, 3, 2]],
];

/** getImages: the pattern with a random substitution of fruits. */
export function substitute(pattern: number[], rnd: () => number = Math.random): string[] {
  const sub = shuffle([...IMAGES], rnd);
  return pattern.map((k) => sub[k]);
}

/** setUp: a model row and an answer row built from the same pattern. */
export function makeRound(level: number, rnd: () => number = Math.random) {
  const list = SAMPLES[level];
  const pattern = list[Math.floor(rnd() * list.length)];
  return { question: substitute(pattern, rnd), answer: substitute(pattern, rnd) };
}
