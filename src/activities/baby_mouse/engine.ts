// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/baby_mouse/Baby_mouse.qml: move the duck
// inside its area; the arrows grow in the direction of the movement.

export const DUCKS = [
  { image: "pink_duck", sound: "bleep" },
  { image: "green_duck", sound: "smudge" },
  { image: "yellow_duck", sound: "flip" },
  { image: "orange_duck", sound: "completetask" },
];

export const DEFAULT_SCALE = 1;
export const MEDIUM_SCALE = 1.2;
export const LARGE_SCALE = 1.4;
/** Pixels a press may move and still be a click (toleranceLimit). */
export const TOLERANCE = 5;

/** moveDuckHorizontally / moveDuckVertically: clamp to the area. */
export const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), Math.max(max, 0));

export interface Scales {
  up: number;
  down: number;
  left: number;
  right: number;
}

/** indicateArrowScale: the scale of each arrow for a movement. */
export function arrowScales(dx: number, dy: number): Scales {
  const s: Scales = { up: DEFAULT_SCALE, down: DEFAULT_SCALE, left: DEFAULT_SCALE, right: DEFAULT_SCALE };
  if (dx === 0 && dy === 0) return s;
  const h = dx < 0 ? "left" : "right";
  const v = dy < 0 ? "up" : "down";
  if (dx === 0) s[v] = LARGE_SCALE;
  else if (dy === 0) s[h] = LARGE_SCALE;
  else {
    s[h] = Math.abs(dx) > Math.abs(dy) ? LARGE_SCALE : MEDIUM_SCALE;
    s[v] = Math.abs(dx) < Math.abs(dy) ? LARGE_SCALE : MEDIUM_SCALE;
  }
  return s;
}
