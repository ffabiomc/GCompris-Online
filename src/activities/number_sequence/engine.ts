// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/number_sequence/number_sequence.js (no DOM).
// Shared by number_sequence, clickanddraw, drawletters and drawnumbers.

/** Coordinates are in a 520 × 520 square, like upstream. */
export const SIZE = 520;

export interface SequenceLevel {
  imageName1: string; // picture while drawing
  imageName2: string; // finished picture
  coordinates: [number, number][];
  /** drawletters/drawnumbers: stroke number of each point; a new stroke starts without a line. */
  coordinates2?: number[];
  sound?: { voice: string } | string;
}

export interface ClickResult {
  accepted: boolean;
  /** Segment to draw, from point `from` to point `from + 1`. */
  segment?: number;
  done: boolean;
}

/** drawSegment upstream: points must be clicked in order. */
export class Sequence {
  next = 0;

  constructor(readonly level: SequenceLevel) {}

  get count(): number {
    return this.level.coordinates.length;
  }

  /** Does point i start a new stroke (no line from the previous point)? */
  startsStroke(i: number): boolean {
    const strokes = this.level.coordinates2;
    return i === 0 || Boolean(strokes && strokes[i] !== strokes[i - 1]);
  }

  click(i: number): ClickResult {
    if (i !== this.next) return { accepted: false, done: false };
    this.next++;
    return {
      accepted: true,
      segment: this.startsStroke(i) ? undefined : i - 1,
      done: this.next === this.count,
    };
  }
}

/** The closest point to (x, y) within `radius`, in 520-space, or -1. */
export function hitPoint(level: SequenceLevel, x: number, y: number, radius: number, only?: number): number {
  let best = -1;
  let bestD = radius + 1e-9;
  level.coordinates.forEach(([px, py], i) => {
    if (only !== undefined && i !== only) return;
    const d = Math.hypot(px - x, py - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}
