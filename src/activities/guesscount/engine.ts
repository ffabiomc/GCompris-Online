// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/guesscount/guesscount.js (built-in mode):
// chain operations, one row per operator of the level, each row starting
// with the previous result, to reach the asked number.

export type Op = "+" | "-" | "*" | "/";
export type Question = [number[], number];

interface DataFile {
  dataItems: [Op[], Question[]][][];
  levelSchema: number[];
  defaultOperators: Op[][];
}

export interface GuessLevel {
  operators: Op[];
  questions: Question[];
  /** Sub-levels: how many questions to ask. */
  count: number;
}

/** initLevel + findIndex + buildDataset: the questions for each level. */
export function buildLevels(files: DataFile[]): GuessLevel[] {
  const groups = files.flatMap((f) => f.dataItems);
  const levels: GuessLevel[] = [];
  for (const f of files)
    f.defaultOperators.forEach((operators, k) => {
      const covers = (ops: Op[]) => operators.every((o) => ops.includes(o));
      let questions: Question[] = [];
      for (const g of groups) {
        const hit = g.find(([ops]) => covers(ops));
        if (hit) {
          questions = hit[1];
          break;
        }
      }
      levels.push({ operators, questions, count: f.levelSchema[k] });
    });
  return levels;
}

/** calculate: the result, or why it is refused. */
export function calculate(a: number, op: Op, b: number): { value: number } | { error: "negative" | "fraction" } {
  const r = op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b;
  if (r < 0) return { error: "negative" };
  if (!Number.isInteger(r)) return { error: "fraction" };
  return { value: r };
}

/** Whether the question can be solved with `rows` operations. */
export function solvable([operands, target]: Question, operators: Op[], rows: number): boolean {
  const go = (value: number, left: number[], depth: number): boolean => {
    if (depth === rows) return value === target;
    for (let i = 0; i < left.length; i++)
      for (const op of operators) {
        const r = calculate(value, op, left[i]);
        if ("value" in r && go(r.value, left.filter((_, k) => k !== i), depth + 1)) return true;
      }
    return false;
  };
  return operands.some((a, i) => go(a, operands.filter((_, k) => k !== i), 0));
}
