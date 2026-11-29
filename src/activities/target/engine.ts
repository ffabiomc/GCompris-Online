// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/target/target.js and TargetItem.qml:
// throw the darts on the moving target, then add up their values.

export interface TargetLevel {
  subLevels: number;
  arrows: number;
  circleValues: number[];
}

export const CENTER_COLOR = "#ee7f7f";
export const OUTER_COLORS = ["#eebf7f", "#e0ee7f", "#7fee8f", "#7fcbee", "#b8c8f6"];
/** Diameter step of the circles (circleStepSize). */
export const STEP = 50;

/** spreadColors: the color of each circle, from the center outwards. */
export function circleColors(count: number): string[] {
  const colors = [CENTER_COLOR];
  const outer = count - 1;
  const n = OUTER_COLORS.length;
  if (outer <= n) return colors.concat(OUTER_COLORS.slice(0, outer));
  const base = Math.floor(outer / n);
  const extra = outer % n;
  OUTER_COLORS.forEach((c, i) => {
    for (let j = 0; j < (i < n - extra ? base : base + 1); j++) colors.push(c);
  });
  return colors;
}

/** attachArrow: the value of the smallest circle containing the point (in steps of STEP diameter). */
export function scoreAt(distance: number, values: number[]): number {
  for (let i = 0; i < values.length; i++) if (distance * 2 < STEP * (i + 1)) return values[i];
  return 0;
}
