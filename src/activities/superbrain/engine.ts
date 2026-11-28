// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/superbrain/superbrain.js (a mastermind):
// find the hidden row of colours; each guess says how many are well placed
// and how many misplaced.

export interface SuperbrainLevel {
  numberOfPieces: number;
  numberOfColors: number;
  /** Show the status of each piece, not only the counts. */
  help: boolean;
  uniqueColors: boolean;
}

export const LEVELS: SuperbrainLevel[] = [
  { numberOfPieces: 3, numberOfColors: 5, help: true, uniqueColors: true },
  { numberOfPieces: 4, numberOfColors: 6, help: true, uniqueColors: true },
  { numberOfPieces: 5, numberOfColors: 7, help: true, uniqueColors: true },
  { numberOfPieces: 5, numberOfColors: 7, help: true, uniqueColors: false },
  { numberOfPieces: 3, numberOfColors: 5, help: false, uniqueColors: true },
  { numberOfPieces: 4, numberOfColors: 6, help: false, uniqueColors: true },
  { numberOfPieces: 5, numberOfColors: 7, help: false, uniqueColors: true },
  { numberOfPieces: 5, numberOfColors: 7, help: false, uniqueColors: false },
];

export const SUBLEVELS = 6;

export const COLORS = ["#387BE0", "#8EEB76", "#E65B48", "#ECA06F", "#E31BE3", "#E8EF48", "#BBB082", "#49BBF0", "#D81965"];
export const SYMBOLS = ["star", "triangle", "heart", "hexagon", "diamond", "star_simple", "cross", "ring", "circle"];

export const enum Status {
  UNKNOWN = 0,
  MISPLACED = 1,
  CORRECT = 2,
}

export function makeSolution(level: SuperbrainLevel, rnd: () => number = Math.random): number[] {
  const used = new Set<number>();
  const solution: number[] = [];
  for (let i = 0; i < level.numberOfPieces; i++) {
    let j: number;
    do j = Math.floor(rnd() * level.numberOfColors);
    while (level.uniqueColors && used.has(j));
    solution.push(j);
    used.add(j);
  }
  return solution;
}

/** checkGuess: per-piece status and the two counts. */
export function evaluate(solution: number[], guess: number[]): { statuses: Status[]; correct: number; misplaced: number } {
  const statuses = guess.map(() => Status.UNKNOWN);
  const remaining: number[] = [];
  const indices: number[] = [];
  guess.forEach((g, i) => {
    if (g === solution[i]) statuses[i] = Status.CORRECT;
    else {
      indices.push(i);
      remaining.push(solution[i]);
    }
  });
  let misplaced = 0;
  for (const i of indices) {
    const k = remaining.indexOf(guess[i]);
    if (k !== -1) {
      statuses[i] = Status.MISPLACED;
      remaining.splice(k, 1);
      misplaced++;
    }
  }
  return { statuses, correct: guess.length - indices.length, misplaced };
}
