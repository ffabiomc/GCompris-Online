// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/gletters/gletters.js and core/Wordlist.qml
// (no DOM). Shared by gletters, wordsgame, smallnumbers and smallnumbers2.

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export type GlettersMode = "letter" | "word";

/** A level of a wordlist file (default-<locale>.json) or of a Data.qml dataset. */
export interface WordLevel {
  words: string[];
  /** Number of items to type (smallnumbers*, some wordlists); else all the words. */
  sublevels?: number | string;
  speed?: number;
  fallspeed?: number;
  objective?: Translated;
}

type Rand = () => number;

export interface Speeds {
  /** Fall duration factor: an item takes (height / 2) × speed / successRate ms to fall. */
  speed: number;
  /** Delay between two drops (ms). */
  fallSpeed: number;
  incSpeed: number;
  incFallSpeed: number;
  minSpeed: number;
  minFallSpeed: number;
}

/** start() + setSpeed() upstream, for a speed setting from 1 to 10 (default 10). */
export function speeds(mode: GlettersMode, levelIndex: number, level: WordLevel, setting: number): Speeds {
  const n = levelIndex + 1;
  const s = setting;
  if (mode === "letter") {
    return {
      speed: level.speed ?? 400 / s + Math.floor(800 / s / n),
      fallSpeed: level.fallspeed ?? Math.floor(60000 / s - (1000 / s) * n),
      incSpeed: s,
      incFallSpeed: 100 * s,
      // Upstream keeps the wordsgame defaults for the minimums in letter mode.
      minSpeed: 50,
      minFallSpeed: 3000,
    };
  }
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return {
    speed: level.speed ?? clamp(1500 / s - n * 2 * s, 1300 / s, 1500 / s),
    fallSpeed: level.fallspeed ?? clamp(90000 / s - n * 100 * s, 70000 / s, 90000 / s),
    incSpeed: s,
    incFallSpeed: 100 * s,
    minSpeed: 1300 / s,
    minFallSpeed: 70000 / s,
  };
}

/** setLevelData upstream (datasets): random items, never twice in a row unless only 2 choices. */
export function datasetItems(level: WordLevel, rand: Rand = Math.random): string[] {
  const count = Number(level.sublevels) || level.words.length;
  const out: string[] = [];
  let previous: string | undefined;
  for (let i = 0; i < count; i++) {
    let next: string;
    let tries = 0;
    do next = level.words[Math.floor(rand() * level.words.length)];
    while (level.words.length !== 2 && next === previous && new Set(level.words).size > 1 && ++tries < 100);
    out.push(next);
    previous = next;
  }
  return out;
}

/**
 * The words still to drop (Wordlist.randomWordList): getRandomWord takes
 * from the end, a missed word is put back at the front.
 */
export class WordQueue {
  private list: string[];

  constructor(words: string[], shuffled: boolean, rand: Rand = Math.random) {
    this.list = shuffled ? shuffle(words, rand) : words.slice();
  }

  next(): string | undefined {
    return this.list.pop();
  }

  putBack(word: string): void {
    this.list.unshift(word);
  }

  get size(): number {
    return this.list.length;
  }
}

/** A falling item being typed (checkMatch in FallingWord.qml). */
export class Typing {
  matched = 0;

  constructor(readonly text: string) {}

  /** The typed character must be the next one; a mistake starts the word over. */
  check(c: string): boolean {
    if ([...this.text][this.matched] === c) {
      this.matched++;
      return true;
    }
    this.matched = 0;
    return false;
  }

  get done(): boolean {
    return this.matched === [...this.text].length;
  }
}

/** Keys of the on-screen keyboard: the letters used by the level, sorted, in up to 3 rows. */
export function keyboardRows(items: string[], mode: GlettersMode, locale: string): string[][] {
  const letters = new Set<string>();
  for (const item of items) for (const c of mode === "letter" ? [item] : [...item]) letters.add(c);
  const sorted = [...letters].sort((a, b) => a.localeCompare(b, locale.replace("_", "-")));
  if (sorted.length <= 10) return [sorted];
  const rows: string[][] = [];
  let offset = 0;
  for (let row = 0; offset < sorted.length; row++) {
    const cols = Math.ceil((sorted.length - offset) / (3 - row));
    rows.push(sorted.slice(offset, offset + cols));
    offset += cols;
  }
  return rows;
}

/** getDominoValues in Smallnumbers2.qml: two halves adding up to the number. */
export function dominoValues(n: number, rand: Rand = Math.random): [number, number] {
  const a = Math.floor(rand() * n);
  return [a, n - a];
}

export const ROMANS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
