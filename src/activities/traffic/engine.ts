// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/traffic/traffic.js: the 65 rush-hour
// puzzles (13 levels of 5), their parsing, how far a car can slide and the
// exit of the red car. Positions are in grid cells (6 × 6).

export const LEVELS = 13;
export const SUBLEVELS = 5;
export const SIZE = 6;
export const EXIT_ROW = 2;

// prettier-ignore
export const DATA = [
  "XD3,O2F", "XD3,A4C,O2F,PD5", "XC3,A2E,BE5,O2F,P4B", "XB3,AB1,B2E,C2F,D4C,OD1,PD4", "XC3,A3F,BE6,O2E,PD5,Q2B",
  "XB3,AE5,O2F,P4D", "XB3,A2F,B4C,OD4,PB6,QA1,RD1", "XC3,AC2,B3B,C4C,O2F,PD5", "XD3,AB2,B4D,CE5,O2F", "XC3,A1F,B2E,CD4,DE6,E5D,O3F",
  "XC3,A2E,BB4,C5B,OA1,PD1,QC5", "XC3,AB2,B3B,C4D,DE5,O1E", "XD3,AE2,BE6,C5B,O3F,P4D", "XD3,AD2,BE5,C4D,OA1,PD1,Q2F", "XC3,AB4,CE6,D5B,OC5,P1E",
  "XC3,AA1,BC2,CE5,D2B,E4C,O1E", "XA3,AB1,B2C,CD4,E3F,OD1,F4C,QD5", "XA3,AE4,BC6,CE6,D2C,E2F,F4C,G4D,OD1,P4A", "XC3,AB2,BD2,CC4,D5B,E3E,FC6,GE6,O2F,PD5", "XD3,A2C,BD2,C2F,DE4,E4D,F5B,OA1,PD1,QC6",
  "XC3,A1C,B2F,C4C,D4D,EE4,FC6,GE6,OD1,P4B", "XD3,A2B,B4C,CE6,O2F,P4D,Q1A,R4A", "XD3,A1D,BC5,CC6,DE6,E4E,F5B,GE1,O2F,PB4", "XB3,AD2,BB4,C3E,DE5,EE6,O2F,P3D", "XB3,AD2,B3E,CB4,DE5,EE6,OA1,PD1,Q2F,R3D",
  "XC3,AC2,BE2,C3E,D3F,EB4,FE5,GE6,HA6,O4D,P3A,QD1", "XB3,AA1,B5A,CE5,O1F,P2A,Q2D,RC6", "XA3,A1A,B2D,C3E,D5C,EE5,FA6,GD6,OD1,P2F,QA4", "XB3,AB4,B5B,CC6,O3D,P4F", "XB3,A4C,B5F,O1A,P1D,QD4,RC6",
  "XB3,AA1,B1D,CA2,DA4,E4C,F5A,O2E,P2F,Q3D,RD6", "XB3,A1B,BC1,C1E,D1F,E2D,F3F,IC4,H5D", "XA3,AD1,BC2,C2E,D3C,E3D,FA4,GE4,HA5,I5C,KA6,O1F,PD5,QD6", "XA3,A1B,BC1,CE1,D2D,EE2,F3F,G5C,H5F,O3E,P4A,QB4", "XB3,AA1,B1C,CE1,DA2,E5D,FE5,GA6,HE6,O2F,P3A,QB4",
  "XB3,AB1,B4C,E5F,O1A,P1D,QD4,RC6", "XA3,A1A,BB1,C5E,O1F,P2C,QD4,RA6", "XD3,AA1,BC1,C1E,D2C,E3B,FD4,G5D,HE5,IB6,KE6,O2F,P4A", "XC3,AA1,B1C,CE2,D3A,E3B,F3E,G3F,HC4,I5C,JE5,KA6", "XC3,AB1,BD1,CA2,DC2,E4C,F4D,GE5,HB6,ID6,O2E,P2F,Q3A,R3B",
  "XD3,AA1,BC1,C1E,D2A,EC2,F3B,GA6,O1F,P3C,QD4", "XA3,A1A,BC2,CE2,D3C,EA4,F5E,G5F,OB1,P4D,QA5,RA6", "XB3,AA1,B1C,CA2,DB5,O1D,P3A,QB4,RA6", "XC3,A1C,BD1,D3B,EC4,F4E,J2E,OB5", "XA3,A1A,BB2,C2D,D3C,E5C,FD5,OD1,P3F,QD6",
  "XB3,AA1,B1C,O1D,P2A,QB4,RD6", "XB3,A1C,B2A,CE2,D4B,EE4,F5A,GC5,H5F,OD1,P2D,QB6", "XD3,A2C,BD2,C4C,D4D,EE4,FE5,OC1,P1F,QC6", "XC3,A1C,BD1,C2B,D3A,E3E,FB4,G5E,HA6,OA5", "XB3,AA1,B1C,CE1,DA2,E3E,F5B,G5D,HE5,IE6,O2F,P3A,QB4",
  "XB3,A1B,B2A,C2D,D3F,E4A,F5C,G5F,HD6,OD1,P2E,RB4", "XA3,A1A,BB1,CB2,D3C,ED4,F5C,O1D,P3F,RD6", "XA3,A1D,BE2,C4A,D4B,ED4,FA6,GC6,OA1,P2C,Q4F,RC5", "XA3,A2C,B3F,C4A,DB4,ED4,FB5,G5D,H5F,OA1,P1E,RA6", "XB3,A1C,B2D,CA4,DC4,EA6,FC6,O1A,PD1,Q4F",
  "XB3,AA1,B2D,CE2,D3A,ED4,FA5,OD1,P3F,Q4C,RD6", "XA3,AA1,B1D,CE1,D4A,EB4,FD4,HA6,K5D,O1C,P4F", "XA3,A1B,BE1,DB4,ED4,FB5,G5D,H5E,I4A,P4F,QA6,R1C", "XA3,A1A,B2D,C3E,D4D,E5C,FE5,HD6,IA6,P2F,QA4,RD1", "XA3,AD1,B2D,DB5,E5D,F5E,GA6,K4A,O1C,P1F,QB4",
  "XC3,AE1,B2B,CC2,D4D,E5C,FE5,GA6,O1A,PB1,Q2F,RA4", "XB3,AA1,B1C,CE1,DA2,E5D,FE5,GA6,HE6,O2E,P2F,Q3A,RB4", "XA3,A1A,BB2,C2D,D3C,ED4,F5C,GD5,OD1,QD6,R3F", "XA3,A1C,B2D,C3C,DA4,ED4,F5A,G5B,HC5,IC6,OD1,R3F", "XD3,AB1,B1E,C2B,D2C,E4D,F5C,GE5,HA6,ID6,O1A,P2F,QA4",
];

