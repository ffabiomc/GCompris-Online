// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/photo_hunter/photo_hunter.js: two copies
// of a picture, one with a few differences; a difference found on either
// copy counts once. Coordinates are relative to the (square) picture.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const DATASET: Box[][] = [
  [{ x: 0.037, y: 0.011, w: 0.138, h: 0.138 }, { x: 0.064, y: 0.707, w: 0.031, h: 0.032 }, { x: 0.278, y: 0.816, w: 0.104, h: 0.072 }],
  [{ x: 0.792, y: 0.16, w: 0.082, h: 0.093 }, { x: 0.77, y: 0.906, w: 0.083, h: 0.06 }, { x: 0.417, y: 0.759, w: 0.128, h: 0.206 }],
  [{ x: 0.7, y: 0.09, w: 0.214, h: 0.072 }, { x: 0.487, y: 0.856, w: 0.134, h: 0.055 }],
  [{ x: 0.786, y: 0.093, w: 0.059, h: 0.028 }, { x: 0.553, y: 0.477, w: 0.017, h: 0.044 }, { x: 0.406, y: 0.929, w: 0.158, h: 0.046 }, { x: 0.173, y: 0.388, w: 0.087, h: 0.073 }],
  [{ x: 0.456, y: 0.143, w: 0.038, h: 0.033 }, { x: 0.28, y: 0.72, w: 0.022, h: 0.023 }, { x: 0.482, y: 0.686, w: 0.077, h: 0.039 }, { x: 0.599, y: 0.786, w: 0.139, h: 0.074 }],
  [{ x: 0.14, y: 0.291, w: 0.139, h: 0.14 }, { x: 0.659, y: 0.084, w: 0.126, h: 0.082 }, { x: 0.741, y: 0.872, w: 0.128, h: 0.072 }],
  [{ x: 0.049, y: 0.265, w: 0.155, h: 0.05 }, { x: 0.507, y: 0.739, w: 0.134, h: 0.049 }, { x: 0.766, y: 0.405, w: 0.038, h: 0.039 }],
  [{ x: 0.364, y: 0.665, w: 0.088, h: 0.029 }, { x: 0.077, y: 0.834, w: 0.047, h: 0.058 }, { x: 0.663, y: 0.395, w: 0.073, h: 0.054 }, { x: 0.133, y: 0.503, w: 0.047, h: 0.071 }, { x: 0.378, y: 0.239, w: 0.015, h: 0.022 }, { x: 0.439, y: 0.48, w: 0.022, h: 0.015 }],
  [{ x: 0.096, y: 0.157, w: 0.02, h: 0.017 }, { x: 0.9, y: 0.891, w: 0.018, h: 0.011 }, { x: 0.497, y: 0.899, w: 0.098, h: 0.014 }],
  [{ x: 0.294, y: 0.86, w: 0.106, h: 0.048 }, { x: 0.032, y: 0.146, w: 0.052, h: 0.022 }, { x: 0.561, y: 0.25, w: 0.075, h: 0.087 }, { x: 0.621, y: 0.559, w: 0.056, h: 0.074 }],
];

/**
 * The difference under the point (nx, ny), relative to a picture of `size`
 * pixels; each one can be clicked in at least `minSize` pixels around its
 * center (card.minimumSize upstream).
 */
export function differenceAt(level: number, nx: number, ny: number, size: number, minSize: number): number | null {
  const m = minSize / size;
  const boxes = DATASET[level];
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    const w = Math.max(b.w, m);
    const h = Math.max(b.h, m);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (Math.abs(nx - cx) <= w / 2 && Math.abs(ny - cy) <= h / 2) return i;
  }
  return null;
}

/** The circle around a found difference: centered, 1.5 × its larger side. */
export function circleOf(b: Box, size: number, minSize: number) {
  const d = (Math.max(b.w * size, b.h * size, minSize) * 1.5) / size;
  return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, d };
}
