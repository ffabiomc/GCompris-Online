// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/enumerate/enumerate.js: count each kind
// of fruit scattered on the screen.

import { shuffle } from "../../core/core";

export interface EnumerateLevel {
  subLevels: number;
  numberOfItemType: number;
  numberOfItemMax: number;
}

export const FRUITS = ["apple", "banana", "cherries", "grapes", "lemon", "orange", "peach", "pear", "plum", "strawberry", "watermelon"];

/** initSubLevel: for each kind, 1 to numberOfItemMax fruits. */
export function makeRound(level: EnumerateLevel, rnd: () => number = Math.random): { answers: Record<string, number>; items: string[] } {
  const kinds = shuffle([...FRUITS], rnd).slice(0, level.numberOfItemType);
  const answers: Record<string, number> = {};
  const items: string[] = [];
  for (const k of kinds) {
    const n = 1 + Math.floor(rnd() * level.numberOfItemMax);
    answers[k] = n;
    for (let i = 0; i < n; i++) items.push(k);
  }
  return { answers, items };
}
