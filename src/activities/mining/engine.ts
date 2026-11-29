// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/mining (mining.js, Mining.qml): the
// 4 × 4 grid of stones with one sparkle hiding a gold nugget, the zoom
// (0.1 per step from 1 to 3, around the pointer) and the tutorial states of
// the first level.

export const LEVELS = 3;
export const SUBLEVELS = [2, 4, 10];
export const MIN_SCALE = 1;
export const MAX_SCALE = 3;

export interface MineItem {
  /** "stone1" … "stone4", "sparkle" or "" (empty cell) */
  source: string;
  rotation: number;
  sizeFactor: number;
  isTarget: boolean;
}

const item = (source: string, rand: () => number): MineItem => ({
  source,
  rotation: Math.floor(rand() * 180) - 90,
  sizeFactor: 0.2 + rand() * 0.8,
  isTarget: source === "sparkle",
});

/** createLevel: about a quarter of stones; the sparkle in the middle cells on level 1. */
export function createLevel(level: number, rand = Math.random): MineItem[] {
  const items = Array.from({ length: 16 }, () => (Math.floor(rand() * 16) + 1 < 5 ? item(`stone${Math.floor(rand() * 4) + 1}`, rand) : item("", rand)));
  const i = level < 1 ? [5, 6, 9, 10][Math.floor(rand() * 4)] : Math.floor(rand() * 12);
  items[i] = item("sparkle", rand);
  return items;
}

export type TutoState = "Started" | "Stopped" | "ZoomOk" | "ZoomBad" | "NuggetSeen" | "NuggetNotSeen" | "Unzoom" | "UnzoomBad" | "UnzoomOk";

export interface View {
  scale: number;
  /** offset of the wall's centre from the screen centre */
  ox: number;
  oy: number;
}

/**
 * updateScale: one zoom step (delta > 0 in, < 0 out) around screen point
 * (x, y), relative to the screen centre. `nuggetOnScreen` tells whether the
 * nugget is still visible; returns the new view, the tutorial state, and
 * "renew" when zooming out again after the nugget was caught.
 */
export function zoomStep(v: View, delta: number, x: number, y: number, gotIt: boolean, nuggetOnScreen: (v: View) => boolean): { view: View; tuto: TutoState | null; renew?: boolean } {
  let s = v.scale;
  let tuto: TutoState | null = null;
  if (delta > 0 && v.scale < MAX_SCALE) {
    s = s < MAX_SCALE - 0.1 ? Math.round((s + 0.1) * 10) / 10 : MAX_SCALE;
  } else if (delta < 0) {
    if (s > MIN_SCALE) s = Math.round((s - 0.1) * 10) / 10;
    else if (gotIt) return { view: { scale: MIN_SCALE, ox: 0, oy: 0 }, tuto: null, renew: true };
    else return { view: { scale: MIN_SCALE, ox: 0, oy: 0 }, tuto: "Started" };
  }
  s = Math.max(MIN_SCALE, s);
  let view: View;
  if (s !== v.scale && s > MIN_SCALE) {
    // keep the wall point under (x, y) in place
    const px = (x - v.ox) / v.scale;
    const py = (y - v.oy) / v.scale;
    view = { scale: s, ox: x - px * s, oy: y - py * s };
  } else if (s === MIN_SCALE) view = { scale: s, ox: 0, oy: 0 };
  else view = { ...v };
  const seen = nuggetOnScreen(view);
  if (delta > 0) {
    if (gotIt) tuto = "Unzoom";
    else if (s < MAX_SCALE) tuto = seen ? "ZoomOk" : "ZoomBad";
    else tuto = seen ? "NuggetSeen" : "NuggetNotSeen";
  } else if (delta < 0) {
    if (gotIt) tuto = "Unzoom";
    else if (s > MIN_SCALE) tuto = seen ? "UnzoomOk" : "UnzoomBad";
    else tuto = "Started";
  }
  return { view, tuto };
}

/** Where a wall point (relative to the wall centre) lands on screen (relative to the screen centre). */
export const toScreen = (v: View, px: number, py: number) => ({ x: v.ox + px * v.scale, y: v.oy + py * v.scale });
