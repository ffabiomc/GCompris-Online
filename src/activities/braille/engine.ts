// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream braille_alphabets (BrailleChar.qml, braille_alphabets.js),
// braille_fun (braille_fun.js) and louis-braille (ReorderList.qml). No DOM.

import { shuffle } from "../../core/core";

/** Dots of a cell, numbered 1-3 down the left column and 4-6 down the right. */
export const LETTERS: Record<string, number[]> = {
  A: [1], B: [1, 2], C: [1, 4], D: [1, 4, 5], E: [1, 5],
  F: [1, 2, 4], G: [1, 2, 4, 5], H: [1, 2, 5], I: [2, 4],
  J: [2, 4, 5], K: [1, 3], L: [1, 2, 3], M: [1, 3, 4],
  N: [1, 3, 4, 5], O: [1, 3, 5], P: [1, 2, 3, 4], Q: [1, 2, 3, 4, 5],
  R: [1, 2, 3, 5], S: [2, 3, 4], T: [2, 3, 4, 5], U: [1, 3, 6],
  V: [1, 2, 3, 6], W: [2, 4, 5, 6], X: [1, 3, 4, 6], Y: [1, 3, 4, 5, 6],
  Z: [1, 3, 5, 6],
};

export const NUMBERS: Record<string, number[]> = {
  "+": [3, 4, 6], "-": [3, 6], "*": [1, 6], "/": [3, 4],
  "#": [3, 4, 5, 6], "1": [1], "2": [1, 2], "3": [1, 4], "4": [1, 4, 5],
  "5": [1, 5], "6": [1, 2, 4], "7": [1, 2, 4, 5], "8": [1, 2, 5],
  "9": [2, 4], "0": [2, 4, 5],
};

export const isLetter = (c: string) => c >= "A" && c <= "Z";

export function dotsOf(c: string): number[] {
  return (isLetter(c) ? LETTERS : NUMBERS)[c] ?? [];
}

/** The character a set of raised dots makes ("" if none). */
export function charOf(dots: Iterable<number>, letters: boolean): string {
  const key = [...dots].sort((a, b) => a - b).join();
  for (const [c, d] of Object.entries(letters ? LETTERS : NUMBERS)) if (d.join() === key) return c;
  return "";
}

/** The two rows of the chart (BrailleMap.qml): "" leaves a gap before W. */
export const CHART_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "X", "Y", "Z", "", "", "", "", "W"];
export const CHART_NUMBERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "+", "-", "*", "/", "#"];

// ------------------------------------------------------ braille_alphabets
export interface AlphabetQuestion {
  /** "… the letter %1." */
  text: Record<string, string>;
  letter: string;
}

/** Each dataset is played twice: with the chart, then without it. */
export function alphabetLevel(index: number): { dataset: number; withChart: boolean; instruction: string } {
  const dataset = Math.floor(index / 2);
  const withChart = index % 2 === 0;
  const first = ["", "brSimilar", "brW", "brNumbers", ""];
  return { dataset, withChart, instruction: withChart ? first[dataset] ?? "" : "brHarder" };
}

// ------------------------------------------------------------ braille_fun
const SET = Object.keys(LETTERS);

/** Level n (0-2): one question per letter, each followed by n random letters. */
export function funQuestions(level: number, rand: () => number = Math.random): string[] {
  return SET.map((c) => {
    let q = c;
    for (let i = 0; i < level; i++) q += SET[Math.floor(rand() * SET.length)];
    return q;
  });
}

// ----------------------------------------------------------- louis-braille
/** The events shuffled, then reordered by "select a line, then its target". */
export class Reorder {
  order: number[];
  selected = -1;

  constructor(count: number, rand: () => number = Math.random) {
    this.order = shuffle([...Array(count).keys()], rand);
    // Never start already sorted.
    if (count > 1 && this.done) [this.order[0], this.order[1]] = [this.order[1], this.order[0]];
  }

  /** Clicking a line selects it, or moves the selected line there. */
  click(index: number): void {
    if (this.selected === -1) this.selected = index;
    else if (this.selected === index) this.selected = -1;
    else {
      const [item] = this.order.splice(this.selected, 1);
      this.order.splice(index, 0, item);
      this.selected = -1;
    }
  }

  placed(index: number): boolean {
    return this.order[index] === index;
  }

  get done(): boolean {
    return this.order.every((v, i) => v === i);
  }
}
