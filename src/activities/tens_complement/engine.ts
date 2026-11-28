// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream tens_complement_find.js, tens_complement_use.js and
// tens_complement_swap.js (no DOM). find: complete a + ? = 10; use: split an
// addition as (a + ?) + ? to go through 10; swap/calculate: swap numbers so
// that each bracket makes 10 (calculate: then write the total).

import { shuffle } from "../../core/core";

export type TensMode = "find" | "use" | "swap" | "calculate";

/** A cell of an equation: a number, a sign, a slot to fill, or the total to type. */
export interface Token {
  kind: "num" | "sym" | "slot" | "input";
  value: string;
}

export interface Question {
  /** use: the addition shown above each answer row. */
  given: Token[][];
  rows: Token[][];
  cards: number[];
}

const rnd = (min: number, max: number, rand: () => number) => Math.floor(rand() * (max - min + 1)) + min;
const sym = (value: string): Token => ({ kind: "sym", value });
const num = (value: number | string): Token => ({ kind: "num", value: String(value) });
const slot = (): Token => ({ kind: "slot", value: "" });

// ------------------------------------------------------------------- find
export interface FindLevel {
  randomValues?: boolean;
  numberOfSubLevels?: number;
  numberOfAdditions?: number;
  numberOfExtraCards?: number;
  findBothNumbers?: boolean;
  shuffleOperands?: boolean;
  shuffleOperand?: boolean;
  minimumFirstValue?: number;
  maximumFirstValue?: number;
  shuffle?: boolean;
  values?: { firstOperands: number[]; extraCards?: number[] }[];
}

export function findSubLevels(l: FindLevel): number {
  return l.randomValues ? (l.numberOfSubLevels ?? 5) : (l.values?.length ?? 0);
}

export function findQuestion(l: FindLevel, sub: number, rand: () => number = Math.random): Question {
  const rows: Token[][] = [];
  const cards: number[] = [];
  const firsts: number[] = [];
  const both = Boolean(l.findBothNumbers);
  if (l.randomValues) {
    const n = Math.min(l.numberOfAdditions ?? 1, 3);
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let tries = 10; tries > 0; tries--) {
        v = rnd(l.minimumFirstValue ?? 1, l.maximumFirstValue ?? 9, rand);
        if (!firsts.includes(v)) break;
      }
      firsts.push(v);
    }
  } else firsts.push(...(l.values?.[sub]?.firstOperands ?? [5]).slice(0, 3));
  for (const v of firsts) {
    cards.push(10 - v);
    if (both) cards.push(v);
    let pair: Token[] = both ? [slot(), slot()] : [num(v), slot()];
    if (!both && (l.shuffleOperands || l.shuffleOperand) && rand() < 0.5) pair = pair.reverse();
    rows.push([pair[0], sym("+"), pair[1], sym("="), num(10)]);
  }
  if (l.randomValues) {
    const total = Math.min(cards.length + (l.numberOfExtraCards ?? 0), 6);
    while (cards.length < total) cards.push(rnd(1, 9, rand));
  } else cards.push(...(l.values?.[sub]?.extraCards ?? []).slice(0, 6 - cards.length));
  return { given: [], rows, cards: shuffle(cards, rand) };
}

// -------------------------------------------------------------------- use
export interface UseLevel {
  randomValues?: boolean;
  numberOfSubLevels?: number;
  numberOfAdditions?: number;
  numberOfExtraCards?: number;
  minResult?: number;
  maxResult?: number;
  shuffle?: boolean;
  values?: { additions: string[]; extraCards: number[] }[];
}

export function useSubLevels(l: UseLevel): number {
  return l.randomValues ? (l.numberOfSubLevels ?? 5) : (l.values?.length ?? 0);
}

