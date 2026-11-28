// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/calcudoku/calcudoku.js: a latin square
// split into cages, each with a result and an operator.

import { shuffle } from "../../core/core";

export interface CalcudokuLevel {
  random: boolean;
  length: number;
  size: number;
  operators: string[];
}

export const PLUS = "+";
export const MINUS = "−";
export const TIMES = "×";
export const DIVIDE = "∕";
const VISUAL: Record<string, string> = { "+": PLUS, "-": MINUS, "*": TIMES, ":": DIVIDE };

export interface Cage {
  indexes: number[];
  result: number;
  operator: string;
}

type Rand = () => number;

/** computeResult: - and ∕ take the bigger value first. */
export function computeResult(values: number[], indexes: number[], operator: string): number {
  let result = operator === TIMES ? 1 : 0;
  for (const i of indexes) {
    const v = values[i];
    if (operator === DIVIDE) result = result === 0 ? v : result > v ? result / v : v / result;
    else if (operator === MINUS) result = result === 0 ? v : result > v ? result - v : v - result;
    else if (operator === TIMES) result *= v;
    else if (operator === PLUS) result += v;
    else result = v;
  }
  return result;
}

/** A random latin square of 1…size. */
function latinSquare(size: number, rnd: Rand): number[] {
  const rows = shuffle([...Array(size).keys()], rnd);
  const cols = shuffle([...Array(size).keys()], rnd);
  const syms = shuffle([...Array(size).keys()].map((k) => k + 1), rnd);
  return rows.flatMap((r) => cols.map((c) => syms[(r + c) % size]));
}

function pickWeighted(weights: Record<string, number>, allowed: string[], rnd: Rand): string {
  const keys = Object.keys(weights).filter((k) => allowed.includes(k));
  const total = keys.reduce((a, k) => a + weights[k], 0);
  let r = Math.floor(rnd() * total);
  for (const k of keys) {
    r -= weights[k];
    if (r < 0) return k;
  }
  return keys[0] ?? PLUS;
}

/** generateLevel: the values and the cages (random walks of up to `size` cells). */
export function generate(size: number, operators: string[], rnd: Rand = Math.random): { values: number[]; cages: Cage[] } {
  const allowed = operators.map((o) => VISUAL[o] ?? o);
  const values = latinSquare(size, rnd);
  const owner = Array(size * size).fill(-1);
  const cages: Cage[] = [];
  for (let id = 0; id < size * size; id++) {
    if (owner[id] !== -1) continue;
    const cage = [id];
    owner[id] = id;
    let cur = id;
    for (let attempt = 0; cage.length < size && attempt < 5; attempt++) {
      const dirs = shuffle([-size, size, -1, 1], rnd);
      const d = dirs[0];
      const next = cur + d;
      const ok = next >= 0 && next < size * size && !(d === -1 && cur % size === 0) && !(d === 1 && cur % size === size - 1);
      if (ok && owner[next] === -1) {
        owner[next] = id;
        cage.push(next);
        cur = next;
      }
    }
    cages.push({ indexes: cage, result: -1, operator: "" });
  }
  for (const c of cages) {
    if (c.indexes.length === 1) {
      c.result = values[c.indexes[0]];
      continue;
    }
    let weights: Record<string, number>;
    if (c.indexes.length === 2) {
      const [a, b] = c.indexes.map((i) => values[i]);
      weights = { [MINUS]: 40, [DIVIDE]: 35, [TIMES]: 25, [PLUS]: 20 };
      if ((a / b) % 1 !== 0 && (b / a) % 1 !== 0) delete weights[DIVIDE];
    } else weights = { [TIMES]: 40, [PLUS]: 60 };
    c.operator = pickWeighted(weights, allowed, rnd);
    c.result = computeResult(values, c.indexes, c.operator);
  }
  return { values, cages };
}

/** Values must not repeat in a row or a column. */
export function conflicts(cells: (number | null)[], size: number, i: number, v: number): number[] {
  const x = i % size;
  const y = Math.floor(i / size);
  const out: number[] = [];
  for (let k = 0; k < size; k++) {
    const r = y * size + k;
    const c = k * size + x;
    if (r !== i && cells[r] === v) out.push(r);
    if (c !== i && cells[c] === v) out.push(c);
  }
  return out;
}

export function solved(cells: (number | null)[], cages: Cage[]): boolean {
  if (cells.includes(null)) return false;
  return cages.every((c) => computeResult(cells as number[], c.indexes, c.operator) === c.result);
}
