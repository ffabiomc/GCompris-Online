// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/color_mix/colormix.js and the OK check of
// ColorMix.qml (no DOM). color_mix mixes paints (magenta, yellow, cyan),
// color_mix_light mixes lights (red, green, blue).

export type Triple = [number, number, number];

export const LEVELS = 6;
export const SUB_LEVELS = 6;

/** Level n has n + 1 steps per color (0 … maxSteps). */
export const maxStepsOf = (level: number) => level + 1;

export function randomTarget(maxSteps: number, last: Triple | null, rand: () => number = Math.random): Triple {
  let t: Triple;
  do {
    t = [0, 1, 2].map(() => Math.floor(rand() * (maxSteps + 1))) as Triple;
  } while (last && t.every((v, i) => v === last[i]));
  return t;
}

/** CSS color of a mix (getColor upstream). */
export function colorOf([a, b, c]: Triple, maxSteps: number, rgb: boolean): string {
  const ch = (v: number) => Math.round(v * 255);
  const [r, g, bl] = rgb ? [a / maxSteps, b / maxSteps, c / maxSteps] : [1 - c / maxSteps, 1 - a / maxSteps, 1 - b / maxSteps];
  return `rgb(${ch(r)}, ${ch(g)}, ${ch(bl)})`;
}

/** The hints shown after OK (ui-strings keys); empty when the color matches. */
export function hints(current: Triple, target: Triple, rgb: boolean): string[] {
  const names = rgb ? ["Red", "Green", "Blue"] : ["Magenta", "Yellow", "Cyan"];
  const out: string[] = [];
  current.forEach((v, i) => {
    if (v < target[i]) out.push(`cmNotEnough${names[i]}`);
    else if (v > target[i]) out.push(`cmTooMuch${names[i]}`);
  });
  return out;
}
