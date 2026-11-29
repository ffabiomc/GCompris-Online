// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/polygons/polygons.js and
// TutorialDataset.qml: draw the asked polygon on a 10 × 10 grid.

export interface Point {
  x: number;
  y: number;
}

/** The points; once closed, the last point repeats the first one (like upstream). */
export class Shape {
  points: Point[] = [];
  closed = false;

  add(x: number, y: number) {
    if (!this.closed) this.points.push({ x, y });
  }

  /** closeShape */
  close() {
    if (this.closed || this.points.length < 3) return;
    this.points.push({ ...this.points[0] });
    this.closed = true;
  }

  /** deletePoint */
  remove(i: number) {
    if (this.closed) {
      if (i === this.points.length - 1) {
        this.points.pop();
        this.points.shift();
      } else {
        this.points.pop();
        this.points.splice(i, 1);
        this.points = [...this.points.slice(i), ...this.points.slice(0, i)];
      }
      this.closed = false;
    } else this.points.splice(i, 1);
  }

  /** movePoint: the first and the closing point move together. */
  move(i: number, x: number, y: number) {
    this.points[i] = { x, y };
    if (!this.closed) return;
    const last = this.points.length - 1;
    if (i === 0) this.points[last] = { x, y };
    else if (i === last) this.points[0] = { x, y };
  }

  indexAt(x: number, y: number): number {
    return this.points.findIndex((p) => p.x === x && p.y === y);
  }

  /** computeAngles, in degrees rounded to 2 decimals. */
  angles(): number[] {
    const p = this.points;
    const out: number[] = [];
    for (let i = 0; i < p.length - 1; i++) {
      const A = i === 0 ? p[p.length - 2] : p[i - 1];
      const B = p[i];
      const C = p[i + 1];
      const AB = Math.hypot(B.x - A.x, B.y - A.y);
      const BC = Math.hypot(B.x - C.x, B.y - C.y);
      const AC = Math.hypot(C.x - A.x, C.y - A.y);
      out.push(Math.round(((Math.acos((BC * BC + AB * AB - AC * AC) / (2 * BC * AB)) * 180) / Math.PI) * 100) / 100);
    }
    return out;
  }

  /** computeSides, rounded to 2 decimals. */
  sides(): number[] {
    const p = this.points;
    return p.slice(0, -1).map((a, i) => Math.round(Math.hypot(p[i + 1].x - a.x, p[i + 1].y - a.y) * 100) / 100);
  }

  get corners(): number {
    return this.points.length - 1;
  }
}

const flat = (a: number[]) => a.includes(0) || a.includes(180);

export interface PolygonLevel {
  /** ui-strings keys of the introduction. */
  intro: string[];
  image: string;
  instruction: string;
  validate(s: Shape): boolean;
}

export const LEVELS: PolygonLevel[] = [
  { intro: ["pgT0", "pgT1", "pgT2", "pgT3"], image: "polygon", instruction: "pgT4", validate: (s) => !flat(s.angles()) },
  { intro: ["pgT5"], image: "triangle", instruction: "pgT6", validate: (s) => s.corners === 3 && !flat(s.angles()) },
  { intro: ["pgT7"], image: "triangle-right", instruction: "pgT8", validate: (s) => s.corners === 3 && s.angles().includes(90) },
  {
    intro: ["pgT9"],
    image: "triangle-isosceles",
    instruction: "pgT10",
    validate: (s) => {
      if (s.corners !== 3) return false;
      const a = s.angles();
      return !flat(a) && a.some((v, i) => a.indexOf(v) !== i);
    },
  },
  { intro: ["pgT11"], image: "quadrilateral", instruction: "pgT12", validate: (s) => s.corners === 4 && !flat(s.angles()) },
  { intro: ["pgT13"], image: "rectangle", instruction: "pgT14", validate: (s) => s.corners === 4 && !flat(s.angles()) && s.angles().every((a) => a === 90) },
  {
    intro: ["pgT15"],
    image: "square",
    instruction: "pgT16",
    validate: (s) => {
      if (s.corners !== 4 || flat(s.angles())) return false;
      const sides = s.sides();
      return s.angles().every((a, i) => a === 90 && sides[i] === sides[0]);
    },
  },
  {
    intro: ["pgT17"],
    image: "parallelogram",
    instruction: "pgT18",
    validate: (s) => {
      if (s.corners !== 4 || flat(s.angles())) return false;
      const d = s.sides();
      return d[0] === d[2] && d[1] === d[3] && !s.angles().includes(90);
    },
  },
  {
    intro: ["pgT19"],
    image: "rhombus",
    instruction: "pgT20",
    validate: (s) => {
      if (s.corners !== 4 || flat(s.angles())) return false;
      const d = s.sides();
      return s.angles().every((a, i) => a !== 90 && d[i] === d[0]);
    },
  },
];
