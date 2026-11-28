// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/ordering_numbers/ordering.js (no DOM).
// Shared by ordering_numbers, ordering_alphabets and ordering_sentences.

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export type OrderingMode = "numbers" | "alphabets" | "sentences" | "chronology";

/** One upstream dataset entry. Translated strings are resolved with `tr` first. */
export interface RawOrderingLevel {
  mode?: "ascending" | "descending";
  instruction?: Translated;
  random?: boolean;
  minNumber?: number;
  maxNumber?: number;
  numberOfElementsToOrder?: number;
  values?: (number | string)[];
  /** alphabets: "a|b|c|..." (translated) */
  string?: Translated;
  /** sentences: one sentence per line, words separated by "|" (translated) */
  sentences?: Translated;
}

export interface OrderingLevel {
  mode?: "ascending" | "descending";
  instruction?: string;
  random?: boolean;
  minNumber?: number;
  maxNumber?: number;
  numberOfElementsToOrder?: number;
  values: string[];
}

/** start() upstream: sentences become one level each; alphabet strings are split. */
export function prepareLevels(raw: RawOrderingLevel[], mode: OrderingMode, tr: (t: Translated | undefined) => string): OrderingLevel[] {
  if (mode === "sentences") {
    return raw.flatMap((l) =>
      tr(l.sentences)
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => ({ values: s.split("|") })),
    );
  }
  return raw.map((l) => ({
    mode: l.mode,
    instruction: l.instruction ? tr(l.instruction) : undefined,
    random: l.random,
    minNumber: l.minNumber,
    maxNumber: l.maxNumber,
    numberOfElementsToOrder: l.numberOfElementsToOrder,
    values: mode === "alphabets" ? tr(l.string).split("|") : (l.values ?? []).map(String),
  }));
}

type Rand = () => number;

/** generateNumbers upstream: the expected order and a shuffled copy. */
export function generate(level: OrderingLevel, mode: OrderingMode, rand: Rand = Math.random): { expected: string[]; shuffled: string[] } {
  let items: string[];
  if (level.random) {
    const min = mode === "alphabets" ? 1 : level.minNumber!;
    const max = mode === "alphabets" ? level.values.length : level.maxNumber!;
    const wanted = Math.min(level.numberOfElementsToOrder ?? 5, max - min + 1);
    const picked = new Set<number>();
    while (picked.size < wanted) picked.add(min + Math.floor(rand() * (max - min + 1)));
    if (mode === "alphabets") {
      // Sort by the dataset order: alphabetical order is not Unicode order in every language.
      items = [...picked].sort((a, b) => a - b).map((i) => level.values[i - 1]);
    } else {
      items = [...picked].sort((a, b) => a - b).map(String);
    }
  } else {
    items = level.values.slice();
  }
  if (level.mode === "descending") items.reverse();
  return { expected: items, shuffled: shuffle(items, rand) };
}

/** checkOrder upstream: which positions are right. */
export function checkOrder(answer: string[], expected: string[]): boolean[] {
  return answer.map((v, i) => v === expected[i]);
}
