// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/guess24/guess24.js: combine the four cards
// with three operations (each result replaces the second card) to make 24.

export interface Problem {
  puzzle: string;
  solutions: string[];
  complexity: number;
}

export interface Guess24Level {
  count: number;
  complexities: number[];
  operatorsCount: number;
}

export type Op = "+" | "-" | "×" | "÷";
export const OPERATORS: Op[] = ["+", "-", "×", "÷"];

/** The result, or null when negative or not an integer (refused upstream). */
export function apply(a: number, op: Op, b: number): number | null {
  const r = op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : b === 0 ? NaN : a / b;
  return Number.isInteger(r) && r >= 0 ? r : null;
}

/** randomSolution: a solution using only the level's operators. */
export function pickSolution(p: Problem, complexities: number[], rnd: () => number = Math.random): string {
  const max = Math.max(...complexities);
  const valid = p.solutions.map((s) => s.trim()).filter((s) => !(s.includes("/") && max < 3) && !(s.includes("*") && max < 2));
  const list = valid.length ? valid : p.solutions;
  return list[Math.floor(rnd() * list.length)].replace(/\*/g, "×").replace(/\//g, "÷");
}

/** parseSolution: the steps ("a op b = c") of an infix solution. */
export function solutionSteps(text: string): string[] {
  const words = text.match(/(\d+|[()+\-×÷])/g) ?? [];
  const prec: Record<string, number> = { "×": 3, "÷": 3, "+": 2, "-": 2 };
  const rpn: string[] = [];
  const ops: string[] = [];
  for (const w of words) {
    if (w in prec) {
      while (ops.length && ops.at(-1) !== "(" && prec[ops.at(-1)!] >= prec[w]) rpn.push(ops.pop()!);
      ops.push(w);
    } else if (w === "(") ops.push(w);
    else if (w === ")") {
      while (ops.length && ops.at(-1) !== "(") rpn.push(ops.pop()!);
      ops.pop();
    } else rpn.push(w);
  }
  while (ops.length) rpn.push(ops.pop()!);
  const steps: string[] = [];
  const calc = (): number => {
    const atom = rpn.pop()!;
    if (/^\d+$/.test(atom)) return Number(atom);
    const b = calc();
    const a = calc();
    const c = atom === "+" ? a + b : atom === "-" ? a - b : atom === "×" ? a * b : a / b;
    steps.push(`${a} ${atom} ${b} = ${c}`);
    return c;
  };
  calc();
  return steps;
}
