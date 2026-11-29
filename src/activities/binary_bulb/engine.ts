// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/binary_bulb/binary_bulb.js: switch on the
// bulbs whose values add up to the number.

import { shuffle } from "../../core/core";

export interface BulbLevel {
  shuffle?: boolean;
  random?: boolean;
  bulbCount: number;
  numbersToBeConverted?: number[];
  numberSubLevels?: number;
  enableHelp: boolean;
  bulbValueVisible: boolean;
}

/** initLevel: the numbers to convert. */
export function levelNumbers(l: BulbLevel, rnd: () => number = Math.random): number[] {
  let list: number[];
  if (l.random) {
    const max = 2 ** l.bulbCount - 1;
    list = Array.from({ length: l.numberSubLevels ?? 5 }, () => Math.floor(rnd() * max) + 1);
  } else list = [...(l.numbersToBeConverted ?? [])];
  return l.shuffle ? shuffle(list, rnd) : list;
}

/** Bulb values from left to right: 2^(n-1) … 1. */
export function bulbValues(n: number): number[] {
  return Array.from({ length: n }, (_, i) => 2 ** (n - 1 - i));
}

export function total(on: boolean[], n: number): number {
  const v = bulbValues(n);
  return on.reduce((a, b, i) => a + (b ? v[i] : 0), 0);
}
