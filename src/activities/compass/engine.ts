// SPDX-License-Identifier: GPL-3.0-or-later
// Geometry of upstream src/activities/compass (compass.js, TheCompass.qml,
// SvgTank.qml): a compass with a tip and a pen; arcs drawn around the tip.
// Coordinates are in canvas units, centered on the middle of the canvas.

export interface Pt {
  x: number;
  y: number;
}

export interface Step {
  centerX: number;
  centerY: number;
  radius: number;
  start: number;
  end: number;
}

export interface CompassLevel {
  title: unknown;
  size: number;
  gridStep: number;
  steps: Step[];
}

/** A drawn arc: angles in radians (canvas convention), from a0 to a1 (a0 ≤ a1). */
export interface Arc {
  cx: number;
  cy: number;
  r: number;
  a0: number;
  a1: number;
  color: string;
  width: number;
  opacity: number;
}

export const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** apexIsosceles: the hinge, apex of the legs of the given length. */
export function hinge(tip: Pt, pen: Pt, leg: number): Pt {
  let d = distance(tip, pen);
  const angle = Math.atan2(pen.y - tip.y, pen.x - tip.x);
  if (2 * leg < d) d = 2 * leg;
  const h = Math.sqrt(Math.max(0, leg * leg - (d / 2) * (d / 2)));
  const right = angle + Math.PI / 2;
  return { x: (tip.x + pen.x) / 2 + h * Math.cos(right), y: (tip.y + pen.y) / 2 + h * Math.sin(right) };
}

/** magneticAlign */
export const snap = (p: Pt, step: number): Pt => ({ x: Math.round(p.x / step) * step, y: Math.round(p.y / step) * step });

/** The pen after dragging its handle to a point: at most two legs from the tip. */
export function penTo(tip: Pt, point: Pt, leg: number): Pt {
  const d = Math.min(distance(tip, point), 2 * leg);
  const a = Math.atan2(point.y - tip.y, point.x - tip.x);
  return { x: tip.x + d * Math.cos(a), y: tip.y + d * Math.sin(a) };
}

/** The pen turned around the tip by an angle (radians, clockwise on screen). */
export function rotateAround(tip: Pt, pen: Pt, angle: number): Pt {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = pen.x - tip.x;
  const dy = pen.y - tip.y;
  return { x: tip.x + dx * c - dy * s, y: tip.y + dx * s + dy * c };
}

/** The signed angle between two directions seen from the tip, in (-π, π]. */
export function angleDelta(tip: Pt, from: Pt, to: Pt): number {
  let d = Math.atan2(to.y - tip.y, to.x - tip.x) - Math.atan2(from.y - tip.y, from.x - tip.x);
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/** A template step as canvas angles (upstream: degrees from 12 o'clock, clockwise). */
export function stepArc(s: Step): { full: boolean; a0: number; a1: number } {
  const full = s.end - s.start >= 360;
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  return { full, a0: rad(s.start), a1: rad(s.end > s.start ? s.end : s.end + 360) };
}

const f = (n: number) => Number(n.toFixed(3));

/** The SVG of the image (background and arcs, with data to open it again). */
export function toSvg(size: number, background: string, arcs: Arc[]): string {
  const h = size / 2;
  const body = arcs
    .map((a) => {
      const data = `data-arc="${[a.cx, a.cy, a.r, a.a0, a.a1].map(f).join(",")}"`;
      const style = `fill="none" stroke="${a.color}" stroke-width="${a.width}" stroke-opacity="${a.opacity}" stroke-linecap="round"`;
      if (a.a1 - a.a0 >= 2 * Math.PI - 1e-6) return `<circle cx="${f(a.cx)}" cy="${f(a.cy)}" r="${f(a.r)}" ${style} ${data}/>`;
      const p0 = { x: a.cx + a.r * Math.cos(a.a0), y: a.cy + a.r * Math.sin(a.a0) };
      const p1 = { x: a.cx + a.r * Math.cos(a.a1), y: a.cy + a.r * Math.sin(a.a1) };
      const large = a.a1 - a.a0 > Math.PI ? 1 : 0;
      return `<path d="M ${f(p0.x)} ${f(p0.y)} A ${f(a.r)} ${f(a.r)} 0 ${large} 1 ${f(p1.x)} ${f(p1.y)}" ${style} ${data}/>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg width="${size}" height="${size}" viewBox="${-h} ${-h} ${size} ${size}" version="1.1" xmlns="http://www.w3.org/2000/svg">\n<rect x="${-h}" y="${-h}" width="${size}" height="${size}" fill="${background}"/>\n${body}\n</svg>\n`;
}

/** Opens an SVG saved by toSvg. */
export function fromSvg(text: string): { size: number; background: string; arcs: Arc[] } | null {
  const head = text.match(/<svg\b[^>]*>/);
  if (!head) return null;
  const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const size = Number(attr(head[0], "width")) || 800;
  const rect = text.match(/<rect\b[^>]*>/);
  const background = (rect && attr(rect[0], "fill")) || "#ffffff";
  const arcs: Arc[] = [];
  for (const [tag] of text.matchAll(/<(?:path|circle)\b[^>]*data-arc="[^"]*"[^>]*>/g)) {
    const [cx, cy, r, a0, a1] = attr(tag, "data-arc")!.split(",").map(Number);
    arcs.push({ cx, cy, r, a0, a1, color: attr(tag, "stroke") ?? "#000000", width: Number(attr(tag, "stroke-width")) || 2, opacity: Number(attr(tag, "stroke-opacity") ?? 1) });
  }
  return { size, background, arcs };
}
