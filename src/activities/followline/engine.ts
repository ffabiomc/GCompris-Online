// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/followline/followline.js: the hose-pipe
// is a chain of parts that wiggles between the fireman and the fire; the
// lock (red part) advances when the pointer enters a part at most 5 ahead,
// and slides back one part every 20 ms while the pointer is off the hose.

export const LEVEL_COUNT = 8;
export const MAX_JUMP = 5;
export const BACK_INTERVAL = 20;

export interface Part {
  x: number;
  y: number;
  width: number;
  height: number;
  /** degrees */
  rotation: number;
}

/**
 * initLevel: the parts in the line area (w × h). `ratio` is the size unit
 * (ApplicationInfo.ratio upstream).
 */
export function buildLine(level: number, w: number, h: number, ratio = 1): Part[] {
  const vertical = h > w;
  const parts: Part[] = [];
  let width = 40 * ratio;
  const nextWidth = Math.max(vertical ? h / 30 : w / 40, 5 * ratio);
  const height = 60 * ratio;
  let x = 0;
  let y = 0;
  let angle = 0;
  const directionStep = vertical ? 0.02 * (level + 1) * 0.5 : 0.01 * (level + 1);
  let direction = directionStep;
  const maxAngle = vertical ? Math.PI / 2 : Math.PI / 4;
  do {
    if (parts.length) width = nextWidth;
    const newY = y + Math.sin(angle) * width * 0.5;
    const newX = x + Math.cos(angle) * width * 0.5;
    angle += direction;
    if (angle > maxAngle) direction = -directionStep;
    else if (angle < -Math.PI / 4) direction = directionStep;
    if (!vertical) {
      if (y > h * 0.5) direction = -directionStep;
      else if (y < 0) direction = directionStep;
    }
    parts.push({ x, y, width, height, rotation: (Math.atan2(newY - y, newX - x) * 180) / Math.PI });
    x = newX;
    y = newY;
  } while (x < w - 10 && parts.length < 5000);
  return parts;
}

/** The lock state: which part is red and whether the pointer is off the hose. */
export class Hose {
  lock = 0;
  movedOut = true;
  constructor(public readonly last: number) {}

  get done() {
    return this.lock >= this.last;
  }

  /**
   * The pointer entered part `index`. Returns "advance" when the lock moved,
   * "win" when it reached the fire, "grab" when the pointer is back on the
   * lock, null otherwise.
   */
  enter(index: number): "advance" | "win" | "grab" | null {
    if (this.done) return null;
    if (index - this.lock <= MAX_JUMP && index > this.lock && !this.movedOut) {
      this.lock = index;
      return this.done ? "win" : "advance";
    }
    if (this.lock >= index && this.movedOut) {
      this.movedOut = false;
      return "grab";
    }
    return null;
  }

  /** The pointer left the hose. */
  leave() {
    this.movedOut = true;
  }

  /** One tick of the back-sliding timer; true while it should keep going. */
  slideBack(): boolean {
    if (this.done || this.lock <= 0 || !this.movedOut) return false;
    this.lock--;
    return this.lock > 0;
  }
}
