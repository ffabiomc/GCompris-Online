// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/crane/crane.js: move the items with the
// crane so the board looks like the model.

import { shuffle } from "../../core/core";

export interface CraneSub {
  isWord: boolean;
  images?: string[];
  word?: string;
  wordLength?: number;
  showGrid: boolean;
  inLine: boolean;
  rows: number;
  columns: number;
}

export const FALLBACK: Record<number, string[]> = {
  3: "cat;dog;win;red;yes;big;box;air;arm;car;bus;fun;day;eat;hat;leg;ice;old;egg".split(";"),
  4: "blue;best;good;area;bell;coat;easy;farm;food;else;girl;give;hero;help;hour;sand;song".split(";"),
  5: "happy;child;white;apple;brown;truth;fresh;green;horse;hotel;house;paper;shape;shirt;study".split(";"),
};

/** sanitizeWordList: words of at most `size` letters a–z, else the fallback. */
export function sanitize(words: string[], size: number): string[] {
  const list = [...words];
  const fallback = FALLBACK[size];
  for (let i = 0; i < list.length; i++) {
    if ([...list[i]].length <= size && /^[a-z]*$/.test(list[i])) continue;
    if (fallback[i] !== undefined) list[i] = fallback[i];
    else list.splice(i--, 1);
  }
  return list;
}

/** setModelImage: the images at random places on the board and on the model. */
export function imageBoards(sub: CraneSub, rnd: () => number = Math.random): { board: string[]; model: string[] } {
  const n = sub.rows * sub.columns;
  const images = shuffle([...(sub.images ?? [])], rnd);
  const place = () => {
    const cells = Array<string>(n).fill("");
    const spots = shuffle(Array.from({ length: n }, (_, i) => i), rnd);
    images.forEach((img, i) => (cells[spots[i]] = img));
    return cells;
  };
  return { board: place(), model: place() };
}

/** setModelWord: the word on one line of the model, its letters spread on the board. */
export function wordBoards(sub: CraneSub, word: string, letter: (c: string) => string, rnd: () => number = Math.random): { board: string[]; model: string[] } {
  const n = sub.rows * sub.columns;
  const model = Array<string>(n).fill("");
  const row = Math.floor(rnd() * sub.rows);
  let col = Math.floor(rnd() * sub.columns);
  if (sub.columns - col - word.length < 0) col -= Math.abs(sub.columns - col - word.length);
  [...word].forEach((c, i) => (model[row * sub.columns + col + i] = letter(c)));
  return { board: shuffle([...model], rnd), model };
}

export type Dir = "left" | "right" | "up" | "down";

export class Board {
  initial: number[];
  selected: number;

  constructor(
    public cells: string[],
    public columns: number,
  ) {
    this.initial = cells.map((c, i) => (c ? i : -1));
    this.selected = cells.findIndex((c) => c);
  }

  /** move: the cell the selected item goes to, or -1. */
  target(dir: Dir): number {
    const s = this.selected;
    const c = this.columns;
    const to = dir === "left" && s % c !== 0 ? s - 1 : dir === "right" && (s + 1) % c !== 0 ? s + 1 : dir === "up" && s > c - 1 ? s - c : dir === "down" && s < this.cells.length - c ? s + c : -1;
    return to >= 0 && !this.cells[to] ? to : -1;
  }

  move(dir: Dir): number {
    const to = this.target(dir);
    if (to < 0) return -1;
    const s = this.selected;
    [this.cells[to], this.cells[s]] = [this.cells[s], ""];
    [this.initial[to], this.initial[s]] = [this.initial[s], -1];
    this.selected = to;
    return to;
  }

  /** getNextIndex: the item with the next initial index (in a cycle). */
  next(): number {
    const index = this.initial[this.selected];
    let bigger = -1;
    let smallest = -1;
    let min = Infinity;
    let min2 = Infinity;
    this.initial.forEach((v, i) => {
      if (index < v && v < min) [min, bigger] = [v, i];
      if (v >= 0 && v < min2) [min2, smallest] = [v, i];
    });
    this.selected = bigger !== -1 ? bigger : smallest;
    return this.selected;
  }

  solved(model: string[]): boolean {
    return this.cells.every((c, i) => c === model[i]);
  }
}

/** gesture: a swipe of the board. */
export function gestureDir(dx: number, dy: number, sensitivity = 80): Dir | null {
  if (Math.abs(dx) <= 40 && Math.abs(dy) <= 40) return null;
  if (dx > 30 && Math.abs(dy) < sensitivity) return "right";
  if (dx < -30 && Math.abs(dy) < sensitivity) return "left";
  if (Math.abs(dx) < sensitivity && dy > 30) return "down";
  if (Math.abs(dx) < sensitivity && dy < 30) return "up";
  return null;
}