export const COLORS: Record<string, string> = {
  X: "#DA3131",
  A: "#E9CA39",
  B: "#467EEA",
  C: "#4BD754",
  D: "#D8813C",
  E: "#BF36C8",
  F: "#4B59D7",
  G: "#36C8C5",
  H: "#C8B336",
  I: "#D9D9D9",
  J: "#66D83C",
  K: "#6D36C8",
  O: "#3A8FC2",
  P: "#CE9161",
  Q: "#CDCDCD",
  R: "#7BCE61",
};

export interface Car {
  id: string;
  /** column and row of the top-left cell; the moving coordinate may be fractional while dragged */
  x: number;
  y: number;
  size: number;
  horizontal: boolean;
  goal: boolean;
  image: string;
  color: string;
}

const COL = "ABCDEF";

/** drawJam: "XD3" is a horizontal car at column D, row 3; "A2E" a vertical one at row 2, column E. */
export function parsePuzzle(s: string): Car[] {
  let truck = 0;
  let car = 0;
  return s.split(",").map((code) => {
    const [id, a, b] = code;
    const isTruck = "OPQR".includes(id);
    const goal = id === "X";
    const horizontal = COL.includes(a);
    const image = goal ? "car1.svg" : isTruck ? `truck${(truck++ % 4) + 1}.svg` : `car${(car++ % 11) + 2}.svg`;
    return {
      id,
      x: horizontal ? COL.indexOf(a) : COL.indexOf(b),
      y: horizontal ? Number(b) - 1 : Number(a) - 1,
      size: isTruck ? 3 : 2,
      horizontal,
      goal,
      image,
      color: COLORS[id],
    };
  });
}

export const puzzle = (level: number, sub: number) => parsePuzzle(DATA[level * SUBLEVELS + sub]);

const covers = (c: Car, col: number, row: number) =>
  c.horizontal ? row === c.y && col >= c.x && col < c.x + c.size : col === c.x && row >= c.y && row < c.y + c.size;

const blocked = (cars: Car[], self: Car, col: number, row: number) => cars.some((c) => c !== self && covers(c, col, row));

/**
 * findXBounds / findYBounds: the range a snapped car can slide to, without
 * crossing another; the red car may go one cell past the right edge.
 */
export function slideRange(cars: Car[], car: Car): [number, number] {
  let lo = car.horizontal ? car.x : car.y;
  let hi = lo;
  const free = (p: number) => (car.horizontal ? !blocked(cars, car, p, car.y) : !blocked(cars, car, car.x, p));
  while (lo > 0 && free(lo - 1)) lo--;
  const end = SIZE + (car.goal ? 1 : 0);
  while (hi + car.size < end && (hi + car.size >= SIZE || free(hi + car.size))) hi++;
  return [lo, hi];
}

/** updateCarPosition's test: the red car has reached the exit. */
export const isOut = (car: Car) => car.goal && car.x + car.size >= SIZE;

/** snapCarToGrid */
export function snap(car: Car) {
  if (car.horizontal) car.x = Math.min(SIZE - 1, Math.max(0, Math.round(car.x)));
  else car.y = Math.min(SIZE - 1, Math.max(0, Math.round(car.y)));
}

/** Breadth-first search for the fewest moves out (for tests). */
export function solve(start: Car[], limit = 200000): number {
  const key = (cs: Car[]) => cs.map((c) => (c.horizontal ? c.x : c.y)).join("");
  const seen = new Set([key(start)]);
  let frontier = [start];
  for (let depth = 0; frontier.length && seen.size < limit; depth++) {
    const next: Car[][] = [];
    for (const cs of frontier) {
      for (let i = 0; i < cs.length; i++) {
        const [lo, hi] = slideRange(cs, cs[i]);
        for (let p = lo; p <= hi; p++) {
          const cur = cs[i].horizontal ? cs[i].x : cs[i].y;
          if (p === cur) continue;
          const moved = cs.map((c, j) => (j === i ? { ...c, [c.horizontal ? "x" : "y"]: p } : c));
          if (isOut(moved[i])) return depth + 1;
          const k = key(moved);
          if (!seen.has(k)) {
            seen.add(k);
            next.push(moved);
          }
        }
      }
    }
    frontier = next;
  }
  return -1;
}
