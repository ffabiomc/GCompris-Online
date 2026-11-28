// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/categorization/categorization.js: put the
// items of the category on the right and the others on the left.

import { shuffle } from "../../core/core";

export interface CategoryLesson {
  instructions: Record<string, string> | string;
  image: string;
  maxNumberOfGood: number;
  maxNumberOfBad: number;
  prefix: string;
  good: string[];
  bad: string[];
}

export interface Category {
  name: Record<string, string> | string;
  image: string;
  content: CategoryLesson[];
}

export interface CatItem {
  image: string;
  isRight: boolean;
}

/** getCategoryLevels: the first good and bad images, shuffled together. */
export function lessonItems(l: CategoryLesson, rnd: () => number = Math.random): CatItem[] {
  const good = l.good.slice(0, Math.min(l.good.length, l.maxNumberOfGood)).map((g) => ({ image: l.prefix + g, isRight: true }));
  const bad = l.bad.slice(0, Math.min(l.bad.length, l.maxNumberOfBad)).map((b) => ({ image: l.prefix + b, isRight: false }));
  return shuffle([...good, ...bad], rnd);
}

/** allPlaced: how many items are in the right zone. */
export function countCorrect(items: CatItem[], zones: ("left" | "right" | null)[]): number {
  return items.filter((it, i) => zones[i] === (it.isRight ? "right" : "left")).length;
}