export function useQuestion(l: UseLevel, sub: number, rand: () => number = Math.random): Question {
  const pairs: [number, number][] = [];
  const cards: number[] = [];
  if (l.randomValues) {
    for (let i = 0; i < Math.min(l.numberOfAdditions ?? 1, 2); i++) {
      const result = rnd(l.minResult ?? 11, l.maxResult ?? 19, rand);
      const first = rnd(1, 9, rand);
      pairs.push([first, result - first]);
      cards.push(result - 10, 10 - first);
    }
    const total = Math.min(cards.length + (l.numberOfExtraCards ?? 0), 6);
    while (cards.length < total) cards.push(rnd(1, 9, rand));
  } else {
    const s = l.values?.[sub];
    for (const a of (s?.additions ?? []).slice(0, 2)) {
      const [x, y] = (a.match(/\d+/g) ?? []).map(Number);
      pairs.push([x, y]);
      cards.push(10 - x, y - (10 - x));
    }
    cards.push(...(s?.extraCards ?? []).slice(0, 6 - cards.length));
  }
  return {
    given: pairs.map(([a, b]) => [num(a), sym("+"), num(b), sym("="), num(a + b)]),
    rows: pairs.map(([a, b]) => [sym("("), num(a), sym("+"), slot(), sym(")"), sym("+"), slot(), sym("="), num(a + b)]),
    cards: shuffle(cards, rand),
  };
}

// ----------------------------------------------------------- swap/calculate
export interface SwapLevel {
  shuffle?: boolean;
  values: { randomValues?: boolean; numberOfElements?: number; numberValues?: number[]; extraValue?: number[] }[];
}

export function swapQuestion(l: SwapLevel, mode: TensMode, rand: () => number = Math.random): Question {
  const lines = l.shuffle ? shuffle([...l.values], rand) : l.values;
  const rows = lines.map((v) => {
    let values: number[] = [];
    let pairs: number;
    if (!v.randomValues) {
      values = [...(v.numberValues ?? [])];
      pairs = values.length;
      for (let i = 0; i < pairs; i++) values.push(10 - values[i]);
      if ((v.extraValue ?? []).length && values.length < 5) values.push(v.extraValue![0]);
    } else {
      const count = v.numberOfElements ?? 4;
      pairs = Math.floor(count / 2);
      while (values.length < pairs * 2) {
        const r = rnd(1, 9, rand);
        if (values.length < 10 && values.includes(r)) continue;
        values.push(r, 10 - r);
      }
      if (count % 2) values.push(rnd(1, 9, rand));
    }
    // The first bracket must not be right from the start.
    for (let k = 10; k > 0; k--) {
      values = shuffle(values, rand);
      if (values[0] + values[1] !== 10) break;
    }
    const total = values.reduce((s, x) => s + x, 0);
    const row: Token[] = [];
    for (let i = 0; i < pairs; i++) {
      row.push(sym("("), num(values[2 * i]), sym("+"), num(values[2 * i + 1]), sym(")"));
      if (i !== pairs - 1) row.push(sym("+"));
    }
    if (values.length % 2) row.push(sym("+"), num(values.at(-1)!));
    row.push(sym("="), mode === "calculate" ? { kind: "input", value: "" } : num(total));
    return row;
  });
  return { given: [], rows, cards: [] };
}

/** Swaps two numbers of a row (swapCards upstream). */
export function swap(row: Token[], a: number, b: number): void {
  [row[a].value, row[b].value] = [row[b].value, row[a].value];
}

// ---------------------------------------------------------------- checks
const val = (t: Token) => parseInt(t.value);

export function rowCorrect(mode: TensMode, row: Token[]): boolean {
  if (mode === "find") return val(row[0]) + val(row[2]) === 10;
  if (mode === "use") return val(row[1]) + val(row[3]) === 10 && val(row[6]) === val(row[8]) - 10;
  // swap / calculate: numbers go by pairs, each pair (bracket) makes 10.
  const nums = row.slice(0, -1).filter((t) => t.kind === "num").map(val);
  const brackets = row.filter((t) => t.value === "(").length;
  for (let i = 0; i < brackets; i++) if (nums[2 * i] + nums[2 * i + 1] !== 10) return false;
  return nums.reduce((s, x) => s + x, 0) === val(row.at(-1)!);
}

/** OK is shown once every slot (or input) is filled. */
export function complete(q: Question): boolean {
  return q.rows.every((r) => r.every((t) => (t.kind === "slot" || t.kind === "input" ? t.value !== "" : true)));
}
