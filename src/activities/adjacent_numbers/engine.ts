// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/adjacent_numbers/adjacent_numbers.js:
// complete a sequence (start, start + step, …) where some numbers are hidden.

export interface AdjacentLevel {
  randomSubLevels: boolean;
  lowerBound: number;
  upperBound: number;
  step: number;
  numberShown: number;
  indicesToGuess: number[];
  numberRandomLevel: number;
  fixedLevels: number[];
  numberPropositions: number;
}

type Rand = () => number;

function shuffle<T>(a: T[], rnd: Rand): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** validateLevel: levels with errors are ignored, as upstream. */
export function validLevel(l: AdjacentLevel): boolean {
  const keys: (keyof AdjacentLevel)[] = ["randomSubLevels", "lowerBound", "upperBound", "step", "numberShown", "indicesToGuess", "numberRandomLevel", "fixedLevels", "numberPropositions"];
  if (keys.some((k) => l[k] === undefined)) return false;
  if (l.step === 0 || l.lowerBound > l.upperBound || l.numberPropositions <= 0) return false;
  if (l.indicesToGuess.some((i) => i >= l.numberShown)) return false;
  return l.randomSubLevels || l.fixedLevels.length > 0;
}

/** Which instruction: previous, next, in-between or missing numbers (setTitleText). */
export function titleKind(l: AdjacentLevel): "prev" | "next" | "middle" | "missing" {
  const n = l.indicesToGuess.length;
  const last = l.numberShown - 1;
  const atStart = l.indicesToGuess.includes(0);
  const atEnd = l.indicesToGuess.includes(last);
  if (atStart && !atEnd && Array.from({ length: n }, (_, i) => i).every((i) => l.indicesToGuess.includes(i))) return "prev";
  if (!atStart && atEnd && Array.from({ length: n }, (_, i) => last - i).every((i) => l.indicesToGuess.includes(i))) return "next";
  if (!atStart && !atEnd) return "middle";
  return "missing";
}

/** Start numbers of the sublevels. */
export function subLevelStarts(l: AdjacentLevel, rnd: Rand = Math.random): number[] {
  if (!l.randomSubLevels) return [...l.fixedLevels];
  const starts: number[] = [];
  for (let n = l.lowerBound; n <= l.upperBound; n += l.step) starts.push(n);
  return shuffle(starts, rnd).slice(0, l.numberRandomLevel);
}

export interface Question {
  answer: string[];
  /** The tiles: a number, or null for a tile to find. */
  shown: (string | null)[];
  propositions: string[];
}

export function makeQuestion(l: AdjacentLevel, start: number, rnd: Rand = Math.random): Question {
  const answer = Array.from({ length: l.numberShown }, (_, i) => String(start + i * l.step));
  const shown = answer.map((v, i) => (l.indicesToGuess.includes(i) ? null : v));
  const propositions = answer.filter((_, i) => l.indicesToGuess.includes(i));
  // More propositions near the start, without duplicates.
  let guard = 0;
  while (propositions.length < l.numberPropositions && guard++ < 1000) {
    const p = start + l.step * (Math.floor(rnd() * 15) - 5);
    if (p >= l.lowerBound && !propositions.includes(String(p))) propositions.push(String(p));
  }
  return { answer, shown, propositions: shuffle(propositions, rnd) };
}
