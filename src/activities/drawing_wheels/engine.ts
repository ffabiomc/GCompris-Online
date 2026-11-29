// SPDX-License-Identifier: GPL-3.0-or-later
// Geometry of upstream src/activities/drawing_wheels/drawingWheels.js: a gear
// rolls inside a toothed wheel and its pencil draws the curve.

export const BASE_TOOTH = 9;
export const WHEEL_THICKNESS = 10;
export const WHEEL_KEYS = [96, 84, 80, 72, 70, 55, 50];
/** Level 1: the wheel and gear combinations offered. */
export const SETS = [
  { wheel: 96, gears: [30, 40, 45, 52, 60, 80] },
  { wheel: 84, gears: [30, 40, 45, 52, 60] },
  { wheel: 80, gears: [30, 45, 52, 60] },
  { wheel: 72, gears: [30, 40, 45, 52, 60] },
  { wheel: 70, gears: [30, 40, 45, 60] },
  { wheel: 55, gears: [30, 40, 45] },
  { wheel: 50, gears: [30, 40, 45] },
];

const RAD = Math.PI / 180;
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
export const lcm = (a: number, b: number) => (a * b) / gcd(a, b);

/** maxRounds: the turns of the wheel to close the curve; spikesCount. */
export const maxRounds = (wheel: number, gear: number) => lcm(wheel, gear) / wheel;
export const spikes = (wheel: number, gear: number) => lcm(wheel, gear) / gear;

/** initCanvas: the tooth length for a canvas of this size. */
export function toothLength(canvasSize: number): number {
  const baseSize = 2 * (((WHEEL_KEYS[0] + WHEEL_THICKNESS) * BASE_TOOTH) / Math.PI);
  return (BASE_TOOTH * canvasSize) / baseSize;
}

export const radius = (teeth: number, tooth: number) => (teeth * tooth) / Math.PI;

export interface Rig {
  wheelTeeth: number;
  gearTeeth: number;
  tooth: number;
  /** Distance of the pencil from the center of the gear. */
  penOffset: number;
  toothOffset: number;
}

/**
 * rotateGear: the gear center (from the wheel center), its rotation in
 * degrees and the pencil position, for an angle of the gear around the wheel.
 */
export function gearAt(rig: Rig, wheelAngle: number): { cx: number; cy: number; rotation: number; px: number; py: number } {
  const intRadius = radius(rig.wheelTeeth, rig.tooth);
  const extRadius = radius(rig.gearTeeth, rig.tooth);
  const toothShift = (rig.toothOffset * 360) / rig.wheelTeeth;
  const trueAngle = wheelAngle - toothShift;
  const d = extRadius - intRadius;
  const cx = d * Math.sin(trueAngle * RAD);
  const cy = -d * Math.cos(trueAngle * RAD);
  const arc = intRadius * ((trueAngle + toothShift) * RAD);
  const rotation = -(arc / extRadius) / RAD + trueAngle;
  // The pencil sits below the gear center, turned with the gear.
  const px = cx - rig.penOffset * Math.sin(rotation * RAD);
  const py = cy + rig.penOffset * Math.cos(rotation * RAD);
  return { cx, cy, rotation, px, py };
}

/** newSerration: the points of a toothed circle (centered on 0, 0). */
export function serration(teeth: number, tooth: number, smooth = false): [number, number][] {
  const r = radius(teeth, tooth);
  const step = 360 / (4 * teeth);
  let gap = 0;
  let bump = 0;
  const points: [number, number][] = [];
  for (let k = 0; k <= 4 * teeth; k++) {
    const a = k * step * RAD;
    points.push([(r - (smooth ? 0 : gap)) * Math.sin(a), (r - (smooth ? 0 : gap)) * Math.cos(a)]);
    bump = (bump + 1) % 4;
    if (bump % 2) gap = tooth - gap;
  }
  return points;
}

export interface Stroke {
  points: [number, number][];
  color: string;
  width: number;
  opacity: number;
}

/** The saved SVG: the background and the strokes, which can be opened again. */
export function toSvg(size: number, background: string, strokes: Stroke[]): string {
  const paths = strokes
    .filter((s) => s.points.length > 1)
    .map((s) => `<path d="M${s.points.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" L")}" fill="none" stroke="${s.color}" stroke-width="${s.width}" stroke-opacity="${s.opacity}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" version="1.1" xmlns="http://www.w3.org/2000/svg">\n<rect width="${size}" height="${size}" fill="${background}"/>\n${paths}\n</svg>\n`;
}

/** Reads an SVG saved by toSvg (its own simple markup), scaled to the size. */
export function fromSvg(text: string, size: number): { background: string; strokes: Stroke[] } | null {
  const head = text.match(/<svg\b[^>]*>/);
  if (!head) return null;
  const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const k = size / (Number(attr(head[0], "width")) || size);
  const rect = text.match(/<rect\b[^>]*>/);
  const background = (rect && attr(rect[0], "fill")) || "#ffffff";
  const strokes: Stroke[] = [];
  for (const [tag] of text.matchAll(/<path\b[^>]*>/g)) {
    const nums = (attr(tag, "d") ?? "").match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    const points: [number, number][] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) points.push([nums[i] * k, nums[i + 1] * k]);
    strokes.push({ points, color: attr(tag, "stroke") ?? "#000000", width: Number(attr(tag, "stroke-width")) * k || 2, opacity: Number(attr(tag, "stroke-opacity") ?? 1) });
  }
  return { background, strokes };
}
