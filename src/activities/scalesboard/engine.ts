// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/scalesboard/scalesboard.js and the weight
// bookkeeping of MasseArea.qml (no DOM). Shared by scalesboard,
// scalesboard_weight and scalesboard_weight_avoirdupois.

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

/** [weight, label]; labels are plain ("3") or translated ("3 g"). */
export type Weighted = [number, string | Translated];

export interface ScalesLevel {
  masses: Weighted[];
  targets: Weighted[];
  rightDrop?: boolean;
  message?: Translated;
  /** "Enter the weight of the gift: %1" — the gift's label is then hidden. */
  question?: Translated;
}

export type Place = "center" | "left" | "right";

export class Scales {
  readonly targets: Weighted[];
  index = 0;
  places: Place[] = [];

  constructor(
    readonly level: ScalesLevel,
    rand: () => number = Math.random,
  ) {
    // Upstream scalesboard level 6 asks for 5 with masses 1, 8, 2, 1, 7, 9, 10
    // on one side only: that gift cannot be balanced, so it is skipped.
    const masses = level.masses.map((m) => m[0]);
    this.targets = shuffle(level.targets.filter(([t]) => solvable(masses, t, Boolean(level.rightDrop))), rand);
    this.reset();
  }

  reset(): void {
    this.places = this.level.masses.map(() => "center");
  }

  get gift(): Weighted {
    return this.targets[this.index];
  }

  /** Masses can go on the left plate, and on the right one when allowed. */
  move(mass: number, to: Place): boolean {
    if (to === "right" && !this.level.rightDrop) return false;
    this.places[mass] = to;
    return true;
  }

  weight(side: "left" | "right"): number {
    const own = this.level.masses.reduce((s, [w], i) => s + (this.places[i] === side ? w : 0), 0);
    return side === "right" ? own + this.gift[0] : own;
  }

  /** -1: the left side is up, 0: balanced, 1: the left side is down. */
  get tilt(): number {
    return Math.sign(this.weight("left") - this.weight("right"));
  }

  get balanced(): boolean {
    return this.tilt === 0;
  }

  /** OK is possible once something is on the left plate (or an answer typed). */
  canCheck(answer: string): boolean {
    return this.level.question ? answer !== "" : this.weight("left") !== 0;
  }

  /** checkAnswer upstream. */
  check(answer: string): boolean {
    return this.level.question ? this.balanced && answer === String(this.gift[0]) : this.balanced;
  }

  next(): boolean {
    this.index++;
    this.reset();
    return this.index < this.targets.length;
  }
}

/** Can `target` be balanced with these masses? (left = gift + right). */
export function solvable(masses: number[], target: number, rightDrop: boolean): boolean {
  // Each mass is unused, on the left (+w) or, if allowed, on the right (-w).
  let reach = new Set([0]);
  for (const w of masses) {
    const n = new Set(reach);
    for (const r of reach) {
      n.add(r + w);
      if (rightDrop) n.add(r - w);
    }
    reach = n;
  }
  return reach.has(target);
}
