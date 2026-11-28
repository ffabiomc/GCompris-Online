// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/comparator/comparator.js: put <, = or >
// between the two numbers of each line.

export interface ComparatorLevel {
  random?: boolean;
  numberOfSublevels?: number;
  minValue?: number;
  maxValue?: number;
  numberOfEquations?: number;
  maxDistanceBetweenNumbers?: number;
  precision?: number;
  sameInteger?: boolean;
  shuffle?: boolean;
  subLevels?: { leftNumber: string | number; rightNumber: string | number }[];
}

export type Sign = "<" | "=" | ">";

export interface Line {
  left: number;
  right: number;
  sign: Sign | "";
}

/** Decimal places of a level (precision 0.01 → 2). */
export function decimals(level: ComparatorLevel): number {
  return Math.max(0, Math.round(Math.log10(1 / (level.precision ?? 1))));
}

/** The lines of one sublevel (initLevel). */
export function makeLines(level: ComparatorLevel, rnd: () => number = Math.random): Line[] {
  const dec = decimals(level);
  const round = (x: number) => Number(x.toFixed(dec));
  if (!level.random) {
    const subs = [...(level.subLevels ?? [])];
    if (level.shuffle)
      for (let i = subs.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [subs[i], subs[j]] = [subs[j], subs[i]];
      }
    return subs.map((s) => ({ left: Number(s.leftNumber), right: Number(s.rightNumber), sign: "" }));
  }
  const p = level.precision ?? 1;
  const md = level.maxDistanceBetweenNumbers;
  let min = level.minValue ?? 0;
  let max = level.maxValue ?? 9;
  const lines: Line[] = [];
  for (let k = 0; k < (level.numberOfEquations ?? 5); k++) {
    let left: number;
    let right: number;
    if (md) {
      min = (level.minValue ?? 0) + md;
      max = (level.maxValue ?? 9) - md;
      left = Math.floor((rnd() * (max - min)) / p) * p + min;
      right = left + Math.floor((2 * rnd() * md) / p) * p - md;
    } else {
      left = Math.floor(rnd() * (max - min + 1)) + min;
      right = Math.floor(rnd() * (max - min + 1)) + min;
    }
    left = round(left);
    right = round(right);
    if (level.sameInteger) right = round(Math.trunc(left) + (right - Math.trunc(right)));
    lines.push({ left, right, sign: "" });
  }
  return lines;
}

export function correctSign(line: Line): Sign {
  return line.left < line.right ? "<" : line.left > line.right ? ">" : "=";
}

export function isCorrect(line: Line): boolean {
  return line.sign === correctSign(line);
}
