// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/hexagon/Hexagon.qml and HexagonItem.qml.

import "./hexagon.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, color, distance, makeGrid } from "./engine";

const SVG = "http://www.w3.org/2000/svg";

export const hexagonEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/hexagon/resource/${f}`);
    const root = ctx.root;
    root.classList.add("hexagon");
    root.style.backgroundImage = `url("${ctx.asset("activities/menu/resource/background.svg")}")`;
    const svg = document.createElementNS(SVG, "svg");
    svg.classList.add("hx-board");
    const area = el("div", { className: "hx-area" });
    area.append(svg);
    root.append(area);

    let level = 0;
    let locked = false;
    let grid: ReturnType<typeof makeGrid>;

    function setLevel(i: number) {
      level = i;
      locked = false;
      const w = area.clientWidth || root.clientWidth;
      const h = area.clientHeight || root.clientHeight;
      grid = makeGrid(i, h / w);
      draw(w, h);
    }

    /** HexagonItem geometry: pointy-top hexagons, odd rows shifted. */
    function draw(w: number, h: number) {
      const { nbx, nby } = grid;
      const r = Math.min(w / nbx / 2, h / nby / 2 / 0.75 / 1.0);
      const cw = Math.cos(Math.PI / 6) * r * 2;
      const ch = r * 2;
      const rowStep = ch - (Math.sin(Math.PI / 6) * r * 2) / 2;
      const totalW = cw * nbx;
      const totalH = rowStep * (nby - 1) + ch;
      svg.setAttribute("viewBox", `0 0 ${totalW} ${totalH}`);
      svg.replaceChildren();
      for (const c of grid.cells) {
        const x = c.iy % 2 ? cw * c.ix + cw / 2 : cw * c.ix;
        const y = rowStep * c.iy;
        const pts = [
          [0.02, 0.25],
          [0.51, 0.02],
          [0.99, 0.22],
          [0.99, 0.77],
          [0.51, 0.97],
          [0.02, 0.75],
        ]
          .map(([px, py]) => `${x + px * cw},${y + py * ch}`)
          .join(" ");
        const poly = document.createElementNS(SVG, "polygon");
        poly.setAttribute("points", pts);
        poly.setAttribute("fill", "#0099FF");
        poly.classList.add("hx-cell");
        const border = document.createElementNS(SVG, "image");
        border.setAttribute("href", res("hexagon_border.svg"));
        border.setAttribute("x", String(x));
        border.setAttribute("y", String(y));
        border.setAttribute("width", String(cw));
        border.setAttribute("height", String(ch));
        border.setAttribute("preserveAspectRatio", "none");
        border.classList.add("hx-border");
        const g = document.createElementNS(SVG, "g");
        g.append(poly, border);
        g.addEventListener("pointerdown", () => touch(c, g, x, y, cw, ch));
        g.addEventListener("pointerenter", (e) => {
          if (e.buttons) touch(c, g, x, y, cw, ch);
        });
        svg.append(g);
      }
    }

    function touch(c: { ix: number; iy: number }, g: SVGGElement, x: number, y: number, cw: number, ch: number) {
      if (locked) return;
      const s = grid.strawberry;
      if (c.ix === s.ix && c.iy === s.iy) {
        locked = true;
        g.replaceChildren();
        const img = document.createElementNS(SVG, "image");
        img.setAttribute("href", res("strawberry.svg"));
        img.setAttribute("x", String(x));
        img.setAttribute("y", String(y));
        img.setAttribute("width", String(cw));
        img.setAttribute("height", String(ch));
        img.classList.add("hx-strawberry");
        g.append(img);
        ctx.sounds.playFile("core/resource/sounds/win.wav");
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
        return;
      }
      (g.firstElementChild as SVGPolygonElement).setAttribute("fill", color(distance(c, s), grid.nbx, grid.nby));
    }

    const observer = new ResizeObserver(() => grid && draw(area.clientWidth, area.clientHeight));
    observer.observe(area);

    return {
      levelCount: LEVELS,
      setLevel,
      destroy() {
        observer.disconnect();
        void level;
      },
    };
  },
};
