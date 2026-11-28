// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/hexagon/hexagon.js: find the strawberry
// hidden under one of the hexagons; touched cells show how far it is by
// their colour (red: hot, then yellow, green, blue: cold).

export const LEVELS = 12;

export interface HexCell {
  ix: number;
  iy: number;
}

/** initLevel: the grid (odd rows have one cell less) and the strawberry. */
export function makeGrid(level: number, aspect: number, rnd: () => number = Math.random) {
  const nbx = 10 + level;
  const nby = Math.max(3, Math.floor(nbx * aspect));
  const strawberry = { ix: Math.floor(rnd() * (nbx - 1)), iy: Math.floor(rnd() * nby) };
  const cells: HexCell[] = [];
  for (let ix = 0; ix < nbx; ix++) for (let iy = 0; iy < nby; iy++) if (iy % 2 === 0 || ix < nbx - 1) cells.push({ ix, iy });
  return { nbx, nby, strawberry, cells };
}

export function distance(c: HexCell, s: HexCell): number {
  return Math.hypot(c.ix - s.ix, c.iy - s.iy);
}

/** getColor: the hot/cold colour for a distance. */
export function color(dist: number, nbx: number, nby: number): string {
  let r = 0;
  let g = 0;
  let b = 0;
  if (dist < 5) {
    r = 255;
    g = 255 * (dist / 5);
  } else if (dist < 10) {
    g = 255;
    r = 255 - 255 * ((dist - 5) / 5);
  } else if (dist < 15) {
    g = 255 - 255 * ((dist - 10) / 5);
    b = 255 * ((dist - 10) / 5);
  } else {
    b = 255;
    r = 255 * ((dist - 15) / Math.hypot(nbx, nby));
  }
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}
