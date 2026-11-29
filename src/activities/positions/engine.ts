// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/positions/positions.js: where is the
// child (beside, behind, in front of, inside, above, under the box…)?

import { shuffle } from "../../core/core";

export const RIGHT = 0x0000;
export const LEFT = 0x0001;
export const ABOVE = 0x0002;
export const UNDER = 0x0004;
export const INSIDE = 0x0008;
export const BEHIND = 0x0010;
export const IN_FRONT = 0x0020;

export interface Question<T = unknown> {
  id: number;
  position: T;
  text: T;
}

export interface PositionsLevel<T = unknown> {
  generateRandomPositions: boolean;
  questions: Question<T>[];
}

/** getRandomPositions: the right answer and others, shuffled. */
export function choices<T>(questions: Question<T>[], index: number, rnd: () => number = Math.random): Question<T>[] {
  const picked = [questions[index]];
  for (let i = 1; i < questions.length / 2; i++) {
    const rest = questions.filter((q) => !picked.includes(q));
    picked.push(rest[Math.floor(rnd() * rest.length)]);
  }
  return shuffle(picked, rnd);
}

/**
 * BoxBoyPosition states: the child's offset (in box sizes), whether he is
 * drawn above the front of the box, and whether the lid is shown.
 */
export function boyPlacement(id: number): { dx: number; dy: number; front: "back" | "inside" | "front"; lid: boolean } {
  switch (id) {
    case UNDER:
      return { dx: 0, dy: 0.75, front: "back", lid: true };
    case RIGHT:
      return { dx: 0.75, dy: 0.05, front: "back", lid: true };
    case LEFT:
      return { dx: -0.7, dy: 0.05, front: "front", lid: true };
    case ABOVE:
      return { dx: -0.05, dy: -0.7, front: "front", lid: true };
    case INSIDE:
      return { dx: -0.05, dy: -0.25, front: "inside", lid: false };
    case BEHIND:
      return { dx: -0.15, dy: -0.5, front: "back", lid: true };
    default:
      return { dx: 0.15, dy: 0.25, front: "front", lid: true };
  }
}
