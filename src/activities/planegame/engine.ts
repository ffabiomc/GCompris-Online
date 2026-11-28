// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/planegame/planegame.js and the datasets of
// Sequence.qml, AlphabetSequence.qml and NumbersOddEven.qml (no DOM).

export type SequenceKind = "numbers" | "alphabet" | "oddeven";

export interface PlaneLevel {
  data: string[];
  /** Show the next item to catch in a corner. */
  showNext: boolean;
  /** ui-strings key of the hint. */
  tooltip?: string;
}

const EVEN = "0 2 4 6 8 10 12 14 16 18 20".split(" ");
const ODD = "1 3 5 7 9 11 13 15 17 19".split(" ");
const ZERO = "0 1 2 3 4 5 6 7 8 9 10".split(" ");
const TEN = "10 11 12 13 14 15 16 17 18 19 20".split(" ");

/** The 4 levels of each activity, like the `dataset` properties upstream. */
export function planeLevels(kind: SequenceKind, alphabet = "a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z"): PlaneLevel[] {
  if (kind === "alphabet") {
    const lower = alphabet.split("/");
    const upper = alphabet.toLocaleUpperCase().split("/");
    return [
      { data: lower, showNext: true },
      { data: upper, showNext: true },
      { data: lower, showNext: false },
      { data: upper, showNext: false },
    ];
  }
  const [a, b, ta, tb] = kind === "oddeven" ? [EVEN, ODD, "evenTooltip", "oddTooltip"] : [ZERO, TEN, "zeroTooltip", "tenTooltip"];
  return [
    { data: a, showNext: true, tooltip: ta },
    { data: b, showNext: true, tooltip: tb },
    { data: a, showNext: false, tooltip: ta },
    { data: b, showNext: false, tooltip: tb },
  ];
}

type Rand = () => number;
const randomInt = (min: number, max: number, rand: Rand) => Math.floor(rand() * (max - min + 1) + min);

/**
 * createCloud upstream: the target is on at least one cloud in three; other
 * clouds show nearby items of the sequence.
 */
export class CloudPicker {
  private counter = 1;

  pick(level: PlaneLevel, next: number, rand: Rand = Math.random): string {
    if (this.counter++ % 3 === 0 || randomInt(0, 1, rand) === 0) {
      this.counter = 1;
      return level.data[next];
    }
    const min = Math.max(1, next - 1);
    const index = Math.min(min + randomInt(0, next - min + 3, rand), level.data.length - 1);
    return level.data[index];
  }
}

/** Cloud speeds: 15 s to cross the screen on level 1, 10 s on the last one. */
export function cloudSpeed(level: number, levelCount: number): number {
  const slowest = 15000;
  const fastest = 10000;
  const accel = levelCount > 1 ? (slowest - fastest) / (levelCount - 1) : 0;
  return slowest - accel * level;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** isIn upstream: one corner of the cloud inside the plane. */
export function touches(cloud: Box, plane: Box): boolean {
  const inside = (x: number, y: number) => x > plane.x && x < plane.x + plane.w && y > plane.y && y < plane.y + plane.h;
  return (
    inside(cloud.x, cloud.y) ||
    inside(cloud.x + cloud.w, cloud.y) ||
    inside(cloud.x, cloud.y + cloud.h) ||
    inside(cloud.x + cloud.w, cloud.y + cloud.h)
  );
}
