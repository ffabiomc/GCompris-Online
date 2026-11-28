// SPDX-License-Identifier: GPL-3.0-or-later
// Data and conversions of upstream src/activities/roman_numerals/RomanNumerals.qml.

export interface RomanLevel {
  /** Questions, or a random range: up to `max`, `count` questions. */
  values: (string | number)[] | { max: number; count: number };
  /** Key of the explanation shown below (rnInstruction1…6), if any. */
  instruction: number;
  toArabic: boolean;
}

export const LEVELS: RomanLevel[] = [
  { values: ["I", "V", "X", "L", "C", "D", "M"], instruction: 1, toArabic: true },
  { values: [1, 5, 10, 50, 100, 500, 1000], instruction: 1, toArabic: false },
  { values: ["II", "III", "IV", "V", "VI", "VII", "VIII", "IX"], instruction: 2, toArabic: true },
  { values: [2, 3, 4, 5, 6, 7, 8, 9], instruction: 2, toArabic: false },
  { values: ["XX", "XXX", "XL", "LX", "LXX", "LXXX", "XC"], instruction: 3, toArabic: true },
  { values: [20, 30, 40, 60, 70, 80, 90], instruction: 3, toArabic: false },
  { values: ["CC", "CCC", "CD", "DC", "DCC", "DCCC", "CM"], instruction: 4, toArabic: true },
  { values: [200, 300, 400, 600, 700, 800, 900], instruction: 4, toArabic: false },
  { values: ["MM", "MMM"], instruction: 5, toArabic: true },
  { values: [2000, 3000], instruction: 5, toArabic: false },
  { values: { max: 50, count: 10 }, instruction: 6, toArabic: false },
  { values: { max: 100, count: 10 }, instruction: 0, toArabic: false },
  { values: { max: 500, count: 10 }, instruction: 0, toArabic: false },
  { values: { max: 1000, count: 10 }, instruction: 0, toArabic: false },
];

const KEY = ["", "C", "CC", "CCC", "CD", "D", "DC", "DCC", "DCCC", "CM",
  "", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC",
  "", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

/** Upstream's arabic2Roman: "" outside 1…3999. */
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return "";
  const digits = String(n).split("");
  let roman = "";
  for (let i = 2; i >= 0; i--) roman = (KEY[Number(digits.pop() ?? 0) + i * 10] || "") + roman;
  return "M".repeat(Number(digits.join("") || 0)) + roman;
}

const VALUES: Record<string, number> = { M: 1000, CM: 900, D: 500, CD: 400, C: 100, XC: 90, L: 50, XL: 40, X: 10, IX: 9, V: 5, IV: 4, I: 1 };

/** Upstream's roman2Arabic: 0 for an invalid roman number. */
export function toArabic(s: string): number {
  const str = s.toUpperCase();
  if (!str || !/^M*(?:D?C{0,3}|C[MD])(?:L?X{0,3}|X[CL])(?:V?I{0,3}|I[XV])$/.test(str)) return 0;
  let n = 0;
  for (const m of str.matchAll(/[MDLV]|C[MD]?|X[CL]?|I[XV]?/g)) n += VALUES[m[0]];
  return n;
}

/** The questions of a level, in order (random ones drawn in 1…max). */
export function questions(level: RomanLevel, rnd: () => number = Math.random): (string | number)[] {
  if (Array.isArray(level.values)) return level.values;
  const { max, count } = level.values;
  return Array.from({ length: count }, () => 1 + Math.floor(rnd() * max));
}

/** Whether `answer` (what the child typed) answers `question`. */
export function isCorrect(question: string | number, answer: string, toArabicLevel: boolean): boolean {
  if (toArabicLevel) return toRoman(Number(answer)) === question && /^\d+$/.test(answer);
  return toArabic(answer) === question;
}
