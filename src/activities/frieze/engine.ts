// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/frieze/frieze.js: copy (or complete, or
// remember) a frieze made by repeating a pattern of tokens.

import { shuffle } from "../../core/core";

export interface FriezeSubLevel {
  count: number;
  /** [shape, colour, size] indices, from 1. */
  tokens: [number, number, number][];
  patLength: number;
}

export interface FriezeLevel {
  title: Record<string, string> | string;
  hidden: boolean;
  shuffle: boolean;
  /** How many tokens of the solution are visible. */
  shown: number;
  duplicate?: boolean;
  subLevels: FriezeSubLevel[];
}

export const SHAPES = ["s", "t", "c", "f"];
export const COLORS = ["R", "G", "B", "Y"];
export const SIZES = ["b", "s"];
export const EMPTY = "eBb";

/** addPattern: every pattern of `depth` letters using letters in order of first use. */
function addPattern(patterns: string[], str: string, limit: number, depth: number) {
  const len = str.length;
  if (len === depth) {
    patterns.push(str);
    return;
  }
  let newStr = `${str}A`;
  for (let j = 0; j <= limit; j++) {
    addPattern(patterns, newStr, j, depth);
    if (j === 0) limit++;
    const code = newStr.charCodeAt(len);
    newStr = newStr.slice(0, len) + String.fromCharCode(code + 1);
  }
}

/** Patterns never repeating a token consecutively (cyclically). */
function noDuplicate(patterns: string[]): string[] {
  return patterns.filter((p) => [...p].every((c, i) => c !== p[(i + 1) % p.length]));
}

const tokenPatterns: Record<number, string[]> = {};
const noDupPatterns: Record<number, string[]> = {};
for (let depth = 2; depth < 9; depth++) {
  const patterns: string[] = [];
  addPattern(patterns, "A", 0, depth);
  patterns.shift(); // AAAA…
  tokenPatterns[depth] = patterns;
  noDupPatterns[depth] = noDuplicate(patterns);
}

export function patterns(depth: number, duplicate: boolean): string[] {
  return (duplicate ? tokenPatterns : noDupPatterns)[depth] ?? [];
}

/** createFrieze: the tokens to pick from and the solution. */
export function createFrieze(level: FriezeLevel, sub: FriezeSubLevel, rnd: () => number = Math.random): { tokens: string[]; solution: string[] } {
  const shapes = shuffle([...SHAPES], rnd);
  const colors = shuffle([...COLORS], rnd);
  const tokens = sub.tokens.map(([s, c, z]) => shapes[s - 1] + colors[c - 1] + SIZES[z - 1]);
  const list = patterns(sub.patLength, Boolean(level.duplicate));
  const pattern = list[Math.floor(rnd() * list.length)];
  const solution: string[] = [];
  while (solution.length < sub.count) for (const ch of pattern) solution.push(tokens[ch.charCodeAt(0) - 65]);
  solution.length = sub.count;
  return { tokens: shuffle([...tokens], rnd), solution };
}
